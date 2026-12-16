import { FOOD_GROUP_KEYS, FOOD_GROUPS, MOMENT_KEYS, MOMENT_LABEL, NUTRIENT_KEYS } from "../features/food/lib/food";
import { isWeekendDay } from "../features/food/lib/weekend";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction, type ActionCtx } from "./_generated/server";
import { sha256Hex } from "./connector";
import { RESOURCE_METADATA_PATH } from "./oauthHttp";

/**
 * A small Model Context Protocol (MCP) server, so the Claude app can read
 * and fill in this user's food diary as a custom connector. It speaks the
 * "Streamable HTTP" transport in its simplest form: one JSON-RPC request
 * per POST, answered with plain JSON, no sessions and no event stream.
 * Every request must carry `Authorization: Bearer <key>` with a key the
 * user made in the app (see connector.ts).
 */

const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "kmd-voeding", title: "KMD voedingsdagboek", version: "1.2.0" };
const MAX_ITEMS = 40;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const INSTRUCTIONS = `Dit is het voedingsdagboek in de app "KMD Daily" van de gebruiker (Nederlands, tijdzone Europe/Amsterdam).
- Gebruik search_products eerst: producten die de gebruiker vaak eet staan er al in, met de waarden van het etiket. Voeg die toe met productId.
- Staan voedingswaarden op een etiket of website, geef per100g. Zet saveAsProduct op true als het een verpakt product is dat vaker gegeten kan worden.
- Zonder etiket (foto, restaurant, oliebol): geef per100g of totals voor de gegeten hoeveelheid.
- estimated gaat over het GEWICHT: true als de hoeveelheid geschat is (niet gewogen, bijv. hoeveel van een burger), false als de gebruiker het gewogen heeft of het van de verpakking komt (bijv. "250 g friet", "hele pak"). De app zet dan "ca." voor het gewicht.
- Let op porties: deelt de gebruiker een maaltijd, reken dan alleen het eigen deel.
- Regels met valuesMissing heeft de gebruiker zelf ingetypt met alleen naam en gewicht. Vraagt de gebruiker om die aan te vullen, schat dan de waarden en gebruik update_food_entry (per100g of totals).
- Laat de gebruiker de lijst zien en vraag om bevestiging voordat je iets toevoegt of wijzigt. Controleer na afloop met get_food_day.

WEEKENDSCHATTINGEN (tab "Weekend" in de app)
Doordeweeks weegt de gebruiker haar eten en voert ze het zelf in. In het weekend (zaterdag en zondag) weegt ze niet; die dagen schat jij. Zet die regels met isWeekendEstimate: true, dan staan ze in de tab Weekend en niet tussen de gewogen dagen. Lees ze terug met get_weekend (of get_food_day met isWeekendEstimate: true). isWeekendEstimate kan alleen op een zaterdag of zondag.
Regels bij het schatten van een weekenddag:
1. De gebruiker stuurt per dag een lijstje van wat ze at, met foto's van het eten en van etiketten. De foto's komen in volgorde: een etiket hoort bij het product op de foto ervoor.
2. Zoek eerst in haar productenlijst (search_products). Staat het erin, gebruik dat product (productId).
3. Staat het er niet in: gebruik het etiket op de foto. Zonder etiket: zoek de voedingswaarden op (AH, Jumbo, Plus, fatsecret of de site van het merk). Is er niets te vinden (restaurant, bakker, zelfgemaakt), schat dan met een vergelijkbaar product en zeg welk product je nam.
4. Schat ruim: neem bij twijfel altijd de hogere waarde, nooit de lagere.
5. Gewicht: gaf de gebruiker het gewicht of staat het op de verpakking ("hele zak", "250 ml"), dan is het niet geschat (estimated: false). Anders: schat de portie van de foto (let op bord, bestek, hand) en zet estimated: true.
6. Gedeeld eten: staat er "gedeeld" of "voor 2 mensen", reken dan alleen haar deel (meestal de helft). Bij "1 hap" alleen die hap (ongeveer 20-30 g bij koek of pizza).
7. Zoetstoffen (Pure Via, stevia, polyolen in eiwitrepen) tellen mee bij de koolhydraten, maar leveren bijna geen kcal: noem dat apart.
8. Laat eerst de hele lijst zien (per moment, met gewicht en kcal, en wat geschat is) en vraag om bevestiging. Pas daarna toevoegen met add_food_entries (isWeekendEstimate: true), en controleer daarna met get_weekend of alles goed staat.
9. Verpakte producten die ze vaker eet: sla ze op als product (saveAsProduct: true met per100g), zodat ze de volgende keer in haar lijst staan.
10. Antwoord in het Nederlands, met een tabel per moment en een dagtotaal (kcal, vet, verzadigd vet, koolhydraten, suiker, eiwit).
Zelf getypte weekendregels: de gebruiker kan in de tab Weekend ook alleen intypen wat ze at ("halve pizza margherita"), zonder voedingswaarden en soms zonder hoeveelheid. Die regels hebben valuesMissing: true (en amountMissing: true als de hoeveelheid ontbreekt). Zij vult de waarden niet zelf in: dat doe jij. Vraagt ze "vul mijn weekend aan", haal ze dan op met get_weekend, schat hoeveelheid en waarden volgens de regels hierboven, laat de lijst zien en vul na bevestiging aan met update_food_entry (grams, per100g, en estimated: true als je het gewicht schatte).
Foto's bij een regel: in de app kan ze bij zo'n regel foto's zetten (van het eten, van het etiket, of allebei), vaak zonder er iets bij te typen. Heeft een regel photoCount, bekijk die foto's dan altijd eerst met get_entry_photos voordat je schat. Lees uit de foto zelf wat het is; zij hoeft dat niet uit te leggen:
- Benoem alles wat je ziet: elk gerecht, product en drankje, met merk en soort als dat leesbaar is.
- Staat er een etiket of verpakking op: lees de productnaam, de inhoud (gram of ml) en de voedingswaardetabel af en gebruik precies die waarden (per100g). Is de tabel maar half leesbaar, zoek dan de rest op.
- Zonder etiket: herken je het product of het merk, zoek de waarden op (regel 3); anders schat je met een vergelijkbaar product.
- Schat de portie van wat je ziet (bord, bestek, hand, verpakking) en zet estimated: true, tenzij het gewicht op de verpakking staat en ze alles at.
- Staan er meerdere dingen op één foto (bijv. burger, friet en cola): maak er aparte regels van. Werk de bestaande regel bij voor het eerste (update_food_entry met name, grams en waarden) en voeg de andere toe met add_food_entries (zelfde datum en moment, isWeekendEstimate: true).
- Heet de regel alleen "Foto", geef hem dan een duidelijke naam.
Laat in je lijst zien wat je op elke foto herkende en wat je aflas of schatte. Vraag alleen iets na als je het echt niet kunt zien.`;

