import test from "node:test";
import assert from "node:assert/strict";
import {
  SlidingWindowRateLimiter,
  extractBearerToken,
  formatSafeErrorMessage,
  isAllowedOrigin,
  isFirebaseIdTokenCandidate,
  isSelfRegistrableRole,
  resolveClientIp,
  resolveRateLimitKey,
  sanitizePortalUrl,
  sanitizeProfileUpdateBody,
  signServerSessionToken,
  stripEmailHeaderInjection,
  validateChatPayload,
  validateWeatherLocation,
  verifyAuthToken,
  verifyFirebaseIdToken,
  verifyServerSessionToken,
} from "./serverSecurity";
import { sanitizeDatabaseUrl } from "./db";

test("signServerSessionToken and verifyServerSessionToken validate authentic tokens and reject tampering", () => {
  const secret = "test-secret-key-at-least-32-bytes-long";
  const token = signServerSessionToken(
    { uid: "user-123", email: "Meera@BhoomiBandhu.in", role: "support_staff" },
    secret,
    60_000
  );

  const verified = verifyServerSessionToken(token, secret);
  assert.ok(verified);
  assert.equal(verified.uid, "user-123");
  assert.equal(verified.email, "meera@bhoomibandhu.in");
  assert.equal(verified.role, "support_staff");

  // Tampered payload fails HMAC check
  const [payload, sig] = token.split(".");
  assert.equal(verifyServerSessionToken(`${payload}x.${sig}`, secret), null);
  assert.equal(verifyServerSessionToken(token, "wrong-secret"), null);
});

test("verifyServerSessionToken rejects expired tokens", () => {
  const secret = "test-secret-key-at-least-32-bytes-long";
  const token = signServerSessionToken(
    { uid: "user-123", email: "farmer@example.com", role: "farmer" },
    secret,
    -1000
  );
  assert.equal(verifyServerSessionToken(token, secret), null);
});

test("extractBearerToken correctly parses Authorization header", () => {
  assert.equal(extractBearerToken("Bearer valid-token-xyz"), "valid-token-xyz");
  assert.equal(extractBearerToken("bearer lowercase-token"), "lowercase-token");
  assert.equal(extractBearerToken("   Bearer spaced-token   "), "spaced-token");
  assert.equal(extractBearerToken("Basic dXNlcjpwYXNz"), null);
  assert.equal(extractBearerToken("Bearer "), null);
  assert.equal(extractBearerToken(""), null);
  assert.equal(extractBearerToken(undefined), null);
});

test("isFirebaseIdTokenCandidate identifies only three-part base64url tokens", () => {
  assert.equal(isFirebaseIdTokenCandidate("header.payload.signature"), true);
  assert.equal(isFirebaseIdTokenCandidate("header.payload"), false);
  assert.equal(isFirebaseIdTokenCandidate("bad token.payload.signature"), false);
  assert.equal(isFirebaseIdTokenCandidate(null), false);
});

test("verifyFirebaseIdToken validates tokens with identity toolkit response", async () => {
  const mockFetchSuccess: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        users: [{ localId: "firebase-uid-777", email: "farmer@punjab.test", emailVerified: true }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );

  const success = await verifyFirebaseIdToken("valid-id-token", "fake-api-key", mockFetchSuccess);
  assert.equal(success.ok, true);
  assert.equal(success.uid, "firebase-uid-777");
  assert.equal(success.email, "farmer@punjab.test");

  const mockFetch400: typeof fetch = async () =>
    new Response(JSON.stringify({ error: { message: "TOKEN_EXPIRED" } }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });

  const failure = await verifyFirebaseIdToken("expired-id-token", "fake-api-key", mockFetch400);
  assert.equal(failure.ok, false);
});

