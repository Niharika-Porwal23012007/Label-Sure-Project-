import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Database,
  FileImage,
  Loader2,
  PackageCheck,
  Search,
  X,
} from 'lucide-react';
import { CATEGORY_LABELS } from '../shared/rules';
import type {
  DatasetCatalogSummary,
  DatasetProduct,
  DatasetProductsResponse,
} from '../shared/datasetTypes';
import type { PackageSideLabel, ProductCategory } from '../shared/types';
import { fetchApiJson } from '../utils/api';

interface DatasetCatalogSectionProps {
  disabled?: boolean;
  onSelectProduct: (
    product: DatasetProduct,
    files: Array<{ file: File; side: PackageSideLabel }>
  ) => Promise<void>;
}

const PAGE_SIZE = 6;

const FILTER_TABS: Array<{ value: ProductCategory | 'all'; label: string }> = [
  { value: 'all', label: 'All Products' },
  { value: 'packaged_food', label: 'Packaged Food' },
  { value: 'beverages', label: 'Beverages' },
  { value: 'cosmetics', label: 'Cosmetics' },
  { value: 'pharma_otc', label: 'OTC Pharma' },
  { value: 'imported_goods', label: 'Imported' },
];

const CATEGORY_ACCENT_BAR: Record<ProductCategory, string> = {
  packaged_food: 'bg-gradient-to-r from-blue-500 to-indigo-500',
  beverages: 'bg-gradient-to-r from-cyan-500 to-sky-500',
  cosmetics: 'bg-gradient-to-r from-violet-500 to-fuchsia-500',
  household_goods: 'bg-gradient-to-r from-amber-500 to-orange-500',
  imported_goods: 'bg-gradient-to-r from-emerald-500 to-teal-500',
  pharma_otc: 'bg-gradient-to-r from-rose-500 to-pink-500',
};

const SIDE_SHORT_LABELS: Record<PackageSideLabel, string> = {
  front: 'Front',
  back: 'Back',
  side_pricing: 'Pricing',
  bottom_batch: 'Batch',
};

async function fetchDatasetImageWithTimeout(url: string, timeoutMs = 3800): Promise<Blob | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(`/api/dataset/image-proxy?url=${encodeURIComponent(url)}`, {
      signal: controller.signal,
    });
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return blob.size > 0 ? blob : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function buildSyntheticDatasetLabelFile(product: DatasetProduct): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, canvas.width, 84);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(product.productName || 'Packaged Commodity', 32, 48);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`Brand / Manufacturer: ${product.brands}`, 32, 134);
    ctx.font = '20px sans-serif';
    ctx.fillText(`Net Quantity: ${product.quantity}`, 32, 174);
    ctx.fillText(`Barcode (GTIN): ${product.code}`, 32, 212);
    ctx.fillText(`Origin: ${product.origin === 'imported' ? 'Imported' : 'India'}`, 32, 250);

    if (product.ingredientsText) {
      ctx.fillStyle = '#334155';
      ctx.font = '18px sans-serif';
      const words = `Ingredients: ${product.ingredientsText}`.split(/\s+/);
      let line = '';
      let y = 305;
      for (const word of words.slice(0, 65)) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > 890) {
          ctx.fillText(line, 32, y);
          y += 26;
          line = word;
          if (y > 570) break;
        } else {
          line = test;
        }
      }
      if (line && y <= 570) ctx.fillText(line, 32, y);
    }
  }

  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b || new Blob(['label'], { type: 'image/png' })), 'image/png')
  );
  return new File([blob], `${product.code}-front.png`, { type: 'image/png' });
}

