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
    console.log("[db] Neon PostgreSQL connected & users + audit_logs tables ready.");
    return true;
  })().catch((err) => {
    initializedPromise = null;
    console.error("[db] Failed to initialize PostgreSQL:", err);
    throw err;
  });

  return initializedPromise;
}

export async function findUserByEmail(email: string): Promise<DbUserRow | null> {
  const sql = getSql();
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
