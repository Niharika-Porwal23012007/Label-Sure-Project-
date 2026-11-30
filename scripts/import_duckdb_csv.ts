import fs from 'node:fs';
import path from 'node:path';
import { parseDuckDbCsv } from '../src/server/datasetCatalog';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const CSV_FILE = path.join(DATA_DIR, 'india_off_products.csv');
const ROOT_CSV_FILE = path.resolve(process.cwd(), 'india_off_products.csv');
const OUTPUT_JSON = path.join(DATA_DIR, 'openfoodfacts-india.json');

async function main() {
  console.log('========================================================');
  console.log('LabelSure DuckDB CSV Importer');
  console.log('========================================================');

  const targetCsv = fs.existsSync(CSV_FILE)
    ? CSV_FILE
    : fs.existsSync(ROOT_CSV_FILE)
      ? ROOT_CSV_FILE
      : null;

  if (!targetCsv) {
    console.error(`Error: Could not find "india_off_products.csv" in .data/ or workspace root.`);
    console.error('Run the DuckDB export command first:');
    console.error(`
duckdb -c "
COPY (
  SELECT code, product_name, generic_name, brands, quantity, manufacturing_places, origins, countries_tags, images
  FROM 'food.parquet'
  WHERE list_contains(countries_tags, 'en:india')
) TO 'india_off_products.csv' (HEADER, DELIMITER ',');
"
    `);
    process.exit(1);
  }

  console.log(`Reading DuckDB export: ${targetCsv}`);
  const csvText = fs.readFileSync(targetCsv, 'utf-8');
  const products = parseDuckDbCsv(csvText);

  console.log(`Successfully parsed ${products.length} Indian packaged commodities.`);

  // Load existing JSON if present to preserve any metadata
  let existing: any[] = [];
  if (fs.existsSync(OUTPUT_JSON)) {
    try {
      existing = JSON.parse(fs.readFileSync(OUTPUT_JSON, 'utf-8'));
    } catch {
      existing = [];
    }
  }

  const map = new Map<string, any>();
  for (const item of existing) {
    if (item.code) map.set(item.code, item);
  }
  for (const item of products) {
    map.set(item.code, item);
  }

  const merged = Array.from(map.values());
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(merged, null, 2), 'utf-8');

  console.log(`Saved ${merged.length} products to ${OUTPUT_JSON}.`);
  console.log('Catalog is now refreshed and ready for inspection screenings!');
}

main().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
