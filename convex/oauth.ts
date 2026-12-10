import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { sha256Hex } from "./connector";

/**
 * Sign-in for the Claude connector (OAuth 2.1 authorization code + PKCE,
 * with dynamic client registration and Client ID Metadata Documents).
 * The HTTP endpoints live in oauthHttp.ts; this file holds the data side
 * and the approve/deny step that the app's /koppelen page calls once the
 * user is logged in.
 */

export const REQUEST_TTL = 10 * 60 * 1000; // 10 min to log in and approve
export const CODE_TTL = 5 * 60 * 1000;
export const ACCESS_TTL = 24 * 60 * 60 * 1000;
export const REFRESH_TTL = 365 * 24 * 60 * 60 * 1000;

export function randomToken(prefix: string): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return prefix + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Only Claude's own sign-in callback, plus local addresses for testing. */
export function allowedRedirect(uri: string): boolean {
  try {
    const u = new URL(uri);
    if (u.protocol === "https:" && ["claude.ai", "claude.com"].includes(u.hostname)) return true;
    if (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname)) return true;
    return false;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------- clients

export const getClient = internalQuery({
  args: { clientId: v.string() },
  handler: async (ctx, { clientId }) =>
    ctx.db
      .query("oauthClients")
      .withIndex("by_clientId", (q) => q.eq("clientId", clientId))
      .unique(),
});

export const registerClient = internalMutation({
  args: { clientId: v.string(), clientName: v.optional(v.string()), redirectUris: v.array(v.string()) },
  handler: async (ctx, args) => {
    await ctx.db.insert("oauthClients", { ...args, createdAt: Date.now() });
  },
});

// ------------------------------------------------------- authorization

export const createRequest = internalMutation({
  args: {
    requestId: v.string(),
    clientId: v.string(),
    clientName: v.string(),
    redirectUri: v.string(),
    codeChallenge: v.string(),
    state: v.optional(v.string()),
    scope: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("oauthRequests", { ...args, expiresAt: Date.now() + REQUEST_TTL });
  },
});

/** For the approval page: who is asking. Reveals nothing about the user. */
export const getRequest = query({
  args: { requestId: v.string() },
  handler: async (ctx, { requestId }) => {
    const req = await ctx.db
      .query("oauthRequests")
      .withIndex("by_requestId", (q) => q.eq("requestId", requestId))
      .unique();
    if (!req) return null;
    let redirectHost = "";
    try {
      redirectHost = new URL(req.redirectUri).host;
    } catch {
      /* stored redirects are validated; keep empty if not */
    }
    return { clientName: req.clientName, expiresAt: req.expiresAt, redirectHost };
  },
});

export const takeRequest = internalMutation({
  args: { requestId: v.string() },
  handler: async (ctx, { requestId }) => {
    const req = await ctx.db
      .query("oauthRequests")
      .withIndex("by_requestId", (q) => q.eq("requestId", requestId))
      .unique();
    if (!req) return null;
    await ctx.db.delete(req._id);
    return req.expiresAt < Date.now() ? null : req;
  },
});

export const storeCode = internalMutation({
  args: {
    codeHash: v.string(),
    userId: v.id("users"),
    clientId: v.string(),
    clientName: v.string(),
    redirectUri: v.string(),
    codeChallenge: v.string(),
    scope: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("oauthCodes", { ...args, expiresAt: Date.now() + CODE_TTL });
  },
});

function withParams(uri: string, params: Record<string, string | undefined>): string {
  const u = new URL(uri);
  for (const [k, val] of Object.entries(params)) if (val !== undefined) u.searchParams.set(k, val);
  return u.toString();
}

/** The logged-in user approves: make a one-time code and return where the
 * browser should go next (Claude's callback). */
export const approve = action({
  args: { requestId: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { requestId }): Promise<string | null> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const req = await ctx.runMutation(internal.oauth.takeRequest, { requestId });
    if (!req) return null;
    const code = randomToken("kmdc_");
    await ctx.runMutation(internal.oauth.storeCode, {
      codeHash: await sha256Hex(code),
      userId,
      clientId: req.clientId,
      clientName: req.clientName,
      redirectUri: req.redirectUri,
      codeChallenge: req.codeChallenge,
      scope: req.scope,
    });
    return withParams(req.redirectUri, { code, state: req.state });
  },
});