export function DatasetCatalogSection({
  disabled = false,
  onSelectProduct,
}: DatasetCatalogSectionProps) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'all'>('all');
  const [page, setPage] = useState(0);

  const [products, setProducts] = useState<DatasetProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<DatasetCatalogSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [importingCode, setImportingCode] = useState<string | null>(null);
  const [activeSideIdxByCode, setActiveSideIdxByCode] = useState<Record<string, number>>({});
  const [failedImgUrls, setFailedImgUrls] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
      setPage(0);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError(null);

    const params = new URLSearchParams({
      q: debouncedQuery,
      category: categoryFilter,
      limit: String(PAGE_SIZE),
      offset: String(page * PAGE_SIZE),
    });

    void fetchApiJson<DatasetProductsResponse>(`/api/dataset/products?${params.toString()}`, undefined, {
      maxRetries: 2,
      baseDelayMs: 600,
    })
      .then(({ res, data }) => {
        if (!active) return;
        if (!res.ok) {
          throw new Error('Unable to load Open Food Facts dataset catalog.');
        }
        setProducts(data.products ?? []);
        setTotal(data.total ?? 0);
        setSummary(data.summary ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load dataset catalog.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, categoryFilter, page]);

  async function handleImportProduct(product: DatasetProduct) {
    setLoadError(null);
    setImportingCode(product.code);
    try {
      const targetImages = product.images.slice(0, 4);
      const fetchedResults = await Promise.all(
        targetImages.map(async (img) => {
          let blob = await fetchDatasetImageWithTimeout(img.fullUrl, 3800);
          if (!blob && img.thumbUrl !== img.fullUrl) {
            blob = await fetchDatasetImageWithTimeout(img.thumbUrl, 3200);
          }
          if (!blob) return null;
          const mime =
            blob.type && ['image/png', 'image/jpeg', 'image/webp'].includes(blob.type)
              ? blob.type
              : 'image/jpeg';
          const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
          const safeName = `${product.code}-${img.side}.${ext}`;
          return {
            file: new File([blob], safeName, { type: mime }),
            side: img.side,
          };
        })
      );

      const files = fetchedResults.filter(
        (item): item is { file: File; side: PackageSideLabel } => item !== null
      );

      if (files.length === 0) {
        const fallbackFile = await buildSyntheticDatasetLabelFile(product);
        files.push({ file: fallbackFile, side: 'front' });
      }

      await onSelectProduct(product, files);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load product into inspection.');
    } finally {
      setImportingCode(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const rangeEnd = Math.min(total, (page + 1) * PAGE_SIZE);

  return (
    <section
      aria-labelledby="dataset-catalog-heading"
      data-testid="dataset-catalog-section"
      className="bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
    >
      {/* Colorful Tinted Header */}
      <div className="px-6 py-5 bg-gradient-to-r from-indigo-50 via-blue-50/80 to-cyan-50/70 dark:from-indigo-950/60 dark:via-slate-900 dark:to-cyan-950/40 border-b border-indigo-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 text-white inline-flex items-center justify-center shadow-xs shrink-0">
              <Database className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="dataset-catalog-heading"
              className="text-xl font-bold text-slate-900 dark:text-slate-50"
            >
              Real Product Dataset
            </h2>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Open Food Facts India Subset
            {summary && summary.totalProducts > 0 && (
              <>
                {' '}
                ·{' '}
                <span className="font-mono tabular-nums font-semibold text-indigo-700 dark:text-indigo-300">
                  {summary.totalProducts}
                </span>{' '}
                verified packages mapped
              </>
            )}
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-80">
          <Search
            className="w-4 h-4 text-indigo-500 dark:text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search real product dataset by name, brand, or barcode"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brand, product, or barcode"
            className="w-full pl-10 pr-9 py-2.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-indigo-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear dataset search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-6 space-y-5">
        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-indigo-50/80 dark:bg-slate-800/80 border border-indigo-100 dark:border-slate-700 rounded-xl w-fit max-w-full">
          {FILTER_TABS.map((tab) => {
            const active = categoryFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setCategoryFilter(tab.value);
                  setPage(0);
                }}
                className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-700/60'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loadError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-sm text-red-900 dark:text-red-200"
          >
            {loadError}
          </div>
        )}

        {/* Product Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: PAGE_SIZE }).map((_, idx) => (
              <div
                key={idx}
                className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-800/60"
              >
                <div className="aspect-[4/3] bg-slate-200 dark:bg-slate-700/60" />
                <div className="p-4 space-y-2.5">
                  <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-3/4" />
                  <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/2" />
                  <div className="h-9 bg-slate-200 dark:bg-slate-700 rounded w-full mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="py-12 px-6 border border-dashed border-indigo-200 dark:border-slate-700 rounded-xl text-center space-y-3 bg-indigo-50/40 dark:bg-slate-800/40">
            <FileImage className="w-9 h-9 text-indigo-400 dark:text-indigo-500 mx-auto" />
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              No dataset products match your filter
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Try clearing the search term or switching product categories.
            </p>
            {(query || categoryFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategoryFilter('all');
                  setPage(0);
                }}
                className="px-4 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-800"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.map((product) => {
              const activeIdx = Math.min(
                activeSideIdxByCode[product.code] ?? 0,
                Math.max(0, product.images.length - 1)
              );
              const displayedImg = product.images[activeIdx] ?? product.images[0];
              const isImporting = importingCode === product.code;
              const proxyThumb = displayedImg
                ? `/api/dataset/image-proxy?url=${encodeURIComponent(displayedImg.thumbUrl)}`
                : null;
              const imgFailed = proxyThumb ? failedImgUrls[proxyThumb] : true;

              return (
                <div
                  key={product.code}
                  data-testid={`dataset-card-${product.code}`}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900 flex flex-col justify-between shadow-xs hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                >
                  <div>
                    <div className={`h-1.5 w-full ${CATEGORY_ACCENT_BAR[product.category]}`} />

                    <div className="relative aspect-[4/3] bg-gradient-to-br from-slate-50 via-indigo-50/35 to-blue-50/40 dark:from-slate-800/90 dark:via-slate-900 dark:to-indigo-950/40 border-b border-slate-200 dark:border-slate-800 overflow-hidden flex items-center justify-center p-3">
                      {proxyThumb && !imgFailed ? (
                        <img
                          src={proxyThumb}
                          alt={`${product.brands} ${product.productName} (${displayedImg?.side || 'front'})`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImgUrls((prev) => ({ ...prev, [proxyThumb]: true }))
                          }
                          className="w-full h-full object-contain rounded-md"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 gap-1.5 text-center px-4">
                          <FileImage className="w-8 h-8" />
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 line-clamp-1">
                            {product.productName}
                          </span>
                        </div>
                      )}
                    </div>

                    {product.images.length > 1 && (
                      <div className="px-3 pt-2.5 flex flex-wrap items-center gap-1.5">
                        {product.images.map((img, idx) => {
                          const thumbSrc = `/api/dataset/image-proxy?url=${encodeURIComponent(img.thumbUrl)}`;
                          const isSelected = idx === activeIdx;
                          return (
                            <button
                              key={`${product.code}-${img.key}-${idx}`}
                              type="button"
                              onClick={() =>
                                setActiveSideIdxByCode((prev) => ({ ...prev, [product.code]: idx }))
                              }
                              aria-label={`View ${SIDE_SHORT_LABELS[img.side] ?? img.side} image for ${product.productName}`}
                              className={`flex items-center gap-1 p-1 pr-1.5 rounded-lg border text-[11px] font-semibold transition-colors shrink-0 ${
                                isSelected
                                  ? 'bg-indigo-50 dark:bg-indigo-950/70 border-indigo-400 dark:border-indigo-500 text-indigo-800 dark:text-indigo-200'
                                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {!failedImgUrls[thumbSrc] && (
                                <img
                                  src={thumbSrc}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImgUrls((prev) => ({ ...prev, [thumbSrc]: true }))
                                  }
                                  className="w-5 h-5 object-cover rounded-sm bg-white dark:bg-slate-900"
                                />
                              )}
                              <span>{SIDE_SHORT_LABELS[img.side] ?? img.side}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="p-4 space-y-1.5">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                        {product.productName}
                      </h3>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300 line-clamp-1">
                        {product.brands} · {product.quantity}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {CATEGORY_LABELS[product.category]} ·{' '}
                        {product.origin === 'imported' ? 'Imported' : 'India'} ·{' '}
                        <span className="font-mono tabular-nums">{product.code}</span>
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300 tabular-nums whitespace-nowrap">
                      {product.images.length} side{product.images.length > 1 ? 's' : ''}
                    </span>
                    <button
                      type="button"
                      disabled={disabled || Boolean(importingCode)}
                      onClick={() => void handleImportProduct(product)}
                      data-testid={`load-dataset-${product.code}`}
                      className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 rounded-lg transition-colors disabled:opacity-60 shadow-xs whitespace-nowrap shrink-0"
                    >
                      {isImporting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <>
                          <PackageCheck className="w-4 h-4" />
                          <span>Load into Inspection</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Bar */}
        {total > PAGE_SIZE && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600 dark:text-slate-300">
            <span className="tabular-nums">
              Showing {rangeStart}–{rangeEnd} of {total} products
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 0 || isLoading}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <span className="font-mono tabular-nums text-xs px-2">
                {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages || isLoading}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 whitespace-nowrap"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
