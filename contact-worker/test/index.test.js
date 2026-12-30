import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";

const env = {
  TURNSTILE_SECRET: "test-secret",
  TURNSTILE_HOSTNAMES: "logicsheikh.github.io",
  ALLOWED_ORIGINS: "https://logicsheikh.github.io",
};

const origin = "https://logicsheikh.github.io";

function makeRequest({
  method = "POST",
  body = new URLSearchParams({
    name: "Test User",
    email: "test@example.com",
    message: "Hello",
    "cf-turnstile-response": "token-123",
  }),
  headers = {},
  path = "/",
} = {}) {
  return new Request(`https://contact.example${path}`, {
    method,
    headers: {
      Origin: origin,
      "Content-Type": "application/x-www-form-urlencoded",
      "CF-Connecting-IP": "203.0.113.10",
      ...headers,
    },
    body: method === "GET" || method === "OPTIONS" ? undefined : body,
  });
}

function mockSiteverify(t, result) {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  return calls;
}

test("accepts a valid Turnstile token", async (t) => {
  const calls = mockSiteverify(t, {
    success: true,
    action: "contact",
    hostname: "logicsheikh.github.io",
  });
  const response = await worker.fetch(makeRequest(), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://challenges.cloudflare.com/turnstile/v0/siteverify");
  const params = new URLSearchParams(await calls[0].init.body);
  assert.equal(params.get("secret"), "test-secret");
  assert.equal(params.get("response"), "token-123");
  assert.equal(params.get("remoteip"), "203.0.113.10");
});

test("rejects a failed Turnstile response", async (t) => {
  mockSiteverify(t, {
    success: false,
    "error-codes": ["invalid-input-response"],
  });
  const response = await worker.fetch(makeRequest(), env);
  assert.equal(response.status, 403);
});

test("rejects a mismatched action", async (t) => {
  mockSiteverify(t, {
    success: true,
    action: "signup",
    hostname: "logicsheikh.github.io",
  });
  const response = await worker.fetch(makeRequest(), env);
  assert.equal(response.status, 403);
});

test("rejects a mismatched hostname", async (t) => {
  mockSiteverify(t, {
    success: true,
    action: "contact",
    hostname: "evil.example",
  });
  const response = await worker.fetch(makeRequest(), env);
  assert.equal(response.status, 403);
});

test("rejects missing token without calling siteverify", async (t) => {
  const calls = mockSiteverify(t, { success: true });
  const body = new URLSearchParams({ name: "A", email: "a@example.com", message: "Hi" });
  const response = await worker.fetch(makeRequest({ body }), env);
  assert.equal(response.status, 403);
  assert.equal(calls.length, 0);
});

test("rejects missing expected hostnames", async () => {
  const response = await worker.fetch(makeRequest(), {
    ...env,
    TURNSTILE_HOSTNAMES: "",
  });
  assert.equal(response.status, 403);
});

test("rejects disallowed origin", async () => {
  const response = await worker.fetch(
    makeRequest({ headers: { Origin: "https://evil.example" } }),
    env
  );
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), null);
});

test("rejects non-ok siteverify response", async (t) => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("upstream error", { status: 500 });
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  const response = await worker.fetch(makeRequest(), env);
  assert.equal(response.status, 403);
});

test("rejects oversized payloads", async () => {
  const body = new URLSearchParams({ message: "x".repeat(20_000) });
  const response = await worker.fetch(makeRequest({ body }), env);
  assert.equal(response.status, 413);
});

test("handles CORS preflight", async () => {
  const response = await worker.fetch(makeRequest({ method: "OPTIONS" }), env);
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), origin);
});

test("returns health response", async () => {
  const response = await worker.fetch(makeRequest({ method: "GET" }), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    service: "logicsheikh-contact",
  });
});
