import { getAuthUserId, retrieveAccount } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";

/**
 * Progress photos (before/after) behind a personal PIN.
 *
 * The app encrypts every photo (AES-GCM) before uploading it, with a random
 * per-user `secret` that this server only hands out together with the
 * photos, i.e. after a correct PIN. Storage holds unreadable bytes only, so
 * a leaked file link shows nothing.
 *
 * The PIN is stored as a salted SHA-256 hash. A correct PIN hands the app a
 * random key that opens the photos for UNLOCK_MS; the app keeps it only in
 * memory, so a reload, leaving the screen or a closed app locks them again.
 * Only the key's hash is stored, and a scheduled job removes it when it
 * expires. After MAX_TRIES wrong PINs in a row the lock waits, longer each
 * time. A forgotten PIN can be cleared with the account password; the
 * photos stay.
 */

const UNLOCK_MS = 30 * 60 * 1000;
const MAX_TRIES = 5;
const WAIT_MS = 5 * 60 * 1000;
const MAX_WAIT_MS = 24 * 60 * 60 * 1000;
const MAX_PHOTOS = 1000;
const MAX_BYTES = 15 * 1024 * 1024;
const MAX_THUMB_BYTES = 2 * 1024 * 1024;
const PIN_RE = /^\d{4,6}$/;

const pose = v.union(v.literal("front"), v.literal("side"), v.literal("back"));

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomKey(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return btoa(String.fromCharCode(...buf)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const pinHash = (salt: string, pin: string) => sha256Hex(`kmd-photo-pin:${salt}:${pin}`);

/** The signed-in user, if `key` is a live unlock key of theirs. Queries
 * can't read the clock, so they rely on the scheduled removal; mutations
 * also check the expiry themselves. */
async function unlockedUser(
  ctx: QueryCtx | MutationCtx,
  key: string,
  now?: number,
): Promise<Id<"users"> | null> {
  const userId = await getAuthUserId(ctx);
  if (!userId || !key) return null;
  const tokenHash = await sha256Hex(key);
  const row = await ctx.db
    .query("photoUnlocks")
    .withIndex("by_tokenHash", (q) => q.eq("tokenHash", tokenHash))
    .unique();
  if (!row || row.userId !== userId) return null;
  if (now !== undefined && row.expiresAt <= now) return null;
  return userId;
}

async function requireUnlocked(ctx: MutationCtx, key: string): Promise<Id<"users">> {
  const userId = await unlockedUser(ctx, key, Date.now());
  if (!userId) throw new Error("Foto's zijn vergrendeld");
  return userId;
}

async function addUnlock(ctx: MutationCtx, userId: Id<"users">, tokenHash: string) {
  const expiresAt = Date.now() + UNLOCK_MS;
  const id = await ctx.db.insert("photoUnlocks", { userId, tokenHash, expiresAt });
  await ctx.scheduler.runAt(expiresAt, internal.photos.expireUnlock, { id });
}

// ------------------------------------------------------------------- PIN

/** Whether a PIN is set, and until when it waits after too many wrong tries. */
export const status = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({ hasPin: v.boolean(), lockedUntil: v.union(v.number(), v.null()) }),
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const lock = await ctx.db
      .query("photoLock")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return { hasPin: !!lock?.pinHash, lockedUntil: lock?.lockedUntil ?? null };
  },
});

/** Sets the first PIN, or changes it while the photos are open. Returns a
 * key that opens the photos right away. */
export const setPin = action({
  args: { pin: v.string(), key: v.optional(v.string()) },
  returns: v.string(),
  handler: async (ctx, { pin, key }): Promise<string> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    if (!PIN_RE.test(pin)) throw new Error("Kies een pincode van 4 tot 6 cijfers.");
    const salt = randomKey(16);
    const newKey = randomKey();
    await ctx.runMutation(internal.photos.storePin, {
      userId,
      newSecret: randomKey(32),
      salt,
      pinHash: await pinHash(salt, pin),
      tokenHash: await sha256Hex(newKey),
      currentTokenHash: key ? await sha256Hex(key) : undefined,
    });
    return newKey;
  },
});

