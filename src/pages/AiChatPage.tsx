import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Brain,
  Clock,
  History,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  Sprout,
  Square,
  Trash2,
  Volume2,
  X,
  Zap,
} from "lucide-react";
import {
  addDoc,
  collection,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  mode?: ChatMode;
}

type ChatMode = "balanced" | "fast" | "deep";

function normalizeChatHistory(history: ChatMessage[]): ChatMessage[] {
  const normalized: ChatMessage[] = [];
  for (const message of history) {
    const text = message.text.trim();
    if (message.id === "welcome" || !text) continue;
    const previous = normalized[normalized.length - 1];
    if (previous?.role === message.role) {
      previous.text = `${previous.text}\n\n${text}`.slice(-4000);
    } else {
      normalized.push({ ...message, text });
    }
  }
  while (normalized[0]?.role === "model") normalized.shift();
  return normalized.slice(-30);
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

const SPEECH_LOCALE_MAP: Record<string, string> = {
  en: "en-IN",
  hi: "hi-IN",
  gu: "gu-IN",
  mr: "mr-IN",
  ur: "ur-IN",
  pa: "pa-IN",
  bn: "bn-IN",
  ta: "ta-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  te: "te-IN",
};

interface ChatSessionSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export function AiChatPage() {
  const [searchParams] = useSearchParams();
  const initialPrompt = searchParams.get("prompt") || "";
  const { user, getAuthHeaders } = useAuth();
  const { currentLanguage, t } = useLanguage();

  const [mode, setMode] = useState<ChatMode>("fast");
  const [input, setInput] = useState(initialPrompt);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "model",
      text: t("chat.welcome"),
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [quota, setQuota] = useState<{
    limit: number;
    remaining: number;
    resetAt: string | null;
  }>({ limit: 7, remaining: 7, resetAt: null });
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  const resetAtMs = quota.resetAt ? new Date(quota.resetAt).getTime() : null;
  const msUntilReset = resetAtMs ? Math.max(0, resetAtMs - nowMs) : 0;
  const isQuotaExhausted =
    quota.remaining <= 0 && (resetAtMs === null || msUntilReset > 0);

  const formatCountdown = (ms: number) => {
    if (ms <= 0) return "shortly";
    const totalMinutes = Math.ceil(ms / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const authHeaders = await getAuthHeaders(false);
        const res = await fetch("/api/chat/quota", { headers: authHeaders });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          limit?: number;
          remaining?: number;
          resetAt?: string | null;
        };
        if (active && typeof data.remaining === "number") {
          setQuota({
            limit: typeof data.limit === "number" ? data.limit : 7,
            remaining: data.remaining,
            resetAt: data.resetAt ?? null,
          });
        }
      } catch {
        // Non-blocking initial quota fetch
      }
    })();
    return () => {
      active = false;
    };
  }, [user, getAuthHeaders]);

  const fetchSessionsList = async (): Promise<ChatSessionSummary[]> => {
    if (!user) return [];
    try {
      const authHeaders = await getAuthHeaders(false);
      const res = await fetch("/api/chat/sessions", { headers: authHeaders });
      if (!res.ok) return [];
      const data = (await res.json()) as { sessions?: ChatSessionSummary[] };
      const list = Array.isArray(data.sessions) ? data.sessions : [];
      setSessions(list);
      return list;
    } catch {
      return [];
    }
  };

  const loadSession = async (sessionId: string) => {
    if (!user) return;
    setLoadingHistory(true);
    setError("");
    try {
      const authHeaders = await getAuthHeaders(false);
      const res = await fetch(
        `/api/chat/sessions/${encodeURIComponent(sessionId)}`,
        { headers: authHeaders }
      );
      if (!res.ok) throw new Error("Unable to load saved conversation.");
      const data = (await res.json()) as {
        session?: ChatSessionSummary;
        messages?: Array<{ id: number; role: "user" | "model"; text: string }>;
      };
      const loaded: ChatMessage[] = (data.messages || []).map((m) => ({
        id: `db-${m.id}`,
        role: m.role,
        text: m.text,
      }));
      setActiveSessionId(sessionId);
      setMessages(
        loaded.length > 0
          ? loaded
          : [{ id: "welcome", role: "model", text: t("chat.welcome") }]
      );
      setHistoryOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load chat session."
      );
    } finally {
      setLoadingHistory(false);
    }
  };

  const deleteSession = async (sessionId: string) => {
    if (!user) return;
    try {
      const authHeaders = await getAuthHeaders(true);
      const res = await fetch(
        `/api/chat/sessions/${encodeURIComponent(sessionId)}`,
        {
          method: "DELETE",
          headers: authHeaders,
        }
      );
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (activeSessionId === sessionId) {
          setActiveSessionId(null);
          setMessages([
            { id: "welcome", role: "model", text: t("chat.welcome") },
          ]);
        }
      }
    } catch {
      // Ignore delete error
    }
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const list = await fetchSessionsList();
      if (!active || initialPrompt || list.length === 0) return;
      await loadSession(list[0].id);
    })();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!isQuotaExhausted) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (resetAtMs && current >= resetAtMs) {
        setQuota((prev) => ({
          ...prev,
          remaining: prev.limit,
          resetAt: null,
        }));
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [isQuotaExhausted, resetAtMs]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isLoading]);

  const handleSend = async (customText?: unknown) => {
    const rawText = typeof customText === "string" ? customText : input;
    const trimmed = rawText.trim();
    if (!trimmed || isLoading || isQuotaExhausted) return;

    setError("");
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setInput("");
    setMessages(nextHistory);
    setIsLoading(true);

    const modelMsgId = `m-${Date.now()}`;

    if (!user) {
      setError("Please sign in to your BhoomiBandhu account to chat with AI.");
      setMessages(messages);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);
    let savedFinalMessages: ChatMessage[] | null = null;

    try {
      const conversation = normalizeChatHistory(nextHistory).slice(-6);
      const latestMessage = conversation.pop();
      if (!latestMessage || latestMessage.role !== "user") {
        throw new Error("Please enter a message before sending.");
      }

      const authHeaders = await getAuthHeaders(true);
      const payload: {
        message: string;
        history: Array<{ role: "user" | "model"; text: string }>;
        mode: ChatMode;
        language: string;
        sessionId?: string;
      } = {
        message: latestMessage.text,
        history: conversation.map(({ role, text }) => ({ role, text })),
        mode,
        language: currentLanguage.englishName,
      };
      if (typeof activeSessionId === "string" && activeSessionId.trim()) {
        payload.sessionId = activeSessionId.trim();
      }
      const payloadBody = JSON.stringify(payload);

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: payloadBody,
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        sessionId?: string;
        error?: string;
        message?: string;
        code?: string;
        limit?: number;
        remaining?: number;
        resetAt?: string | null;
        quota?: {
          limit: number;
          remaining: number;
          resetAt: string | null;
        };
      };

      if (res.status === 429 || data.code === "CHAT_QUOTA_EXCEEDED") {
        setQuota({
          limit: typeof data.limit === "number" ? data.limit : 7,
          remaining: 0,
          resetAt: data.resetAt ?? quota.resetAt,
        });
        setNowMs(Date.now());
        setMessages(messages);
        return;
      }

      if (!res.ok || !data.reply?.trim()) {
        throw new Error(
          data.error ||
            data.message ||
            "Could not get a response from BhoomiBandhu AI."
        );
      }

      const replyText = data.reply.trim();
      if (data.sessionId) {
        setActiveSessionId(data.sessionId);
        void fetchSessionsList();
      }
      if (data.quota) {
        setQuota(data.quota);
        setNowMs(Date.now());
      } else {
        try {
          const qRes = await fetch("/api/chat/quota", { headers: authHeaders });
          if (qRes.ok) {
            const qData = (await qRes.json()) as {
              limit?: number;
              remaining?: number;
              resetAt?: string | null;
            };
            if (typeof qData.remaining === "number") {
              setQuota({
                limit: typeof qData.limit === "number" ? qData.limit : 7,
                remaining: qData.remaining,
                resetAt: qData.resetAt ?? null,
              });
            }
          }
        } catch {
          // Non-blocking quota refresh
        }
      }

      const finalMessages: ChatMessage[] = [
        ...nextHistory,
        { id: modelMsgId, role: "model", text: replyText, mode },
      ];
      savedFinalMessages = finalMessages;
      setMessages(finalMessages);
    } catch (err) {
      console.error("AI chat message failed:", err);
      setMessages(messages);
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Request timed out after 30 seconds. Please try again.");
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to connect to BhoomiBandhu AI."
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
    }

    // Fire-and-forget Firestore snapshot after loading state is cleared
    if (savedFinalMessages && user && !user.isDemoSession) {
      const compactMessages = savedFinalMessages
        .filter((m) => m.id !== "welcome")
        .slice(-20)
        .map((m) => ({ role: m.role, text: m.text.slice(0, 1500) }));
      void addDoc(collection(db, "chat_sessions"), {
        userId: user.uid,
        title: trimmed.slice(0, 80),
        mode,
        messages: compactMessages,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // non-blocking save
      });
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSend(input);
  };

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === "welcome"
        ? [{ id: "welcome", role: "model", text: t("chat.welcome") }]
        : prev
    );
  }, [t]);

  const clearChat = () => {
    setError("");
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMsgId(null);
    setActiveSessionId(null);
    setMessages([
      {
        id: "welcome",
        role: "model",
        text: t("chat.welcome"),
      },
    ]);
  };

  const speechLocale = SPEECH_LOCALE_MAP[currentLanguage.code] || "en-IN";

  const getSpeechErrorMessage = (code?: string): string | null => {
    if (!code || code === "no-speech" || code === "aborted") return null;
    if (code === "not-allowed" || code === "NotAllowedError" || code === "PermissionDeniedError") {
      return "Microphone blocked in browser/site settings. Open in Chrome and allow mic access.";
    }
    if (code === "audio-capture" || code === "NotFoundError" || code === "DevicesNotFoundError") {
      return "No microphone found on this device.";
    }
    if (code === "network" || code === "service-not-allowed") {
      return "Speech recognition service unavailable in this browser.";
    }
    return "Could not capture voice clearly. Please try again.";
  };

  const toggleVoiceInput = () => {
    setError("");
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Voice input is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = speechLocale;
      recognition.interimResults = false;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        const msg = getSpeechErrorMessage(event.error);
        if (msg) setError(msg);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch (err) {
      setIsListening(false);
      const errName = err instanceof Error ? err.name : undefined;
      setError(
        getSpeechErrorMessage(errName) ||
          "Unable to start voice recognition right now."
      );
    }
  };

  const toggleSpeakReply = (msgId: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setError("Audio playback is not supported in this browser.");
      return;
    }

    window.speechSynthesis.cancel();
    if (speakingMsgId === msgId) {
      setSpeakingMsgId(null);
      return;
    }

    const cleanText = text.replace(/[*#_`~>-]+/g, " ").replace(/\s+/g, " ").trim();
    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = speechLocale;
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === speechLocale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(currentLanguage.code.toLowerCase()));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }
    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);

    setSpeakingMsgId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-11rem)] md:h-[calc(100vh-7.5rem)] bg-white rounded-2xl border border-[#2D6A4F]/15 overflow-hidden">
      {/* Chat Header */}
      <div className="px-4 md:px-6 py-3.5 border-b border-[#2D6A4F]/15 flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F3]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display font-bold text-base md:text-lg text-[#1B2A20]">
              {t("chat.title")}
            </h1>
            <p className="text-xs text-[#4A5A4F]">
              {t("chat.subtitle")} · {currentLanguage.nativeName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums ${
              isQuotaExhausted
                ? "bg-amber-100 text-amber-900 border border-amber-300"
                : "bg-[#EAF4EE] text-[#2D6A4F]"
            }`}
          >
            {quota.remaining} / {quota.limit} questions left
          </span>
          {/* Reasoning Mode Selector */}
          <div
            className="flex items-center gap-1 p-1 bg-[#F2EFE6] rounded-xl"
            role="group"
            aria-label="AI reasoning mode"
          >
            <button
              type="button"
              onClick={() => setMode("fast")}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                mode === "fast"
                  ? "bg-white text-[#2D6A4F] shadow-sm"
                  : "text-[#4A5A4F]"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Fast</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("balanced")}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold transition-colors ${
                mode === "balanced"
                  ? "bg-white text-[#2D6A4F] shadow-sm"
                  : "text-[#4A5A4F]"
              }`}
            >
              Balanced
            </button>
            <button
              type="button"
              onClick={() => setMode("deep")}
              className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                mode === "deep"
                  ? "bg-white text-[#2D6A4F] shadow-sm"
                  : "text-[#4A5A4F]"
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              <span>Deep Thinking</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setHistoryOpen(true);
              void fetchSessionsList();
            }}
            className="min-h-[36px] px-3 rounded-xl border border-[#2D6A4F]/20 bg-white text-[#2D6A4F] hover:bg-[#EAF4EE] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <History className="w-3.5 h-3.5" />
            <span>{t("chat.history")}</span>
          </button>

          <button
            type="button"
            onClick={clearChat}
            className="min-h-[36px] px-3 rounded-xl bg-[#2D6A4F] text-white hover:bg-[#1E4D38] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t("chat.newChat")}</span>
          </button>
        </div>
      </div>

      {/* Slide-over History Drawer */}
      {historyOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-xs"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white h-full shadow-2xl border-l border-[#2D6A4F]/15 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#2D6A4F]/15 flex items-center justify-between bg-[#FAF8F3]">
              <div className="flex items-center gap-2 text-[#1B2A20]">
                <History className="w-4 h-4 text-[#2D6A4F]" />
                <h2 className="font-display font-bold text-base">
                  {t("chat.history")}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="p-1.5 rounded-lg text-[#4A5A4F] hover:bg-[#EAF4EE]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {loadingHistory ? (
                <div className="flex items-center justify-center py-8 text-sm text-[#4A5A4F] gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
                  <span>{t("chat.thinking")}</span>
                </div>
              ) : sessions.length === 0 ? (
                <p className="text-sm text-[#4A5A4F] text-center py-8">
                  {t("chat.noHistory")}
                </p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className={`rounded-xl border p-3 flex items-start justify-between gap-2 transition-colors ${
                      activeSessionId === s.id
                        ? "bg-[#EAF4EE] border-[#2D6A4F]/40"
                        : "bg-[#FAF8F3] border-[#2D6A4F]/15 hover:bg-[#EAF4EE]/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void loadSession(s.id)}
                      className="text-left flex-1 min-w-0"
                    >
                      <p className="text-sm font-semibold text-[#1B2A20] truncate">
                        {s.title}
                      </p>
                      <p className="text-[11px] text-[#4A5A4F] mt-0.5">
                        {new Date(s.updatedAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteSession(s.id)}
                      aria-label="Delete conversation"
                      className="p-1.5 rounded-lg text-[#4A5A4F] hover:text-red-700 hover:bg-red-50 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Scrollable Thread */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 bg-[#FAF8F3]/60"
      >
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${
                isUser ? "justify-end" : "justify-start"
              }`}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center shrink-0 mt-0.5">
                  <Sprout className="w-4 h-4" />
                </div>
              )}
              <div
                className={`max-w-[85%] md:max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  isUser
                    ? "bg-[#FCE8C3] text-[#1B2A20]"
                    : "bg-white border border-[#2D6A4F]/15 text-[#1B2A20]"
                }`}
              >
                <div>{msg.text}</div>
                {!isUser && msg.text.trim() && (
                  <div className="mt-2 pt-2 border-t border-[#2D6A4F]/10 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => toggleSpeakReply(msg.id, msg.text)}
                      aria-label={speakingMsgId === msg.id ? "Stop listening" : "Listen to reply"}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                        speakingMsgId === msg.id
                          ? "bg-[#2D6A4F] text-white"
                          : "bg-[#EAF4EE] text-[#2D6A4F] hover:bg-[#DCEEE3]"
                      }`}
                    >
                      {speakingMsgId === msg.id ? (
                        <>
                          <Square className="w-3 h-3 fill-current" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </div>
            <div className="bg-white border border-[#2D6A4F]/15 rounded-2xl px-4 py-3 text-sm text-[#4A5A4F] inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-600 shrink-0" />
              <span>{t("chat.thinking")}</span>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {isQuotaExhausted && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-2.5"
          >
            <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <p className="font-semibold">You reached today&apos;s limit.</p>
              <p className="text-xs text-amber-800 mt-0.5">
                Your 7-question limit will reset in{" "}
                <span className="font-semibold tabular-nums">
                  {formatCountdown(msUntilReset)}
                </span>
                {quota.resetAt
                  ? ` (around ${new Date(quota.resetAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })})`
                  : " (5-hour cooldown)"}
                .
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Suggestion Chips + Input Bar */}
      <div className="p-3 md:p-4 border-t border-[#2D6A4F]/15 bg-white space-y-3">
        <div className="flex items-center sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
          {[
            t("chat.chip1"),
            t("chat.chip2"),
            t("chat.chip3"),
            t("chat.chip4"),
          ].map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => void handleSend(chip)}
              disabled={isLoading || isQuotaExhausted}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/20 text-xs font-medium text-[#2D6A4F] hover:bg-[#EAF4EE] disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors"
            >
              {chip}
            </button>
          ))}
        </div>

        <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
          <label htmlFor="ai-chat-input" className="sr-only">
            Ask about crops, schemes, or storage
          </label>
          <input
            id="ai-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isQuotaExhausted}
            placeholder={
              isQuotaExhausted
                ? "Daily 7-question limit reached — resets after 5 hours"
                : isListening
                ? `Listening (${currentLanguage.nativeName})...`
                : t("chat.placeholder")
            }
            className="flex-1 h-12 px-4 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm md:text-base disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]/30"
          />
          <button
            type="button"
            onClick={toggleVoiceInput}
            disabled={isLoading || isQuotaExhausted}
            aria-pressed={isListening}
            aria-label={isListening ? "Stop voice input" : `Speak in ${currentLanguage.englishName}`}
            title={isListening ? "Stop listening" : `Speak in ${currentLanguage.nativeName}`}
            className={`min-h-[48px] min-w-[48px] px-3 rounded-xl border font-semibold flex items-center justify-center disabled:opacity-50 transition-colors ${
              isListening
                ? "bg-red-600 border-red-600 text-white animate-pulse"
                : "bg-[#EAF4EE] border-[#2D6A4F]/20 text-[#2D6A4F] hover:bg-[#DCEEE3]"
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button
            type="submit"
            disabled={isLoading || isQuotaExhausted}
            aria-label={isLoading ? "Loading..." : t("chat.send")}
            className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-[#2D6A4F] hover:bg-[#1E4D38] disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="hidden sm:inline text-sm">Loading...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline text-sm">{t("chat.send")}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
