import postgres from "postgres";
import crypto from "node:crypto";

declare const Bun:
  | {
      password: {
        hash(password: string): Promise<string>;
        verify(password: string, hash: string): Promise<boolean>;
      };
    }
  | undefined;

export async function hashPassword(password: string): Promise<string> {
  if (typeof Bun !== "undefined" && Bun?.password) {
    return Bun.password.hash(password);
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  if (hash.startsWith("scrypt:")) {
    const [, salt, expectedHex] = hash.split(":");
    if (!salt || !expectedHex) return false;
    const computed = crypto.scryptSync(password, salt, 64).toString("hex");
    const a = Buffer.from(computed, "hex");
    const b = Buffer.from(expectedHex, "hex");
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (typeof Bun !== "undefined" && Bun?.password) {
    return Bun.password.verify(password, hash);
  }
  return false;
}

export interface DbUserRow {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  role: string;
  location: string | null;
  state: string | null;
  district: string | null;
  land_size: string | null;
  crops: string | null;
  phone: string | null;
  alerts_enabled: boolean | null;
  created_at: Date | string;
}

export function sanitizeDatabaseUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.searchParams.delete("channel_binding");
    return parsed.toString();
  } catch {
    return rawUrl.trim();
  }
}

let sqlInstance: ReturnType<typeof postgres> | null = null;
let initializedPromise: Promise<boolean> | null = null;

export function getSql(): ReturnType<typeof postgres> | null {
  if (sqlInstance) return sqlInstance;
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (!rawUrl) return null;

  const cleanedUrl = sanitizeDatabaseUrl(rawUrl);
  sqlInstance = postgres(cleanedUrl, {
    ssl: "require",
    max: 10,
    idle_timeout: 20,
    connect_timeout: 15,
  });
  return sqlInstance;
}