export const deny = action({
  args: { requestId: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { requestId }): Promise<string | null> => {
    const req = await ctx.runMutation(internal.oauth.takeRequest, { requestId });
    if (!req) return null;
    return withParams(req.redirectUri, { error: "access_denied", state: req.state });
  },
});

// -------------------------------------------------------------- tokens

/** Use a code once. Returns it when it is valid for this client. */
export const takeCode = internalMutation({
  args: { codeHash: v.string() },
  handler: async (ctx, { codeHash }) => {
    const row = await ctx.db
      .query("oauthCodes")
      .withIndex("by_codeHash", (q) => q.eq("codeHash", codeHash))
      .unique();
    if (!row) return null;
    await ctx.db.delete(row._id);
    return row.expiresAt < Date.now() ? null : row;
  },
});

export const storeTokens = internalMutation({
  args: {
    userId: v.id("users"),
    clientId: v.string(),
    clientName: v.string(),
    accessHash: v.string(),
    refreshHash: v.string(),
    scope: v.optional(v.string()),
    replaceRefreshHash: v.optional(v.string()),
  },
  handler: async (ctx, { replaceRefreshHash, ...args }): Promise<boolean> => {
    const now = Date.now();
    let createdAt = now;
    let lastUsedAt: number | undefined;
    if (replaceRefreshHash) {
      // Rotation: the old refresh token works exactly once. Checked here, in
      // the same transaction as the insert, so a replay can't fork the link.
      const old = await ctx.db
        .query("oauthTokens")
        .withIndex("by_refreshHash", (q) => q.eq("refreshHash", replaceRefreshHash))
        .unique();
      if (!old || old.refreshExpiresAt <= now || old.userId !== args.userId) return false;
      createdAt = old.createdAt;
      lastUsedAt = old.lastUsedAt;
      await ctx.db.delete(old._id);
    }
    await ctx.db.insert("oauthTokens", {
      ...args,
      accessExpiresAt: now + ACCESS_TTL,
      refreshExpiresAt: now + REFRESH_TTL,
      createdAt,
      lastUsedAt,
    });
    return true;
  },
});

export const getByRefresh = internalQuery({
  args: { refreshHash: v.string() },
  handler: async (ctx, { refreshHash }) => {
    const row = await ctx.db
      .query("oauthTokens")
      .withIndex("by_refreshHash", (q) => q.eq("refreshHash", refreshHash))
      .unique();
    return row && row.refreshExpiresAt > Date.now() ? row : null;
  },
});

/** Who an access token belongs to (null = unknown or expired). */
export const userForAccessToken = internalMutation({
  args: { accessHash: v.string() },
  returns: v.union(v.id("users"), v.null()),
  handler: async (ctx, { accessHash }): Promise<Id<"users"> | null> => {
    const row = await ctx.db
      .query("oauthTokens")
      .withIndex("by_accessHash", (q) => q.eq("accessHash", accessHash))
      .unique();
    if (!row || row.accessExpiresAt < Date.now()) return null;
    const now = Date.now();
    if (!row.lastUsedAt || now - row.lastUsedAt > 60_000) await ctx.db.patch(row._id, { lastUsedAt: now });
    return row.userId;
  },
});

// --------------------------------------------------- for the app screen

export const myConnections = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const rows = await ctx.db
      .query("oauthTokens")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(50);
    return rows
      .filter((r) => r.refreshExpiresAt > Date.now())
      .map((r) => ({ id: r._id, clientName: r.clientName, createdAt: r.createdAt, lastUsedAt: r.lastUsedAt ?? null }));
  },
});

export const revokeConnection = mutation({
  args: { id: v.id("oauthTokens") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const row = await ctx.db.get(id);
    if (!row || row.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(id);
  },
});
