#!/usr/bin/env bash
# LabelSure — Open Food Facts Indian Packaged Commodities DuckDB Extraction Script
# Usage: ./scripts/export_india_off.sh [path/to/food.parquet]

set -euo pipefail

PARQUET_FILE="${1:-food.parquet}"
OUTPUT_CSV=".data/india_off_products.csv"

echo "=========================================================="
echo "LabelSure — Extracting Indian Products from Open Food Facts"
echo "Target Parquet: ${PARQUET_FILE}"
echo "Output CSV:     ${OUTPUT_CSV}"
echo "=========================================================="

if ! command -v duckdb &> /dev/null; then
  echo "DuckDB is not installed or not in PATH."
  echo "Install DuckDB via: brew install duckdb (macOS) or visit https://duckdb.org"
  exit 1
fi

if [ ! -f "${PARQUET_FILE}" ]; then
  echo "Warning: Parquet file '${PARQUET_FILE}' not found."
  echo "You can download it from Hugging Face:"
  echo "curl -L -o food.parquet 'https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet?download=true'"
  exit 1
fi

mkdir -p .data

duckdb -c "
COPY (
  SELECT code, product_name, generic_name, brands, quantity, manufacturing_places, origins, countries_tags, images
  FROM '${PARQUET_FILE}'
  WHERE list_contains(countries_tags, 'en:india')
) TO '${OUTPUT_CSV}' (HEADER, DELIMITER ',');
"

echo "Extraction complete! Processed output saved to ${OUTPUT_CSV}."
echo "Now run: npm run import:duckdb to sync into the LabelSure catalog."
