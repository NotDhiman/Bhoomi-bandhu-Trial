import crypto from "crypto";
import { isIP } from "node:net";

export interface ServerSessionPayload {
  uid: string;
  email: string;
  role: string;
  exp: number;
}

export interface ServerAuthUser {
  uid: string;
  email: string;
  role?: string;
  source: "firebase" | "session";
}

function toBase64Url(input: string): string {
  return Buffer.from(input, "utf-8").toString("base64url");
}

function fromBase64Url(input: string): string {
  return Buffer.from(input, "base64url").toString("utf-8");
}

export function signServerSessionToken(
  payload: Omit<ServerSessionPayload, "exp">,
  secret: string,
  ttlMs = 12 * 60 * 60 * 1000
): string {
  const fullPayload: ServerSessionPayload = {
    uid: payload.uid,
    email: payload.email.trim().toLowerCase(),
    role: payload.role,
    exp: Date.now() + ttlMs,
  };
  const encodedPayload = toBase64Url(JSON.stringify(fullPayload));
  const sig = crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${sig}`;
}

export function verifyServerSessionToken(
  token: string | undefined,
  secret: string
): ServerSessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, sig] = parts;
  if (!encodedPayload || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf-8");
  const expectedBuf = Buffer.from(expectedSig, "utf-8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      fromBase64Url(encodedPayload)
    ) as ServerSessionPayload;
    if (
      !parsed ||
      typeof parsed.uid !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.role !== "string" ||
      typeof parsed.exp !== "number" ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader || typeof authHeader !== "string") return null;
  const trimmed = authHeader.trim();
  if (!trimmed.toLowerCase().startsWith("bearer ")) return null;
  const token = trimmed.slice(7).trim();
  return token.length > 0 ? token : null;
}

export function isFirebaseIdTokenCandidate(token: string | null | undefined): boolean {
  return typeof token === "string" &&
    /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token);
}

export async function verifyFirebaseIdToken(
  idToken: string,
  apiKey: string,
  fetchFn: typeof fetch = fetch
): Promise<{ ok: boolean; uid?: string; email?: string; error?: string }> {
  if (!idToken || !apiKey) {
    return { ok: false, error: "Missing token or API key." };
  }
  try {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
      apiKey
    )}`;
    const resp = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!resp.ok) {
      return { ok: false, error: "Invalid or expired Firebase ID token." };
    }
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.localId) {
      return { ok: false, error: "User not found in Firebase lookup." };
    }
    return { ok: true, uid: user.localId, email: user.email || "" };
  } catch {
    return { ok: false, error: "Firebase token verification failed." };
  }
}

export async function verifyAuthToken(
  authHeader: string | undefined,
  options: {
    sessionSecret?: string;
    firebaseApiKey?: string;
    fetchFn?: typeof fetch;
  }
): Promise<{
  ok: boolean;
  uid?: string;
  email?: string;
  role?: string;
  source?: "firebase" | "session";
  error?: string;
}> {
  const token = extractBearerToken(authHeader);
  if (!token) {
    return {
      ok: false,
      error: "Authentication required. Bearer token missing or malformed.",
    };
  }

  // 1. Try server session token (HMAC)
  if (options.sessionSecret) {
    const session = verifyServerSessionToken(token, options.sessionSecret);
    if (session) {
      return {
        ok: true,
        uid: session.uid,
        email: session.email,
        role: session.role,
        source: "session",
      };
    }
  }

  // 2. Try Firebase Auth ID token (must be a 3-segment JWT before hitting external lookup)
  if (options.firebaseApiKey && isFirebaseIdTokenCandidate(token)) {
    const fbResult = await verifyFirebaseIdToken(
      token,
      options.firebaseApiKey,
      options.fetchFn
    );
    if (fbResult.ok && fbResult.uid) {
      return {
        ok: true,
        uid: fbResult.uid,
        email: fbResult.email,
        source: "firebase",
      };
    }
  }

  return {
    ok: false,
    error: "Invalid or expired authentication token. Please sign in again.",
  };
}