export const storePin = internalMutation({
  args: {
    userId: v.id("users"),
    newSecret: v.string(), // only used when this is the very first PIN
    salt: v.string(),
    pinHash: v.string(),
    tokenHash: v.string(),
    currentTokenHash: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const lock = await ctx.db
      .query("photoLock")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();
    if (lock?.pinHash) {
      // Changing it needs the photos to be open.
      const current = args.currentTokenHash
        ? await ctx.db
            .query("photoUnlocks")
            .withIndex("by_tokenHash", (q) => q.eq("tokenHash", args.currentTokenHash!))
            .unique()
        : null;
      if (!current || current.userId !== args.userId || current.expiresAt <= Date.now()) {
        throw new Error("Open eerst je foto's met je huidige pincode.");
      }
      await ctx.db.patch(lock._id, {
        salt: args.salt,
        pinHash: args.pinHash,
        failedAttempts: 0,
        lockedUntil: undefined,
      });
    } else if (lock) {
      // After "Pincode vergeten": a new PIN, same secret (old photos stay readable).
      await ctx.db.patch(lock._id, {
        salt: args.salt,
        pinHash: args.pinHash,
        failedAttempts: 0,
        lockedUntil: undefined,
      });
    } else {
      await ctx.db.insert("photoLock", {
        userId: args.userId,
        secret: args.newSecret,
        salt: args.salt,
        pinHash: args.pinHash,
        failedAttempts: 0,
      });
    }
    await addUnlock(ctx, args.userId, args.tokenHash);
    return null;
  },
});

const unlockResult = v.union(
  v.object({ ok: v.literal(true), key: v.string() }),
  v.object({
    ok: v.literal(false),
    triesLeft: v.number(),
    lockedUntil: v.union(v.number(), v.null()),
  }),
);

/** Checks the PIN; when it's right, returns a key that opens the photos. */
export const unlock = action({
  args: { pin: v.string() },
  returns: unlockResult,
  handler: async (ctx, { pin }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const key = randomKey();
    const result: { ok: boolean; triesLeft: number; lockedUntil: number | null } =
      await ctx.runMutation(internal.photos.tryPin, {
        userId,
        pin: PIN_RE.test(pin) ? pin : "",
        tokenHash: await sha256Hex(key),
      });
    return result.ok
      ? { ok: true as const, key }
      : { ok: false as const, triesLeft: result.triesLeft, lockedUntil: result.lockedUntil };
  },
});

export const tryPin = internalMutation({
  args: { userId: v.id("users"), pin: v.string(), tokenHash: v.string() },
  returns: v.object({
    ok: v.boolean(),
    triesLeft: v.number(),
    lockedUntil: v.union(v.number(), v.null()),
  }),
  handler: async (ctx, { userId, pin, tokenHash }) => {
    const lock = await ctx.db
      .query("photoLock")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!lock?.pinHash || !lock.salt) throw new Error("Stel eerst een pincode in.");
    const now = Date.now();
    if (lock.lockedUntil && lock.lockedUntil > now) {
      return { ok: false, triesLeft: 0, lockedUntil: lock.lockedUntil };
    }
    if (pin && (await pinHash(lock.salt, pin)) === lock.pinHash) {
      await ctx.db.patch(lock._id, { failedAttempts: 0, lockedUntil: undefined });
      await addUnlock(ctx, userId, tokenHash);
      return { ok: true, triesLeft: MAX_TRIES, lockedUntil: null };
    }
    const failed = lock.failedAttempts + 1;
    const over = failed - MAX_TRIES;
    const lockedUntil = over >= 0 ? now + Math.min(MAX_WAIT_MS, WAIT_MS * 2 ** over) : undefined;
    await ctx.db.patch(lock._id, { failedAttempts: failed, lockedUntil });
    return { ok: false, triesLeft: Math.max(0, MAX_TRIES - failed), lockedUntil: lockedUntil ?? null };
  },
});

/** Locks the photos again (the app calls this when you leave the screen). */
export const lock = mutation({
  args: { key: v.string() },
  returns: v.null(),
  handler: async (ctx, { key }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const tokenHash = await sha256Hex(key);
    const row = await ctx.db
      .query("photoUnlocks")
      .withIndex("by_tokenHash", (q) => q.eq("tokenHash", tokenHash))
      .unique();
    if (row && row.userId === userId) await ctx.db.delete(row._id);
    return null;
  },
});

export const expireUnlock = internalMutation({
  args: { id: v.id("photoUnlocks") },
  returns: v.null(),
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.delete(id);
    return null;
  },
});

/** PIN forgotten: with the account password the PIN is removed, so a new
 * one can be set. The photos (and the secret they're encrypted with) stay. */
export const resetPin = action({
  args: { password: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { password }): Promise<boolean> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const email: string | null = await ctx.runQuery(internal.photos.passwordAccountId, { userId });
    if (!email) return false;
    try {
      const { user } = await retrieveAccount(ctx, {
        provider: "password",
        account: { id: email, secret: password },
      });
      if (user._id !== userId) return false;
    } catch {
      return false;
    }
    await ctx.runMutation(internal.photos.clearPin, { userId });
    return true;
  },
});

export const passwordAccountId = internalQuery({
  args: { userId: v.id("users") },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { userId }) => {
    const account = await ctx.db
      .query("authAccounts")
      .withIndex("userIdAndProvider", (q) => q.eq("userId", userId).eq("provider", "password"))
      .first();
    return account?.providerAccountId ?? null;
  },
});