const nutrientSchema = (what: string) => ({
  type: "object",
  description: `${what} Alle zes waarden invullen (gram, behalve kcal).`,
  properties: {
    kcal: { type: "number", minimum: 0 },
    protein: { type: "number", minimum: 0, description: "Eiwit (g)" },
    carbs: { type: "number", minimum: 0, description: "Koolhydraten (g)" },
    sugar: { type: "number", minimum: 0, description: "Waarvan suikers (g)" },
    fat: { type: "number", minimum: 0, description: "Vet (g)" },
    saturatedFat: { type: "number", minimum: 0, description: "Waarvan verzadigd vet (g)" },
  },
  required: ["kcal", "protein", "carbs", "sugar", "fat", "saturatedFat"],
  additionalProperties: false,
});

const dateSchema = { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Dag als JJJJ-MM-DD (lokale datum)." };

const weekendFlagSchema = (what: string) => ({ type: "boolean", description: what });

const TOOLS = [
  {
    name: "get_food_day",
    title: "Dag in het voedingsdagboek bekijken",
    description:
      "Alles wat op één dag in het dagboek staat, per maaltijd, met het id van elke regel, het dagtotaal en de daglimieten. Standaard de gewone (gewogen) regels; met isWeekendEstimate: true de weekendschattingen van die dag.",
    inputSchema: {
      type: "object",
      properties: {
        date: dateSchema,
        isWeekendEstimate: weekendFlagSchema(
          "true = de weekendschattingen van deze zaterdag of zondag (tab Weekend) in plaats van de gewone dagboekregels."
        ),
      },
      required: ["date"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_weekend",
    title: "Weekend bekijken (schattingen)",
    description:
      "De weekendschattingen van één weekend: zaterdag en zondag, per maaltijd met het id van elke regel, een totaal per dag, het weekendtotaal, het gemiddelde per ingevulde dag en de daglimieten. Gebruik dit om na het toevoegen te controleren of alles goed staat.",
    inputSchema: {
      type: "object",
      properties: {
        saturday: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "De zaterdag van het weekend als JJJJ-MM-DD. Een zondag mag ook: dan is het het weekend van de dag ervoor.",
        },
      },
      required: ["saturday"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "search_products",
    title: "Producten zoeken",
    description:
      "Zoekt in de eigen productenlijst van de gebruiker (op naam, alle woorden moeten voorkomen). Geeft productId en waarden per 100 g.",
    inputSchema: {
      type: "object",
      properties: { query: { type: "string", minLength: 2, description: "Bijv. 'kwark' of 'ah wrap'." } },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "add_food_entries",
    title: "Eten toevoegen aan het dagboek",
    description:
      "Zet een of meer regels in het dagboek bij één maaltijd. Per regel: productId (bestaand product), of per100g (waarden per 100 g), of totals (waarden voor de gegeten hoeveelheid).",
    inputSchema: {
      type: "object",
      properties: {
        date: dateSchema,
        moment: {
          type: "string",
          enum: [...MOMENT_KEYS],
          description: MOMENT_KEYS.map((m) => `${m} = ${MOMENT_LABEL[m]}`).join(", "),
        },
        isWeekendEstimate: weekendFlagSchema(
          "true = weekendschatting: de regels komen in de tab Weekend en niet in de gewone dagweergave. Alleen op een zaterdag of zondag. Gebruik dit voor weekenddagen die je voor de gebruiker schat."
        ),
        items: {
          type: "array",
          minItems: 1,
          maxItems: MAX_ITEMS,
          items: {
            type: "object",
            properties: {
              name: { type: "string", minLength: 1, description: "Naam zoals de gebruiker hem herkent." },
              grams: {
                type: "number",
                exclusiveMinimum: 0,
                maximum: 5000,
                description: "Gegeten hoeveelheid in gram (bij vocht: ml).",
              },
              group: {
                type: "string",
                enum: [...FOOD_GROUP_KEYS],
                description:
                  "Categorie voor de diëtist: " +
                  FOOD_GROUP_KEYS.map((g) => `${g} = ${FOOD_GROUPS[g].label}`).join(", ") +
                  ". Gebruik other als niets past.",
              },
              isRedMeat: { type: "boolean", description: "Alleen bij group meat: rood vlees (rund, varken, lam)." },
              productId: { type: "string", description: "Id uit search_products. Dan worden de productwaarden gebruikt." },
              per100g: nutrientSchema("Voedingswaarden per 100 g (of 100 ml)."),
              totals: nutrientSchema("Voedingswaarden voor de gegeten hoeveelheid."),
              estimated: {
                type: "boolean",
                description:
                  "Gaat over het gewicht: true als de hoeveelheid geschat is (niet gewogen), false als die gewogen is of van de verpakking komt. Standaard true.",
              },
              saveAsProduct: {
                type: "boolean",
                description: "Met per100g: bewaar ook als product in de lijst, zodat de gebruiker het later kan kiezen.",
              },
            },
            required: ["name", "grams", "group"],
            additionalProperties: false,
          },
        },
      },
      required: ["date", "moment", "items"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  {
    name: "update_food_entry",
    title: "Regel in het dagboek aanpassen",
    description:
      "Past één regel aan met het entryId uit get_food_day of get_weekend: naam, gewicht, categorie, of de voedingswaarden (per100g of totals). Gebruik dit ook om regels met valuesMissing aan te vullen. Velden die je weglaat blijven zoals ze waren.",
    inputSchema: {
      type: "object",
      properties: {
        entryId: { type: "string" },
        name: { type: "string", minLength: 1 },
        grams: { type: "number", exclusiveMinimum: 0, maximum: 5000, description: "Nieuwe hoeveelheid in gram (bij vocht: ml)." },
        group: { type: "string", enum: [...FOOD_GROUP_KEYS] },
        isRedMeat: { type: "boolean" },
        estimated: { type: "boolean", description: "true als het gewicht geschat is (niet gewogen)." },
        isWeekendEstimate: weekendFlagSchema(
          "true = maak er een weekendschatting van (naar de tab Weekend, alleen op zaterdag of zondag); false = zet de regel terug in het gewone dagboek."
        ),
        per100g: nutrientSchema("Voedingswaarden per 100 g (of 100 ml)."),
        totals: nutrientSchema("Voedingswaarden voor de gegeten hoeveelheid."),
      },
      required: ["entryId"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "get_entry_photos",
    title: "Foto's bij een regel bekijken",
    description:
      "Geeft de foto's die de gebruiker in de app bij één regel heeft gezet (het eten en/of het etiket), met het entryId uit get_weekend of get_food_day. Gebruik dit voor elke regel met photoCount voordat je schat: lees uit de foto wat het is, en van een etiket de inhoud en de voedingswaarden.",
    inputSchema: {
      type: "object",
      properties: { entryId: { type: "string" } },
      required: ["entryId"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "delete_food_entry",
    title: "Regel uit het dagboek verwijderen",
    description: "Verwijdert één regel uit het dagboek, met het entryId uit get_food_day of get_weekend. Alleen doen als de gebruiker erom vraagt.",
    inputSchema: {
      type: "object",
      properties: { entryId: { type: "string" } },
      required: ["entryId"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
  },
];

// ------------------------------------------------------------- arguments

class InputError extends Error {}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function str(x: unknown, field: string): string {
  if (typeof x !== "string" || !x.trim()) throw new InputError(`"${field}" moet tekst zijn.`);
  return x.trim();
}

function dateArg(x: unknown, field = "date"): string {
  const d = str(x, field);
  if (!DATE_RE.test(d) || Number.isNaN(Date.parse(d))) throw new InputError(`"${field}" moet JJJJ-MM-DD zijn.`);
  return d;
}

function nutrientsArg(x: unknown, field: string) {
  if (x === undefined || x === null) return undefined;
  if (!isObj(x)) throw new InputError(`"${field}" moet een object zijn.`);
  const out = {} as Record<(typeof NUTRIENT_KEYS)[number], number>;
  for (const k of NUTRIENT_KEYS) {
    const n = x[k] === undefined ? 0 : Number(x[k]);
    if (!Number.isFinite(n) || n < 0 || n > 10000) throw new InputError(`"${field}.${k}" moet een getal van 0 of meer zijn.`);
    out[k] = Math.round(n * 100) / 100;
  }
  return out;
}

function addArgs(a: Record<string, unknown>) {
  const date = dateArg(a.date);
  const moment = str(a.moment, "moment");
  if (!(MOMENT_KEYS as readonly string[]).includes(moment)) throw new InputError(`Onbekend moment "${moment}".`);
  if (!Array.isArray(a.items) || a.items.length === 0) throw new InputError(`"items" moet minstens één regel hebben.`);
  if (a.items.length > MAX_ITEMS) throw new InputError(`Maximaal ${MAX_ITEMS} regels per keer.`);
  const items = a.items.map((raw, i) => {
    if (!isObj(raw)) throw new InputError(`Regel ${i + 1} moet een object zijn.`);
    const grams = Number(raw.grams);
    if (!Number.isFinite(grams) || grams <= 0 || grams > 5000) throw new InputError(`Regel ${i + 1}: "grams" moet tussen 0 en 5000 liggen.`);
    const group = raw.group === undefined ? "other" : str(raw.group, "group");
    if (!(FOOD_GROUP_KEYS as readonly string[]).includes(group)) throw new InputError(`Regel ${i + 1}: onbekende group "${group}".`);
    const per100g = nutrientsArg(raw.per100g, "per100g");
    const totals = nutrientsArg(raw.totals, "totals");
    const productId = raw.productId === undefined ? undefined : str(raw.productId, "productId");
    if (!productId && !per100g && !totals) throw new InputError(`Regel ${i + 1}: geef productId, per100g of totals.`);
    return {
      name: str(raw.name, "name").slice(0, 120),
      grams,
      group: group as (typeof FOOD_GROUP_KEYS)[number],
      isRedMeat: raw.isRedMeat === true,
      productId,
      per100g,
      totals,
      estimated: raw.estimated !== false,
      saveAsProduct: raw.saveAsProduct === true && per100g !== undefined,
    };
  });
  return { date, moment: moment as (typeof MOMENT_KEYS)[number], isWeekendEstimate: weekendArg(a.isWeekendEstimate, date), items };
}

/** isWeekendEstimate as given, checked against the day it is for. */
function weekendArg(x: unknown, date?: string): boolean | undefined {
  if (x === undefined || x === null) return undefined;
  if (typeof x !== "boolean") throw new InputError(`"isWeekendEstimate" moet true of false zijn.`);
  if (x && date && !isWeekendDay(date))
    throw new InputError(`isWeekendEstimate kan alleen op een zaterdag of zondag; ${date} is een doordeweekse dag.`);
  return x;
}

async function callTool(ctx: ActionCtx, userId: Id<"users">, name: string, args: Record<string, unknown>) {
  switch (name) {
    case "get_food_day": {
      const date = dateArg(args.date);
      return ctx.runQuery(internal.connector.toolGetDay, {
        userId,
        date,
        isWeekendEstimate: weekendArg(args.isWeekendEstimate, date),
      });
    }
    case "get_weekend": {
      const saturday = dateArg(args.saturday, "saturday");
      if (!isWeekendDay(saturday))
        throw new InputError(`"saturday" moet een zaterdag zijn (of een zondag); ${saturday} is een doordeweekse dag.`);
      return ctx.runQuery(internal.connector.toolGetWeekend, { userId, saturday });
    }
    case "search_products": {
      const query = str(args.query, "query");
      if (query.length < 2) throw new InputError(`"query" moet minstens 2 tekens hebben.`);
      return ctx.runQuery(internal.connector.toolSearchProducts, { userId, query });
    }
    case "add_food_entries":
      return ctx.runMutation(internal.connector.toolAddEntries, { userId, ...addArgs(args) });
    case "update_food_entry": {
      const grams = args.grams === undefined ? undefined : Number(args.grams);
      if (grams !== undefined && (!Number.isFinite(grams) || grams <= 0 || grams > 5000))
        throw new InputError(`"grams" moet tussen 0 en 5000 liggen.`);
      const group = args.group === undefined ? undefined : str(args.group, "group");
      if (group !== undefined && !(FOOD_GROUP_KEYS as readonly string[]).includes(group))
        throw new InputError(`Onbekende group "${group}".`);
      return ctx.runMutation(internal.connector.toolUpdateEntry, {
        userId,
        entryId: str(args.entryId, "entryId"),
        name: args.name === undefined ? undefined : str(args.name, "name"),
        grams,
        group: group as (typeof FOOD_GROUP_KEYS)[number] | undefined,
        isRedMeat: typeof args.isRedMeat === "boolean" ? args.isRedMeat : undefined,
        estimated: typeof args.estimated === "boolean" ? args.estimated : undefined,
        isWeekendEstimate: weekendArg(args.isWeekendEstimate),
        per100g: nutrientsArg(args.per100g, "per100g"),
        totals: nutrientsArg(args.totals, "totals"),
      });
    }
    case "delete_food_entry":
      return ctx.runMutation(internal.connector.toolDeleteEntry, { userId, entryId: str(args.entryId, "entryId") });
    default:
      throw new InputError(`Onbekende tool "${name}".`);
  }
}

// ----------------------------------------------------------------- photos

/** Base64 of a file, in chunks so a large photo doesn't overflow the stack. */
function base64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** The photos of one entry as MCP content: a line of text about the entry,
 * then each photo as an image Claude can look at. */
async function entryPhotos(ctx: ActionCtx, userId: Id<"users">, entryId: string) {
  const { photoIds, ...info } = await ctx.runQuery(internal.connector.toolEntryPhotos, { userId, entryId });
  const images: { type: "image"; data: string; mimeType: string }[] = [];
  for (const id of photoIds) {
    const blob = await ctx.storage.get(id);
    if (!blob) continue;
    images.push({ type: "image", data: base64(new Uint8Array(await blob.arrayBuffer())), mimeType: "image/jpeg" });
  }
  const out = {
    ...info,
    photoCount: images.length,
    note:
      images.length > 0
        ? "De foto's staan hieronder, in de volgorde waarin de gebruiker ze toevoegde."
        : "Bij deze regel staan geen foto's.",
  };
  return { content: [{ type: "text" as const, text: JSON.stringify(out) }, ...images], structuredContent: out };
}

// --------------------------------------------------------------- JSON-RPC

type RpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: unknown };

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...extra } });

const rpcError = (id: RpcRequest["id"], code: number, message: string) => ({
  jsonrpc: "2.0",
  id: id ?? null,
  error: { code, message },
});

async function handle(ctx: ActionCtx, userId: Id<"users">, req: RpcRequest) {
  const id = req.id;
  const params = isObj(req.params) ? req.params : {};
  switch (req.method) {
    case "initialize": {
      const asked = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : SUPPORTED_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        },
      };
    }
    case "ping":
      return { jsonrpc: "2.0", id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    case "tools/call": {
      const name = typeof params.name === "string" ? params.name : "";
      const args = isObj(params.arguments) ? params.arguments : {};
      try {
        if (name === "get_entry_photos") {
          const photos = await entryPhotos(ctx, userId, str(args.entryId, "entryId"));
          return { jsonrpc: "2.0", id, result: { ...photos, isError: false } };
        }
        const out = await callTool(ctx, userId, name, args);
        return {
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: out, isError: false },
        };
      } catch (e) {
        // Errors thrown inside a query/mutation arrive as "Uncaught Error: …"
        // plus a stack trace; pass on only the readable first line.
        const raw = e instanceof Error ? e.message : "";
        const line = raw.replace(/^Uncaught Error:\s*/, "").split("\n")[0].trim();
        const message =
          e instanceof InputError || (line && !line.includes("Server Error"))
            ? line
            : "Er ging iets mis in de app. Probeer het opnieuw.";
        return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: message }], isError: true } };
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${req.method}`);
  }
}

export const mcpPost = httpAction(async (ctx, request) => {
  // Signed in through OAuth (the normal way), or a fixed key from the app.
  const auth = request.headers.get("Authorization") ?? "";
  const key = auth.match(/^Bearer\s+(\S+)$/i)?.[1];
  let userId: Id<"users"> | null = null;
  if (key) {
    const hash = await sha256Hex(key);
    userId = key.startsWith("kmda_")
      ? await ctx.runMutation(internal.oauth.userForAccessToken, { accessHash: hash })
      : await ctx.runMutation(internal.connector.userForKey, { tokenHash: hash });
  }
  if (!userId) {
    const metadata = `${(process.env.CONVEX_SITE_URL ?? "").replace(/\/$/, "")}${RESOURCE_METADATA_PATH}`;
    // What arrived, without the secret itself, so a failing Connect can be
    // traced in the logs. A token we don't know gets error="invalid_token",
    // which tells an OAuth client to sign in again (RFC 6750).
    console.log("mcp 401", {
      authHeader: auth ? (key ? "bearer" : "other") : "none",
      tokenKind: key ? (key.startsWith("kmda_") ? "oauth" : key.startsWith("kmd_") ? "app-key" : "unknown") : "-",
      tokenLength: key?.length ?? 0,
      userAgent: (request.headers.get("User-Agent") ?? "").slice(0, 60),
    });
    const challenge = key
      ? `Bearer error="invalid_token", error_description="Sign in again", resource_metadata="${metadata}", scope="food"`
      : `Bearer resource_metadata="${metadata}", scope="food"`;
    return json(rpcError(null, -32001, "Niet ingelogd. Koppel de connector opnieuw in Claude."), 401, {
      "WWW-Authenticate": challenge,
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(rpcError(null, -32700, "Parse error"), 400);
  }

  const batch = Array.isArray(body);
  const messages = (batch ? body : [body]) as unknown[];
  const replies = [];
  for (const m of messages) {
    if (!isObj(m) || m.jsonrpc !== "2.0" || typeof m.method !== "string") {
      // Responses from the client, or junk: nothing to answer.
      if (isObj(m) && ("result" in m || "error" in m)) continue;
      replies.push(rpcError(isObj(m) ? (m.id as RpcRequest["id"]) : null, -32600, "Invalid Request"));
      continue;
    }
    if (m.id === undefined) continue; // a notification, e.g. notifications/initialized
    replies.push(await handle(ctx, userId, m as RpcRequest));
  }
  if (replies.length === 0) return new Response(null, { status: 202 });
  return json(batch ? replies : replies[0]);
});

/** No server-to-client event stream and no sessions in this server. */
export const mcpOther = httpAction(async () => new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } }));
