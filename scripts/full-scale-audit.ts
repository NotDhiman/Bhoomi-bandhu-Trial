import { getSql } from "../src/utils/db";

const API_BASE = "http://127.0.0.1:8080";
const PROXY_BASE = "http://localhost:3000";

interface TestCheck {
  suite: string;
  name: string;
  target: string;
  expected: string;
  actualStatus: number | string;
  passed: boolean;
  latencyMs: number;
  severity?: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
  notes?: string;
}

const checks: TestCheck[] = [];
const testRunId = Date.now();
const createdEmails: string[] = [];

function record(check: TestCheck) {
  checks.push(check);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return Number(sorted[idx].toFixed(2));
}

async function timedFetch(url: string, init?: RequestInit) {
  const start = performance.now();
  const res = await fetch(url, init);
  const text = await res.text();
  const latencyMs = Number((performance.now() - start).toFixed(2));
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return { res, text, json, latencyMs };
}

async function runE2EUserFlowSuite() {
  const email = `audit_e2e_${testRunId}@example.test`;
  createdEmails.push(email);

  // 1. Register via Vite proxy (:3000 -> :8080)
  const reg = await timedFetch(`${PROXY_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Audit E2E Farmer",
      email,
      password: "StrongPassword!123",
      role: "farmer",
      state: "Punjab",
      district: "Ludhiana",
    }),
  });
  record({
    suite: "E2E User Flow",
    name: "Register farmer via Vite proxy (:3000)",
    target: `${PROXY_BASE}/api/auth/register`,
    expected: "201 with sessionToken & state/district",
    actualStatus: reg.res.status,
    passed:
      reg.res.status === 201 &&
      Boolean(reg.json?.sessionToken) &&
      (reg.json?.account as Record<string, unknown>)?.state === "Punjab" &&
      (reg.json?.account as Record<string, unknown>)?.district === "Ludhiana",
    latencyMs: reg.latencyMs,
    severity: reg.res.status === 201 ? "INFO" : "CRITICAL",
    notes: reg.res.status === 201 ? "Persisted to Neon PostgreSQL" : reg.text.slice(0, 140),
  });

  // 2. Login with valid password
  const login = await timedFetch(`${PROXY_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "StrongPassword!123" }),
  });
  const token = String(login.json?.sessionToken || "");
  record({
    suite: "E2E User Flow",
    name: "Login with valid credentials",
    target: `${PROXY_BASE}/api/auth/login`,
    expected: "200 with HMAC Bearer token",
    actualStatus: login.res.status,
    passed: login.res.status === 200 && Boolean(token),
    latencyMs: login.latencyMs,
    severity: login.res.status === 200 ? "INFO" : "CRITICAL",
  });

  // 3. PATCH /api/auth/profile
  const patch = await timedFetch(`${PROXY_BASE}/api/auth/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: "Audit Updated Farmer",
      phone: "+91 9876500001",
      state: "Haryana",
      district: "Karnal",
      landSizeAcres: 7.5,
      primaryCrops: ["Wheat", "Mustard"],
      notificationsEnabled: false,
    }),
  });
  record({
    suite: "E2E User Flow",
    name: "PATCH /api/auth/profile updates all whitelisted fields",
    target: `${PROXY_BASE}/api/auth/profile`,
    expected: "200 with updated account",
    actualStatus: patch.res.status,
    passed:
      patch.res.status === 200 &&
      (patch.json?.account as Record<string, unknown>)?.name === "Audit Updated Farmer" &&
      (patch.json?.account as Record<string, unknown>)?.state === "Haryana" &&
      (patch.json?.account as Record<string, unknown>)?.notificationsEnabled === false,
    latencyMs: patch.latencyMs,
    severity: patch.res.status === 200 ? "INFO" : "HIGH",
  });

  // 4. GET /api/auth/me persistence check
  const me = await timedFetch(`${PROXY_BASE}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const meAcc = (me.json?.account || {}) as Record<string, unknown>;
  const persistedOk =
    me.res.status === 200 &&
    meAcc.name === "Audit Updated Farmer" &&
    meAcc.phone === "+91 9876500001" &&
    meAcc.state === "Haryana" &&
    meAcc.district === "Karnal" &&
    meAcc.landSizeAcres === 7.5 &&
    Array.isArray(meAcc.primaryCrops) &&
    meAcc.primaryCrops.join(",") === "Wheat,Mustard" &&
    meAcc.notificationsEnabled === false;
  record({
    suite: "E2E User Flow",
    name: "GET /api/auth/me verifies PostgreSQL persistence",
    target: `${PROXY_BASE}/api/auth/me`,
    expected: "200 matching PATCHed values",
    actualStatus: me.res.status,
    passed: persistedOk,
    latencyMs: me.latencyMs,
    severity: persistedOk ? "INFO" : "HIGH",
    notes: persistedOk ? "All 7 fields persisted across read-back" : me.text.slice(0, 140),
  });

  // 5. Invalid login (wrong password)
  const badLogin = await timedFetch(`${PROXY_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "WrongPassword999" }),
  });
  record({
    suite: "E2E User Flow",
    name: "Reject wrong password login",
    target: `${PROXY_BASE}/api/auth/login`,
    expected: "401",
    actualStatus: badLogin.res.status,
    passed: badLogin.res.status === 401,
    latencyMs: badLogin.latencyMs,
    severity: badLogin.res.status === 401 ? "INFO" : "CRITICAL",
  });

  // 6. Non-existent account login
  const missingLogin = await timedFetch(`${PROXY_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: `nonexistent_${testRunId}@example.test`,
      password: "Password123",
    }),
  });
  record({
    suite: "E2E User Flow",
    name: "Reject non-existent account login",
    target: `${PROXY_BASE}/api/auth/login`,
    expected: "404",
    actualStatus: missingLogin.res.status,
    passed: missingLogin.res.status === 404,
    latencyMs: missingLogin.latencyMs,
    severity: missingLogin.res.status === 404 ? "INFO" : "MEDIUM",
  });

  return { email, token };
}

