const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const EXPECTED_ACTION = "contact";
const MAX_BODY_BYTES = 16_384;

function parseList(value) {
  return new Set(
    String(value || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin");
  if (!origin) return {};
  if (!parseList(env.ALLOWED_ORIGINS).has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

function json(data, status, request, env, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request, env),
      ...extraHeaders,
    },
  });
}

async function readBody(request) {
  const length = Number(request.headers.get("Content-Length") || 0);
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
    return { tooLarge: true };
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
    return { tooLarge: true };
  }
  if (!text) return { data: {} };

  const contentType = (request.headers.get("Content-Type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    try {
      const parsed = JSON.parse(text);
      return { data: parsed && typeof parsed === "object" ? parsed : {} };
    } catch {
      return { data: {} };
    }
  }

  if (contentType.includes("application/x-www-form-urlencoded")) {
    return { data: Object.fromEntries(new URLSearchParams(text)) };
  }

  return { data: {} };
}

async function verifyTurnstile(token, env, clientIp) {
  if (!env.TURNSTILE_SECRET) return null;

  const params = new URLSearchParams({
    secret: env.TURNSTILE_SECRET,
    response: token,
  });
  if (clientIp) params.set("remoteip", clientIp);

  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: params,
    });
    if (!response.ok) throw new Error(`siteverify ${response.status}`);
    return await response.json();
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request, env),
      });
    }

    if (request.method === "GET" && url.pathname === "/") {
      return json({ ok: true, service: "logicsheikh-contact" }, 200, request, env);
    }

    if (url.pathname !== "/" && url.pathname !== "/contact") {
      return json({ ok: false, error: "Not found." }, 404, request, env);
    }

    if (request.method !== "POST") {
      return json({ ok: false, error: "Method not allowed." }, 405, request, env, {
        Allow: "POST, OPTIONS",
      });
    }

    const origin = request.headers.get("Origin");
    if (origin && !parseList(env.ALLOWED_ORIGINS).has(origin)) {
      return json({ ok: false, error: "Forbidden." }, 403, request, env);
    }

    const { data, tooLarge } = await readBody(request);
    if (tooLarge) {
      return json({ ok: false, error: "Payload too large." }, 413, request, env);
    }

    const rawToken = data["cf-turnstile-response"] ?? data.token;
    const token = typeof rawToken === "string" ? rawToken : "";
    const expectedHostnames = parseList(env.TURNSTILE_HOSTNAMES);

    if (
      token.length === 0 ||
      token.length > 2048 ||
      expectedHostnames.size === 0
    ) {
      return json({ ok: false, error: "Forbidden." }, 403, request, env);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") || "";
    const result = await verifyTurnstile(token, env, clientIp);

    if (
      !result ||
      !result.success ||
      result.action !== EXPECTED_ACTION ||
      !expectedHostnames.has(result.hostname)
    ) {
      return json({ ok: false, error: "Forbidden." }, 403, request, env);
    }

    // Existing handler logic runs here after Turnstile verification succeeds.

    return json({ ok: true }, 200, request, env);
  },
};
