import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { foodGroup, foodMoment, nutrientFields } from "./lib/foodValidators";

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

const loggedSet = v.object({
  weight: v.optional(v.string()),
  reps: v.optional(v.string()),
  // Seconds, for exercises done on time (e.g. a wall sit of 30 s).
  sec: v.optional(v.string()),
  min: v.optional(v.string()),
  done: v.optional(v.boolean()),
  warmup: v.optional(v.boolean()),
});

const loggedExercise = v.object({
  name: v.string(),
  cardio: v.boolean(),
  // Sets are done on time (seconds) instead of repetitions.
  timed: v.optional(v.boolean()),
  sets: v.array(loggedSet),
  notes: v.optional(v.string()),
});

export default defineSchema({
  ...authTables,

  // --- workout: folders + routines ---
  folders: defineTable({
    userId: v.id("users"),
    name: v.string(),
    // The folder this one sits in (folders in folders, e.g. "2026" › "Push");
    // absent = at the top level.
    parentId: v.optional(v.id("folders")),
    collapsed: v.boolean(),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  routines: defineTable({
    userId: v.id("users"),
    name: v.string(),
    folderId: v.optional(v.id("folders")),
    exercises: v.array(routineExercise),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_folder", ["userId", "folderId"]),

  // --- logging: sessions ---
  sessions: defineTable({
    userId: v.id("users"),
    type: v.union(v.literal("strength"), v.literal("cardio")),
    ts: v.number(),
    durationSec: v.number(),
    // How much of durationSec was warm-up: from the start until the last
    // warm-up set of the opening block was ticked. The rest is training.
    // Only on strength sessions logged live with warm-up sets (Dec 2026+).
    warmupSec: v.optional(v.number()),
    notes: v.optional(v.string()),
    // The routine this session was logged from, by id — the source of
    // truth for "which routine's history is this" so two different
    // routines that happen to share a name never get credited with each
    // other's sessions. `routineName` is kept alongside it as a plain
    // display label (and as the join key `backfillRoutineIds` in
    // logging.ts used once to populate `routineId` on sessions logged
    // before this field existed).
    routineId: v.optional(v.id("routines")),
    routineName: v.optional(v.string()),
    exercises: v.optional(v.array(loggedExercise)),
    // A workout that stopped by itself after a while without activity keeps
    // what wasn't ticked yet here (in workout order, empty rows included),
    // so "Verder met training" can pick it up. Not counted in any stats.
    unfinished: v.optional(v.array(loggedExercise)),
    cardioType: v.optional(v.string()),
    duration: v.optional(v.number()),
    intensity: v.optional(v.string()),
  })
    .index("by_user_ts", ["userId", "ts"])
    .index("by_user_routineId", ["userId", "routineId"]),

  // --- logging: denormalized per-user counters (kept in sync on both
  // insert and delete of a session — see logging.ts — since per Convex
  // guidelines, `.collect().length` isn't safe once a table can grow
  // unbounded, so the Progress tab's "total sessions" tile reads this
  // instead of scanning every session) ---
  userStats: defineTable({
    userId: v.id("users"),
    totalSessions: v.number(),
  }).index("by_user", ["userId"]),

  // --- exercises: user-defined custom exercises ---
  customExercises: defineTable({
    userId: v.id("users"),
    name: v.string(),
    primaryMuscle: v.string(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_name", ["userId", "name"]),

  // --- stats: body measurements over time (one entry per calendar day) ---
  measurements: defineTable({
    userId: v.id("users"),
    ts: v.number(),
    weight: v.optional(v.number()),
    bust: v.optional(v.number()),
    waist: v.optional(v.number()),
    hips: v.optional(v.number()),
    leftThigh: v.optional(v.number()),
    rightThigh: v.optional(v.number()),
    // Body composition from a smart scale (e.g. the gym's scan).
    bodyFat: v.optional(v.number()), // %
    muscleMass: v.optional(v.number()), // kg
    water: v.optional(v.number()), // %
    bodyAge: v.optional(v.number()), // years
    // Extra tape measurements (cm).
    glutes: v.optional(v.number()),
    leftUpperArm: v.optional(v.number()),
    rightUpperArm: v.optional(v.number()),
  }).index("by_user_ts", ["userId", "ts"]),

  // --- stats: stable profile fields for derived metrics (e.g. BMI needs
  // height, which doesn't change per-entry the way weight does) ---
  userProfile: defineTable({
    userId: v.id("users"),
    heightCm: v.optional(v.number()),
  }).index("by_user", ["userId"]),

  // --- exercises: per-user settings for an exercise by name. `assisted`
  // marks an exercise done with assistance (e.g. an assisted chin-up
  // machine), where LESS weight means stronger. ---
  exercisePrefs: defineTable({
    userId: v.id("users"),
    name: v.string(),
    assisted: v.boolean(),
  }).index("by_user_name", ["userId", "name"]),

  // --- stats: weekly muscle-group set targets ---
  targets: defineTable({
    userId: v.id("users"),
    group: v.string(),
    min: v.number(),
    max: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_group", ["userId", "group"]),

  // --- food: products with nutrition per 100 g (merged in from the old
  // Laravel food tracker; `legacyId` is that app's row id, kept so a
  // re-run of the import never duplicates anything) ---
  foodProducts: defineTable({
    userId: v.id("users"),
    name: v.string(),
    nameLower: v.string(),
    ...nutrientFields,
    barcode: v.optional(v.string()),
    legacyId: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user_nameLower", ["userId", "nameLower"])
    .index("by_user_legacyId", ["userId", "legacyId"]),

  // --- food: diary entries. Nutrients are stored as totals for the
  // entry's grams at the time it was logged (like the old app), so editing
  // or deleting a product never rewrites history. `date` is the local
  // calendar day as "YYYY-MM-DD", so day boundaries follow the user's own
  // clock rather than the server's UTC one. ---
  foodEntries: defineTable({
    userId: v.id("users"),
    date: v.string(),
    moment: foodMoment,
    group: v.optional(foodGroup),
    isRedMeat: v.boolean(),
    productId: v.optional(v.id("foodProducts")),
    productName: v.string(),
    grams: v.number(),
    ...nutrientFields,
    // True when the amount (grams) is an estimate, not weighed — e.g. how
    // much of a burger was eaten. Shown as "ca. 150 g" in the diary.
    estimated: v.optional(v.boolean()),
    // True when only the name and amount were typed in and the nutrition
    // values are still unknown (stored as 0 until the user fills them in).
    valuesMissing: v.optional(v.boolean()),
    // Not used any more: the Weekend tab and its photos were removed again
    // (16 Dec 2026). The fields stay because a row made that evening may
    // still carry them; photos are cleaned up when such a row is deleted.
    isWeekendEstimate: v.optional(v.boolean()),
    photoIds: v.optional(v.array(v.id("_storage"))),
    legacyId: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_user_date", ["userId", "date"])
    .index("by_user_legacyId", ["userId", "legacyId"])
    .searchIndex("search_productName", {
      searchField: "productName",
      filterFields: ["userId"],
    }),

  // --- food: saved recipes. A recipe is a short, capped list of
  // ingredients (see RECIPE_ITEM_CAP in food.ts), each with a copy of its
  // product's values per 100 g so a recipe keeps working if the product is
  // later deleted. Adding a recipe to the diary writes one entry per
  // ingredient, so the dietitian's food-group totals stay exact. ---
  recipes: defineTable({
    userId: v.id("users"),
    name: v.string(),
    nameLower: v.string(),
    servings: v.number(),
    items: v.array(
      v.object({
        productId: v.optional(v.id("foodProducts")),
        productName: v.string(),
        grams: v.number(),
        group: v.optional(foodGroup),
        isRedMeat: v.boolean(),
        ...nutrientFields, // per 100 g
      })
    ),
    lastUsedDate: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_user_nameLower", ["userId", "nameLower"]),

  // --- food: daily nutrient limits (one row per user; missing row falls
  // back to DEFAULT_LIMITS) ---
  nutritionLimits: defineTable({
    userId: v.id("users"),
    ...nutrientFields,
  }).index("by_user", ["userId"]),

  // --- progress photos (before/after). Only reachable after entering a
  // personal PIN: photoLock holds its salted hash, photoUnlocks the short-
  // lived keys handed out after a correct PIN (only their hash is kept).
  // The files are encrypted in the app (AES-GCM) before upload, with the
  // user's `secret`; storage only ever holds unreadable bytes. ---
  progressPhotos: defineTable({
    userId: v.id("users"),
    storageId: v.id("_storage"),
    iv: v.string(), // base64, AES-GCM nonce of the full photo
    thumbStorageId: v.id("_storage"),
    thumbIv: v.string(),
    takenAt: v.number(), // ms, the day the photo was taken
    pose: v.optional(v.union(v.literal("front"), v.literal("side"), v.literal("back"))),
  }).index("by_user_takenAt", ["userId", "takenAt"]),

  photoLock: defineTable({
    userId: v.id("users"),
    // Key the photos are encrypted with (base64url, 256 bit). Kept when the
    // PIN is reset, so old photos stay readable.
    secret: v.string(),
    // No PIN yet (or reset with the account password) when these are unset.
    salt: v.optional(v.string()),
    pinHash: v.optional(v.string()),
    failedAttempts: v.number(),
    lockedUntil: v.optional(v.number()),
  }).index("by_user", ["userId"]),

  photoUnlocks: defineTable({
    userId: v.id("users"),
    tokenHash: v.string(),
    expiresAt: v.number(),
  })
    .index("by_tokenHash", ["tokenHash"])
    .index("by_user", ["userId"]),
});