export const clearPin = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    const lock = await ctx.db
      .query("photoLock")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (lock) {
      await ctx.db.patch(lock._id, {
        salt: undefined,
        pinHash: undefined,
        failedAttempts: 0,
        lockedUntil: undefined,
      });
    }
    const keys = await ctx.db
      .query("photoUnlocks")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(100);
    for (const k of keys) await ctx.db.delete(k._id);
    return null;
  },
});

// ---------------------------------------------------------------- photos

const photoRow = v.object({
  _id: v.id("progressPhotos"),
  takenAt: v.number(),
  pose: v.optional(pose),
  url: v.union(v.string(), v.null()),
  iv: v.string(),
  thumbUrl: v.union(v.string(), v.null()),
  thumbIv: v.string(),
});

/** The photos, newest first, and the secret to decrypt them; null while
 * they're locked. */
export const list = query({
  args: { key: v.string() },
  returns: v.union(v.null(), v.object({ secret: v.string(), photos: v.array(photoRow) })),
  handler: async (ctx, { key }) => {
    const userId = await unlockedUser(ctx, key);
    if (!userId) return null;
    const lock = await ctx.db
      .query("photoLock")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (!lock) return null;
    const rows = await ctx.db
      .query("progressPhotos")
      .withIndex("by_user_takenAt", (q) => q.eq("userId", userId))
      .order("desc")
      .take(MAX_PHOTOS);
    const photos = await Promise.all(
      rows.map(async (r) => ({
        _id: r._id,
        takenAt: r.takenAt,
        pose: r.pose,
        url: await ctx.storage.getUrl(r.storageId),
        iv: r.iv,
        thumbUrl: await ctx.storage.getUrl(r.thumbStorageId),
        thumbIv: r.thumbIv,
      })),
    );
    return { secret: lock.secret, photos };
  },
});

export const generateUploadUrl = mutation({
  args: { key: v.string() },
  returns: v.string(),
  handler: async (ctx, { key }) => {
    await requireUnlocked(ctx, key);
    return ctx.storage.generateUploadUrl();
  },
});

export const add = mutation({
  args: {
    key: v.string(),
    storageId: v.id("_storage"),
    iv: v.string(),
    thumbStorageId: v.id("_storage"),
    thumbIv: v.string(),
    takenAt: v.number(),
    pose: v.optional(pose),
  },
  returns: v.id("progressPhotos"),
  handler: async (ctx, { key, storageId, iv, thumbStorageId, thumbIv, takenAt, pose }) => {
    const userId = await requireUnlocked(ctx, key);
    const file = await ctx.db.system.get("_storage", storageId);
    const thumb = await ctx.db.system.get("_storage", thumbStorageId);
    if (!file || !thumb || file.size > MAX_BYTES || thumb.size > MAX_THUMB_BYTES || !iv || !thumbIv) {
      if (file) await ctx.storage.delete(storageId);
      if (thumb) await ctx.storage.delete(thumbStorageId);
      throw new Error("Deze foto kon niet worden opgeslagen.");
    }
    if (!Number.isFinite(takenAt)) throw new Error("Ongeldige datum.");
    return ctx.db.insert("progressPhotos", { userId, storageId, iv, thumbStorageId, thumbIv, takenAt, pose });
  },
});

export const update = mutation({
  args: {
    key: v.string(),
    id: v.id("progressPhotos"),
    takenAt: v.optional(v.number()),
    pose: v.optional(v.union(pose, v.null())),
  },
  returns: v.null(),
  handler: async (ctx, { key, id, takenAt, pose }) => {
    const userId = await requireUnlocked(ctx, key);
    const photo = await ctx.db.get(id);
    if (!photo || photo.userId !== userId) throw new Error("Foto niet gevonden.");
    const patch: { takenAt?: number; pose?: "front" | "side" | "back" | undefined } = {};
    if (takenAt !== undefined && Number.isFinite(takenAt)) patch.takenAt = takenAt;
    if (pose !== undefined) patch.pose = pose ?? undefined;
    await ctx.db.patch(id, patch);
    return null;
  },
});

export const remove = mutation({
  args: { key: v.string(), id: v.id("progressPhotos") },
  returns: v.null(),
  handler: async (ctx, { key, id }) => {
    const userId = await requireUnlocked(ctx, key);
    const photo = await ctx.db.get(id);
    if (!photo || photo.userId !== userId) throw new Error("Foto niet gevonden.");
    await ctx.storage.delete(photo.storageId);
    await ctx.storage.delete(photo.thumbStorageId);
    await ctx.db.delete(id);
    return null;
  },
});