test("verifyAuthToken seamlessly validates server session tokens and Firebase tokens", async () => {
  const sessionSecret = "top-secret-signing-key-for-test-32b";
  const sessionToken = signServerSessionToken(
    { uid: "session-user-1", email: "test@bhoomibandhu.in", role: "farmer" },
    sessionSecret
  );

  // 1. Session token
  const res1 = await verifyAuthToken(`Bearer ${sessionToken}`, { sessionSecret });
  assert.equal(res1.ok, true);
  assert.equal(res1.uid, "session-user-1");
  assert.equal(res1.source, "session");

  // 2. Firebase token via mock
  const mockFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        users: [{ localId: "fb-user-99", email: "google-user@bhoomibandhu.in" }],
      }),
      { status: 200 }
    );

  const res2 = await verifyAuthToken("Bearer header.payload.signature", {
    sessionSecret,
    firebaseApiKey: "mock-key",
    fetchFn: mockFetch,
  });
  assert.equal(res2.ok, true);
  assert.equal(res2.uid, "fb-user-99");
  assert.equal(res2.source, "firebase");

  // 3. Missing or invalid token (short-circuits non-JWT without calling fetchFn)
  const res3 = await verifyAuthToken(undefined, { sessionSecret });
  assert.equal(res3.ok, false);

  let fetchCalledForMalformed = false;
  const res4 = await verifyAuthToken("Bearer totally.invalid", {
    sessionSecret,
    firebaseApiKey: "mock-key",
    fetchFn: async () => {
      fetchCalledForMalformed = true;
      return new Response("error", { status: 401 });
    },
  });
  assert.equal(res4.ok, false);
  assert.equal(fetchCalledForMalformed, false);
});

test("resolveRateLimitKey prioritizes authenticated user UID over IP address", () => {
  assert.equal(
    resolveRateLimitKey({ ip: "192.168.1.1", user: { uid: "user-456" } }),
    "user:user-456"
  );
  assert.equal(
    resolveRateLimitKey({ ip: "203.0.113.195", socket: { remoteAddress: "127.0.0.1" } }),
    "ip:203.0.113.195"
  );
  assert.equal(
    resolveRateLimitKey({ socket: { remoteAddress: "10.0.0.1" } }),
    "ip:10.0.0.1"
  );
});

test("production rate-limit IP uses a valid Cloudflare client IP instead of spoofable forwarded IP", () => {
  assert.equal(
    resolveRateLimitKey(
      {
        ip: "198.51.100.10",
        socket: { remoteAddress: "10.0.0.8" },
        cfConnectingIp: "203.0.113.195",
      },
      true
    ),
    "ip:203.0.113.195"
  );
  assert.equal(
    resolveClientIp(
      {
        ip: "198.51.100.10",
        socket: { remoteAddress: "10.0.0.8" },
        cfConnectingIp: "not-an-ip",
      },
      true
    ),
    "10.0.0.8"
  );
});

