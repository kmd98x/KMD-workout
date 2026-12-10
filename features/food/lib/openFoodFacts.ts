import type { Nutrients } from "./food";

type OffResponse = {
  status?: number;
  product?: {
    product_name?: string;
    product_name_nl?: string;
    product_name_en?: string;
    brands?: string;
    nutriments?: Record<string, number | string | undefined>;
  };
};

const round = (n: number) => Math.round(n * 100) / 100;

/** Looks a barcode up on Open Food Facts (per-100 g values), the same
 * source the old food tracker used. Runs in the browser; OFF allows that. */
export async function lookupBarcode(raw: string): Promise<{ name: string; nutrients: Nutrients }> {
  const code = raw.replace(/\D/g, "");
  if (!code) throw new Error("Dat is geen geldige barcode.");

  let res: Response;
  try {
    res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_nl,product_name_en,brands,nutriments`
    );
  } catch {
    throw new Error("Open Food Facts is niet bereikbaar. Controleer je verbinding.");
  }
  const data = (await res.json().catch(() => ({}))) as OffResponse;
  if (!res.ok || data.status !== 1 || !data.product) {
    throw new Error(`Geen product gevonden voor barcode ${code}.`);
  }

  const n = data.product.nutriments ?? {};
  const get = (key: string) => {
    const v = Number(n[key]);
    return Number.isFinite(v) ? v : 0;
  };
  let kcal = get("energy-kcal_100g");
  if (!kcal && get("energy_100g")) kcal = get("energy_100g") / 4.184;

  const p = data.product;
  const name = (p.product_name_nl || p.product_name || p.product_name_en || "").trim();
  return {
    name: name && p.brands ? `${name} (${p.brands.split(",")[0].trim()})` : name,
    nutrients: {
      kcal: round(kcal),
      fat: round(get("fat_100g")),
      saturatedFat: round(get("saturated-fat_100g")),
      carbs: round(get("carbohydrates_100g")),
      sugar: round(get("sugars_100g")),
      protein: round(get("proteins_100g")),
    },
  };
}
