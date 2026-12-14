import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { requireUserId } from "./lib/auth";

const strengthSetTarget = v.object({
  weight: v.optional(v.string()),
  reps: v.optional(v.string()),
  // Seconds, for exercises done on time (e.g. a wall sit of 30 s).
  sec: v.optional(v.string()),
  min: v.optional(v.string()),
  warmup: v.optional(v.boolean()),
});

const routineExercise = v.object({
  name: v.string(),
  cardio: v.boolean(),
  // Sets are done on time (seconds) instead of repetitions.
  timed: v.optional(v.boolean()),
  sets: v.array(strengthSetTarget),
});

/** Case-insensitive match-or-create against the user's folders, from a
 * free-text name (or none, for "no folder"). Mirrors the prototype's
 * `resolveFolder`. */
async function resolveFolder(
  ctx: MutationCtx,
  userId: Id<"users">,
  name: string | undefined
): Promise<Id<"folders"> | undefined> {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return undefined;
  const existing = await ctx.db
    .query("folders")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  const match = existing.find(
    (f) => f.name.toLowerCase() === trimmed.toLowerCase()
  );
  if (match) return match._id;
  return ctx.db.insert("folders", {
    userId,
    name: trimmed,
    collapsed: false,
    createdAt: Date.now(),
  });
}

/** A user can have at most this many folders in the lists below. */
const FOLDER_CAP = 500;

async function userFolders(ctx: MutationCtx, userId: Id<"users">) {
  return ctx.db
    .query("folders")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .take(FOLDER_CAP);
}

/** A folder of this user, or an error. */
async function ownFolder(ctx: MutationCtx, userId: Id<"users">, id: Id<"folders">) {
  const folder = await ctx.db.get(id);
  if (!folder || folder.userId !== userId) throw new Error("Folder not found");
  return folder;
}

/** True when `candidate` is `folderId` itself or lies somewhere inside it,
 * so putting `folderId` into `candidate` would make a loop. */
function isInside(
  folders: { _id: Id<"folders">; parentId?: Id<"folders"> }[],
  candidate: Id<"folders">,
  folderId: Id<"folders">
): boolean {
  const byId = new Map(folders.map((f) => [f._id, f]));
  let cur: Id<"folders"> | undefined = candidate;
  for (let i = 0; cur && i < FOLDER_CAP; i++) {
    if (cur === folderId) return true;
    cur = byId.get(cur)?.parentId;
  }
  return false;
}

export const listFoldersAndRoutines = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return { folders: [], routines: [] };
    const [folders, routines] = await Promise.all([
      ctx.db
        .query("folders")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
      ctx.db
        .query("routines")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .collect(),
    ]);
    return { folders, routines };
  },
});

export const getRoutine = query({
  args: { id: v.id("routines") },
  handler: async (ctx, { id }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const routine = await ctx.db.get(id);
    if (!routine || routine.userId !== userId) return null;
    return routine;
  },
});

export const createFolder = mutation({
  args: { name: v.string(), parentId: v.optional(v.id("folders")) },
  handler: async (ctx, { name, parentId }) => {
    const userId = await requireUserId(ctx);
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Give your folder a name.");
    if (parentId) await ownFolder(ctx, userId, parentId);
    return ctx.db.insert("folders", {
      userId,
      name: trimmed,
      parentId,
      collapsed: false,
      createdAt: Date.now(),
    });
  },
});

export const updateFolder = mutation({
  args: {
    id: v.id("folders"),
    name: v.optional(v.string()),
    collapsed: v.optional(v.boolean()),
    // Move the folder: into another folder, or null for the top level.
    parentId: v.optional(v.union(v.id("folders"), v.null())),
  },
  handler: async (ctx, { id, name, collapsed, parentId }) => {
    const userId = await requireUserId(ctx);
    await ownFolder(ctx, userId, id);
    const patch: { name?: string; collapsed?: boolean; parentId?: Id<"folders"> | undefined } = {};
    if (parentId === null) patch.parentId = undefined;
    else if (parentId !== undefined) {
      await ownFolder(ctx, userId, parentId);
      if (isInside(await userFolders(ctx, userId), parentId, id)) {
        throw new Error("A folder can't go inside itself.");
      }
      patch.parentId = parentId;
    }
    if (name !== undefined) {
      const trimmed = name.trim();
      if (!trimmed) throw new Error("Give your folder a name.");
      patch.name = trimmed;
    }
    if (collapsed !== undefined) patch.collapsed = collapsed;
    await ctx.db.patch(id, patch);
  },
});

export const deleteFolder = mutation({
  args: { id: v.id("folders") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx);
    const folder = await ownFolder(ctx, userId, id);
    // What was in the folder moves one level up: into the folder it sat in,
    // or to the top level.
    const members = await ctx.db
      .query("routines")
      .withIndex("by_user_folder", (q) =>
        q.eq("userId", userId).eq("folderId", id)
      )
      .take(1000);
    for (const routine of members) {
      await ctx.db.patch(routine._id, { folderId: folder.parentId });
    }
    for (const child of (await userFolders(ctx, userId)).filter((f) => f.parentId === id)) {
      await ctx.db.patch(child._id, { parentId: folder.parentId });
    }
    await ctx.db.delete(id);
  },
});

export const createRoutine = mutation({
  args: {
    name: v.string(),
    folderName: v.optional(v.string()),
    // An existing folder picked from the list (also one inside another
    // folder); wins over folderName.
    folderId: v.optional(v.id("folders")),
    exercises: v.array(routineExercise),
  },
  handler: async (ctx, { name, folderName, folderId: pickedFolder, exercises }) => {
    const userId = await requireUserId(ctx);
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Give your routine a name.");
    if (exercises.length === 0) throw new Error("Add at least one exercise.");
    const folderId = pickedFolder
      ? (await ownFolder(ctx, userId, pickedFolder))._id
      : await resolveFolder(ctx, userId, folderName);
    const now = Date.now();
    return ctx.db.insert("routines", {
      userId,
      name: trimmed,
      folderId,
      exercises,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const updateRoutine = mutation({
  args: {
    id: v.id("routines"),
    name: v.string(),
    folderName: v.optional(v.string()),
    folderId: v.optional(v.id("folders")),
    exercises: v.array(routineExercise),
  },
  handler: async (ctx, { id, name, folderName, folderId: pickedFolder, exercises }) => {
    const userId = await requireUserId(ctx);
    const routine = await ctx.db.get(id);
    if (!routine || routine.userId !== userId) throw new Error("Routine not found");
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Give your routine a name.");
    if (exercises.length === 0) throw new Error("Add at least one exercise.");
    const folderId = pickedFolder
      ? (await ownFolder(ctx, userId, pickedFolder))._id
      : await resolveFolder(ctx, userId, folderName);
    await ctx.db.patch(id, {
      name: trimmed,
      folderId,
      exercises,
      updatedAt: Date.now(),
    });
  },
});

export const deleteRoutine = mutation({
  args: { id: v.id("routines") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx);
    const routine = await ctx.db.get(id);
    if (!routine || routine.userId !== userId) throw new Error("Routine not found");
    await ctx.db.delete(id);
  },
});
