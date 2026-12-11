import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { sha256Hex } from "./connector";
import { allowedRedirect, randomToken } from "./oauth";

/**
 * OAuth endpoints for the Claude connector (see oauth.ts). Discovery
 * follows the MCP authorization spec: protected-resource metadata points
 * to this deployment as the authorization server.
 */

const base = () => (process.env.CONVEX_SITE_URL ?? "").replace(/\/$/, "");
const appUrl = () => (process.env.SITE_URL ?? "").replace(/\/$/, "");
export const RESOURCE_METADATA_PATH = "/.well-known/oauth-protected-resource/mcp";

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
      ...extra,
    },
  });

/** Sign-in steps in the logs (never codes, tokens or secrets), so a failing
 * Connect in Claude can be traced. */
const trace = (step: string, details: Record<string, unknown>) => console.log(`oauth ${step}`, details);

const oauthError = (error: string, description: string, status = 400) => {
  trace("error", { error, description });
  return json({ error, error_description: description }, status);
};

function page(title: string, text: string, status = 400) {
  const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="margin:0;background:#000;color:#fff;font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px"><div style="max-width:420px;background:#1c1c1e;border-radius:16px;padding:24px"><h1 style="font-size:20px;margin:0 0 8px">${title}</h1><p style="color:#98989f;line-height:1.5;margin:0">${text}</p></div></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

async function s256(verifier: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// ------------------------------------------------------------ discovery

export const protectedResource = httpAction(async () =>
  json({
    resource: `${base()}/mcp`,
    authorization_servers: [base()],
    bearer_methods_supported: ["header"],
    scopes_supported: ["food"],
    resource_name: "KMD voedingsdagboek",
  })
);

export const authorizationServer = httpAction(async () =>
  json({
    issuer: base(),
    authorization_endpoint: `${base()}/oauth/authorize`,
    token_endpoint: `${base()}/oauth/token`,
    registration_endpoint: `${base()}/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ["food"],
    // Client ID Metadata Documents are not advertised on purpose: Claude then
    // registers itself through /oauth/register (DCR), which is fully under our
    // control and tested.
  })
);

export const preflight = httpAction(async () =>
  new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Protocol-Version",
    },
  })
);

// --------------------------------------------- dynamic client registration

export const register = httpAction(async (ctx, request) => {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return oauthError("invalid_client_metadata", "Body must be JSON.");
  }
  const uris = Array.isArray(body.redirect_uris) ? body.redirect_uris.filter((u): u is string => typeof u === "string") : [];
  const hosts = uris.map((u) => {
    try {
      return new URL(u).host;
    } catch {
      return "?";
    }
  });
  if (uris.length === 0 || uris.length > 5 || !uris.every(allowedRedirect)) {
    trace("register refused", { redirectHosts: hosts });
    return oauthError("invalid_redirect_uri", "Only Claude's sign-in callback is allowed.");
  }
  const clientName = typeof body.client_name === "string" ? body.client_name.slice(0, 80) : "Claude";
  const clientId = randomToken("kmdclient_");
  await ctx.runMutation(internal.oauth.registerClient, { clientId, clientName, redirectUris: uris });
  trace("register ok", { clientName, redirectHosts: hosts, authMethod: body.token_endpoint_auth_method ?? "-" });
  return json(
    {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: clientName,
      redirect_uris: uris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    201
  );
});

/** A client is either registered here, or identified by the URL of its
 * metadata document (only Anthropic's). Returns its name and redirects. */
async function resolveClient(
  ctx: Parameters<Parameters<typeof httpAction>[0]>[0],
  clientId: string
): Promise<{ name: string; redirectUris: string[] } | null> {
  if (clientId.startsWith("https://")) {
    let host: string;
    try {
      host = new URL(clientId).hostname;
    } catch {
      return null;
    }
    if (!["claude.ai", "claude.com", "anthropic.com"].some((h) => host === h || host.endsWith(`.${h}`))) return null;
    try {
      const res = await fetch(clientId, { headers: { Accept: "application/json" } });
      if (!res.ok) return null;
      const doc = (await res.json()) as Record<string, unknown>;
      if (doc.client_id !== clientId || !Array.isArray(doc.redirect_uris)) return null;
      return {
        name: typeof doc.client_name === "string" ? doc.client_name : "Claude",
        redirectUris: doc.redirect_uris.filter((u): u is string => typeof u === "string"),
      };
    } catch {
      return null;
    }
  }
  const client = await ctx.runQuery(internal.oauth.getClient, { clientId });
  return client ? { name: client.clientName ?? "Claude", redirectUris: client.redirectUris } : null;
}

// ---------------------------------------------------------- authorize

export const authorize = httpAction(async (ctx, request) => {
  const p = new URL(request.url).searchParams;
  const clientId = p.get("client_id") ?? "";
  const redirectUri = p.get("redirect_uri") ?? "";
  const client = clientId ? await resolveClient(ctx, clientId) : null;
  trace("authorize", {
    clientKind: clientId.startsWith("https://") ? "metadata-url" : clientId ? "registered" : "none",
    clientFound: !!client,
    redirectHost: (() => {
      try {
        return new URL(redirectUri).host;
      } catch {
        return "-";
      }
    })(),
  });
  if (!client) return page("Onbekende app", "Deze koppeling is niet geldig. Voeg de connector opnieuw toe in Claude.");
  const redirect = redirectUri || (client.redirectUris.length === 1 ? client.redirectUris[0] : "");
  if (!redirect || !client.redirectUris.includes(redirect) || !allowedRedirect(redirect)) {
    return page("Ongeldig terugadres", "Het terugadres van deze aanvraag klopt niet.");
  }
  const state = p.get("state") ?? undefined;
  const back = (error: string, description: string) => {
    const u = new URL(redirect);
    u.searchParams.set("error", error);
    u.searchParams.set("error_description", description);
    if (state) u.searchParams.set("state", state);
    return Response.redirect(u.toString(), 302);
  };
  if (p.get("response_type") !== "code") return back("unsupported_response_type", "Only code is supported.");
  const challenge = p.get("code_challenge") ?? "";
  if (!challenge || p.get("code_challenge_method") !== "S256") {
    return back("invalid_request", "PKCE with S256 is required.");
  }
  const requestId = randomToken("kmdr_");
  await ctx.runMutation(internal.oauth.createRequest, {
    requestId,
    clientId,
    clientName: client.name,
    redirectUri: redirect,
    codeChallenge: challenge,
    state,
    scope: p.get("scope") ?? undefined,
  });
  return Response.redirect(`${appUrl()}/koppelen?req=${encodeURIComponent(requestId)}`, 302);
});

// -------------------------------------------------------------- token

async function readForm(request: Request): Promise<URLSearchParams> {
  const text = await request.text();
  if ((request.headers.get("Content-Type") ?? "").includes("application/json")) {
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      return new URLSearchParams(Object.entries(obj).map(([k, v]) => [k, String(v)]));
    } catch {
      return new URLSearchParams();
    }
  }
  return new URLSearchParams(text);
}

export const token = httpAction(async (ctx, request) => {
  const f = await readForm(request);
  const grant = f.get("grant_type");
  const clientId = f.get("client_id") ?? "";

  if (grant === "authorization_code") {
    const code = f.get("code") ?? "";
    const verifier = f.get("code_verifier") ?? "";
    if (!code || !verifier) return oauthError("invalid_request", "code and code_verifier are required.");
    const row = await ctx.runMutation(internal.oauth.takeCode, { codeHash: await sha256Hex(code) });
    if (!row) return oauthError("invalid_grant", "The code is unknown, used or expired.");
    if (clientId && clientId !== row.clientId) return oauthError("invalid_grant", "The code belongs to another client.");
    const redirectUri = f.get("redirect_uri");
    if (redirectUri && redirectUri !== row.redirectUri) return oauthError("invalid_grant", "redirect_uri does not match.");
    if ((await s256(verifier)) !== row.codeChallenge) return oauthError("invalid_grant", "PKCE check failed.");
    const access = randomToken("kmda_");
    const refresh = randomToken("kmdf_");
    await ctx.runMutation(internal.oauth.storeTokens, {
      userId: row.userId,
      clientId: row.clientId,
      clientName: row.clientName,
      accessHash: await sha256Hex(access),
      refreshHash: await sha256Hex(refresh),
      scope: row.scope,
    });
    trace("token issued", { grant: "authorization_code", client: row.clientName });
    return json({ access_token: access, token_type: "Bearer", expires_in: 24 * 60 * 60, refresh_token: refresh, scope: row.scope ?? "food" });
  }

  if (grant === "refresh_token") {
    const refresh = f.get("refresh_token") ?? "";
    if (!refresh) return oauthError("invalid_request", "refresh_token is required.");
    const refreshHash = await sha256Hex(refresh);
    const row = await ctx.runQuery(internal.oauth.getByRefresh, { refreshHash });
    if (!row) return oauthError("invalid_grant", "The refresh token is unknown or expired.");
    if (clientId && clientId !== row.clientId) return oauthError("invalid_grant", "The token belongs to another client.");
    const access = randomToken("kmda_");
    const nextRefresh = randomToken("kmdf_");
    const rotated = await ctx.runMutation(internal.oauth.storeTokens, {
      userId: row.userId,
      clientId: row.clientId,
      clientName: row.clientName,
      accessHash: await sha256Hex(access),
      refreshHash: await sha256Hex(nextRefresh),
      scope: row.scope,
      replaceRefreshHash: refreshHash,
    });
    if (!rotated) return oauthError("invalid_grant", "The refresh token is unknown or expired.");
    return json({ access_token: access, token_type: "Bearer", expires_in: 24 * 60 * 60, refresh_token: nextRefresh, scope: row.scope ?? "food" });
  }

  return oauthError("unsupported_grant_type", `Use authorization_code or refresh_token (got ${String(grant).slice(0, 40)}).`);
});