export interface ClientIpRequest {
  ip?: string;
  socket?: { remoteAddress?: string };
  cfConnectingIp?: string;
}

export function resolveClientIp(
  req: ClientIpRequest,
  useCloudflareClientIp = false
): string {
  if (useCloudflareClientIp) {
    const cloudflareIp = req.cfConnectingIp?.trim() || "";
    if (cloudflareIp && isIP(cloudflareIp)) return cloudflareIp;

    // Fail closed to the proxy socket address rather than trusting a caller-supplied X-Forwarded-For value.
    return req.socket?.remoteAddress || "unknown";
  }

  return req.ip || req.socket?.remoteAddress || "unknown";
}

export function resolveRateLimitKey(
  req: ClientIpRequest & {
  user?: { uid?: string };
  },
  useCloudflareClientIp = false
): string {
  if (req.user?.uid && typeof req.user.uid === "string" && req.user.uid.trim()) {
    return `user:${req.user.uid.trim()}`;
  }
  const ip = resolveClientIp(req, useCloudflareClientIp);
  return `ip:${ip}`;
}

export interface ValidatedChatMessage {
  role: "user" | "model";
  text: string;
}

export interface ValidatedChatPayload {
  messages: ValidatedChatMessage[];
  mode: "fast" | "balanced" | "deep";
  language: string;
}

export function validateChatPayload(body: unknown): {
  valid: boolean;
  error?: string;
  data?: ValidatedChatPayload;
} {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Request body must be a JSON object." };
  }
  const raw = body as {
    messages?: unknown;
    history?: unknown;
    message?: unknown;
    mode?: unknown;
    language?: unknown;
    sessionId?: unknown;
  };

  const historyInput = Array.isArray(raw.history) ? raw.history : raw.messages;
  if (!Array.isArray(historyInput)) {
    return { valid: false, error: "'history' field must be an array." };
  }
  const hasSeparateMessage = raw.message !== undefined;
  if (hasSeparateMessage && typeof raw.message !== "string") {
    return { valid: false, error: "'message' field must be a string." };
  }
  if (historyInput.length > 30) {
    return { valid: false, error: "Messages history exceeds maximum allowed limit (30)." };
  }

  const validatedMessages: ValidatedChatMessage[] = [];
  for (let i = 0; i < historyInput.length; i++) {
    const item = historyInput[i];
    if (!item || typeof item !== "object") {
      return { valid: false, error: `Message at index ${i} is not a valid object.` };
    }
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    if (role !== "user" && role !== "model") {
      return { valid: false, error: `Message at index ${i} has invalid role (must be 'user' or 'model').` };
    }
    if (typeof text !== "string") {
      return { valid: false, error: `Message at index ${i} text must be a string.` };
    }
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      return { valid: false, error: `Message at index ${i} text cannot be empty.` };
    }
    if (trimmed.length > 4000) {
      return { valid: false, error: `Message at index ${i} exceeds maximum length of 4000 characters.` };
    }
    validatedMessages.push({ role, text: trimmed });
  }

  if (hasSeparateMessage) {
    const latestText = (raw.message as string).trim();
    if (!latestText) {
      return { valid: false, error: "'message' field cannot be empty." };
    }
    if (latestText.length > 4000) {
      return { valid: false, error: "'message' field exceeds maximum length of 4000 characters." };
    }
    validatedMessages.push({ role: "user", text: latestText });
  }

  while (validatedMessages.length > 0 && validatedMessages[0].role === "model") {
    validatedMessages.shift();
  }

  const normalizedMessages: ValidatedChatMessage[] = [];
  for (const current of validatedMessages) {
    const previous = normalizedMessages[normalizedMessages.length - 1];
    if (previous?.role === current.role) {
      previous.text = `${previous.text}\n\n${current.text}`.slice(-4000);
    } else {
      normalizedMessages.push({ ...current });
    }
  }

  if (normalizedMessages.length === 0) {
    return { valid: false, error: "Messages array cannot be empty." };
  }
  if (normalizedMessages.length > 30) {
    return { valid: false, error: "Messages history exceeds maximum allowed limit (30)." };
  }

  const last = normalizedMessages[normalizedMessages.length - 1];
  if (last.role !== "user") {
    return { valid: false, error: "The latest message in the conversation must be from 'user'." };
  }

  const rawMode = raw.mode;
  const normalizedMode = typeof rawMode === "string" ? rawMode.trim().toLowerCase() : "";
  const mode: "fast" | "balanced" | "deep" =
    normalizedMode === "fast"
      ? "fast"
      : normalizedMode === "balanced"
      ? "balanced"
      : normalizedMode === "deep" ||
        normalizedMode === "deep thinking" ||
        normalizedMode === "deep-thinking" ||
        normalizedMode === "deep_thinking"
      ? "deep"
      : "balanced";

  const rawLang = typeof raw.language === "string" ? raw.language.trim() : "";
  const cleanedLanguage = rawLang
    .slice(0, 40)
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();
  const languageNamesByCode: Record<string, string> = {
    en: "English",
    hi: "Hindi",
    gu: "Gujarati",
    mr: "Marathi",
    ur: "Urdu",
    pa: "Punjabi",
    bn: "Bengali",
    ta: "Tamil",
    kn: "Kannada",
    ml: "Malayalam",
    te: "Telugu",
  };
  const languageCode = cleanedLanguage.toLowerCase().split(/[-_]/, 1)[0] || "";
  const language = cleanedLanguage
    ? Object.prototype.hasOwnProperty.call(languageNamesByCode, languageCode)
      ? languageNamesByCode[languageCode]
      : cleanedLanguage
    : "English";

  return {
    valid: true,
    data: {
      messages: normalizedMessages,
      mode,
      language: language || "English",
    },
  };
}