test("validateChatPayload enforces message count, roles, latest user turn, and string bounds", () => {
  // Valid payload
  const valid = validateChatPayload({
    messages: [
      { role: "user", text: "Hello BhoomiBandhu" },
      { role: "model", text: "Namaste! How can I help?" },
      { role: "user", text: "What crop to sow in July?" },
    ],
    mode: "fast",
    language: "Hindi",
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.data?.mode, "fast");
  assert.equal(valid.data?.language, "Hindi");
  assert.equal(valid.data?.messages.length, 3);

  // Rejected: Latest turn must be user
  const modelLast = validateChatPayload({
    messages: [
      { role: "user", text: "Hi" },
      { role: "model", text: "Hello" },
    ],
  });
  assert.equal(modelLast.valid, false);

  // Rejected: Non-array or empty
  assert.equal(validateChatPayload({ messages: [] }).valid, false);
  assert.equal(validateChatPayload(null).valid, false);

  // Rejected: Invalid message role
  const badRole = validateChatPayload({
    messages: [{ role: "admin", text: "bad message" }],
  });
  assert.equal(badRole.valid, false);
});

test("validateChatPayload strips welcome turns, merges consecutive users, and accepts mixed-case modes", () => {
  const result = validateChatPayload({
    history: [
      { role: "model", text: "Welcome to BhoomiBandhu." },
      { role: "user", text: "First detail" },
      { role: "user", text: "Second detail" },
      { role: "model", text: "I can help." },
    ],
    message: "Please answer in Hindi.",
    mode: "DeEp",
    language: "Hindi",
  });

  assert.equal(result.valid, true);
  assert.equal(result.data?.mode, "deep");
  assert.deepEqual(result.data?.messages, [
    { role: "user", text: "First detail\n\nSecond detail" },
    { role: "model", text: "I can help." },
    { role: "user", text: "Please answer in Hindi." },
  ]);
});

test("validateChatPayload accepts absent or empty session IDs and expands short language codes", () => {
  const sessionIds = [undefined, null, ""];
  const languageCodes = {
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
  for (const sessionId of sessionIds) {
    for (const [code, name] of Object.entries(languageCodes)) {
      const result = validateChatPayload({
        sessionId,
        history: [],
        message: "Help me choose a crop.",
        mode: " BALANCED ",
        language: code,
      });
      assert.equal(result.valid, true);
      assert.equal(result.data?.mode, "balanced");
      assert.equal(result.data?.language, name);
    }
  }

  const fullName = validateChatPayload({
    history: [],
    message: "What should I sow?",
    mode: "FAST",
    language: "English",
  });
  assert.equal(fullName.valid, true);
  assert.equal(fullName.data?.mode, "fast");
  assert.equal(fullName.data?.language, "English");
});

test("validateWeatherLocation validates length and rejects script/injection tokens", () => {
  assert.equal(validateWeatherLocation("Ludhiana, Punjab").valid, true);
  assert.equal(validateWeatherLocation("Nashik").valid, true);
  assert.equal(validateWeatherLocation("  Pune  ").cleanLocation, "Pune");

  // Rejects too short
  assert.equal(validateWeatherLocation("A").valid, false);
  assert.equal(validateWeatherLocation("").valid, false);

  // Rejects injections and malicious characters
  assert.equal(validateWeatherLocation("<script>alert(1)</script>").valid, false);
  assert.equal(validateWeatherLocation("Pune; DROP TABLE users;").valid, false);
  assert.equal(validateWeatherLocation("Nashik{evil}").valid, false);
});

test("isAllowedOrigin enforces strict whitelist in production while permitting local dev in dev mode", () => {
  const prodAllowed = ["https://bhoomibandhu.in", "https://www.bhoomibandhu.in"];

  // Same-origin/server-to-server (no origin) is allowed
  assert.equal(isAllowedOrigin(undefined, prodAllowed, true), true);

  // Whitelisted production domains
  assert.equal(isAllowedOrigin("https://bhoomibandhu.in", prodAllowed, true), true);
  assert.equal(isAllowedOrigin("https://www.bhoomibandhu.in", prodAllowed, true), true);

  // Malicious / unauthorized external origins rejected in production
  assert.equal(isAllowedOrigin("https://evil-phish.com", prodAllowed, true), false);
  assert.equal(isAllowedOrigin("http://localhost:3000", prodAllowed, true), false);

  // In development (isProd = false), localhost and 127.0.0.1 are allowed
  assert.equal(isAllowedOrigin("http://localhost:3000", prodAllowed, false), true);
  assert.equal(isAllowedOrigin("http://localhost:5173", prodAllowed, false), true);
  assert.equal(isAllowedOrigin("http://127.0.0.1:3000", prodAllowed, false), true);
  assert.equal(isAllowedOrigin("https://evil-phish.com", prodAllowed, false), false);
});

test("formatSafeErrorMessage strips internal stack/details and provides clean user message", () => {
  const genericError = new Error("Database connection to /var/run/secret.sock failed: password123 leaked in stack trace\n at /app/server.ts:400");
  const formatted = formatSafeErrorMessage(genericError);
  assert.equal(formatted.status, 500);
  assert.ok(!formatted.message.includes("secret.sock"));
  assert.ok(!formatted.message.includes("password123"));
  assert.ok(!formatted.message.includes("server.ts"));

  const quotaError = new Error("GoogleGenAI 429 RESOURCE_EXHAUSTED quota exceeded");
  const formattedQuota = formatSafeErrorMessage(quotaError);
  assert.equal(formattedQuota.status, 429);
  assert.ok(formattedQuota.message.includes("quota"));

  const badKeyError = new Error("API_KEY_INVALID 403");
  const formattedKey = formatSafeErrorMessage(badKeyError);
  assert.equal(formattedKey.status, 403);

  const locationError = new Error(
    'ApiError: {"error":{"code":400,"message":"User location is not supported for the API use.","status":"FAILED_PRECONDITION"}}'
  );
  const formattedLocation = formatSafeErrorMessage(locationError);
  assert.equal(formattedLocation.status, 503);
  assert.match(formattedLocation.message, /server's current network location/i);
});

test("sanitizePortalUrl rejects javascript: and unapproved hosts while normalizing safe origins", () => {
  assert.equal(
    sanitizePortalUrl("https://bhoomibandhu.example/auth?x=1"),
    "https://bhoomibandhu.example"
  );
  assert.equal(
    sanitizePortalUrl("http://localhost:3000/support-desk"),
    "http://localhost:3000"
  );
  assert.equal(
    sanitizePortalUrl("javascript:alert(1)", "https://bhoomibandhu.in"),
    "https://bhoomibandhu.in"
  );
  assert.equal(
    sanitizePortalUrl("http://evil.example/phish", "https://bhoomibandhu.in"),
    "https://bhoomibandhu.in"
  );
});

test("stripEmailHeaderInjection strips CRLF and null characters", () => {
  assert.equal(
    stripEmailHeaderInjection("Vikram\r\nCc: bad@evil.test\0"),
    "Vikram Cc: bad@evil.test"
  );
});

test("SlidingWindowRateLimiter enforces request limits and resets after window", () => {
  const limiter = new SlidingWindowRateLimiter(3, 1000);
  assert.equal(limiter.check("ip-1", 100).allowed, true);
  assert.equal(limiter.check("ip-1", 200).allowed, true);
  assert.equal(limiter.check("ip-1", 300).allowed, true);

  const blocked = limiter.check("ip-1", 400);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  // Separate client IP unaffected
  assert.equal(limiter.check("ip-2", 400).allowed, true);

  // Window slides past 1100ms
  assert.equal(limiter.check("ip-1", 1150).allowed, true);
});

test("isSelfRegistrableRole permits only farmer and warehouse_owner", () => {
  assert.equal(isSelfRegistrableRole("farmer"), true);
  assert.equal(isSelfRegistrableRole("warehouse_owner"), true);
  assert.equal(isSelfRegistrableRole("admin"), false);
  assert.equal(isSelfRegistrableRole("support"), false);
  assert.equal(isSelfRegistrableRole("support_staff"), false);
  assert.equal(isSelfRegistrableRole("psychiatrist"), false);
});

test("sanitizeProfileUpdateBody whitelists editable fields and strips protected fields", () => {
  const result = sanitizeProfileUpdateBody({
    id: 999,
    uid: "pg_999",
    email: "attacker@evil.test",
    role: "admin",
    password_hash: "hacked",
    name: "  Ramesh Kumar  ",
    phone: " +91 9876543210 ",
    state: "Punjab",
    district: "Ludhiana",
    landSizeAcres: 5.5,
    primaryCrops: ["Wheat", "Rice"],
    notificationsEnabled: false,
  }) as Record<string, unknown>;

  assert.equal(result.id, undefined);
  assert.equal(result.uid, undefined);
  assert.equal(result.email, undefined);
  assert.equal(result.role, undefined);
  assert.equal(result.password_hash, undefined);
  assert.equal(result.name, "Ramesh Kumar");
  assert.equal(result.state, "Punjab");
  assert.equal(result.district, "Ludhiana");
  assert.equal(result.landSizeAcres, 5.5);
  assert.deepEqual(result.primaryCrops, ["Wheat", "Rice"]);
  assert.equal(result.notificationsEnabled, false);

  const xssSanitized = sanitizeProfileUpdateBody({
    name: "<script>alert(1)</script>Kisan",
    state: "<img src=x onerror=alert(1)>Punjab",
  });
  assert.equal(xssSanitized.name, "alert(1)Kisan");
  assert.equal(xssSanitized.state, "Punjab");
});

test("validateChatPayload normalizes deep thinking modes and leading model welcome messages", () => {
  const res = validateChatPayload({
    history: [
      { role: "model", text: "Namaste! I am BhoomiBandhu..." },
      { role: "user", text: "Hello" },
    ],
    message: "Best wheat sowing time in Punjab?",
    mode: "Deep Thinking",
    language: "Hindi",
  });
  assert.equal(res.valid, true);
  assert.equal(res.data?.mode, "deep");
  assert.equal(res.data?.messages.length, 1);
  assert.equal(res.data?.messages[0].role, "user");
  assert.ok(res.data?.messages[0].text.includes("Best wheat sowing time"));
});

test("sanitizeDatabaseUrl strips channel_binding while preserving sslmode", () => {
  const cleaned = sanitizeDatabaseUrl(
    "postgresql://user:pass@ep-test.neon.tech/neondb?sslmode=require&channel_binding=require"
  );
  assert.equal(cleaned.includes("channel_binding"), false);
  assert.equal(cleaned.includes("sslmode=require"), true);
});
