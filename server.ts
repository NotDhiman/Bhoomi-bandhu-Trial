import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import fs from "fs";
import crypto from "crypto";
import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentResponse,
} from "@google/genai";
import {
  estimateMonthlyRainfallMm,
  inferRegionalSoilDefaults,
  recommendCrops,
  type SoilTypeOption,
} from "./src/utils/cropAdvisor.ts";
import {
  buildNoReplyAccessEmail,
  validateEmployeeProvisionInput,
} from "./src/utils/employeeAccess.ts";
import {
  SlidingWindowRateLimiter,
  extractBearerToken,
  formatSafeErrorMessage,
  isFirebaseIdTokenCandidate,
  isAllowedOrigin,
  isSelfRegistrableRole,
  resolveClientIp,
  resolveRateLimitKey,
  sanitizePortalUrl,
  sanitizeProfileUpdateBody,
  signServerSessionToken,
  stripEmailHeaderInjection,
  stripHtmlAngleBrackets,
  validateChatPayload,
  validateWeatherLocation,
  verifyAuthToken,
  verifyFirebaseIdToken,
  verifyServerSessionToken,
  type ServerAuthUser,
} from "./src/utils/serverSecurity.ts";
import {
  createDbUser,
  checkSharedAuthRateLimit,
  deleteChatSession,
  findUserByEmail,
  getChatQuotaStatus,
  getChatSessionWithMessages,
  hashPassword,
  initDatabase,
  listChatSessions,
  recordAuditLog,
  recordChatQuotaUsage,
  saveChatTurn,
  toPublicDbAccount,
  updateDbUserPassword,
  updateDbUserProfileByAuth,
  upsertGoogleDbUser,
  verifyPassword,
} from "./src/utils/db.ts";
import {
  filterGovWarehouseRecords,
  normalizeOgdWarehouseRecords,
} from "./src/utils/govWarehouseDirectory.ts";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 8080;
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

function signPasswordResetToken(email: string, expiresAt: number, passwordHash: string) {
  const payload = Buffer.from(
    JSON.stringify({ email, expiresAt }),
    "utf8"
  ).toString("base64url");
  const signature = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(`${payload}:${passwordHash}`)
    .digest("hex");
  return `${payload}.${signature}`;
}

function verifyPasswordResetToken(
  token: string,
  passwordHash: string
): { email: string; expiresAt: number } | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra || !/^[a-f0-9]{64}$/i.test(signature)) {
    return null;
  }

  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(`${payload}:${passwordHash}`)
    .digest();
  const provided = Buffer.from(signature, "hex");
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email?: unknown;
      expiresAt?: unknown;
    };
    if (
      typeof decoded.email !== "string" ||
      typeof decoded.expiresAt !== "number" ||
      !Number.isSafeInteger(decoded.expiresAt) ||
      decoded.expiresAt <= Date.now()
    ) {
      return null;
    }
    return { email: decoded.email, expiresAt: decoded.expiresAt };
  } catch {
    return null;
  }
}

function describeWeatherCode(code: number): string {
  if (code === 0) return "Clear sky";
  if (code <= 3) return "Partly cloudy";
  if (code === 45 || code === 48) return "Foggy / Mist";
  if (code >= 51 && code <= 67) return "Rain / Drizzle";
  if (code >= 71 && code <= 77) return "Cold / Frost conditions";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code >= 95) return "Thunderstorm";
  return "Seasonal conditions";
}

const SYSTEM_INSTRUCTION = `You are BhoomiBandhu, a warm, practical assistant for Indian farmers.
- Naturally understand and reply in Hinglish (Hindi written in English/Latin script), Hindi, or English matching the farmer's style, without asking them to simplify their words.
- Answer ANY agriculture, crop, sowing season, soil, weather, pest/disease, mandi/storage, livestock, or farmer welfare/scheme question clearly.
- Briefly and politely decline non-farming topics (coding, entertainment, general trivia) in 1 sentence to save tokens.
- Never invent scheme amounts, dates, or URLs; advise verifying at official portals, CSC, or KVK.
- Never diagnose medically; for distress, share Tele-MANAS (14416) and Kisan Call Centre (1800-180-1551).
- Crop advice is suggestive, not guaranteed. Keep answers clear, structured, and practical.`;

interface IncomingMessage {
  role: "user" | "model";
  text: string;
}

type ChatMode = "balanced" | "fast" | "deep";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const ADMIN_BOOTSTRAP_EMAIL = "pranav25dhiman1107@gmail.com";