export function validateWeatherLocation(location: unknown): {
  valid: boolean;
  error?: string;
  cleanLocation?: string;
} {
  if (typeof location !== "string") {
    return { valid: false, error: "Location must be a string." };
  }
  const trimmed = location.trim();
  if (trimmed.length < 2) {
    return {
      valid: false,
      error: "Please enter a location with at least 2 characters.",
    };
  }
  if (trimmed.length > 80) {
    return {
      valid: false,
      error: "Location is too long (maximum 80 characters).",
    };
  }
  if (/[<>{}[\]\\^~`$!*@=;:"?]/.test(trimmed)) {
    return {
      valid: false,
      error: "Location contains invalid or disallowed characters.",
    };
  }

  return { valid: true, cleanLocation: trimmed };
}

export function isAllowedOrigin(
  origin: string | undefined,
  allowedOrigins: string[],
  isProd: boolean
): boolean {
  if (!origin) return true; // Same-origin or non-browser request
  const trimmed = origin.trim().toLowerCase();
  const allowed = allowedOrigins.map((o) => o.trim().toLowerCase()).filter(Boolean);

  if (allowed.includes(trimmed)) return true;

  if (!isProd) {
    try {
      const parsed = new URL(trimmed);
      const isLocal =
        parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
      if ((parsed.protocol === "http:" || parsed.protocol === "https:") && isLocal) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

export function formatSafeErrorMessage(
  error: unknown,
  fallbackMessage = "An unexpected error occurred. Please try again later."
): { status: number; message: string } {
  const rawMsg =
    error instanceof Error
      ? error.message
      : typeof error === "string"
      ? error
      : "";
  const upper = rawMsg.toUpperCase();
  const numericStatus =
    typeof (error as { status?: unknown })?.status === "number"
      ? (error as { status: number }).status
      : undefined;

  if (
    upper.includes("FAILED_PRECONDITION") &&
    upper.includes("USER LOCATION IS NOT SUPPORTED")
  ) {
    return {
      status: 503,
      message:
        "Gemini is rejecting requests from this server's current network location. The service needs a supported outbound region.",
    };
  }

  if (
    numericStatus === 403 ||
    upper.includes("API_KEY_INVALID") ||
    upper.includes("PERMISSION_DENIED")
  ) {
    return {
      status: 403,
      message: "AI service key rejected or unauthorized. Please verify configuration.",
    };
  }

  if (
    numericStatus === 429 ||
    upper.includes("RESOURCE_EXHAUSTED") ||
    upper.includes("QUOTA")
  ) {
    return {
      status: 429,
      message: "AI quota temporarily reached. Please wait a moment or try Fast mode.",
    };
  }

  if (numericStatus === 404 || upper.includes("NOT_FOUND")) {
    return {
      status: 502,
      message: "The requested AI model is currently unavailable. Please try again shortly.",
    };
  }

  if (numericStatus === 400 || upper.includes("INVALID_ARGUMENT")) {
    return {
      status: 400,
      message: "Invalid AI request parameters.",
    };
  }

  return {
    status:
      numericStatus && numericStatus >= 400 && numericStatus < 600
        ? numericStatus
        : 500,
    message: fallbackMessage,
  };
}

export function sanitizePortalUrl(
  rawUrl: unknown,
  fallbackUrl = "https://bhoomibandhu.in"
): string {
  if (typeof rawUrl !== "string") return fallbackUrl;
  const trimmed = rawUrl.trim().slice(0, 200);
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === "https:";
    const isLocalHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
    if (!isHttps && !isLocalHttp) return fallbackUrl;
    return parsed.origin;
  } catch {
    return fallbackUrl;
  }
}

export function stripEmailHeaderInjection(value: string): string {
  return value.replace(/[\r\n\0]+/g, " ").trim();
}

export function stripHtmlAngleBrackets(value: string, maxLen: number): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLen);
}

export function isSelfRegistrableRole(
  role: unknown
): role is "farmer" | "warehouse_owner" {
  return role === "farmer" || role === "warehouse_owner";
}

export function sanitizeProfileUpdateBody(body: unknown): {
  name?: string;
  phone?: string;
  state?: string;
  district?: string;
  landSizeAcres?: number;
  primaryCrops?: string[];
  notificationsEnabled?: boolean;
} {
  if (!body || typeof body !== "object") return {};
  const raw = body as Record<string, unknown>;
  const out: {
    name?: string;
    phone?: string;
    state?: string;
    district?: string;
    landSizeAcres?: number;
    primaryCrops?: string[];
    notificationsEnabled?: boolean;
  } = {};

  if (typeof raw.name === "string") {
    const cleanName = stripHtmlAngleBrackets(raw.name, 100);
    if (cleanName) out.name = cleanName;
  }
  if (typeof raw.phone === "string") {
    out.phone = stripHtmlAngleBrackets(raw.phone, 24);
  }
  if (typeof raw.state === "string") {
    out.state = stripHtmlAngleBrackets(raw.state, 80);
  }
  if (typeof raw.district === "string") {
    out.district = stripHtmlAngleBrackets(raw.district, 80);
  }
  if (typeof raw.landSizeAcres === "number" && Number.isFinite(raw.landSizeAcres)) {
    out.landSizeAcres = Math.max(0, Math.min(100000, raw.landSizeAcres));
  }
  if (Array.isArray(raw.primaryCrops)) {
    out.primaryCrops = raw.primaryCrops
      .filter((c): c is string => typeof c === "string")
      .map((c) => stripHtmlAngleBrackets(c, 40))
      .filter(Boolean)
      .slice(0, 10);
  }
  if (typeof raw.notificationsEnabled === "boolean") {
    out.notificationsEnabled = raw.notificationsEnabled;
  }
  return out;
}

export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly hits = new Map<string, number[]>();

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string, nowMs = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterSec: number;
  } {
    const cutoff = nowMs - this.windowMs;
    const prev = this.hits.get(key) || [];
    const recent = prev.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? nowMs;
      const retryAfterSec = Math.max(
        1,
        Math.ceil((oldest + this.windowMs - nowMs) / 1000)
      );
      this.hits.set(key, recent);
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    recent.push(nowMs);
    this.hits.set(key, recent);

    if (this.hits.size > 5000) {
      for (const [k, stamps] of this.hits.entries()) {
        if (stamps.every((ts) => ts <= cutoff)) {
          this.hits.delete(k);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSec: 0,
    };
  }
}
