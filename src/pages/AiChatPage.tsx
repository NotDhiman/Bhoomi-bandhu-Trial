import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Brain,
  Mic,
  MicOff,
  Send,
  Sprout,
  Square,
  Trash2,
  Volume2,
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

const SUGGESTION_CHIPS = [
  "Black cotton soil crops",
  "PM-KISAN eligibility",
  "PMFBY crop insurance",
  "Wheat storage tips",
];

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
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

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
  }, [messages, sending]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setError("");
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setSending(true);

    const modelMsgId = `m-${Date.now()}`;
    let streamedReply = "";

    if (!user) {
      setError("Please sign in to your BhoomiBandhu account to chat with AI.");
      setMessages(messages);
      setSending(false);
      return;
    }

    try {
      const conversation = normalizeChatHistory(nextHistory).slice(-6);
      const latestMessage = conversation.pop();
      if (!latestMessage || latestMessage.role !== "user") {
        throw new Error("Please enter a message before sending.");
      }

      const authHeaders = await getAuthHeaders(true);
      const payloadBody = JSON.stringify({
        message: latestMessage.text,
        history: conversation.map(({ role, text }) => ({ role, text })),
        mode,
        language: currentLanguage.englishName,
      });

      const res = await fetch("/api/chat/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: payloadBody,
      });

      const contentType = res.headers.get("content-type") || "";
      if (!res.ok || !contentType.includes("text/event-stream") || !res.body) {
        let errText = "Could not get a response from BhoomiBandhu AI.";
        try {
          const errJson = (await res.json()) as { error?: string; reply?: string };
          if (res.ok && errJson.reply) {
            streamedReply = errJson.reply;
          } else if (errJson.error) {
            errText = errJson.error;
          }
        } catch {
          // ignore JSON parse failure
        }
        if (!streamedReply) {
          throw new Error(errText);
        }
      } else {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        setMessages([
          ...nextHistory,
          { id: modelMsgId, role: "model", text: "", mode },
        ]);

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() || "";

          for (const evt of events) {
            const line = evt
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!line) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr) continue;
            const parsed = JSON.parse(jsonStr) as {
              chunk?: string;
              error?: string;
              done?: boolean;
            };
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.chunk) {
              streamedReply += parsed.chunk;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === modelMsgId ? { ...m, text: streamedReply } : m
                )
              );
            }
          }
        }
      }

      if (!streamedReply.trim()) {
        throw new Error("Could not get a response from BhoomiBandhu AI.");
      }

      const finalMessages: ChatMessage[] = [
        ...nextHistory,
        { id: modelMsgId, role: "model", text: streamedReply, mode },
      ];
      setMessages(finalMessages);

      // Persist snapshot for signed-in Firebase users
      if (user && !user.isDemoSession) {
        try {
          const compactMessages = finalMessages
            .filter((m) => m.id !== "welcome")
            .slice(-20)
            .map((m) => ({ role: m.role, text: m.text.slice(0, 1500) }));
          await addDoc(collection(db, "chat_sessions"), {
            userId: user.uid,
            title: trimmed.slice(0, 80),
            mode,
            messages: compactMessages,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // non-blocking save
        }
      }
    } catch (err) {
      setMessages(messages);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to BhoomiBandhu AI."
      );
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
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

        <div className="flex items-center gap-2">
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
            onClick={clearChat}
            aria-label="Clear conversation"
            className="min-h-[36px] min-w-[36px] rounded-xl border border-[#2D6A4F]/20 text-[#4A5A4F] hover:text-[#1B2A20] hover:bg-[#F2EFE6] flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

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

        {sending && (
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center shrink-0">
              <Sprout className="w-4 h-4" />
            </div>
            <div className="bg-white border border-[#2D6A4F]/15 rounded-2xl px-4 py-3 text-sm text-[#4A5A4F]">
              {mode === "deep"
                ? "Thinking carefully through your question..."
                : "Preparing a clear answer..."}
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
      </div>

      {/* Suggestion Chips + Input Bar */}
      <div className="p-3 md:p-4 border-t border-[#2D6A4F]/15 bg-white space-y-3">
        <div className="flex items-center sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
          {SUGGESTION_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => sendMessage(chip)}
              disabled={sending}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/20 text-xs font-medium text-[#2D6A4F] hover:bg-[#EAF4EE] whitespace-nowrap shrink-0 transition-colors"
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
            placeholder={
              isListening
                ? `Listening (${currentLanguage.nativeName})...`
                : t("chat.placeholder")
            }
            className="flex-1 h-12 px-4 rounded-xl bg-[#FAF8F3] border border-[#2D6A4F]/25 text-sm md:text-base focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]/30"
          />
          <button
            type="button"
            onClick={toggleVoiceInput}
            disabled={sending}
            aria-pressed={isListening}
            aria-label={isListening ? "Stop voice input" : `Speak in ${currentLanguage.englishName}`}
            title={isListening ? "Stop listening" : `Speak in ${currentLanguage.nativeName}`}
            className={`min-h-[48px] min-w-[48px] px-3 rounded-xl border font-semibold flex items-center justify-center transition-colors ${
              isListening
                ? "bg-red-600 border-red-600 text-white animate-pulse"
                : "bg-[#EAF4EE] border-[#2D6A4F]/20 text-[#2D6A4F] hover:bg-[#DCEEE3]"
            }`}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label={t("chat.send")}
            className="min-h-[48px] min-w-[48px] px-4 rounded-xl bg-[#2D6A4F] hover:bg-[#1E4D38] disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline text-sm">{t("chat.send")}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