async function runInjectionAndMalformedSuite(validToken: string) {
  const sqliPayloads = [
    "' OR 1=1 --",
    "'; DROP TABLE users;--",
    "admin' --",
    "1' UNION SELECT * FROM users--",
  ];

  for (const payload of sqliPayloads) {
    const loginRes = await timedFetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: payload, password: payload }),
    });
    const noSqlLeak = !/syntax error|postgres|relation|SELECT|DROP/i.test(loginRes.text);
    record({
      suite: "Injection & Malformed",
      name: `SQLi in /api/auth/login (${payload})`,
      target: `${API_BASE}/api/auth/login`,
      expected: "401/404 without SQL leak",
      actualStatus: loginRes.res.status,
      passed: (loginRes.res.status === 401 || loginRes.res.status === 404) && noSqlLeak,
      latencyMs: loginRes.latencyMs,
      severity: noSqlLeak ? "INFO" : "CRITICAL",
    });
  }

  const sqliRegEmail = `audit_sqli_${testRunId}@example.test`;
  createdEmails.push(sqliRegEmail);
  const sqliReg = await timedFetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "'; DROP TABLE users;--",
      email: sqliRegEmail,
      password: "Password123",
      role: "farmer",
      state: "' OR 1=1 --",
      district: "'; SELECT * FROM audit_logs;--",
    }),
  });
  const sql = getSql();
  const userCountAfterSqli = sql
    ? Number((await sql`SELECT COUNT(*)::int AS cnt FROM users`)[0]?.cnt ?? 0)
    : -1;
  record({
    suite: "Injection & Malformed",
    name: "SQLi strings in register name/state/district safely parameterized",
    target: `${API_BASE}/api/auth/register`,
    expected: "201/400 and users table intact",
    actualStatus: sqliReg.res.status,
    passed: (sqliReg.res.status === 201 || sqliReg.res.status === 400) && userCountAfterSqli > 0,
    latencyMs: sqliReg.latencyMs,
    severity: userCountAfterSqli > 0 ? "INFO" : "CRITICAL",
    notes: `users row count after SQLi attempt: ${userCountAfterSqli}`,
  });

  // XSS test on register and profile
  const xssPayload = `<script>alert(1)</script>`;
  const xssEmail = `audit_xss_${testRunId}@example.test`;
  createdEmails.push(xssEmail);
  const xssReg = await timedFetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: xssPayload,
      email: xssEmail,
      password: "Password123",
      role: "farmer",
      state: "Punjab",
    }),
  });
  const xssRegName = String((xssReg.json?.account as Record<string, unknown>)?.name || "");
  const xssPatch = await timedFetch(`${API_BASE}/api/auth/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${validToken}`,
    },
    body: JSON.stringify({ name: `<img src=x onerror=alert(1)>` }),
  });
  const xssPatchName = String((xssPatch.json?.account as Record<string, unknown>)?.name || "");
  const rawScriptStored = xssRegName.includes("<script>") || xssPatchName.includes("<img");
  record({
    suite: "Injection & Malformed",
    name: "XSS payload handling in register & profile",
    target: `${API_BASE}/api/auth/register & /profile`,
    expected: "HTML/script tags stripped or safely neutralized",
    actualStatus: `${xssReg.res.status} / ${xssPatch.res.status}`,
    passed: !rawScriptStored,
    latencyMs: Number(((xssReg.latencyMs + xssPatch.latencyMs) / 2).toFixed(2)),
    severity: rawScriptStored ? "MEDIUM" : "INFO",
    notes: rawScriptStored
      ? `Server stores/echoes raw HTML tags (${xssRegName}); React JSX escapes on render, but API-level HTML stripping is recommended.`
      : "HTML tags stripped cleanly",
  });

  const endpointCases: Array<{ path: string; method: string; headers: Record<string, string> }> = [
    { path: "/api/auth/register", method: "POST", headers: { "Content-Type": "application/json" } },
    { path: "/api/auth/login", method: "POST", headers: { "Content-Type": "application/json" } },
    {
      path: "/api/auth/profile",
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${validToken}` },
    },
  ];

  // Oversized (>64KB) JSON payloads
  const bigStr = "A".repeat(70 * 1024);
  for (const ep of endpointCases) {
    const bigRes = await timedFetch(`${API_BASE}${ep.path}`, {
      method: ep.method,
      headers: ep.headers,
      body: JSON.stringify({ name: bigStr, email: "big@example.test", password: "Password123" }),
    });
    record({
      suite: "Injection & Malformed",
      name: `Oversized (>64KB) JSON rejected on ${ep.method} ${ep.path}`,
      target: `${API_BASE}${ep.path}`,
      expected: "413 Payload Too Large",
      actualStatus: bigRes.res.status,
      passed: bigRes.res.status === 413,
      latencyMs: bigRes.latencyMs,
      severity: bigRes.res.status === 413 ? "INFO" : "MEDIUM",
    });
  }

  // Invalid JSON payloads
  for (const ep of endpointCases) {
    const badJson = await timedFetch(`${API_BASE}${ep.path}`, {
      method: ep.method,
      headers: ep.headers,
      body: "{bad json",
    });
    record({
      suite: "Injection & Malformed",
      name: `Invalid JSON rejected on ${ep.method} ${ep.path}`,
      target: `${API_BASE}${ep.path}`,
      expected: "400 Bad Request",
      actualStatus: badJson.res.status,
      passed: badJson.res.status === 400,
      latencyMs: badJson.latencyMs,
      severity: badJson.res.status === 400 ? "INFO" : "MEDIUM",
    });
  }
}

async function runAuthRbacAntiIdorSuite(userAEmail: string, userAToken: string) {
  // 1. Role escalation on self-registration
  for (const role of ["admin", "psychiatrist", "support", "support_staff"]) {
    const escEmail = `audit_esc_${role}_${testRunId}@example.test`;
    createdEmails.push(escEmail);
    const esc = await timedFetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `Escalation ${role}`,
        email: escEmail,
        password: "Password123",
        role,
      }),
    });
    record({
      suite: "Auth, RBAC & Anti-IDOR",
      name: `Reject self-registration for role="${role}"`,
      target: `${API_BASE}/api/auth/register`,
      expected: "403 Forbidden",
      actualStatus: esc.res.status,
      passed: esc.res.status === 403,
      latencyMs: esc.latencyMs,
      severity: esc.res.status === 403 ? "INFO" : "CRITICAL",
    });
  }

  // 2. Anti-IDOR cross-user & role tampering test
  const userBEmail = `audit_userb_${testRunId}@example.test`;
  createdEmails.push(userBEmail);
  const regB = await timedFetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "User B Original",
      email: userBEmail,
      password: "Password123",
      role: "farmer",
      state: "Gujarat",
    }),
  });
  const userBAcc = (regB.json?.account || {}) as Record<string, unknown>;
  const userBToken = String(regB.json?.sessionToken || "");

  const idorAttempt = await timedFetch(`${API_BASE}/api/auth/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${userAToken}`,
    },
    body: JSON.stringify({
      id: userBAcc.id,
      uid: userBAcc.id,
      email: userBEmail,
      role: "admin",
      name: "IDOR Overwrite Attempt",
    }),
  });
  const idorRole = (idorAttempt.json?.account as Record<string, unknown>)?.role;
  const idorEmail = (idorAttempt.json?.account as Record<string, unknown>)?.email;

  // Verify User B is untouched
  const checkB = await timedFetch(`${API_BASE}/api/auth/me`, {
    headers: { Authorization: `Bearer ${userBToken}` },
  });
  const bName = (checkB.json?.account as Record<string, unknown>)?.name;
  const antiIdorOk =
    idorAttempt.res.status === 200 &&
    idorRole === "farmer" &&
    idorEmail === userAEmail &&
    bName === "User B Original";
  record({
    suite: "Auth, RBAC & Anti-IDOR",
    name: "Anti-IDOR & role immutability on PATCH /api/auth/profile",
    target: `${API_BASE}/api/auth/profile`,
    expected: "Target derived strictly from token; User B & role untouched",
    actualStatus: idorAttempt.res.status,
    passed: antiIdorOk,
    latencyMs: idorAttempt.latencyMs,
    severity: antiIdorOk ? "INFO" : "CRITICAL",
    notes: antiIdorOk
      ? `Returned account email=${idorEmail}, role=${idorRole}; User B name remained "${bName}"`
      : `IDOR leak detected: email=${idorEmail}, role=${idorRole}, bName=${bName}`,
  });

  // 3. Missing / tampered bearer tokens
  const badTokens = [
    { label: "missing Authorization header", header: undefined },
    { label: "malformed Bearer header", header: "Bearer " },
    { label: "tampered JWT/HMAC token", header: "Bearer eyJ1aWQiOiJwZ18xIn0.tampered_sig" },
  ];
  for (const t of badTokens) {
    const r = await timedFetch(`${API_BASE}/api/auth/me`, {
      headers: t.header ? { Authorization: t.header } : undefined,
    });
    record({
      suite: "Auth, RBAC & Anti-IDOR",
      name: `Reject ${t.label} on /api/auth/me`,
      target: `${API_BASE}/api/auth/me`,
      expected: "401 Unauthorized",
      actualStatus: r.res.status,
      passed: r.res.status === 401,
      latencyMs: r.latencyMs,
      severity: r.res.status === 401 ? "INFO" : "CRITICAL",
    });
  }

  // Admin endpoint unauthorized check
  const adminUnauth = await timedFetch(`${API_BASE}/api/admin/send-employee-access-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      employeeName: "Test Emp",
      employeeEmail: "emp@example.test",
      tempPassword: "TempPassword123!",
      previewOnly: true,
    }),
  });
  record({
    suite: "Auth, RBAC & Anti-IDOR",
    name: "Reject unauthenticated request to /api/admin/send-employee-access-email",
    target: `${API_BASE}/api/admin/send-employee-access-email`,
    expected: "401/403",
    actualStatus: adminUnauth.res.status,
    passed: adminUnauth.res.status === 401 || adminUnauth.res.status === 403,
    latencyMs: adminUnauth.latencyMs,
    severity: adminUnauth.res.status === 401 || adminUnauth.res.status === 403 ? "INFO" : "CRITICAL",
  });

  // Security headers & cookie inspection
  const hdrRes = await fetch(`${PROXY_BASE}/api/health`);
  const permPolicy = hdrRes.headers.get("permissions-policy") || "";
  const xfo = hdrRes.headers.get("x-frame-options") || "";
  const xcto = hdrRes.headers.get("x-content-type-options") || "";
  const setCookie = hdrRes.headers.get("set-cookie");
  const headersOk =
    permPolicy.includes("microphone=(self)") && xfo === "DENY" && xcto === "nosniff";
  record({
    suite: "Auth, RBAC & Anti-IDOR",
    name: "HTTP security headers & cookie check",
    target: `${PROXY_BASE}/api/health`,
    expected: "Permissions-Policy microphone=(self), X-Frame-Options DENY, nosniff",
    actualStatus: hdrRes.status,
    passed: headersOk,
    latencyMs: 0,
    severity: headersOk ? "INFO" : "MEDIUM",
    notes: `Permissions-Policy="${permPolicy}", X-Frame-Options="${xfo}", Set-Cookie=${setCookie ?? "none (Bearer token auth)"}`,
  });

  // 4. Verify audit_logs persisted events
  const sql = getSql();
  let loggedEvents: string[] = [];
  if (sql) {
    const rows = await sql<{ event_type: string; cnt: number }[]>`
      SELECT event_type, COUNT(*)::int AS cnt
      FROM audit_logs
      WHERE email = ANY(${createdEmails})
      GROUP BY event_type
    `;
    loggedEvents = rows.map((r) => `${r.event_type}:${r.cnt}`);
  }
  const hasAllAuditEvents =
    loggedEvents.some((e) => e.startsWith("register:")) &&
    loggedEvents.some((e) => e.startsWith("login:")) &&
    loggedEvents.some((e) => e.startsWith("login_failed:")) &&
    loggedEvents.some((e) => e.startsWith("profile_update:")) &&
    loggedEvents.some((e) => e.startsWith("role_rejected:"));
  record({
    suite: "Auth, RBAC & Anti-IDOR",
    name: "audit_logs records register, login, login_failed, profile_update, role_rejected",
    target: "PostgreSQL audit_logs",
    expected: "All 5 event types logged",
    actualStatus: loggedEvents.join(", ") || "none",
    passed: hasAllAuditEvents,
    latencyMs: 0,
    severity: hasAllAuditEvents ? "INFO" : "MEDIUM",
  });
}

