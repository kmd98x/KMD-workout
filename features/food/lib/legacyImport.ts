/**
 * Reads a phpMyAdmin/mysqldump export of the old Laravel "KMD's Food
 * Tracker" database (u…_foodtracker.sql, optionally .gz) entirely in the
 * browser and turns it into rows for `api.food.importLegacyBatch`. Nothing
 * is uploaded anywhere except the rows the user chooses to import.
 */

import { FOOD_GROUP_KEYS, MOMENT_KEYS, type FoodGroupKey, type MomentKey } from "./food";

type SqlValue = string | number | null;
type Row = Record<string, SqlValue>;

/** Every `INSERT INTO \`table\` (cols) VALUES (...),(...);` in the dump, as rows. */
export function parseSqlInserts(sql: string): Record<string, Row[]> {
  const out: Record<string, Row[]> = {};
  const header = /INSERT INTO `(\w+)`\s*\(([^)]*)\)\s*VALUES\s*/g;
  let m: RegExpExecArray | null;
  while ((m = header.exec(sql))) {
    const table = m[1];
    const cols = m[2].split(",").map((c) => c.trim().replace(/`/g, ""));
    let i = header.lastIndex;
    const rows = (out[table] ??= []);
    // Read tuples until the statement's closing semicolon.
    while (i < sql.length) {
      while (i < sql.length && /\s|,/.test(sql[i])) i++;
      if (sql[i] === ";") break;
      if (sql[i] !== "(") throw new Error(`Unexpected "${sql[i]}" in ${table} values`);
      i++;
      const values: SqlValue[] = [];
      for (;;) {
        while (sql[i] === " " || sql[i] === "\n" || sql[i] === "\r" || sql[i] === "\t") i++;
        if (sql[i] === "'") {
          i++;
          let s = "";
          for (;;) {
            const c = sql[i];
            if (c === undefined) throw new Error("Unterminated string in dump");
            if (c === "\\") {
              const n = sql[i + 1];
              s += n === "n" ? "\n" : n === "r" ? "\r" : n === "t" ? "\t" : n === "0" ? "\0" : n === "Z" ? "\x1a" : n;
              i += 2;
            } else if (c === "'" && sql[i + 1] === "'") {
              s += "'";
              i += 2;
            } else if (c === "'") {
              i++;
              break;
            } else {
              s += c;
              i++;
            }
          }
          values.push(s);
        } else {
          let j = i;
          while (j < sql.length && sql[j] !== "," && sql[j] !== ")") j++;
          const raw = sql.slice(i, j).trim();
          values.push(raw.toUpperCase() === "NULL" ? null : Number(raw));
          i = j;
        }
        while (sql[i] === " " || sql[i] === "\n") i++;
        if (sql[i] === ",") {
          i++;
          continue;
        }
        if (sql[i] === ")") {
          i++;
          break;
        }
        throw new Error(`Unexpected "${sql[i]}" in ${table} row`);
      }
      const row: Row = {};
      cols.forEach((c, k) => (row[c] = values[k] ?? null));
      rows.push(row);
    }
    header.lastIndex = i;
  }
  return out;
}

/** Reads a File/Blob that is either plain .sql or gzip-compressed. */
export async function readDumpFile(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const gz = bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!gz) return new TextDecoder("utf-8").decode(bytes);
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Deze browser kan geen .gz-bestanden uitpakken. Pak het eerst uit en kies het .sql-bestand.");
  }
  return new TextDecoder("utf-8").decode(await gunzipMembers(bytes));
}

async function tryGunzip(part: Uint8Array): Promise<Uint8Array | null> {
  try {
    const stream = new Blob([part as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

/**
 * phpMyAdmin writes its .gz exports as several gzip "members" back to back,
 * and the browser's DecompressionStream stops with an error after the first
 * one. Each member starts with the bytes 1f 8b 08, so split there and unzip
 * piece by piece; a split point that turns out to sit inside compressed data
 * just fails and gets merged with the next piece.
 */
async function gunzipMembers(bytes: Uint8Array): Promise<Uint8Array> {
  const starts: number[] = [];
  for (let i = 0; i + 2 < bytes.length; i++) {
    if (bytes[i] === 0x1f && bytes[i + 1] === 0x8b && bytes[i + 2] === 0x08) starts.push(i);
  }
  const parts: Uint8Array[] = [];
  let start = 0;
  let next = 1;
  while (start < bytes.length) {
    let found = false;
    for (let j = next; j <= starts.length; j++) {
      const end = j < starts.length ? starts[j] : bytes.length;
      if (end <= start) continue;
      const out = await tryGunzip(bytes.subarray(start, end));
      if (out) {
        parts.push(out);
        start = end;
        next = j + 1;
        found = true;
        break;
      }
    }
    if (!found) throw new Error("Dit bestand kan niet worden uitgepakt. Pak het eerst uit en kies het .sql-bestand.");
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const joined = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    joined.set(p, offset);
    offset += p.length;
  }
  return joined;
}

const num = (v: SqlValue) => (v === null ? 0 : Number(v) || 0);
const str = (v: SqlValue) => (v === null ? "" : String(v));

export type LegacyProduct = {
  legacyId: number;
  name: string;
  kcal: number;
  fat: number;
  saturatedFat: number;
  carbs: number;
  sugar: number;
  protein: number;
};

export type LegacyEntry = {
  legacyId: number;
  date: string;
  moment: MomentKey;
  group?: FoodGroupKey;
  isRedMeat: boolean;
  productName: string;
  grams: number;
  kcal: number;
  fat: number;
  saturatedFat: number;
  carbs: number;
  sugar: number;
  protein: number;
};

export type LegacyLimits = {
  kcal: number;
  fat: number;
  saturatedFat: number;
  carbs: number;
  sugar: number;
  protein: number;
};

export type LegacyAccount = {
  legacyUserId: number;
  label: string;
  products: LegacyProduct[];
  entries: LegacyEntry[];
  limits: LegacyLimits | null;
};

// Old app's Dutch values → this app's keys.
const MOMENTS: Record<string, MomentKey> = {
  Ontbijt: "breakfast",
  Lunch: "lunch",
  Tussendoor: "snack",
  Diner: "dinner",
  "Voor training": "preWorkout",
  "Na training": "postWorkout",
};
const GROUPS: Record<string, FoodGroupKey> = {
  groente: "vegetables",
  fruit: "fruit",
  koolhydraten: "starches",
  vlees: "meat",
  noten: "nuts",
  zuivel: "dairy",
  kaas: "cheese",
  vet: "cookingFat",
  bereidingsvet: "cookingFat",
  margarine: "spreads",
  onbekend: "other",
  vocht: "fluids",
};

/** Groups the dump's rows per old user account, mapped to this app's shape. */
export function extractAccounts(tables: Record<string, Row[]>): LegacyAccount[] {
  const users = new Map<number, string>();
  for (const u of tables.users ?? []) users.set(num(u.id), str(u.email) || str(u.name));

  const byUser = new Map<number, LegacyAccount>();
  const account = (id: number) => {
    let a = byUser.get(id);
    if (!a) {
      a = { legacyUserId: id, label: users.get(id) || `Gebruiker ${id}`, products: [], entries: [], limits: null };
      byUser.set(id, a);
    }
    return a;
  };

  for (const p of tables.products ?? []) {
    const name = str(p.naam).trim();
    if (!name) continue;
    account(num(p.user_id)).products.push({
      legacyId: num(p.id),
      name,
      kcal: num(p.kcal),
      fat: num(p.vet),
      saturatedFat: num(p.verzadigd),
      carbs: num(p.koolhydraten),
      sugar: num(p.suiker),
      protein: num(p.eiwit),
    });
  }

  for (const e of tables.diary_entries ?? []) {
    const moment = MOMENTS[str(e.moment)];
    const date = str(e.datum).slice(0, 10);
    if (!moment || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const group = e.category === null ? undefined : GROUPS[str(e.category)];
    account(num(e.user_id)).entries.push({
      legacyId: num(e.id),
      date,
      moment,
      group,
      isRedMeat: num(e.is_red_meat) === 1 && group === "meat",
      productName: str(e.product_naam).trim(),
      grams: num(e.gram),
      kcal: num(e.kcal),
      fat: num(e.vet),
      saturatedFat: num(e.verzadigd),
      carbs: num(e.koolhydraten),
      sugar: num(e.suiker),
      protein: num(e.eiwit),
    });
  }

  for (const l of tables.nutritional_limits ?? []) {
    account(num(l.user_id)).limits = {
      kcal: num(l.kcal_limiet),
      fat: num(l.vet_limiet),
      saturatedFat: num(l.verzadigd_limiet),
      carbs: num(l.koolhydraten_limiet),
      sugar: num(l.suiker_limiet),
      protein: num(l.eiwit_limiet),
    };
  }

  return [...byUser.values()]
    .filter((a) => a.products.length + a.entries.length > 0)
    .sort((a, b) => b.entries.length + b.products.length - (a.entries.length + a.products.length));
}

/** Sanity check so we don't silently mis-map an unknown dump. */
export function isFoodTrackerDump(tables: Record<string, Row[]>) {
  return Boolean(tables.products || tables.diary_entries);
}

export { FOOD_GROUP_KEYS, MOMENT_KEYS };
