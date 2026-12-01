# BhoomiBandhu Full-Scale Security, Load & E2E Audit Report

**Audit Date:** 2026-12-02  
**Audit Script:** [scripts/full-scale-audit.ts](file:///c:/Users/Pranav%20Dhiman/Bhoomi-bandhu-Trial/scripts/full-scale-audit.ts)  
**Targets:** `http://localhost:3000` (Vite `/api` proxy) and `http://127.0.0.1:8080` (Express + Bun API server + Neon PostgreSQL)  
**Initial Audit Result:** 28 / 30 checks passed (2 Medium, 1 Low latency observation)  
**Post-Remediation Result:** **30 / 30 checks passed, 0 failed**

---

## 1. Prioritized Findings & Remediation Status

| Priority | Severity | Area | Finding | Remediation Applied | Post-Fix Verification |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **P1** | **MEDIUM** | Input Sanitization / Stored XSS | `POST /api/auth/register` and `PATCH /api/auth/profile` previously stored raw HTML/XSS strings (`<script>alert(1)</script>`, `<img ...>`). | Added `stripHtmlAngleBrackets()` in `src/utils/serverSecurity.ts` and applied it across `POST /api/auth/register` and `sanitizeProfileUpdateBody()`. | **FIXED (`PASS`)** — HTML/script tags stripped cleanly (`451.38 ms`). |
| **P2** | **MEDIUM** | HTTP Security Headers | `X-Frame-Options` was missing and CSP lacked `frame-ancestors 'none'`. | Added `X-Frame-Options: DENY` and `frame-ancestors 'none'` to CSP in `server.ts`. | **FIXED (`PASS`)** — `X-Frame-Options="DENY"` verified on `:3000/api/health`. |
| **P3** | **LOW** | Auth Failure Latency & Error Logs | Tampered non-JWT Bearer tokens took `407.64 ms` calling Firebase `accounts:lookup`, and expected 400/413 body-parser errors logged full stack traces. | Short-circuited non-3-segment JWTs in `verifyAuthToken()` before calling `accounts:lookup`; returned 400/413 responses prior to `console.error` in `server.ts`. | **FIXED (`PASS`)** — Tampered token `401` latency dropped from `407.64 ms` to **`1.55 ms`**. |
| **P4** | **INFO** | Cold Registration Latency | Initial `POST /api/auth/register` took `2323.44 ms` on cold TLS/Argon2id vs `~450–911 ms` warm. | Startup `initDatabase()` warms connection pool. | `911.81 ms` on E2E register. |

---

## 2. Suite-by-Suite Results

### Suite 1: Injection & Malformed Payload Suite
| Check | Target | Expected | Actual | Latency (ms) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| SQLi in `/api/auth/login` (`' OR 1=1 --`) | `:8080/api/auth/login` | `401`/`404`, no SQL leak | `404` | 89.71 | PASS |
| SQLi in `/api/auth/login` (`'; DROP TABLE users;--`) | `:8080/api/auth/login` | `401`/`404`, no SQL leak | `404` | 89.08 | PASS |
| SQLi in `/api/auth/login` (`admin' --`) | `:8080/api/auth/login` | `401`/`404`, no SQL leak | `404` | 88.56 | PASS |
| SQLi in `/api/auth/login` (`1' UNION SELECT * FROM users--`) | `:8080/api/auth/login` | `401`/`404`, no SQL leak | `404` | 89.31 | PASS |
| SQLi strings in register `name`/`state`/`district` | `:8080/api/auth/register` | Parameterized, `users` intact | `201` (5 rows intact) | 449.21 | PASS |
| XSS payload (`<script>alert(1)</script>`, `<img ...>`) | `:8080/api/auth/register` & `/profile` | HTML tags stripped | `201` / `200` (HTML stripped cleanly) | 451.38 | PASS |
| Oversized (>64KB) JSON on `POST /api/auth/register` | `:8080/api/auth/register` | `413` | `413` | 5.36 | PASS |
| Oversized (>64KB) JSON on `POST /api/auth/login` | `:8080/api/auth/login` | `413` | `413` | 3.59 | PASS |
| Oversized (>64KB) JSON on `PATCH /api/auth/profile` | `:8080/api/auth/profile` | `413` | `413` | 2.07 | PASS |
| Invalid JSON on `POST /api/auth/register` | `:8080/api/auth/register` | `400` | `400` | 2.94 | PASS |
| Invalid JSON on `POST /api/auth/login` | `:8080/api/auth/login` | `400` | `400` | 4.66 | PASS |
| Invalid JSON on `PATCH /api/auth/profile` | `:8080/api/auth/profile` | `400` | `400` | 2.45 | PASS |

### Suite 2: Auth, RBAC, Anti-IDOR & Cookie/Header Audit
| Check | Target | Expected | Actual | Latency (ms) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Self-registration blocked for `role="admin"` | `:8080/api/auth/register` | `403` | `403` | 139.91 | PASS |
| Self-registration blocked for `role="psychiatrist"` | `:8080/api/auth/register` | `403` | `403` | 101.11 | PASS |
| Self-registration blocked for `role="support"` | `:8080/api/auth/register` | `403` | `403` | 102.70 | PASS |
| Self-registration blocked for `role="support_staff"` | `:8080/api/auth/register` | `403` | `403` | 103.62 | PASS |
| Anti-IDOR & role immutability on `PATCH /api/auth/profile` | `:8080/api/auth/profile` | User A updated, role stays `farmer`, User B untouched | `200` (`role=farmer`, User B untouched) | 307.26 | PASS |
| Missing `Authorization` header on `/api/auth/me` | `:8080/api/auth/me` | `401` | `401` | 1.31 | PASS |
| Malformed `Bearer ` header on `/api/auth/me` | `:8080/api/auth/me` | `401` | `401` | 0.67 | PASS |
| Tampered Bearer token on `/api/auth/me` | `:8080/api/auth/me` | `401` | `401` | 1.55 | PASS |
| Unauthenticated `/api/admin/send-employee-access-email` | `:8080/api/admin/...` | `401` / `403` | `401` | 1.41 | PASS |
| HTTP security headers & cookie posture | `:3000/api/health` | `microphone=(self)`, `X-Frame-Options: DENY`, `nosniff` | `X-Frame-Options="DENY"`, `microphone=(self)`; `Set-Cookie: none` | — | PASS |
| `audit_logs` event persistence | PostgreSQL `audit_logs` | `register`, `login`, `login_failed`, `profile_update`, `role_rejected` | `register:4, login_failed:1, profile_update:3, login:1, role_rejected:4` | — | PASS |

### Suite 3: Concurrency & Load Suite (100 Concurrent Requests)
- **Workload:** 30 concurrent `GET /api/health` + 70 concurrent authenticated `GET /api/auth/me` (total **100 concurrent requests**; `/api/chat*` skipped to preserve Gemini quota).
- **Total Wall Time:** `798.76 ms`
- **HTTP Status Distribution:**
  - `/api/health`: `30 × 200` (0 errors)
  - `/api/auth/me`: `60 × 200`, `10 × 429` (`limitApi` 60 req/min rate limiter triggered accurately on request #61–70), **0 × 5xx**
- **Latency Percentiles:**
  - Overall: `p50 = 255.06 ms`, `p95 = 781.48 ms`
  - `/api/health`: `p50 = 47.52 ms`, `p95 = 52.95 ms`
  - `/api/auth/me` (Neon PostgreSQL pool `max: 10`): `p50 = 258.47 ms`, `p95 = 786.59 ms`, `max = 798.86 ms`
- **Assessment:** Neon PostgreSQL connection pool handled 60 simultaneous authenticated queries without connection exhaustion, timeouts, or 5xx errors.

### Suite 4: E2E User Flow Suite (via Vite Proxy `:3000` -> `:8080`)
| Step | Endpoint | Expected | Actual | Latency (ms) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1. Register Farmer (`Punjab`, `Ludhiana`) | `POST /api/auth/register` | `201` + `sessionToken` | `201` | 2323.44 | PASS |
| 2. Login with valid password | `POST /api/auth/login` | `200` + `sessionToken` | `200` | 505.48 | PASS |
| 3. Update profile (7 editable fields) | `PATCH /api/auth/profile` | `200` | `200` | 365.70 | PASS |
| 4. Verify persistence in PostgreSQL | `GET /api/auth/me` | `200` matching all 7 fields | `200` | 92.54 | PASS |
| 5. Reject wrong password | `POST /api/auth/login` | `401` | `401` | 357.94 | PASS |
| 6. Reject unknown email | `POST /api/auth/login` | `404` | `404` | 92.73 | PASS |