async function runConcurrencyLoadSuite() {
  // Dedicated user so rate limiter state starts clean at 0/60
  const loadEmail = `audit_load_${testRunId}@example.test`;
  createdEmails.push(loadEmail);
  const reg = await timedFetch(`${API_BASE}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Load Test User",
      email: loadEmail,
      password: "Password123",
      role: "farmer",
      state: "Maharashtra",
    }),
  });
  const loadToken = String(reg.json?.sessionToken || "");

  // Fire 100 concurrent requests: 30 /api/health + 70 authenticated /api/auth/me
  const healthJobs = Array.from({ length: 30 }, () =>
    timedFetch(`${API_BASE}/api/health`).then((r) => ({ kind: "health", ...r }))
  );
  const meJobs = Array.from({ length: 70 }, () =>
    timedFetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loadToken}` },
    }).then((r) => ({ kind: "me", ...r }))
  );

  const loadStart = performance.now();
  const results = await Promise.all([...healthJobs, ...meJobs]);
  const totalWallMs = Number((performance.now() - loadStart).toFixed(2));

  const healthResults = results.filter((r) => r.kind === "health");
  const meResults = results.filter((r) => r.kind === "me");

  const statusCounts = (arr: typeof results) => {
    const counts: Record<string, number> = {};
    for (const r of arr) {
      counts[String(r.res.status)] = (counts[String(r.res.status)] || 0) + 1;
    }
    return counts;
  };

  const healthLat = healthResults.map((r) => r.latencyMs).sort((a, b) => a - b);
  const meLat = meResults.map((r) => r.latencyMs).sort((a, b) => a - b);
  const allLat = results.map((r) => r.latencyMs).sort((a, b) => a - b);

  const healthStatuses = statusCounts(healthResults);
  const meStatuses = statusCounts(meResults);
  const has5xx = results.some((r) => r.res.status >= 500);
  const triggered429 = (meStatuses["429"] || 0) > 0;
  const has200Me = (meStatuses["200"] || 0) > 0;

  record({
    suite: "Concurrency & Load",
    name: "100 concurrent requests (30 /api/health + 70 /api/auth/me) without 5xx",
    target: `${API_BASE}/api/health & /api/auth/me`,
    expected: "Zero 5xx, Neon pool stable, 200s + 429 rate-limit triggers on /api/auth/me",
    actualStatus: `health=${JSON.stringify(healthStatuses)}, me=${JSON.stringify(meStatuses)}`,
    passed: !has5xx && has200Me && triggered429 && (healthStatuses["200"] || 0) === 30,
    latencyMs: totalWallMs,
    severity: has5xx ? "CRITICAL" : !triggered429 ? "MEDIUM" : "INFO",
    notes: `Wall=${totalWallMs}ms | All p50=${percentile(allLat, 50)}ms p95=${percentile(allLat, 95)}ms | /health p50=${percentile(healthLat, 50)}ms p95=${percentile(healthLat, 95)}ms | /me p50=${percentile(meLat, 50)}ms p95=${percentile(meLat, 95)}ms max=${meLat[meLat.length - 1] ?? 0}ms`,
  });

  return {
    totalWallMs,
    healthStatuses,
    meStatuses,
    allP50: percentile(allLat, 50),
    allP95: percentile(allLat, 95),
    healthP50: percentile(healthLat, 50),
    healthP95: percentile(healthLat, 95),
    meP50: percentile(meLat, 50),
    meP95: percentile(meLat, 95),
    meMax: meLat[meLat.length - 1] ?? 0,
  };
}

async function cleanup() {
  const sql = getSql();
  if (!sql || createdEmails.length === 0) return;
  await sql`DELETE FROM users WHERE email = ANY(${createdEmails})`;
  await sql`DELETE FROM audit_logs WHERE email = ANY(${createdEmails})`;
}

async function main() {
  const e2e = await runE2EUserFlowSuite();
  await runInjectionAndMalformedSuite(e2e.token);
  await runAuthRbacAntiIdorSuite(e2e.email, e2e.token);
  const loadMetrics = await runConcurrencyLoadSuite();
  await cleanup();

  const passed = checks.filter((c) => c.passed).length;
  const failed = checks.filter((c) => !c.passed).length;

  console.log(
    JSON.stringify(
      {
        summary: {
          totalChecks: checks.length,
          passed,
          failed,
        },
        loadMetrics,
        checks,
      },
      null,
      2
    )
  );
  process.exit(0);
}

main().catch(async (err) => {
  console.error("Audit script fatal error:", err);
  await cleanup().catch(() => {});
  process.exit(1);
});
