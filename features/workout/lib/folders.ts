import type { Doc, Id } from "@/convex/_generated/dataModel";

type Folder = Pick<Doc<"folders">, "_id" | "name" | "parentId">;

/** Folders directly inside `parentId` (or at the top level for undefined),
 * in the order they were made. A folder whose parent no longer exists
 * counts as top level. */
export function childFolders<F extends Folder>(folders: F[], parentId: Id<"folders"> | undefined): F[] {
  const ids = new Set(folders.map((f) => f._id));
  return folders.filter((f) =>
    parentId === undefined ? !f.parentId || !ids.has(f.parentId) : f.parentId === parentId
  );
}

/** The folder and every folder inside it, however deep. */
export function folderAndDescendants(folders: Folder[], id: Id<"folders">): Set<Id<"folders">> {
  const out = new Set<Id<"folders">>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of folders) {
      if (f.parentId && out.has(f.parentId) && !out.has(f._id)) {
        out.add(f._id);
        grew = true;
      }
    }
  }
  return out;
}

/** "2026 › Push": the folder's name with the folders it sits in. */
export function folderPath(folders: Folder[], id: Id<"folders">): string {
  const byId = new Map(folders.map((f) => [f._id, f]));
  const names: string[] = [];
  let cur = byId.get(id);
  for (let i = 0; cur && i < 50; i++) {
    names.unshift(cur.name);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return names.join(" › ");
}

/** Every folder with its full path, sorted the way they appear on screen
 * (each folder followed by the folders inside it). */
export function foldersInOrder(folders: Folder[]): { id: Id<"folders">; path: string; depth: number }[] {
  const out: { id: Id<"folders">; path: string; depth: number }[] = [];
  const walk = (parent: Id<"folders"> | undefined, depth: number) => {
    for (const f of childFolders(folders, parent)) {
      out.push({ id: f._id, path: folderPath(folders, f._id), depth });
      if (depth < 20) walk(f._id, depth + 1);
    }
  };
  walk(undefined, 0);
  return out;
}