export async function initDatabase(): Promise<boolean> {
  if (initializedPromise) return initializedPromise;

  initializedPromise = (async () => {
    const sql = getSql();
    if (!sql) {
      console.warn("[db] DATABASE_URL is not set; PostgreSQL persistence disabled.");
      return false;
    }

    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'farmer',
        location VARCHAR(255),
        state VARCHAR(100),
        district VARCHAR(100),
        land_size VARCHAR(100),
        crops VARCHAR(255),
        phone VARCHAR(30),
        alerts_enabled BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS state VARCHAR(100)`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS district VARCHAR(100)`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS alerts_enabled BOOLEAN DEFAULT TRUE`;
    await sql`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id SERIAL PRIMARY KEY,
        user_id INTEGER,
        email VARCHAR(255),
        event_type VARCHAR(80) NOT NULL,
        ip_address VARCHAR(100),
        details TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS chat_quota_logs (
        id SERIAL PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_chat_quota_logs_user_created
      ON chat_quota_logs (user_id, created_at)
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS chat_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_chat_sessions_user_updated
      ON chat_sessions (user_id, updated_at DESC)
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS chat_messages (
        id SERIAL PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        role TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created
      ON chat_messages (session_id, created_at ASC)
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id
      ON chat_messages (user_id)
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS auth_rate_limit_buckets (
        key_hash CHAR(64) PRIMARY KEY,
        tokens DOUBLE PRECISION NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        allowed BOOLEAN NOT NULL DEFAULT TRUE
      )
    `;
    await sql`
      CREATE INDEX IF NOT EXISTS idx_auth_rate_limit_buckets_updated
      ON auth_rate_limit_buckets (updated_at)
    `;
    console.log("[db] Neon PostgreSQL connected & application tables ready.");
    return true;
  })().catch((err) => {
    initializedPromise = null;
    console.error("[db] Failed to initialize PostgreSQL:", err);
    throw err;
  });

  return initializedPromise;
}

let authRateLimitCleanupCounter = 0;

export async function checkSharedAuthRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  if (!Number.isSafeInteger(maxRequests) || maxRequests < 1 || windowMs < 1000) {
    throw new Error("Invalid shared rate limit configuration.");
  }

  const initialized = await initDatabase();
  const sql = getSql();
  if (!initialized || !sql) {
    throw new Error("Shared authentication rate limiting requires PostgreSQL.");
  }

  const keyHash = crypto.createHash("sha256").update(key).digest("hex");
  const refillPerSecond = maxRequests / (windowMs / 1000);
  const [row] = await sql`
    INSERT INTO auth_rate_limit_buckets (key_hash, tokens, updated_at, allowed)
    VALUES (${keyHash}, ${Math.max(0, maxRequests - 1)}, NOW(), TRUE)
    ON CONFLICT (key_hash) DO UPDATE SET
      allowed = LEAST(
        ${maxRequests}::double precision,
        auth_rate_limit_buckets.tokens + GREATEST(
          0::double precision,
          EXTRACT(EPOCH FROM (NOW() - auth_rate_limit_buckets.updated_at)) * ${refillPerSecond}::double precision
        )
      ) >= 1::double precision,
      tokens = CASE
        WHEN LEAST(
          ${maxRequests}::double precision,
          auth_rate_limit_buckets.tokens + GREATEST(
            0::double precision,
            EXTRACT(EPOCH FROM (NOW() - auth_rate_limit_buckets.updated_at)) * ${refillPerSecond}::double precision
          )
        ) >= 1::double precision THEN LEAST(
          ${maxRequests}::double precision,
          auth_rate_limit_buckets.tokens + GREATEST(
            0::double precision,
            EXTRACT(EPOCH FROM (NOW() - auth_rate_limit_buckets.updated_at)) * ${refillPerSecond}::double precision
          )
        ) - 1::double precision
        ELSE LEAST(
          ${maxRequests}::double precision,
          auth_rate_limit_buckets.tokens + GREATEST(
            0::double precision,
            EXTRACT(EPOCH FROM (NOW() - auth_rate_limit_buckets.updated_at)) * ${refillPerSecond}::double precision
          )
        )
      END,
      updated_at = NOW()
    RETURNING allowed, tokens
  `;

  if (!row) throw new Error("Shared authentication rate limit could not be recorded.");

  authRateLimitCleanupCounter += 1;
  if (authRateLimitCleanupCounter >= 250) {
    authRateLimitCleanupCounter = 0;
    try {
      await sql`
        DELETE FROM auth_rate_limit_buckets
        WHERE updated_at < NOW() - INTERVAL '24 hours'
      `;
    } catch (error) {
      console.warn("[security] Could not clean expired rate-limit buckets:", error);
    }
  }

  const tokens = Number(row.tokens);
  return {
    allowed: Boolean(row.allowed),
    retryAfterSec: row.allowed
      ? 0
      : Math.max(1, Math.ceil((1 - tokens) / refillPerSecond)),
  };
}

  const sql = getSql();
export async function findUserByEmail(email: string): Promise<DbUserRow | null> {
  if (!sql) return null;
  await initDatabase();
  const rows = await sql<DbUserRow[]>`
    SELECT id, email, password_hash, name, role, location, state, district, land_size, crops, phone, alerts_enabled, created_at
    FROM users
    WHERE email = ${email.trim().toLowerCase()}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function recordAuditLog(input: {
  userId?: number | null;
  email?: string | null;
  eventType: string;
  ipAddress?: string | null;
  details?: string | null;
}): Promise<void> {
  try {
    const sql = getSql();
    if (!sql) return;
    await initDatabase();
    await sql`
      INSERT INTO audit_logs (user_id, email, event_type, ip_address, details)
      VALUES (
        ${input.userId ?? null},
        ${input.email ? input.email.trim().toLowerCase().slice(0, 255) : null},
        ${input.eventType.trim().slice(0, 80)},
        ${input.ipAddress ? input.ipAddress.trim().slice(0, 100) : null},
        ${input.details ? input.details.trim().slice(0, 500) : null}
      )
    `;
  } catch {
    // Non-blocking audit log write; never expose SQL errors
  }
}

export async function createDbUser(input: {
  email: string;
  passwordHash: string;
  name: string;
  role: string;
  state?: string | null;
  district?: string | null;
  location?: string | null;
  landSize?: string | null;
  crops?: string | null;
  phone?: string | null;
}): Promise<DbUserRow> {
  const sql = getSql();
  if (!sql) {
    throw new Error("Database connection is not configured.");
  }
  await initDatabase();
  const rows = await sql<DbUserRow[]>`
    INSERT INTO users (email, password_hash, name, role, location, state, district, land_size, crops, phone)
    VALUES (
      ${input.email.trim().toLowerCase()},
      ${input.passwordHash},
      ${input.name.trim()},
      ${input.role},
      ${input.location ?? null},
      ${input.state ?? null},
      ${input.district ?? null},
      ${input.landSize ?? null},
      ${input.crops ?? null},
      ${input.phone ?? null}
    )
    RETURNING id, email, password_hash, name, role, location, state, district, land_size, crops, phone, alerts_enabled, created_at
  `;
  return rows[0];
}

export async function updateDbUserPassword(
  email: string,
  passwordHash: string
): Promise<DbUserRow | null> {
  const sql = getSql();
  if (!sql) return null;
  await initDatabase();
  const rows = await sql<DbUserRow[]>`
    UPDATE users
    SET password_hash = ${passwordHash}
    WHERE email = ${email.trim().toLowerCase()}
    RETURNING id, email, password_hash, name, role, location, state, district, land_size, crops, phone, alerts_enabled, created_at
  `;
  return rows[0] ?? null;
}

export async function upsertGoogleDbUser(input: {
  email: string;
  name: string;
  role: string;
  state?: string | null;
  district?: string | null;
  location?: string | null;
}): Promise<DbUserRow> {
  const sql = getSql();
  if (!sql) {
    throw new Error("Database connection is not configured.");
  }
  await initDatabase();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim() || "Kisan Friend";
  const cleanState = input.state?.trim() || null;
  const cleanDistrict = input.district?.trim() || null;
  const cleanLocation =
    input.location?.trim() ||
    ([cleanDistrict, cleanState].filter(Boolean).join(", ") || null);

  const rows = await sql<DbUserRow[]>`
    INSERT INTO users (email, password_hash, name, role, location, state, district, land_size, crops, phone)
    VALUES (
      ${cleanEmail},
      ${"GOOGLE_OAUTH_USER"},
      ${cleanName},
      ${input.role},
      ${cleanLocation},
      ${cleanState},
      ${cleanDistrict},
      ${input.role === "farmer" ? "2.5" : "0"},
      ${input.role === "farmer" ? "Wheat" : ""},
      ${null}
    )
    ON CONFLICT (email) DO UPDATE SET
      name = COALESCE(NULLIF(EXCLUDED.name, ''), users.name),
      state = COALESCE(NULLIF(EXCLUDED.state, ''), users.state),
      district = COALESCE(NULLIF(EXCLUDED.district, ''), users.district),
      location = COALESCE(NULLIF(EXCLUDED.location, ''), users.location)
    RETURNING id, email, password_hash, name, role, location, state, district, land_size, crops, phone, alerts_enabled, created_at
  `;
  return rows[0];
}

export async function updateDbUserProfileByAuth(
  auth: { uid?: string; email?: string },
  updates: {
    name?: string;
    phone?: string;
    state?: string;
    district?: string;
    landSizeAcres?: number;
    primaryCrops?: string[];
    notificationsEnabled?: boolean;
  }
): Promise<DbUserRow | null> {
  const sql = getSql();
  if (!sql) return null;
  await initDatabase();

  let existing: DbUserRow | null = null;
  const pgIdMatch = auth.uid?.match(/^pg_(\d+)$/);
  if (pgIdMatch) {
    const idNum = Number.parseInt(pgIdMatch[1], 10);
    const byId = await sql<DbUserRow[]>`
      SELECT id, email, password_hash, name, role, location, state, district, land_size, crops, phone, alerts_enabled, created_at
      FROM users
      WHERE id = ${idNum}
      LIMIT 1
    `;
    existing = byId[0] ?? null;
  }
  if (!existing && auth.email) {
    existing = await findUserByEmail(auth.email);
  }
  if (!existing) return null;

  const nextName =
    updates.name !== undefined
      ? updates.name.trim().slice(0, 100) || existing.name
      : existing.name;
  const nextPhone =
    updates.phone !== undefined
      ? updates.phone.trim().slice(0, 30)
      : existing.phone;
  const nextState =
    updates.state !== undefined
      ? updates.state.trim().slice(0, 100)
      : existing.state;
  const nextDistrict =
    updates.district !== undefined
      ? updates.district.trim().slice(0, 100)
      : existing.district;
  const nextLocation =
    [nextDistrict, nextState].filter(Boolean).join(", ") || existing.location;
  const nextLandSize =
    updates.landSizeAcres !== undefined
      ? String(updates.landSizeAcres)
      : existing.land_size;
  const nextCrops =
    updates.primaryCrops !== undefined
      ? updates.primaryCrops.slice(0, 10).join(", ")
      : existing.crops;
  const nextAlerts =
    updates.notificationsEnabled !== undefined
      ? updates.notificationsEnabled
      : existing.alerts_enabled ?? true;

  const rows = await sql<DbUserRow[]>`
    UPDATE users
    SET
      name = ${nextName},
      phone = ${nextPhone},
      state = ${nextState},
      district = ${nextDistrict},
      location = ${nextLocation},
      land_size = ${nextLandSize},
      crops = ${nextCrops},
      alerts_enabled = ${nextAlerts}
    WHERE id = ${existing.id}
    RETURNING id, email, password_hash, name, role, location, state, district, land_size, crops, phone, alerts_enabled, created_at
  `;
  return rows[0] ?? null;
}

export async function updateDbUserProfile(
  email: string,
  updates: {
    name?: string;
    phone?: string;
    state?: string;
    district?: string;
    landSizeAcres?: number;
    primaryCrops?: string[];
    notificationsEnabled?: boolean;
  }
): Promise<DbUserRow | null> {
  return updateDbUserProfileByAuth({ email }, updates);
}

export const CHAT_QUOTA_LIMIT = 7;
export const CHAT_QUOTA_WINDOW_MS = 5 * 60 * 60 * 1000;

export interface ChatQuotaStatus {
  limit: number;
  used: number;
  remaining: number;
  resetAt: string | null;
}

export async function getChatQuotaStatus(
  userId: string
): Promise<ChatQuotaStatus> {
  const sql = getSql();
  if (!sql || !userId.trim()) {
    return { limit: CHAT_QUOTA_LIMIT, used: 0, remaining: CHAT_QUOTA_LIMIT, resetAt: null };
  }
  await initDatabase();
  const rows = await sql<{ created_at: Date | string }[]>`
    SELECT created_at
    FROM chat_quota_logs
    WHERE user_id = ${userId.trim()}
      AND created_at >= NOW() - INTERVAL '5 hours'
    ORDER BY created_at ASC
  `;
  const used = rows.length;
  const remaining = Math.max(0, CHAT_QUOTA_LIMIT - used);
  const resetAt =
    used >= CHAT_QUOTA_LIMIT && rows[0]?.created_at
      ? new Date(new Date(rows[0].created_at).getTime() + CHAT_QUOTA_WINDOW_MS).toISOString()
      : rows[0]?.created_at
      ? new Date(new Date(rows[0].created_at).getTime() + CHAT_QUOTA_WINDOW_MS).toISOString()
      : null;

  return {
    limit: CHAT_QUOTA_LIMIT,
    used,
    remaining,
    resetAt,
  };
}

export async function recordChatQuotaUsage(
  userId: string
): Promise<ChatQuotaStatus> {
  const sql = getSql();
  if (!sql || !userId.trim()) {
    return { limit: CHAT_QUOTA_LIMIT, used: 0, remaining: CHAT_QUOTA_LIMIT, resetAt: null };
  }
  await initDatabase();
  await sql`
    INSERT INTO chat_quota_logs (user_id)
    VALUES (${userId.trim()})
  `;
  return getChatQuotaStatus(userId);
}

export interface DbChatSession {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbChatMessage {
  id: number;
  sessionId: string;
  role: "user" | "model";
  text: string;
  createdAt: string;
}

export async function listChatSessions(
  userId: string
): Promise<DbChatSession[]> {
  const sql = getSql();
  if (!sql || !userId.trim()) return [];
  await initDatabase();
  const rows = await sql<
    Array<{
      id: string;
      user_id: string;
      title: string;
      created_at: Date | string;
      updated_at: Date | string;
    }>
  >`
    SELECT id, user_id, title, created_at, updated_at
    FROM chat_sessions
    WHERE user_id = ${userId.trim()}
    ORDER BY updated_at DESC
    LIMIT 50
  `;
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
  }));
}

export async function getChatSessionWithMessages(
  userId: string,
  sessionId: string
): Promise<{ session: DbChatSession; messages: DbChatMessage[] } | null> {
  const sql = getSql();
  if (!sql || !userId.trim() || !sessionId.trim()) return null;
  await initDatabase();

  const sessionRows = await sql<
    Array<{
      id: string;
      user_id: string;
      title: string;
      created_at: Date | string;
      updated_at: Date | string;
    }>
  >`
    SELECT id, user_id, title, created_at, updated_at
    FROM chat_sessions
    WHERE id = ${sessionId.trim()} AND user_id = ${userId.trim()}
    LIMIT 1
  `;
  const s = sessionRows[0];
  if (!s) return null;

  const msgRows = await sql<
    Array<{
      id: number;
      session_id: string;
      role: string;
      text: string;
      created_at: Date | string;
    }>
  >`
    SELECT id, session_id, role, text, created_at
    FROM chat_messages
    WHERE session_id = ${s.id} AND user_id = ${userId.trim()}
    ORDER BY created_at ASC, id ASC
    LIMIT 200
  `;

  return {
    session: {
      id: s.id,
      userId: s.user_id,
      title: s.title,
      createdAt: new Date(s.created_at).toISOString(),
      updatedAt: new Date(s.updated_at).toISOString(),
    },
    messages: msgRows.map((m) => ({
      id: m.id,
      sessionId: m.session_id,
      role: m.role === "user" ? "user" : "model",
      text: m.text,
      createdAt: new Date(m.created_at).toISOString(),
    })),
  };
}

export async function deleteChatSession(
  userId: string,
  sessionId: string
): Promise<boolean> {
  const sql = getSql();
  if (!sql || !userId.trim() || !sessionId.trim()) return false;
  await initDatabase();
  const deleted = await sql<Array<{ id: string }>>`
    DELETE FROM chat_sessions
    WHERE id = ${sessionId.trim()} AND user_id = ${userId.trim()}
    RETURNING id
  `;
  return deleted.length > 0;
}

export async function saveChatTurn(input: {
  userId: string;
  sessionId?: string | null;
  titleSeed: string;
  userText: string;
  modelText: string;
}): Promise<string> {
  const sql = getSql();
  const cleanUserId = input.userId.trim();
  const candidateId = input.sessionId?.trim();
  const fallbackId = `chat_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
  if (!sql || !cleanUserId) {
    return candidateId || fallbackId;
  }
  await initDatabase();

  let activeSessionId = "";
  if (candidateId && /^[a-zA-Z0-9_-]{3,100}$/.test(candidateId)) {
    const existing = await sql<Array<{ id: string }>>`
      SELECT id
      FROM chat_sessions
      WHERE id = ${candidateId} AND user_id = ${cleanUserId}
      LIMIT 1
    `;
    if (existing[0]?.id) {
      activeSessionId = existing[0].id;
      await sql`
        UPDATE chat_sessions
        SET updated_at = NOW()
        WHERE id = ${activeSessionId} AND user_id = ${cleanUserId}
      `;
    }
  }

  if (!activeSessionId) {
    activeSessionId = fallbackId;
    const cleanTitle = input.titleSeed.trim().slice(0, 80) || "Farm Conversation";
    await sql`
      INSERT INTO chat_sessions (id, user_id, title)
      VALUES (${activeSessionId}, ${cleanUserId}, ${cleanTitle})
    `;
  }

  await sql`
    INSERT INTO chat_messages (session_id, user_id, role, text)
    VALUES
      (${activeSessionId}, ${cleanUserId}, ${"user"}, ${input.userText}),
      (${activeSessionId}, ${cleanUserId}, ${"model"}, ${input.modelText})
  `;

  return activeSessionId;
}

export function toPublicDbAccount(row: DbUserRow) {
  const role =
    row.role === "warehouse_owner" ||
    row.role === "psychiatrist" ||
    row.role === "support_staff"
      ? row.role
      : "farmer";
  const badge =
    role === "warehouse_owner"
      ? "Warehouse"
      : role === "psychiatrist"
      ? "Doctor"
      : role === "support_staff"
      ? "Support Staff"
      : "Farmer";

  const locationParts = (row.location || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const district =
    row.district?.trim() || (locationParts.length > 1 ? locationParts[0] : "");
  const state =
    row.state?.trim() ||
    (locationParts.length > 1
      ? locationParts.slice(1).join(", ")
      : locationParts[0] || "");

  const parsedLand = Number.parseFloat(row.land_size || "");
  const landSizeAcres = Number.isFinite(parsedLand)
    ? parsedLand
    : role === "farmer"
    ? 2.5
    : 0;
  const primaryCrops = (row.crops || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    id: `pg_${row.id}`,
    role,
    label: role === "support_staff" ? "Support Employee" : `${badge} Account`,
    badge,
    name: row.name,
    email: row.email,
    state,
    district,
    phone: row.phone || "",
    landSizeAcres,
    primaryCrops,
    notificationsEnabled: row.alerts_enabled ?? true,
    mustChangePassword: false,
    summary: "Registered BhoomiBandhu account.",
  };
}
