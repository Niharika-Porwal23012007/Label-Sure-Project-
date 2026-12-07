import fs from 'node:fs';
import path from 'node:path';
import type {
  DatasetCatalogSummary,
  DatasetProduct,
  DatasetProductImage,
} from '../shared/datasetTypes';
import type { PackageOrigin, PackageSideLabel, ProductCategory } from '../shared/types';

export const OPENFOODFACTS_PARQUET_URL =
  'https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet?download=true';

export interface RawLocalizedText {
  lang?: string | null;
  text?: string | null;
}

export interface RawOffImageEntry {
  key?: string | null;
  imgid?: number | null;
  rev?: number | null;
  sizes?: Record<string, { h?: number; w?: number } | null> | null;
}

export interface RawOffParquetRow {
  code?: string | null;
  product_name?: RawLocalizedText[] | string | null;
  brands?: string | null;
  quantity?: string | null;
  product_quantity?: string | null;
  product_quantity_unit?: string | null;
  categories?: string | null;
  categories_tags?: string[] | null;
  countries_tags?: string[] | null;
  origins?: string | null;
  manufacturing_places?: string | null;
  ingredients_text?: RawLocalizedText[] | string | null;
  labels_tags?: string[] | null;
  packaging?: string | null;
  scans_n?: number | null;
  images?: RawOffImageEntry[] | null;
  source_split?: 'food.parquet' | 'beauty.parquet' | null;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const CURATED_DATASET_FILE = path.join(DATA_DIR, 'openfoodfacts-india.json');
const DUCKDB_CSV_FILE = path.join(DATA_DIR, 'india_off_products.csv');
const ROOT_DUCKDB_CSV_FILE = path.resolve(process.cwd(), 'india_off_products.csv');

let cachedCatalog: DatasetProduct[] | null = null;

export function parseCsvRows(csvText: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (inQuotes) {
      if (char === '\\' && nextChar === '"') {
        currentField += '"';
        i++;
      } else if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (char === '\n' || char === '\r') {
        if (char === '\r' && nextChar === '\n') {
          i++;
        }
        currentRow.push(currentField);
        currentField = '';
        if (currentRow.some((f) => f.trim().length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
      } else {
        currentField += char;
      }
    }
  }

  if (currentField || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((f) => f.trim().length > 0)) {
      rows.push(currentRow);
    }
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/^["']|["']$/g, ''));
  const records: Array<Record<string, string>> = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const record: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      record[headers[c]] = (row[c] ?? '').trim();
    }
    records.push(record);
  }

  return records;
}

export function parseDuckDbCsv(csvText: string): DatasetProduct[] {
  const records = parseCsvRows(csvText);
  const products: DatasetProduct[] = [];

  for (const rec of records) {
    const code = (rec.code || '').replace(/\D/g, '');
    if (!code || code.length < 4) continue;

    const productName = (rec.product_name || rec.generic_name || '').trim();
    const brands = (rec.brands || '').trim() || 'Indian Packaged Brand';
    const quantity = (rec.quantity || '').trim() || 'Standard Unit';
    if (!productName || productName.length < 2) continue;

    const manufacturingPlaces = rec.manufacturing_places?.trim() || null;
    const origins = rec.origins?.trim() || null;
    const countriesTagsRaw = (rec.countries_tags || '').toLowerCase();
    const countriesTags =
      countriesTagsRaw.includes('india') || countriesTagsRaw.includes('en:india')
        ? ['en:india']
        : [];

    const origin = inferPackageOrigin(countriesTags, origins, manufacturingPlaces, code);
    const category = mapOffCategory(null, rec.generic_name || rec.product_name, 'food.parquet', origin);

    let parsedImages: DatasetProductImage[] = [];
    if (rec.images) {
      let rawJson: unknown = null;
      try {
        rawJson = JSON.parse(rec.images);
      } catch {
        try {
          rawJson = JSON.parse(rec.images.replace(/\\"/g, '"'));
        } catch {
          rawJson = null;
        }
      }
      if (Array.isArray(rawJson)) {
        parsedImages = selectDatasetImages(code, rawJson);
      }
    }

    if (parsedImages.length === 0) {
      continue;
    }

    const qrGroundTruthObj: Record<string, string> = {
      barcode: code,
      product_name: productName,
      brand: brands,
      net_quantity: quantity,
      origin: origin === 'domestic' ? 'India' : origins || manufacturingPlaces || 'Imported',
    };
    if (manufacturingPlaces) {
      qrGroundTruthObj.manufacturer = manufacturingPlaces;
    }

    products.push({
      code,
      productName,
      brands,
      quantity,
      category,
      origin,
      manufacturingPlaces,
      origins,
      categoriesText: rec.generic_name || null,
      ingredientsText: null,
      labelsTags: ['en:fssai', 'en:green-dot-india'],
      scansCount: 150,
      sourceSplit: 'food.parquet',
      qrGroundTruthJson: JSON.stringify(qrGroundTruthObj),
      images: parsedImages,
    });
  }

  return products;
}

export function loadDatasetCatalog(forceReload = false): DatasetProduct[] {
  if (cachedCatalog && !forceReload) {
    return cachedCatalog;
  }

  const productMap = new Map<string, DatasetProduct>();

  // 1. Load curated JSON dataset if present
  if (fs.existsSync(CURATED_DATASET_FILE)) {
    try {
      const rawText = fs.readFileSync(CURATED_DATASET_FILE, 'utf-8');
      const parsed = JSON.parse(rawText) as DatasetProduct[];
      if (Array.isArray(parsed)) {
        for (const p of parsed) {
          if (p.code) productMap.set(p.code, p);
        }
      }
    } catch {
      // ignore
    }
  }

  // 2. Auto-load DuckDB extracted CSV (india_off_products.csv) if present
  const csvPath = fs.existsSync(DUCKDB_CSV_FILE)
    ? DUCKDB_CSV_FILE
    : fs.existsSync(ROOT_DUCKDB_CSV_FILE)
      ? ROOT_DUCKDB_CSV_FILE
      : null;

  if (csvPath) {
    try {
      const csvText = fs.readFileSync(csvPath, 'utf-8');
      const csvProducts = parseDuckDbCsv(csvText);
      for (const cp of csvProducts) {
        if (!productMap.has(cp.code)) {
          productMap.set(cp.code, cp);
        }
      }
    } catch {
      // ignore corrupt CSV
    }
  }

  cachedCatalog = Array.from(productMap.values());
  return cachedCatalog;
}

export function pickLocalizedText(
  input: RawLocalizedText[] | string | null | undefined
): string | null {
  if (!input) return null;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (!Array.isArray(input) || input.length === 0) return null;

  const preferredLangs = ['en', 'main', 'hi'];
  for (const lang of preferredLangs) {
    const match = input.find(
      (item) => item?.lang === lang && typeof item.text === 'string' && item.text.trim().length > 0
    );
    if (match?.text) return match.text.trim();
  }

  const anyFirst = input.find(
    (item) => typeof item?.text === 'string' && item.text.trim().length > 0
  );
  return anyFirst?.text ? anyFirst.text.trim() : null;
}

export function buildOffBarcodeFolder(rawCode: string): string | null {
  const digits = rawCode.trim().replace(/\s+/g, '');
  if (!/^\d{4,14}$/.test(digits)) return null;
  if (digits.length <= 8) return digits;
  const padded = digits.length < 13 ? digits.padStart(13, '0') : digits;
  const match = padded.match(/^(\d{3})(\d{3})(\d{3})(\d+)$/);
  if (!match) return null;
  return `${match[1]}/${match[2]}/${match[3]}/${match[4]}`;
}

export function buildOffImageUrls(
  code: string,
  entry: RawOffImageEntry
): { thumbUrl: string; fullUrl: string } | null {
  const folder = buildOffBarcodeFolder(code);
  const key = entry.key?.trim();
  if (!folder || !key) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(key)) return null;

  const isNumericKey = /^\d+$/.test(key);
  if (!isNumericKey && typeof entry.rev === 'number' && Number.isFinite(entry.rev)) {
    const base = `https://images.openfoodfacts.org/images/products/${folder}/${key}.${entry.rev}`;
    return {
      thumbUrl: `${base}.400.jpg`,
      fullUrl: entry.sizes?.full ? `${base}.full.jpg` : `${base}.400.jpg`,
    };
  }

  if (isNumericKey) {
    const base = `https://images.openfoodfacts.org/images/products/${folder}/${key}`;
    return {
      thumbUrl: `${base}.400.jpg`,
      fullUrl: `${base}.jpg`,
    };
  }

  return null;
}

function classifyImageKeyToSide(key: string): PackageSideLabel | null {
  const lower = key.toLowerCase();
  if (lower.startsWith('front')) return 'front';
  if (lower.startsWith('ingredients')) return 'back';
  if (lower.startsWith('packaging')) return 'side_pricing';
  if (lower.startsWith('nutrition')) return 'bottom_batch';
  return null;
}

function scoreImagePreference(key: string): number {
  const lower = key.toLowerCase();
  if (lower.endsWith('_en')) return 100;
  if (lower.endsWith('_hi')) return 90;
  if (/^[a-z]+_[a-z]{2}$/.test(lower)) return 75;
  return 50;
}

export function selectDatasetImages(
  code: string,
  rawImages: RawOffImageEntry[] | null | undefined
): DatasetProductImage[] {
  if (!Array.isArray(rawImages) || rawImages.length === 0) return [];

  const bySide = new Map<PackageSideLabel, { score: number; image: DatasetProductImage }>();
  const numberedFallbacks: DatasetProductImage[] = [];

  for (const entry of rawImages) {
    if (!entry?.key) continue;
    const urls = buildOffImageUrls(code, entry);
    if (!urls) continue;

    const mappedSide = classifyImageKeyToSide(entry.key);
    if (mappedSide) {
      const score = scoreImagePreference(entry.key) + (typeof entry.rev === 'number' ? 10 : 0);
      const existing = bySide.get(mappedSide);
      if (!existing || score > existing.score) {
        bySide.set(mappedSide, {
          score,
          image: {
            side: mappedSide,
            key: entry.key,
            thumbUrl: urls.thumbUrl,
            fullUrl: urls.fullUrl,
          },
        });
      }
    } else if (/^\d+$/.test(entry.key)) {
      numberedFallbacks.push({
        side: 'back',
        key: entry.key,
        thumbUrl: urls.thumbUrl,
        fullUrl: urls.fullUrl,
      });
    }
  }

  const orderedSides: PackageSideLabel[] = ['front', 'back', 'side_pricing', 'bottom_batch'];
  const selected: DatasetProductImage[] = [];
  for (const side of orderedSides) {
    const found = bySide.get(side);
    if (found) selected.push(found.image);
  }

  // Ensure front and back exist if numbered raw photos are available
  if (!bySide.has('front') && numberedFallbacks.length > 0) {
    const first = numberedFallbacks.shift()!;
    selected.unshift({ ...first, side: 'front' });
  }
  if (!bySide.has('back') && numberedFallbacks.length > 0 && selected.length < 4) {
    const next = numberedFallbacks.shift()!;
    selected.push({ ...next, side: 'back' });
  }

  return selected.slice(0, 4);
}

const INDIA_LOCATION_RE =
  /\b(india|bharat|mumbai|delhi|new delhi|bengaluru|bangalore|pune|gujarat|maharashtra|karnataka|tamil nadu|haryana|uttarakhand|himachal|haridwar|baddi|kolkata|chennai|hyderabad|ahmedabad|noida|gurgaon|gurugram|rajasthan|kerala|punjab|uttar pradesh|madhya pradesh|assam|odisha|goa)\b/i;

const FOREIGN_COUNTRY_RE =
  /\b(united states|usa|italy|france|united kingdom|uk|germany|japan|south korea|korea|thailand|malaysia|switzerland|spain|china|uae|belgium|singapore|australia|netherlands|canada|indonesia|vietnam|turkey|poland)\b/i;

export function inferPackageOrigin(
  countriesTags: string[] | null | undefined,
  origins: string | null | undefined,
  manufacturingPlaces: string | null | undefined,
  code: string
): PackageOrigin {
  const combinedPlace = `${origins || ''} ${manufacturingPlaces || ''}`.trim();
  if (combinedPlace && INDIA_LOCATION_RE.test(combinedPlace)) {
    return 'domestic';
  }
  if (code.trim().startsWith('890')) {
    return 'domestic';
  }
  if (combinedPlace && FOREIGN_COUNTRY_RE.test(combinedPlace)) {
    return 'imported';
  }
  if (
    Array.isArray(countriesTags) &&
    countriesTags.includes('en:india') &&
    !code.trim().startsWith('890') &&
    combinedPlace.length > 0 &&
    !INDIA_LOCATION_RE.test(combinedPlace)
  ) {
    return 'imported';
  }
  return 'domestic';
}

export function mapOffCategory(
  categoriesTags: string[] | null | undefined,
  categoriesText: string | null | undefined,
  sourceSplit: 'food.parquet' | 'beauty.parquet',
  origin: PackageOrigin
): ProductCategory {
  const sanitizedTags = (categoriesTags || []).filter(
    (tag) => tag.toLowerCase() !== 'en:plant-based-foods-and-beverages'
  );
  const joined = `${sanitizedTags.join(' ')} ${categoriesText || ''}`.toLowerCase();

  if (/\b(medicine|antacid|fruit salt|pharma|ayurvedic|pain relief|ointment|balm|bones|supplement|tablet|capsule)\b/.test(joined)) {
    return 'pharma_otc';
  }
  if (/\b(dairies|dairy-desserts|fermented-foods|fermented-milk|fermented-dairy|yogurt|curd|cheese|butter|chips|crisp|crisps|snack|snacks|biscuit|biscuits|cookie|cookies|wafer|wafers|noodle|noodles|namkeen|bhujia)\b/.test(joined)) {
    return 'packaged_food';
  }
  if (sourceSplit === 'beauty.parquet') return 'cosmetics';

  if (/\b(cosmetic|beauty|shampoo|conditioner|soap|lotion|cream|cleanser|skincare|hair-care)\b/.test(joined)) {
    return 'cosmetics';
  }
  if (
    /\b(beverage|beverages|drink|drinks|tea|teas|coffee|coffees|juice|juices|soda|sodas|soft-drink|carbonated-drinks|water|milk|nectar|energy-drink|syrup)\b/.test(
      joined
    )
  ) {
    return 'beverages';
  }
  if (/\b(cleaning|detergent|household|dishwash|paper-towel|tissue)\b/.test(joined)) {
    return 'household_goods';
  }
  if (origin === 'imported' && !joined.includes('food') && !joined.includes('snack')) {
    return 'imported_goods';
  }
  return 'packaged_food';
}

export function normalizeRawOffProduct(raw: RawOffParquetRow): DatasetProduct | null {
  const code = raw.code?.trim();
  const productName = pickLocalizedText(raw.product_name);
  const brands = raw.brands?.split(',')[0]?.trim() || raw.brands?.trim() || '';
  const quantity = raw.quantity?.trim() || (raw.product_quantity && raw.product_quantity_unit ? `${raw.product_quantity} ${raw.product_quantity_unit}` : '');
  if (!code || !productName || !brands || !quantity) return null;

  // Reject junk test records like "1" or "2"
  if (productName.length < 2 || /^\d+$/.test(productName) || /^\d+$/.test(brands)) {
    return null;
  }

  const images = selectDatasetImages(code, raw.images);
  if (images.length === 0) return null;

  const sourceSplit = raw.source_split === 'beauty.parquet' ? 'beauty.parquet' : 'food.parquet';
  const origin = inferPackageOrigin(raw.countries_tags, raw.origins, raw.manufacturing_places, code);
  const category = mapOffCategory(raw.categories_tags, raw.categories, sourceSplit, origin);
  const ingredientsText = pickLocalizedText(raw.ingredients_text);
  const manufacturingPlaces = raw.manufacturing_places?.trim() || null;
  const origins = raw.origins?.trim() || null;

  const qrGroundTruthObj: Record<string, string> = {
    barcode: code,
    product_name: productName,
    brand: brands,
    net_quantity: quantity,
    origin: origin === 'domestic' ? 'India' : origins || manufacturingPlaces || 'Imported',
  };
  if (manufacturingPlaces) {
    qrGroundTruthObj.manufacturer = manufacturingPlaces;
  }

  return {
    code,
    productName,
    brands,
    quantity,
    category,
    origin,
    manufacturingPlaces,
    origins,
    categoriesText: raw.categories?.trim() || null,
    ingredientsText,
    labelsTags: Array.isArray(raw.labels_tags)
      ? raw.labels_tags.filter((t): t is string => typeof t === 'string').slice(0, 8)
      : [],
    scansCount: typeof raw.scans_n === 'number' && Number.isFinite(raw.scans_n) ? raw.scans_n : 0,
    sourceSplit,
    qrGroundTruthJson: JSON.stringify(qrGroundTruthObj),
    images,
  };
}

export function validateOffImageProxyUrl(rawUrl: string): { valid: boolean; url?: URL; error?: string } {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, error: 'Image URL is required.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: 'Malformed image URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only HTTPS image URLs are allowed.' };
  }
  if (parsed.hostname !== 'images.openfoodfacts.org' || parsed.port || parsed.username || parsed.password) {
    return { valid: false, error: 'Image host is outside the Open Food Facts allowlist.' };
  }
  if (
    parsed.pathname.includes('..') ||
    !/^\/images\/products\/[0-9/]+\/[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp)$/.test(parsed.pathname)
  ) {
    return { valid: false, error: 'Image path does not match Open Food Facts product imagery format.' };
  }
  return { valid: true, url: parsed };
}

export function clearDatasetCatalogCache(): void {
  cachedCatalog = null;
}

export function getDatasetSummary(products: DatasetProduct[]): DatasetCatalogSummary {
  return {
    totalProducts: products.length,
    sourceDataset: 'openfoodfacts/product-database (India Subset)',
    sourceUrl: OPENFOODFACTS_PARQUET_URL,
    foodCount: products.filter((p) => p.sourceSplit === 'food.parquet').length,
    beautyCount: products.filter((p) => p.sourceSplit === 'beauty.parquet').length,
    domesticCount: products.filter((p) => p.origin === 'domestic').length,
    importedCount: products.filter((p) => p.origin === 'imported').length,
  };
}

export function searchDatasetProducts(
  products: DatasetProduct[],
  params: {
    q?: string;
    category?: ProductCategory | 'all';
    origin?: PackageOrigin | 'all';
    limit?: number;
    offset?: number;
  } = {}
): { products: DatasetProduct[]; total: number } {
  const query = (params.q || '').trim().toLowerCase();
  const category = params.category && params.category !== 'all' ? params.category : null;
  const origin = params.origin && params.origin !== 'all' ? params.origin : null;

  const filtered = products.filter((p) => {
    if (category && p.category !== category) return false;
    if (origin && p.origin !== origin) return false;
    if (!query) return true;
    return (
      p.productName.toLowerCase().includes(query) ||
      p.brands.toLowerCase().includes(query) ||
      p.code.toLowerCase().includes(query) ||
      (p.categoriesText || '').toLowerCase().includes(query)
    );
  });

  const offset = Math.max(0, params.offset ?? 0);
  const limit = Math.min(100, Math.max(1, params.limit ?? 24));
  return {
    products: filtered.slice(offset, offset + limit),
    total: filtered.length,
  };
}

export function findDatasetProductByCode(
  products: DatasetProduct[],
  code: string
): DatasetProduct | undefined {
  const clean = code.trim();
  if (!clean) return undefined;
  return products.find((p) => p.code === clean);
}