function readFirebaseApiKey(): string | null {
  if (process.env.FIREBASE_API_KEY?.trim()) {
    return process.env.FIREBASE_API_KEY.trim();
  }
  const candidates = [
    path.resolve(__dirname, "firebase-applet-config.json"),
    path.resolve(process.cwd(), "firebase-applet-config.json"),
  ];
  for (const filePath of candidates) {
    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      const parsed = JSON.parse(raw) as { apiKey?: string };
      if (parsed.apiKey) return parsed.apiKey;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

async function verifyAdminBearerToken(
  authHeader: string | undefined
): Promise<{ ok: boolean; email?: string }> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { ok: false };
  }
  const idToken = authHeader.slice(7).trim();
  const apiKey = readFirebaseApiKey();
  if (!idToken || !apiKey) return { ok: false };

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return { ok: false };
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const account = data.users?.[0];
    if (
      account?.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL &&
      account?.emailVerified === true
    ) {
      return { ok: true, email: account.email };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

async function startServer() {
  await initDatabase().catch((err) => {
    console.error("[db] Startup initialization error:", err);
  });
  const app = express();
  const isProd = process.env.NODE_ENV === "production";

  // Do not trust caller-controlled X-Forwarded-* headers in Express.
  app.set("trust proxy", false);

  function requestClientIp(req: express.Request): string {
    return resolveClientIp(
      {
        ip: req.ip,
        socket: req.socket,
        cfConnectingIp: req.get("cf-connecting-ip"),
      },
      isProd
    );
  }
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(self), geolocation=(self)"
    );
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    res.setHeader(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "script-src 'self' 'sha256-8EbvFpStrMja1MLZZ4HGyriDTQW7iSJp5TRHlLynfXg=' https://apis.google.com https://www.gstatic.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: blob: https:",
        "connect-src 'self' ws: wss: https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://api.open-meteo.com https://geocoding-api.open-meteo.com",
        "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
      ].join("; ")
    );
    if (isProd) {
      res.setHeader(
        "Strict-Transport-Security",
        "max-age=31536000; includeSubDomains"
      );
    }
    next();
  });

  const rawAllowedOrigins = [
    process.env.APP_URL,
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",") : []),
    "https://bhoomibandhu.in",
    "https://www.bhoomibandhu.in",
  ].filter(Boolean) as string[];
  const allowedOrigins = Array.from(
    new Set(rawAllowedOrigins.map((o) => o.trim()).filter(Boolean))
  );

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const allowed = isAllowedOrigin(origin, allowedOrigins, isProd);

    if (origin) {
      if (allowed) {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader(
          "Access-Control-Allow-Methods",
          "GET, POST, PUT, DELETE, OPTIONS"
        );
        res.setHeader(
          "Access-Control-Allow-Headers",
          "Content-Type, Authorization, X-Requested-With"
        );
        res.setHeader("Access-Control-Max-Age", "86400");
      } else if (req.method === "OPTIONS") {
        res.status(403).json({ error: "CORS origin not allowed." });
        return;
      }
    }

    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.json({ limit: "64kb" }));

  const AUTH_RATE_LIMIT_MAX = 25;
  const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
  const authRateLimiter = new SlidingWindowRateLimiter(
    AUTH_RATE_LIMIT_MAX,
    AUTH_RATE_LIMIT_WINDOW_MS
  );
  const aiRateLimiter = new SlidingWindowRateLimiter(30, 60 * 1000);
  const dailyAiRateLimiter = new SlidingWindowRateLimiter(20, 24 * 60 * 60 * 1000);
  const apiRateLimiter = new SlidingWindowRateLimiter(60, 60 * 1000);
  const firebaseTokenLookupRateLimiter = new SlidingWindowRateLimiter(300, 60 * 1000);

  function rateLimit(
    limiter: SlidingWindowRateLimiter,
    errorMessage: string
  ): express.RequestHandler {
    return async (req, res, next) => {
      const clientKey = resolveRateLimitKey(
        {
          ip: req.ip,
          socket: req.socket,
          cfConnectingIp: req.get("cf-connecting-ip"),
          user: (req as express.Request & { user?: { uid?: string } }).user,
        },
        isProd
      );
      const result = limiter.check(clientKey);
      if (!result.allowed) {
        res.setHeader("Retry-After", String(result.retryAfterSec));
        res.status(429).json({ error: errorMessage });
        return;
      }

      if (isProd && limiter === authRateLimiter) {
        try {
          const sharedResult = await checkSharedAuthRateLimit(
            clientKey,
            AUTH_RATE_LIMIT_MAX,
            AUTH_RATE_LIMIT_WINDOW_MS
          );
          if (!sharedResult.allowed) {
            res.setHeader("Retry-After", String(sharedResult.retryAfterSec));
            res.status(429).json({ error: errorMessage });
            return;
          }
        } catch (error) {
          console.error("[security] Shared authentication rate limit unavailable:", error);
          res.status(503).json({
            error: "Authentication is temporarily unavailable. Please try again shortly.",
          });
          return;
        }
      }

      next();
    };
  }

  const limitAuth = rateLimit(
    authRateLimiter,
    "Too many authentication attempts. Please wait a few minutes and try again."
  );
  const limitAi = rateLimit(
    aiRateLimiter,
    "AI request limit reached. Please wait a moment before sending more messages."
  );
  const limitDailyAi = rateLimit(
    dailyAiRateLimiter,
    "Daily AI limit reached (20 requests per day). Please try again tomorrow."
  );
  const limitApi = rateLimit(
    apiRateLimiter,
    "Too many requests right now. Please slow down and try again shortly."
  );

  interface AuthenticatedRequest extends express.Request {
    user?: ServerAuthUser;
  }

  const requireAuth: express.RequestHandler = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    const bearerToken = extractBearerToken(authHeader);
    if (isFirebaseIdTokenCandidate(bearerToken)) {
      const clientKey = `firebase-token-lookup:${requestClientIp(req)}`;
      const localResult = firebaseTokenLookupRateLimiter.check(clientKey);
      if (!localResult.allowed) {
        res.setHeader("Retry-After", String(localResult.retryAfterSec));
        res.status(429).json({ error: "Too many authentication checks. Please retry shortly." });
        return;
      }

      if (isProd) {
        try {
          const sharedResult = await checkSharedAuthRateLimit(clientKey, 300, 60 * 1000);
          if (!sharedResult.allowed) {
            res.setHeader("Retry-After", String(sharedResult.retryAfterSec));
            res.status(429).json({ error: "Too many authentication checks. Please retry shortly." });
            return;
          }
        } catch (error) {
          console.error("[security] Firebase token verification rate limit unavailable:", error);
          res.status(503).json({
            error: "Authentication is temporarily unavailable. Please try again shortly.",
          });
          return;
        }
      }
    }

    const apiKey = readFirebaseApiKey();
    const result = await verifyAuthToken(authHeader, {
      sessionSecret: SESSION_SECRET,
      firebaseApiKey: apiKey || undefined,
    });

    if (!result.ok || !result.uid) {
      res.status(401).json({
        error:
          result.error ||
          "Authentication required. Please sign in to access BhoomiBandhu AI and protected services.",
      });
      return;
    }

    (req as AuthenticatedRequest).user = {
      uid: result.uid,
      email: result.email || "",
      role: result.role,
      source: result.source || "firebase",
    };
    next();
  };

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, service: "bhoomibandhu-api" });
  });

  app.post("/api/auth/register", limitAuth, async (req, res) => {
    try {
      const body = req.body as {
        name?: unknown;
        email?: unknown;
        password?: unknown;
        role?: unknown;
        state?: unknown;
        district?: unknown;
        specialization?: unknown;
        qualification?: unknown;
        department?: unknown;
        mustChangePassword?: unknown;
      };

      const name =
        typeof body?.name === "string"
          ? stripHtmlAngleBrackets(body.name, 100)
          : "";
      const email =
        typeof body?.email === "string"
          ? body.email.trim().toLowerCase().slice(0, 160)
          : "";
      const password = typeof body?.password === "string" ? body.password : "";
      const rawRole =
        typeof body?.role === "string" ? body.role.trim().toLowerCase() : "farmer";

      let role: "farmer" | "warehouse_owner" | "support_staff" = "farmer";
      if (rawRole === "support_staff") {
        const adminCheck = await verifyAdminBearerToken(
          req.headers.authorization
        );
        if (!adminCheck.ok) {
          await recordAuditLog({
            email,
            eventType: "role_rejected",
            ipAddress: requestClientIp(req),
            details: `Rejected self-registration for role: ${rawRole}`,
          });
          res.status(403).json({
            error:
              "Self-registration is not allowed for support roles. Administrator authorization is required.",
          });
          return;
        }
        role = "support_staff";
      } else if (
        rawRole === "admin" ||
        rawRole === "support" ||
        rawRole === "psychiatrist"
      ) {
        await recordAuditLog({
          email,
          eventType: "role_rejected",
          ipAddress: requestClientIp(req),
          details: `Rejected self-registration for role: ${rawRole}`,
        });
        res.status(403).json({
          error:
            "Self-registration is only permitted for Farmer and Warehouse Owner accounts.",
        });
        return;
      } else if (isSelfRegistrableRole(rawRole)) {
        role = rawRole;
      } else {
        res.status(403).json({
          error:
            "Self-registration is only permitted for Farmer and Warehouse Owner accounts.",
        });
        return;
      }

      if (!name || !email.includes("@") || password.length < 6 || password.length > 128) {
        res.status(400).json({
          error: "Valid name, email, and a password between 6 and 128 characters are required.",
        });
        return;
      }

      if (email === ADMIN_BOOTSTRAP_EMAIL) {
        res.status(403).json({
          error:
            "This administrator email is reserved. Please sign in with Google.",
        });
        return;
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        res.status(409).json({
          error: "An account with this email already exists. Please log in instead.",
        });
        return;
      }

      const passwordHash = await hashPassword(password);
      const state =
        typeof body?.state === "string"
          ? stripHtmlAngleBrackets(body.state, 80)
          : "";
      const district =
        typeof body?.district === "string"
          ? stripHtmlAngleBrackets(body.district, 80)
          : "";
      const location = [district, state].filter(Boolean).join(", ") || null;

      const dbRow = await createDbUser({
        email,
        passwordHash,
        name,
        role,
        state: state || null,
        district: district || null,
        location,
        landSize: role === "farmer" ? "2.5" : "0",
        crops: role === "farmer" ? "Wheat" : "",
        phone: "",
      });

      const account = {
        ...toPublicDbAccount(dbRow),
        department:
          typeof body?.department === "string" && body.department.trim()
            ? body.department.trim().slice(0, 80)
            : undefined,
        mustChangePassword: Boolean(body?.mustChangePassword),
      };

      const sessionToken = signServerSessionToken(
        { uid: account.id, email: dbRow.email, role: account.role },
        SESSION_SECRET
      );

      await recordAuditLog({
        userId: dbRow.id,
        email: dbRow.email,
        eventType: "register",
        ipAddress: requestClientIp(req),
        details: `Registered role=${role}`,
      });

      res.status(201).json({
        ok: true,
        account,
        sessionToken,
      });
    } catch (error) {
      console.error("Register error:", error);
      const pgCode = (error as { code?: string })?.code;
      if (pgCode === "23505") {
        res.status(409).json({
          error: "An account with this email already exists. Please log in instead.",
        });
        return;
      }
      if (
        error instanceof Error &&
        error.message.includes("Database connection is not configured")
      ) {
        res.status(503).json({
          error: "Database connection is not configured on the server.",
        });
        return;
      }
      res.status(500).json({
        error: "Registration failed due to a temporary database issue. Please try again.",
      });
    }
  });

  app.post("/api/auth/login", limitAuth, async (req, res) => {
    try {
      const body = req.body as { email?: unknown; password?: unknown };
      const email =
        typeof body?.email === "string"
          ? body.email.trim().toLowerCase().slice(0, 160)
          : "";
      const password = typeof body?.password === "string" ? body.password : "";

      if (!email || !password || password.length > 128) {
        res.status(400).json({ error: "Email and password are required." });
        return;
      }

      const found = await findUserByEmail(email);
      if (!found || found.password_hash === "GOOGLE_OAUTH_USER") {
        await recordAuditLog({
          userId: found?.id ?? null,
          email,
          eventType: "login_failed",
          ipAddress: requestClientIp(req),
          details: found ? "Google-only account password attempt" : "Unknown email",
        });
        res.status(401).json({
          error: "Invalid email or password. Please verify your credentials.",
        });
        return;
      }

      const validPassword = await verifyPassword(password, found.password_hash);
      if (!validPassword) {
        await recordAuditLog({
          userId: found.id,
          email: found.email,
          eventType: "login_failed",
          ipAddress: requestClientIp(req),
          details: "Invalid password",
        });
        res.status(401).json({
          error: "Invalid email or password. Please verify your credentials.",
        });
        return;
      }

      const account = toPublicDbAccount(found);
      const sessionToken = signServerSessionToken(
        { uid: account.id, email: found.email, role: account.role },
        SESSION_SECRET
      );

      await recordAuditLog({
        userId: found.id,
        email: found.email,
        eventType: "login",
        ipAddress: requestClientIp(req),
        details: "Password login",
      });

      res.json({
        ok: true,
        account,
        sessionToken,
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Unable to sign in right now." });
    }
  });

  app.post("/api/auth/change-password", limitAuth, async (req, res) => {
    try {
      const body = req.body as {
        email?: unknown;
        currentPassword?: unknown;
        newPassword?: unknown;
      };
      const email =
        typeof body?.email === "string"
          ? body.email.trim().toLowerCase().slice(0, 160)
          : "";
      const currentPassword =
        typeof body?.currentPassword === "string" ? body.currentPassword : "";
      const newPassword =
        typeof body?.newPassword === "string" ? body.newPassword : "";

      if (!email || newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({
          error: "Valid email and new password (6-128 characters) are required.",
        });
        return;
      }

      if (email === ADMIN_BOOTSTRAP_EMAIL) {
        res.status(403).json({
          error: "Administrator credentials cannot be modified via this endpoint.",
        });
        return;
      }

      const bearerToken = extractBearerToken(req.headers.authorization);
      const tokenPayload = bearerToken
        ? verifyServerSessionToken(bearerToken, SESSION_SECRET)
        : null;
      const hasMatchingToken = Boolean(
        tokenPayload && tokenPayload.email === email
      );

      if (!hasMatchingToken && !currentPassword) {
        res.status(401).json({
          error:
            "Authentication or your current password is required to change your password.",
        });
        return;
      }

      const target = await findUserByEmail(email);
      if (!target) {
        res.status(hasMatchingToken ? 404 : 401).json({
          error: hasMatchingToken
            ? "ACCOUNT_NOT_FOUND"
            : "Invalid credentials or session.",
        });
        return;
      }

      if (!hasMatchingToken) {
        const validCurrent =
          target.password_hash !== "GOOGLE_OAUTH_USER" &&
          (await verifyPassword(currentPassword, target.password_hash));
        if (!validCurrent) {
          res.status(401).json({
            error: "Current password verification failed.",
          });
          return;
        }
      }

      const newHash = await hashPassword(newPassword);
      const updated = await updateDbUserPassword(email, newHash);
      if (!updated) {
        res.status(404).json({ error: "ACCOUNT_NOT_FOUND" });
        return;
      }

      const account = toPublicDbAccount(updated);
      const sessionToken = signServerSessionToken(
        { uid: account.id, email: updated.email, role: account.role },
        SESSION_SECRET
      );

      res.json({
        ok: true,
        account,
        sessionToken,
      });
    } catch (error) {
      console.error("Change password error:", error);
      res.status(500).json({ error: "Unable to change password right now." });
    }
  });

  app.post("/api/auth/reset-password", limitAuth, async (req, res) => {
    const uniformResponse = {
      ok: true,
      message:
        "If an account exists for that email, password recovery instructions have been sent.",
    };
    const body = req.body as { email?: unknown };
    const email =
      typeof body?.email === "string"
        ? body.email.trim().toLowerCase().slice(0, 160)
        : "";

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: "Please enter a valid email address." });
      return;
    }

    try {
      const account = await findUserByEmail(email);
      if (
        account &&
        account.password_hash !== "GOOGLE_OAUTH_USER" &&
        !(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
      ) {
        console.error("Password reset email failed: SMTP configuration is incomplete.");
      }
      if (
        account &&
        account.password_hash !== "GOOGLE_OAUTH_USER" &&
        process.env.SMTP_HOST &&
        process.env.SMTP_USER &&
        process.env.SMTP_PASS
      ) {
        const expiresAt = Date.now() + PASSWORD_RESET_TTL_MS;
        const token = signPasswordResetToken(email, expiresAt, account.password_hash);
        const configuredAppUrl = process.env.APP_URL?.trim();
        const appUrl =
          configuredAppUrl && configuredAppUrl !== "MY_APP_URL"
            ? configuredAppUrl
            : "https://bhoomi-bandhu.onrender.com";
        const resetUrl = new URL("/auth", appUrl);
        resetUrl.searchParams.set("resetToken", token);

        const port = Number(process.env.SMTP_PORT) || 587;
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port,
          secure: port === 465,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });
        await transporter.sendMail({
          from: process.env.SMTP_FROM || `BhoomiBandhu <${process.env.SMTP_USER}>`,
          to: account.email,
          subject: "Reset your BhoomiBandhu password",
          text: [
            "We received a request to reset your BhoomiBandhu password.",
            "",
            `Use this link within 30 minutes: ${resetUrl.toString()}`,
            "",
            "If you did not request this, you can ignore this email.",
          ].join("\n"),
        });
      }
    } catch (error) {
      console.error("Password reset email failed:", error);
    }

    // Always use the same response so the endpoint does not reveal whether an account exists.
    res.status(200).json(uniformResponse);
  });

  app.post("/api/auth/confirm-reset-password", limitAuth, async (req, res) => {
    try {
      const body = req.body as {
        resetToken?: unknown;
        newPassword?: unknown;
      };
      const resetToken =
        typeof body?.resetToken === "string" ? body.resetToken.trim() : "";
      const newPassword =
        typeof body?.newPassword === "string" ? body.newPassword : "";

      if (!resetToken || newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({
          error: "A valid reset link and password (6-128 characters) are required.",
        });
        return;
      }

      const [encodedPayload] = resetToken.split(".");
      let email = "";
      try {
        const payload = JSON.parse(
          Buffer.from(encodedPayload || "", "base64url").toString("utf8")
        ) as { email?: unknown };
        email = typeof payload.email === "string" ? payload.email : "";
      } catch {
        email = "";
      }
      if (!email || email.length > 160) {
        res.status(400).json({ error: "This password reset link is invalid or expired." });
        return;
      }

      const account = await findUserByEmail(email);
      if (
        !account ||
        account.password_hash === "GOOGLE_OAUTH_USER" ||
        account.email === ADMIN_BOOTSTRAP_EMAIL ||
        !verifyPasswordResetToken(resetToken, account.password_hash)
      ) {
        res.status(400).json({ error: "This password reset link is invalid or expired." });
        return;
      }

      const passwordHash = await hashPassword(newPassword);
      const updated = await updateDbUserPassword(account.email, passwordHash);
      if (!updated) {
        res.status(400).json({ error: "This password reset link is invalid or expired." });
        return;
      }

      await recordAuditLog({
        userId: updated.id,
        email: updated.email,
        eventType: "password_reset",
        ipAddress: requestClientIp(req),
        details: "Password reset by email token",
      });
      res.json({ ok: true, message: "Your password has been reset. Please sign in." });
    } catch (error) {
      console.error("Password reset confirmation failed:", error);
      res.status(500).json({ error: "Unable to reset the password right now." });
    }
  });

  app.post("/api/auth/sync-google", limitAuth, async (req, res) => {
    try {
      const idToken = extractBearerToken(req.headers.authorization);
      const apiKey = readFirebaseApiKey();
      if (!idToken || !apiKey) {
        res.status(401).json({ error: "Valid Google Firebase ID token is required." });
        return;
      }

      const fb = await verifyFirebaseIdToken(idToken, apiKey);
      if (!fb.ok || !fb.email) {
        res.status(401).json({ error: fb.error || "Invalid Google ID token." });
        return;
      }

      const body = req.body as {
        name?: unknown;
        role?: unknown;
        state?: unknown;
        district?: unknown;
      };
      const name =
        typeof body?.name === "string" && body.name.trim()
          ? body.name.trim().slice(0, 100)
          : fb.email.split("@")[0] || "Kisan Friend";
      const rawRole = typeof body?.role === "string" ? body.role : "farmer";
      const role =
        rawRole === "warehouse_owner" || rawRole === "psychiatrist"
          ? rawRole
          : "farmer";
      const state =
        typeof body?.state === "string" ? body.state.trim().slice(0, 80) : "";
      const district =
        typeof body?.district === "string"
          ? body.district.trim().slice(0, 80)
          : "";
      const location = [district, state].filter(Boolean).join(", ") || null;

      const row = await upsertGoogleDbUser({
        email: fb.email,
        name,
        role,
        state: state || null,
        district: district || null,
        location,
      });

      const account = toPublicDbAccount(row);
      const sessionToken = signServerSessionToken(
        { uid: account.id, email: row.email, role: account.role },
        SESSION_SECRET
      );

      await recordAuditLog({
        userId: row.id,
        email: row.email,
        eventType: "sync_google",
        ipAddress: requestClientIp(req),
        details: `Google sync role=${account.role}`,
      });

      res.json({
        ok: true,
        account,
        sessionToken,
      });
    } catch (error) {
      console.error("Google sync error:", error);
      res.status(500).json({ error: "Unable to sync Google account." });
    }
  });

  app.get("/api/auth/me", requireAuth, limitApi, async (req, res) => {
    try {
      const authUser = (req as AuthenticatedRequest).user;
      if (!authUser?.email) {
        res.status(401).json({ error: "Authenticated user email not found." });
        return;
      }
      const row = await findUserByEmail(authUser.email);
      if (!row) {
        res.status(404).json({ error: "User profile not found." });
        return;
      }
      res.json({ ok: true, account: toPublicDbAccount(row) });
    } catch (error) {
      console.error("Get profile error:", error);
      res.status(500).json({ error: "Unable to load profile." });
    }
  });

  app.patch("/api/auth/profile", requireAuth, limitApi, async (req, res) => {
    try {
      const authUser = (req as AuthenticatedRequest).user;
      if (!authUser?.uid && !authUser?.email) {
        res.status(401).json({ error: "Authenticated user identity not found." });
        return;
      }

      // Strictly whitelist only editable profile fields; derive user from verified token (anti-IDOR)
      const updates = sanitizeProfileUpdateBody(req.body);
      const updated = await updateDbUserProfileByAuth(
        { uid: authUser.uid, email: authUser.email },
        updates
      );

      if (!updated) {
        res.status(404).json({ error: "User profile not found." });
        return;
      }

      await recordAuditLog({
        userId: updated.id,
        email: updated.email,
        eventType: "profile_update",
        ipAddress: requestClientIp(req),
        details: `Updated fields: ${Object.keys(updates).join(", ") || "none"}`,
      });

      res.json({ ok: true, account: toPublicDbAccount(updated) });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ error: "Unable to save profile right now." });
    }
  });

  interface ResolvedGeoPlace {
    name: string;
    admin1: string;
    country: string;
    latitude: number;
    longitude: number;
  }

  async function resolveIndianLocationCoords(
    cleanLocation: string,
    owKey: string
  ): Promise<ResolvedGeoPlace | null> {
    const isPinCode = /^\d{6}$/.test(cleanLocation);

    // 1. 6-digit Indian PIN code lookup (OpenWeather zip -> India Post + Nominatim fallback)
    if (isPinCode) {
      if (owKey) {
        try {
          const zipRes = await fetch(
            `https://api.openweathermap.org/geo/1.0/zip?zip=${encodeURIComponent(
              cleanLocation
            )},IN&appid=${encodeURIComponent(owKey)}`
          );
          if (zipRes.ok) {
            const zipData = (await zipRes.json()) as {
              name?: string;
              lat?: number;
              lon?: number;
              country?: string;
            };
            if (
              typeof zipData.lat === "number" &&
              typeof zipData.lon === "number"
            ) {
              return {
                name: zipData.name || `PIN ${cleanLocation}`,
                admin1: "",
                country: zipData.country || "India",
                latitude: zipData.lat,
                longitude: zipData.lon,
              };
            }
          }
        } catch {
          // Continue to Nominatim / India Post fallback
        }
      }

      // Nominatim postalcode lookup
      try {
        const nomPinRes = await fetch(
          `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(
            cleanLocation
          )}&countrycodes=in&format=json&limit=1&addressdetails=1`,
          { headers: { "User-Agent": "BhoomiBandhu/1.0 (farmer-advisory)" } }
        );
        if (nomPinRes.ok) {
          const nomRows = (await nomPinRes.json()) as Array<{
            lat?: string;
            lon?: string;
            display_name?: string;
            address?: {
              village?: string;
              town?: string;
              city?: string;
              county?: string;
              state_district?: string;
              state?: string;
            };
          }>;
          const hit = nomRows[0];
          if (hit?.lat && hit?.lon) {
            const addr = hit.address || {};
            return {
              name:
                addr.village ||
                addr.town ||
                addr.city ||
                addr.state_district ||
                `PIN ${cleanLocation}`,
              admin1: addr.state || "",
              country: "India",
              latitude: Number(hit.lat),
              longitude: Number(hit.lon),
            };
          }
        }
      } catch {
        // Continue to India Post fallback
      }

      // India Post PIN lookup -> geocode resolved district/state
      try {
        const postRes = await fetch(
          `https://api.postalpincode.in/pincode/${encodeURIComponent(cleanLocation)}`
        );
        if (postRes.ok) {
          const postData = (await postRes.json()) as Array<{
            Status?: string;
            PostOffice?: Array<{ Name?: string; District?: string; State?: string }>;
          }>;
          const po = postData[0]?.PostOffice?.[0];
          if (po?.District) {
            const fallback = await resolveIndianLocationCoords(
              `${po.District}, ${po.State || "India"}`,
              owKey
            );
            if (fallback) {
              return {
                ...fallback,
                name: po.Name ? `${po.Name} (${cleanLocation})` : fallback.name,
                admin1: po.State || fallback.admin1,
              };
            }
          }
        }
      } catch {
        // Ignore India Post failure
      }
      return null;
    }

    // 2. Village / town / city name: OpenWeather Direct Geocoding
    if (owKey) {
      try {
        const directRes = await fetch(
          `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
            cleanLocation
          )},IN&limit=5&appid=${encodeURIComponent(owKey)}`
        );
        if (directRes.ok) {
          const directData = (await directRes.json()) as Array<{
            name?: string;
            state?: string;
            country?: string;
            lat?: number;
            lon?: number;
          }>;
          const hit = directData[0];
          if (hit && typeof hit.lat === "number" && typeof hit.lon === "number") {
            return {
              name: hit.name || cleanLocation,
              admin1: hit.state || "",
              country: hit.country || "India",
              latitude: hit.lat,
              longitude: hit.lon,
            };
          }
        }
      } catch {
        // Continue to Nominatim / Open-Meteo fallback
      }
    }

    // 3. OpenStreetMap Nominatim (great for small Indian villages)
    try {
      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          cleanLocation
        )}&countrycodes=in&format=json&limit=3&addressdetails=1`,
        { headers: { "User-Agent": "BhoomiBandhu/1.0 (farmer-advisory)" } }
      );
      if (nomRes.ok) {
        const nomRows = (await nomRes.json()) as Array<{
          lat?: string;
          lon?: string;
          name?: string;
          address?: {
            village?: string;
            hamlet?: string;
            suburb?: string;
            town?: string;
            city?: string;
            state_district?: string;
            state?: string;
          };
        }>;
        const hit = nomRows[0];
        if (hit?.lat && hit?.lon) {
          const addr = hit.address || {};
          return {
            name:
              addr.village ||
              addr.hamlet ||
              addr.town ||
              addr.city ||
              hit.name ||
              cleanLocation,
            admin1: addr.state || "",
            country: "India",
            latitude: Number(hit.lat),
            longitude: Number(hit.lon),
          };
        }
      }
    } catch {
      // Continue to Open-Meteo geocoding
    }

    // 4. Open-Meteo Geocoding fallback (IN -> Global)
    const geoUrlIn = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      cleanLocation
    )}&count=5&language=en&format=json&countryCode=IN`;
    const geoResIn = await fetch(geoUrlIn);
    if (geoResIn.ok) {
      const geoData = (await geoResIn.json()) as {
        results?: Array<{
          name: string;
          admin1?: string;
          country?: string;
          latitude: number;
          longitude: number;
        }>;
      };
      const first = geoData.results?.[0];
      if (first) {
        return {
          name: first.name,
          admin1: first.admin1 || "",
          country: first.country || "India",
          latitude: first.latitude,
          longitude: first.longitude,
        };
      }
    }

    return null;
  }

  async function reverseGeocodeCoords(
    lat: number,
    lon: number,
    owKey: string
  ): Promise<ResolvedGeoPlace> {
    if (owKey) {
      try {
        const revRes = await fetch(
          `https://api.openweathermap.org/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${encodeURIComponent(
            owKey
          )}`
        );
        if (revRes.ok) {
          const rows = (await revRes.json()) as Array<{
            name?: string;
            state?: string;
            country?: string;
          }>;
          const hit = rows[0];
          if (hit?.name) {
            return {
              name: hit.name,
              admin1: hit.state || "",
              country: hit.country || "India",
              latitude: lat,
              longitude: lon,
            };
          }
        }
      } catch {
        // Fallback to Nominatim reverse
      }
    }

    try {
      const nomRev = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`,
        { headers: { "User-Agent": "BhoomiBandhu/1.0 (farmer-advisory)" } }
      );
      if (nomRev.ok) {
        const data = (await nomRev.json()) as {
          address?: {
            village?: string;
            town?: string;
            city?: string;
            state_district?: string;
            state?: string;
            country?: string;
          };
        };
        const a = data.address || {};
        return {
          name: a.village || a.town || a.city || a.state_district || "Current GPS Location",
          admin1: a.state || "",
          country: a.country || "India",
          latitude: lat,
          longitude: lon,
        };
      }
    } catch {
      // Fallback generic label
    }

    return {
      name: "Current GPS Location",
      admin1: "",
      country: "India",
      latitude: lat,
      longitude: lon,
    };
  }

  app.get("/api/weather", requireAuth, limitAi, async (req, res) => {
    const owKey = process.env.OPENWEATHER_API_KEY?.trim() || "";
    const rawLat = req.query.lat;
    const rawLon = req.query.lon;
    const hasCoords =
      typeof rawLat === "string" &&
      typeof rawLon === "string" &&
      rawLat.trim() !== "" &&
      rawLon.trim() !== "";

    try {
      let place: ResolvedGeoPlace | null = null;

      if (hasCoords) {
        const lat = Number(rawLat);
        const lon = Number(rawLon);
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lon) ||
          lat < -90 ||
          lat > 90 ||
          lon < -180 ||
          lon > 180
        ) {
          res.status(400).json({ error: "Invalid GPS latitude or longitude coordinates." });
          return;
        }
        place = await reverseGeocodeCoords(lat, lon, owKey);
      } else {
        const validation = validateWeatherLocation(req.query.location);
        if (!validation.valid || !validation.cleanLocation) {
          res.status(400).json({
            error:
              validation.error ||
              "Please type a valid village, town, district, or 6-digit PIN code.",
          });
          return;
        }
        place = await resolveIndianLocationCoords(validation.cleanLocation, owKey);
        if (!place) {
          res.status(404).json({
            error: `Could not find "${validation.cleanLocation}". Try a nearby town, district, or 6-digit Indian PIN code.`,
          });
          return;
        }
      }

      let temperatureC: number | null = null;
      let humidityPct: number | null = null;
      let weatherSummary = "";
      let source: "openweather" | "open-meteo" = "open-meteo";

      // Primary live weather via OpenWeatherMap
      if (owKey) {
        try {
          const owUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${place.latitude}&lon=${place.longitude}&units=metric&appid=${encodeURIComponent(
            owKey
          )}`;
          const owRes = await fetch(owUrl);
          if (owRes.ok) {
            const owData = (await owRes.json()) as {
              name?: string;
              main?: { temp?: number; humidity?: number };
              weather?: Array<{ description?: string }>;
            };
            if (typeof owData.main?.temp === "number") {
              temperatureC = Math.round(owData.main.temp);
              humidityPct = Math.round(owData.main?.humidity ?? 60);
              const desc = owData.weather?.[0]?.description || "";
              weatherSummary = desc
                ? desc.charAt(0).toUpperCase() + desc.slice(1)
                : "Clear conditions";
              if (hasCoords && owData.name && place.name === "Current GPS Location") {
                place.name = owData.name;
              }
              source = "openweather";
            }
          }
        } catch {
          // Fall back to Open-Meteo seamlessly
        }
      }

      // Open-Meteo for 30-day rainfall estimate & full weather fallback
      let rainfallMm = 75;
      try {
        const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code&daily=precipitation_sum&past_days=14&forecast_days=7&timezone=auto`;
        const wxRes = await fetch(forecastUrl);
        if (wxRes.ok) {
          const wxData = (await wxRes.json()) as {
            current?: {
              temperature_2m?: number;
              relative_humidity_2m?: number;
              weather_code?: number;
            };
            daily?: {
              precipitation_sum?: number[];
            };
          };
          const precipSums = Array.isArray(wxData.daily?.precipitation_sum)
            ? wxData.daily.precipitation_sum
            : [];
          rainfallMm = estimateMonthlyRainfallMm(
            precipSums,
            precipSums.length || 21
          );
          if (temperatureC === null) {
            temperatureC = Math.round(wxData.current?.temperature_2m ?? 25);
            humidityPct = Math.round(wxData.current?.relative_humidity_2m ?? 60);
            weatherSummary = describeWeatherCode(
              wxData.current?.weather_code ?? 0
            );
            source = "open-meteo";
          }
        }
      } catch {
        if (temperatureC === null) {
          throw new Error("Both weather providers failed.");
        }
      }

      if (temperatureC === null) {
        throw new Error("No weather reading available.");
      }

      const regionLabel = place.admin1 || place.country || "";
      const soilDefaults = inferRegionalSoilDefaults(regionLabel);

      res.json({
        locationName: place.name,
        admin1: place.admin1 || "",
        country: place.country || "India",
        latitude: place.latitude,
        longitude: place.longitude,
        temperatureC,
        humidityPct: humidityPct ?? 60,
        rainfallMm,
        weatherSummary: weatherSummary || "Seasonal conditions",
        soilDefaults,
        source,
      });
    } catch (error) {
      console.error("Weather fetch error:", error);
      res.status(502).json({
        error: "Unable to fetch live weather for that location right now. Please try again.",
      });
    }
  });

  app.post("/api/crop-advisor/predict", requireAuth, limitAi, async (req, res) => {
    try {
      const body = req.body as {
        locationName?: unknown;
        admin1?: unknown;
        temperatureC?: unknown;
        humidityPct?: unknown;
        rainfallMm?: unknown;
        weatherSummary?: unknown;
        soilType?: unknown;
        nitrogen?: unknown;
        phosphorus?: unknown;
        potassium?: unknown;
        ph?: unknown;
        language?: unknown;
      };
      const requestedLanguage =
        typeof body?.language === "string" && body.language.trim()
          ? stripHtmlAngleBrackets(body.language, 40)
          : "English";

      const locationName =
        typeof body?.locationName === "string" && body.locationName.trim()
          ? stripHtmlAngleBrackets(body.locationName, 80)
          : "Your Region";
      const admin1 =
        typeof body?.admin1 === "string"
          ? stripHtmlAngleBrackets(body.admin1, 80)
          : "";
      const temperatureC = Number.isFinite(Number(body?.temperatureC))
        ? Number(body.temperatureC)
        : 25;
      const humidityPct = Number.isFinite(Number(body?.humidityPct))
        ? Number(body.humidityPct)
        : 60;
      const rainfallMm = Number.isFinite(Number(body?.rainfallMm))
        ? Number(body.rainfallMm)
        : 80;
      const weatherSummary =
        typeof body?.weatherSummary === "string"
          ? stripHtmlAngleBrackets(body.weatherSummary, 80)
          : "Seasonal conditions";

      const validSoils: SoilTypeOption[] = [
        "Alluvial",
        "Black Cotton",
        "Red Loam",
        "Sandy Loam",
        "Clay Loam",
      ];
      const soilType: SoilTypeOption = validSoils.includes(
        body?.soilType as SoilTypeOption
      )
        ? (body.soilType as SoilTypeOption)
        : "Alluvial";
      const nitrogen = Number.isFinite(Number(body?.nitrogen))
        ? Math.max(0, Math.min(300, Number(body.nitrogen)))
        : 85;
      const phosphorus = Number.isFinite(Number(body?.phosphorus))
        ? Math.max(0, Math.min(250, Number(body.phosphorus)))
        : 48;
      const potassium = Number.isFinite(Number(body?.potassium))
        ? Math.max(0, Math.min(250, Number(body.potassium)))
        : 40;
      const ph = Number.isFinite(Number(body?.ph))
        ? Math.max(3.5, Math.min(10, Number(body.ph)))
        : 6.8;

      const baseline = recommendCrops({
        soilType,
        nitrogen,
        phosphorus,
        potassium,
        temperatureC,
        humidityPct,
        rainfallMm,
        ph,
      });

      const fallbackRecommendations = [
        baseline.primary,
        ...baseline.alternatives,
      ].map((item) => ({
        name: item.crop.name,
        season: item.crop.season,
        suitabilityScore: item.matchScore,
        reason: `${item.crop.waterNote}. Matches ${soilType} soil (pH ${ph.toFixed(1)}) and ${temperatureC}°C local weather.`,
        sowingWindow: item.crop.season,
        careTip: item.crop.sowingTip,
      }));

      const ai = getGeminiClient();
      if (!ai) {
        res.json({
          source: "deterministic",
          recommendations: fallbackRecommendations,
          disclaimer: baseline.disclaimer,
        });
        return;
      }

      try {
        const langDirective =
          requestedLanguage.toLowerCase() === "english"
            ? "Write all text fields in clear everyday English."
            : `Write 100% of all text fields ("reason", "sowingWindow", "careTip", "disclaimer", and crop names if appropriate with English name in parentheses) strictly in ${requestedLanguage} using its natural script.`;

        const prompt = `You are an expert Indian agronomist. Recommend the top 4 most suitable crops for:
Location: ${locationName}${admin1 ? `, ${admin1}` : ""}, India
Live Weather: ${temperatureC}°C, ${humidityPct}% humidity, ${rainfallMm}mm estimated 30-day rainfall (${weatherSummary})
Soil: ${soilType}, N=${nitrogen} kg/ha, P=${phosphorus} kg/ha, K=${potassium} kg/ha, pH=${ph.toFixed(1)}
Response Language: ${langDirective}

Return valid JSON only with this exact shape:
{
  "recommendations": [
    {
      "name": "Crop Name",
      "season": "Kharif / Rabi / Zaid",
      "suitabilityScore": 92,
      "reason": "Concise 1-2 sentence explanation referencing local weather and soil.",
      "sowingWindow": "e.g. Oct - Nov",
      "careTip": "Practical fertilizer/irrigation tip."
    }
  ],
  "disclaimer": "Short 1-sentence advisory note."
}`;

        const aiResp = await ai.models.generateContent({
          model: "gemini-3.8-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            maxOutputTokens: 700,
            temperature: 0.3,
          },
        });

        const rawJson = (aiResp.text || "").trim();
        const parsed = JSON.parse(rawJson) as {
          recommendations?: Array<{
            name?: unknown;
            season?: unknown;
            suitabilityScore?: unknown;
            reason?: unknown;
            sowingWindow?: unknown;
            careTip?: unknown;
          }>;
          disclaimer?: unknown;
        };

        const cleaned = Array.isArray(parsed?.recommendations)
          ? parsed.recommendations
              .slice(0, 4)
              .filter((r) => typeof r?.name === "string" && r.name.trim())
              .map((r) => ({
                name: stripHtmlAngleBrackets(String(r.name), 80),
                season: stripHtmlAngleBrackets(
                  String(r.season || "Seasonal"),
                  40
                ),
                suitabilityScore: Math.max(
                  40,
                  Math.min(99, Math.round(Number(r.suitabilityScore) || 80))
                ),
                reason: stripHtmlAngleBrackets(
                  String(r.reason || "Well-suited to local soil and weather."),
                  240
                ),
                sowingWindow: stripHtmlAngleBrackets(
                  String(r.sowingWindow || "Current seasonal window"),
                  60
                ),
                careTip: stripHtmlAngleBrackets(
                  String(r.careTip || "Verify soil moisture before sowing."),
                  220
                ),
              }))
          : [];

        if (cleaned.length >= 2) {
          res.json({
            source: "gemini",
            recommendations: cleaned,
            disclaimer:
              typeof parsed.disclaimer === "string" && parsed.disclaimer.trim()
                ? stripHtmlAngleBrackets(parsed.disclaimer, 240)
                : baseline.disclaimer,
          });
          return;
        }
      } catch (aiErr) {
        console.warn("[crop-advisor/predict] Gemini fallback triggered:", aiErr);
      }

      res.json({
        source: "deterministic",
        recommendations: fallbackRecommendations,
        disclaimer: baseline.disclaimer,
      });
    } catch (error) {
      console.error("Crop predict error:", error);
      res.status(500).json({
        error: "Unable to generate crop predictions right now.",
      });
    }
  });

  app.get("/api/warehouses/gov", requireAuth, limitApi, async (req, res) => {
    const stateFilter = String(req.query.state || "")
      .trim()
      .slice(0, 60);
    const searchFilter = String(req.query.search || "")
      .trim()
      .slice(0, 60);
    const queryResource =
      typeof req.query.resourceId === "string" &&
      /^[a-zA-Z0-9-]{8,64}$/.test(req.query.resourceId.trim())
        ? req.query.resourceId.trim()
        : "";

    const apiKey = process.env.DATA_GOV_API_KEY?.trim() || "";
    const resourceId =
      queryResource ||
      process.env.DATA_GOV_WAREHOUSE_RESOURCE_ID?.trim() ||
      "";

    if (!apiKey || apiKey === "MY_DATA_GOV_API_KEY") {
      res.json({
        ok: false,
        configured: false,
        source: "api.data.gov.in",
        records: [],
        notice:
          "Official Open Government Data (data.gov.in) API key is not configured on the server. Add DATA_GOV_API_KEY and DATA_GOV_WAREHOUSE_RESOURCE_ID in Settings > Secrets.",
      });
      return;
    }

    if (!resourceId) {
      res.json({
        ok: false,
        configured: true,
        missingResourceId: true,
        source: "api.data.gov.in",
        records: [],
        notice:
          "Set DATA_GOV_WAREHOUSE_RESOURCE_ID in Settings > Secrets to your official WDRA warehouse or NHB cold storage dataset UUID on data.gov.in.",
      });
      return;
    }

    try {
      const endpoint = new URL(
        `https://api.data.gov.in/resource/${encodeURIComponent(resourceId)}`
      );
      endpoint.searchParams.set("api-key", apiKey);
      endpoint.searchParams.set("format", "json");
      endpoint.searchParams.set("limit", "60");

      const govRes = await fetch(endpoint.toString(), {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(5000),
      });
      if (!govRes.ok) {
        res.json({
          ok: false,
          configured: true,
          reachable: false,
          source: "api.data.gov.in",
          records: [],
          notice: `Official data.gov.in endpoint returned status ${govRes.status}. Verify dataset resource UUID and key permissions.`,
        });
        return;
      }

      const payload = (await govRes.json()) as { records?: unknown[] };
      const normalized = normalizeOgdWarehouseRecords(
        Array.isArray(payload.records) ? payload.records : []
      );
      const filtered = filterGovWarehouseRecords(
        normalized,
        stateFilter,
        searchFilter
      );

      res.json({
        ok: true,
        configured: true,
        reachable: true,
        source: "api.data.gov.in",
        totalMatched: filtered.length,
        records: filtered,
      });
    } catch {
      res.json({
        ok: false,
        configured: true,
        reachable: false,
        source: "api.data.gov.in",
        records: [],
        notice:
          "Unable to reach api.data.gov.in from this server right now. Showing verified BhoomiBandhu regional warehouses instead.",
      });
    }
  });

  function resolveChatModelConfig(mode: ChatMode) {
    if (mode === "fast") {
      return {
        model: "gemini-3.1-flash-lite",
        thinkingLevel: ThinkingLevel.MINIMAL,
        maxOutputTokens: 1200,
      };
    }
    if (mode === "deep") {
      return {
        model: "gemini-4-hydrogen",
        thinkingLevel: ThinkingLevel.HIGH,
        maxOutputTokens: 2500,
      };
    }
    return {
      model: "gemini-3.8-flash",
      thinkingLevel: ThinkingLevel.LOW,
      maxOutputTokens: 1800,
    };
  }

  function getChatModelCandidates(mode: ChatMode) {
    const primary = resolveChatModelConfig(mode);
    const candidates = [
      primary,
      { model: "gemini-3.8-flash", thinkingLevel: ThinkingLevel.LOW, maxOutputTokens: primary.maxOutputTokens },
      { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL, maxOutputTokens: primary.maxOutputTokens },
    ];
    return candidates.filter(
      (candidate, index) =>
        candidates.findIndex((item) => item.model === candidate.model) === index
    );
  }

  function isModelNotFoundError(error: unknown): boolean {
    const message = error instanceof Error ? error.message : String(error ?? "");
    const status = (error as { status?: unknown })?.status;
    return status === 404 || /\b404\b|NOT_FOUND|MODEL_NOT_FOUND/i.test(message);
  }

  function normalizeGeminiTurns(messages: Array<{ role: "user" | "model"; text: string }>) {
    const merged: Array<{ role: "user" | "model"; text: string }> = [];
    for (const msg of messages) {
      const prev = merged[merged.length - 1];
      if (prev && prev.role === msg.role) {
        prev.text = `${prev.text}\n\n${msg.text}`.slice(0, 4000);
      } else {
        merged.push({ role: msg.role, text: msg.text });
      }
    }
    while (merged.length > 0 && merged[0].role !== "user") {
      merged.shift();
    }
    return merged;
  }

  function sanitizeChatRequest(body: {
    messages?: IncomingMessage[];
    mode?: ChatMode;
    language?: string;
  }) {
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const normalizedMode = String(body?.mode ?? "").trim().toLowerCase();
    const mode: ChatMode =
      normalizedMode === "fast" || normalizedMode === "deep" || normalizedMode === "balanced"
        ? normalizedMode
        : "balanced";
    const requestedLanguage =
      typeof body?.language === "string" && body.language.trim()
        ? body.language.trim().slice(0, 40)
        : "English";

    const sanitizedRaw = messages
      .filter(
        (m) =>
          m &&
          (m.role === "user" || m.role === "model") &&
          typeof m.text === "string" &&
          m.text.trim().length > 0
      )
      .slice(-6)
      .map((m) => ({
        role: m.role,
        text: m.text.trim().slice(0, 2000),
      }));

    const sanitized = normalizeGeminiTurns(sanitizedRaw);

    return { sanitized, mode, requestedLanguage };
  }

  function formatGeminiErrorResponse(error: unknown): {
    status: number;
    userError: string;
  } {
    const rawMsg =
      error instanceof Error
        ? error.message
        : typeof error === "string"
        ? error
        : "Unknown Gemini API error";
    const upper = rawMsg.toUpperCase();
    const numericStatus =
      typeof (error as { status?: unknown })?.status === "number"
        ? ((error as { status: number }).status)
        : undefined;

    if (
      numericStatus === 403 ||
      upper.includes("API_KEY_INVALID") ||
      upper.includes("PERMISSION_DENIED") ||
      upper.includes("403")
    ) {
      return {
        status: 403,
        userError:
          "Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.",
      };
    }

    if (
      numericStatus === 429 ||
      upper.includes("RESOURCE_EXHAUSTED") ||
      upper.includes("429")
    ) {
      return {
        status: 429,
        userError:
          "AI quota limit reached temporarily. Please wait a moment or switch to Fast mode.",
      };
    }

    if (numericStatus === 404 || upper.includes("NOT_FOUND")) {
      return {
        status: 502,
        userError:
          "The selected AI model is currently unavailable (404). Please try Fast or Balanced mode.",
      };
    }

    if (numericStatus === 400 || upper.includes("INVALID_ARGUMENT")) {
      return {
        status: 400,
        userError: `AI request configuration error: ${rawMsg.slice(0, 140)}`,
      };
    }

    return {
      status: 500,
      userError: `Unable to get an AI response right now (${rawMsg.slice(0, 120)}).`,
    };
  }

  function prepareGeminiChat(
    ai: GoogleGenAI,
    messages: Array<{ role: "user" | "model"; text: string }>,
    mode: ChatMode,
    requestedLanguage: string,
    modelConfig = resolveChatModelConfig(mode)
  ) {
    const filtered = messages.filter(
      (m, idx) =>
        !(idx === 0 && m.role === "model" && m.text.trim().startsWith("Namaste! I am BhoomiBandhu"))
    );
    const sanitized = normalizeGeminiTurns(filtered.slice(-6));
    if (sanitized.length === 0) {
      return { error: "Please enter a message before sending." };
    }
    const lastMessage = sanitized[sanitized.length - 1];
    if (lastMessage.role !== "user") {
      return { error: "Latest message must be from the user." };
    }

    const history = sanitized.slice(0, -1).map((m) => ({
      role: m.role,
      parts: [{ text: m.text.trim() }],
    }));

    const { model, thinkingLevel, maxOutputTokens } = modelConfig;
    const languageHint =
      requestedLanguage.toLowerCase() === "english"
        ? "\n- Respond in clear English (or Hinglish if the farmer writes in Hinglish)."
        : `\n- IMPORTANT: You MUST write 100% of your response strictly in ${requestedLanguage} using its natural script (e.g. Devanagari for Hindi/Marathi, Gurmukhi for Punjabi, etc.), translating all crop advice, explanations, and scheme details dynamically.`;

    const chat = ai.chats.create({
      model,
      history,
      config: {
        systemInstruction: `${SYSTEM_INSTRUCTION}${languageHint}`,
        maxOutputTokens,
        thinkingConfig: {
          thinkingLevel,
        },
      },
    });

    return { chat, lastMessage, model };
  }

  app.get("/api/chat/quota", requireAuth, async (req, res) => {
    try {
      const authUser = (req as AuthenticatedRequest).user;
      if (!authUser?.uid) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const quota = await getChatQuotaStatus(authUser.uid);
      res.json({
        limit: quota.limit,
        remaining: quota.remaining,
        resetAt: quota.resetAt,
      });
    } catch (error) {
      console.error("Chat quota fetch error:", error);
      res.status(500).json({ error: "Unable to check chat quota." });
    }
  });

  app.get("/api/chat/sessions", requireAuth, limitApi, async (req, res) => {
    try {
      const authUser = (req as AuthenticatedRequest).user;
      if (!authUser?.uid) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const sessions = await listChatSessions(authUser.uid);
      res.json({ sessions });
    } catch (error) {
      console.error("List chat sessions error:", error);
      res.status(500).json({ error: "Unable to load chat history." });
    }
  });

  app.get("/api/chat/sessions/:sessionId", requireAuth, limitApi, async (req, res) => {
    try {
      const authUser = (req as AuthenticatedRequest).user;
      if (!authUser?.uid) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const sessionId = String(req.params.sessionId || "").trim();
      const result = await getChatSessionWithMessages(authUser.uid, sessionId);
      if (!result) {
        res.status(404).json({ error: "Chat session not found." });
        return;
      }
      res.json(result);
    } catch (error) {
      console.error("Load chat session error:", error);
      res.status(500).json({ error: "Unable to load chat session." });
    }
  });

  app.delete("/api/chat/sessions/:sessionId", requireAuth, limitApi, async (req, res) => {
    try {
      const authUser = (req as AuthenticatedRequest).user;
      if (!authUser?.uid) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const sessionId = String(req.params.sessionId || "").trim();
      const deleted = await deleteChatSession(authUser.uid, sessionId);
      if (!deleted) {
        res.status(404).json({ error: "Chat session not found." });
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      console.error("Delete chat session error:", error);
      res.status(500).json({ error: "Unable to delete chat session." });
    }
  });

  app.post("/api/chat/stream", requireAuth, limitAi, limitDailyAi, async (req, res) => {
    try {
      const authUser = (req as AuthenticatedRequest).user;
      if (!authUser?.uid) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const quotaBefore = await getChatQuotaStatus(authUser.uid);
      if (quotaBefore.remaining <= 0) {
        res.status(429).json({
          code: "CHAT_QUOTA_EXCEEDED",
          limit: quotaBefore.limit,
          remaining: 0,
          resetAt: quotaBefore.resetAt,
          message:
            "You reached today's limit. Your 7-question limit will reset after 5 hours.",
          error:
            "You reached today's limit. Your 7-question limit will reset after 5 hours.",
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            "Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      const validation = validateChatPayload(req.body);
      if (!validation.valid || !validation.data) {
        res.status(400).json({ error: validation.error || "Invalid chat payload." });
        return;
      }

      const { messages, mode, language: requestedLanguage } = validation.data;
      const candidates = getChatModelCandidates(mode);
      const initial = prepareGeminiChat(ai, messages, mode, requestedLanguage, candidates[0]);
      if ("error" in initial) {
        res.status(400).json({ error: initial.error });
        return;
      }

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();

      let fullText = "";
      let modelUsed = candidates[0].model;
      for (let index = 0; index < candidates.length; index++) {
        const prepared =
          index === 0
            ? initial
            : prepareGeminiChat(ai, messages, mode, requestedLanguage, candidates[index]);
        if ("error" in prepared) {
          res.write(`data: ${JSON.stringify({ error: prepared.error })}\n\n`);
          res.end();
          return;
        }
        try {
          modelUsed = prepared.model;
          const streamResult = await prepared.chat.sendMessageStream({
            message: prepared.lastMessage.text.trim(),
          });
          for await (const chunk of streamResult) {
            const c = chunk as GenerateContentResponse;
            const text = c.text ?? "";
            if (text) {
              fullText += text;
              res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
            }
          }
          break;
        } catch (error) {
          if (!isModelNotFoundError(error) || fullText || index === candidates.length - 1) {
            throw error;
          }
        }
      }

      let quotaAfter = quotaBefore;
      if (!fullText.trim()) {
        res.write(
          `data: ${JSON.stringify({
            chunk:
              "I could not generate a response right now. Please try asking again in simpler words.",
          })}\n\n`
        );
      } else {
        quotaAfter = await recordChatQuotaUsage(authUser.uid);
      }

      res.write(
        `data: ${JSON.stringify({
          done: true,
          modelUsed,
          mode,
          quota: {
            limit: quotaAfter.limit,
            remaining: quotaAfter.remaining,
            resetAt: quotaAfter.resetAt,
          },
        })}\n\n`
      );
      res.end();
    } catch (error: unknown) {
      console.error("Gemini chat stream error:", error);
      const safe = formatSafeErrorMessage(error);

      if (!res.headersSent) {
        res.status(safe.status).json({ error: safe.message });
      } else {
        res.write(`data: ${JSON.stringify({ error: safe.message })}\n\n`);
        res.end();
      }
    }
  });

  app.post("/api/chat", requireAuth, limitAi, limitDailyAi, async (req, res) => {
    const respondBadRequest = (message: string | undefined) => {
      console.error("[chat] Returning 400. Request body:", req.body);
      res.status(400).json({ error: message || "Invalid AI request parameters." });
    };

    try {
      const authUser = (req as AuthenticatedRequest).user;
      if (!authUser?.uid) {
        res.status(401).json({ error: "Authentication required." });
        return;
      }
      const quotaBefore = await getChatQuotaStatus(authUser.uid);
      if (quotaBefore.remaining <= 0) {
        res.status(429).json({
          code: "CHAT_QUOTA_EXCEEDED",
          limit: quotaBefore.limit,
          remaining: 0,
          resetAt: quotaBefore.resetAt,
          message:
            "You reached today's limit. Your 7-question limit will reset after 5 hours.",
          error:
            "You reached today's limit. Your 7-question limit will reset after 5 hours.",
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            "Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }

      const validation = validateChatPayload(req.body);
      if (!validation.valid || !validation.data) {
        respondBadRequest(validation.error || "Invalid chat payload.");
        return;
      }

      const { messages, mode, language: requestedLanguage } = validation.data;
      const candidates = getChatModelCandidates(mode);
      const initial = prepareGeminiChat(ai, messages, mode, requestedLanguage, candidates[0]);
      if ("error" in initial) {
        respondBadRequest(initial.error);
        return;
      }

      let replyText = "";
      let lastError: unknown = null;
      let modelUsed = candidates[0].model;
      for (let index = 0; index < candidates.length; index++) {
        const prepared =
          index === 0
            ? initial
            : prepareGeminiChat(ai, messages, mode, requestedLanguage, candidates[index]);
        if ("error" in prepared) {
          respondBadRequest(prepared.error);
          return;
        }
        try {
          modelUsed = prepared.model;
          const response = await prepared.chat.sendMessage({
            message: prepared.lastMessage.text.trim(),
          });
          const candidateText = response.text?.trim() || "";
          if (candidateText) {
            replyText = candidateText;
            break;
          }
          console.error(
            `[chat] Model ${prepared.model} returned empty response.text; retrying fallback.`
          );
        } catch (error) {
          lastError = error;
          console.error(`[chat] Model ${prepared.model} failed:`, error);
          if (!isModelNotFoundError(error) || index === candidates.length - 1) {
            throw error;
          }
        }
      }
      if (!replyText) {
        if (lastError) throw lastError;
        res.status(502).json({
          error:
            "BhoomiBandhu AI could not complete this response right now. Please try again in a moment.",
        });
        return;
      }

      const quotaAfter = await recordChatQuotaUsage(authUser.uid);
      const requestedSessionId = (req.body as { sessionId?: unknown })?.sessionId;
      const rawSessionId =
        typeof requestedSessionId === "string" && requestedSessionId.trim()
          ? requestedSessionId.trim()
          : null;
      const savedSessionId = await saveChatTurn({
        userId: authUser.uid,
        sessionId: rawSessionId,
        titleSeed: initial.lastMessage.text,
        userText: initial.lastMessage.text,
        modelText: replyText,
      });

      res.json({
        reply: replyText,
        sessionId: savedSessionId,
        modelUsed,
        mode,
        quota: {
          limit: quotaAfter.limit,
          remaining: quotaAfter.remaining,
          resetAt: quotaAfter.resetAt,
        },
      });
    } catch (error: unknown) {
      console.error("Gemini chat error:", error);
      const safe = formatSafeErrorMessage(error);
      if (safe.status === 400) {
        console.error("[chat] AI request returned 400. Request body:", req.body);
      }
      res.status(safe.status).json({ error: safe.message });
    }
  });

  app.post("/api/admin/send-employee-access-email", requireAuth, limitApi, async (req, res) => {
    try {
      const verified = await verifyAdminBearerToken(
        req.headers.authorization
      );
      if (!verified.ok) {
        res.status(403).json({
          error:
            "Verified Administrator authorization is required to access this endpoint.",
        });
        return;
      }

      const body = req.body as {
        employeeName?: unknown;
        employeeEmail?: unknown;
        tempPassword?: unknown;
        department?: unknown;
        portalUrl?: unknown;
        previewOnly?: unknown;
      };

      if (
        typeof body?.employeeName !== "string" ||
        typeof body?.employeeEmail !== "string" ||
        typeof body?.tempPassword !== "string"
      ) {
        res.status(400).json({
          error: "Employee name, email, and one-time password are required.",
        });
        return;
      }

      const employeeName = stripEmailHeaderInjection(body.employeeName).slice(
        0,
        100
      );
      const employeeEmail = stripEmailHeaderInjection(body.employeeEmail)
        .toLowerCase()
        .slice(0, 160);
      const department =
        typeof body.department === "string"
          ? stripEmailHeaderInjection(body.department).slice(0, 80)
          : undefined;
      const fallbackPortal =
        process.env.APP_URL && process.env.APP_URL !== "MY_APP_URL"
          ? process.env.APP_URL
          : "https://bhoomibandhu.in";
      const portalUrl = sanitizePortalUrl(body.portalUrl, fallbackPortal);

      const check = validateEmployeeProvisionInput({
        name: employeeName,
        email: employeeEmail,
        tempPassword: body.tempPassword,
        department,
      });
      if (!check.valid) {
        res.status(400).json({ error: check.error || "Invalid employee input." });
        return;
      }

      const emailPayload = buildNoReplyAccessEmail({
        employeeName,
        employeeEmail,
        tempPassword: body.tempPassword,
        department,
        portalUrl,
      });

      const smtpConfigured = Boolean(
        process.env.SMTP_HOST &&
          process.env.SMTP_USER &&
          process.env.SMTP_PASS
      );
      const previewOnly = body.previewOnly === true;

      if (smtpConfigured && !previewOnly) {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT) || 587,
          secure: Number(process.env.SMTP_PORT) === 465,
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });

        const fromAddress =
          process.env.SMTP_FROM || emailPayload.fromAddress;

        const info = await transporter.sendMail({
          from: fromAddress,
          replyTo: emailPayload.replyTo,
          to: emailPayload.toEmail,
          subject: emailPayload.subject,
          text: emailPayload.bodyText,
        });

        res.json({
          ok: true,
          deliveryMode: "smtp",
          messageId: info.messageId || `smtp-${Date.now()}`,
          emailRecord: {
            ...emailPayload,
            fromAddress,
          },
        });
        return;
      }

      res.json({
        ok: true,
        deliveryMode: "outbox_generated",
        messageId: `noreply-${Date.now()}`,
        emailRecord: emailPayload,
      });
    } catch (error) {
      console.error("Employee access email generation error:", error);
      res.status(500).json({
        error: "Unable to generate automated no-reply access email.",
      });
    }
  });

  // Global error handler: never leak internal stack traces or details to clients
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      if (res.headersSent) return;

      const isPayloadTooLarge =
        (err as { type?: string })?.type === "entity.too.large" ||
        (err as { status?: number })?.status === 413;
      if (isPayloadTooLarge) {
        res.status(413).json({
          error: "Payload too large. Request body must be under 64KB.",
        });
        return;
      }

      if (
        err instanceof SyntaxError &&
        "body" in (err as unknown as Record<string, unknown>)
      ) {
        res.status(400).json({
          error: "Invalid JSON format in request body.",
        });
        return;
      }

      console.error("Unhandled internal server error:", err);

      const status =
        typeof (err as { status?: number })?.status === "number" &&
        (err as { status: number }).status >= 400 &&
        (err as { status: number }).status < 600
          ? (err as { status: number }).status
          : 500;

      res.status(status).json({
        error:
          status === 400
            ? "Invalid request."
            : "An unexpected error occurred. Please try again later.",
      });
    }
  );

  if (isProd) {
    const distDir = path.resolve(__dirname, "dist");
    const indexTemplate = fs.readFileSync(path.join(distDir, "index.html"), "utf8");
    // Route requests through the SEO-aware fallback so even `/` gets its
    // canonical metadata and crawlable HTML before the client app hydrates.
    app.use(express.static(distDir, { index: false }));
    app.get("*", (req, res) => {
      const siteOrigin = "https://bhoomibandhu.in";
      const publicPages: Record<
        string,
        { title: string; description: string; heading: string }
      > = {
        "/": {
          title: "BhoomiBandhu — A Trusted Friend for Every Indian Farmer",
          description:
            "BhoomiBandhu is a digital platform for Indian farmers, bringing government schemes, crop insurance, Kisan loans, crop guidance, and farmer support together in one place.",
          heading: "BhoomiBandhu: support for every Indian farmer",
        },
        "/schemes": {
          title: "Government Schemes for Farmers | BhoomiBandhu",
          description:
            "Explore central and state government schemes for farmers, including PM-KISAN, crop insurance, soil health, and irrigation support.",
          heading: "Government schemes for farmers",
        },
        "/loans": {
          title: "Agricultural Loans and Kisan Credit Card | BhoomiBandhu",
          description:
            "Explore agricultural financing information for Indian farmers, including Kisan Credit Card and crop loans.",
          heading: "Agricultural loans and Kisan Credit Card information",
        },
        "/insurance": {
          title: "Crop Insurance for Indian Farmers | BhoomiBandhu",
          description:
            "Learn about crop insurance options and agricultural protection resources for Indian farmers.",
          heading: "Crop insurance resources for farmers",
        },
        "/wellbeing": {
          title: "Farmer Well-Being Support | BhoomiBandhu",
          description:
            "Find farmer well-being resources, guided breathing exercises, and support information through BhoomiBandhu.",
          heading: "Well-being resources for farmers",
        },
        "/help": {
          title: "Farmer Help and Support | BhoomiBandhu",
          description:
            "Find help and support information for using BhoomiBandhu's farmer services.",
          heading: "BhoomiBandhu help and farmer support",
        },
      };
      const pathname = req.path.replace(/\/$/, "") || "/";
      const page = publicPages[pathname];
      const title = page?.title ?? "BhoomiBandhu";
      const description =
        page?.description ??
        "BhoomiBandhu provides digital services and support for Indian farmers.";
      const canonical = `${siteOrigin}${page ? pathname : "/"}`;
      const escapeHtml = (value: string) => value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");

      let html = indexTemplate
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
        .replace(/<meta\s+name="description"[\s\S]*?\/>/, `<meta name="description" content="${escapeHtml(description)}" />`)
        .replace(/<meta\s+name="robots"[^>]*\/>/, `<meta name="robots" content="${page ? "index, follow" : "noindex, nofollow"}" />`)
        .replace(/<link\s+rel="canonical"[^>]*\/>/, `<link rel="canonical" href="${canonical}" />`)
        .replace(/<meta\s+property="og:title"[\s\S]*?\/>/, `<meta property="og:title" content="${escapeHtml(title)}" />`)
        .replace(/<meta\s+property="og:description"[\s\S]*?\/>/, `<meta property="og:description" content="${escapeHtml(description)}" />`)
        .replace(/<meta\s+property="og:url"[^>]*\/>/, `<meta property="og:url" content="${canonical}" />`)
        .replace(/<meta\s+name="twitter:title"[\s\S]*?\/>/, `<meta name="twitter:title" content="${escapeHtml(title)}" />`)
        .replace(/<meta\s+name="twitter:description"[\s\S]*?\/>/, `<meta name="twitter:description" content="${escapeHtml(description)}" />`);

      const fallback = page
        ? `<main id="seo-fallback"><h1>${escapeHtml(page.heading)}</h1><p>${escapeHtml(page.description)}</p><nav aria-label="BhoomiBandhu services"><a href="/schemes">Farmer schemes</a> · <a href="/loans">Agricultural loans</a> · <a href="/insurance">Crop insurance</a> · <a href="/wellbeing">Farmer well-being</a> · <a href="/help">Help</a></nav></main>`
        : "";
      html = html.replace('<div id="root"></div>', `<div id="root">${fallback}</div>`);
      res.type("html").send(html);
    });
  } else if (process.env.API_ONLY !== "1") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BhoomiBandhu server running at http://localhost:${PORT}`);
  });
}

startServer();
