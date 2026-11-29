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
  { value: 'imported_goods', label: 'Imported' },
];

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
  const [failedThumbCodes, setFailedThumbCodes] = useState<Record<string, boolean>>({});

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
      const files: Array<{ file: File; side: PackageSideLabel }> = [];
      for (const img of product.images.slice(0, 4)) {
        const proxyUrl = `/api/dataset/image-proxy?url=${encodeURIComponent(img.fullUrl)}`;
        let resp = await fetch(proxyUrl);
        if (!resp.ok && img.thumbUrl !== img.fullUrl) {
          resp = await fetch(`/api/dataset/image-proxy?url=${encodeURIComponent(img.thumbUrl)}`);
        }
        if (!resp.ok) continue;

        const blob = await resp.blob();
        const mime = blob.type && ['image/png', 'image/jpeg', 'image/webp'].includes(blob.type)
          ? blob.type
          : 'image/jpeg';
        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        const safeName = `${product.code}-${img.side}.${ext}`;
        files.push({
          file: new File([blob], safeName, { type: mime }),
          side: img.side,
        });
      }

      if (files.length === 0) {
        throw new Error(
          `Could not fetch package images for "${product.productName}". Please try another product.`
        );
      }

      await onSelectProduct(product, files);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load product images.');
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
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-blue-800 shrink-0" aria-hidden="true" />
            <h2 id="dataset-catalog-heading" className="text-xl font-bold text-slate-900">
              Real Product Dataset
            </h2>
          </div>
          <p className="text-sm text-slate-600">
            Open Food Facts India Subset
            {summary && summary.totalProducts > 0 && (
              <>
                {' '}
                · <span className="font-mono tabular-nums">{summary.totalProducts}</span> verified packages mapped
              </>
            )}
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-80">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search real product dataset by name, brand, or barcode"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brand, product, or barcode"
            className="w-full pl-10 pr-9 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 focus:bg-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear dataset search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit max-w-full overflow-x-auto">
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
              className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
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
          className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900"
        >
          {loadError}
        </div>
      )}

      {/* Product Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: PAGE_SIZE }).map((_, idx) => (
            <div
              key={idx}
              className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 animate-pulse"
            >
              <div className="aspect-[4/3] bg-slate-200" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 bg-slate-200 rounded w-3/4" />
                <div className="h-3 bg-slate-200 rounded w-1/2" />
                <div className="h-9 bg-slate-200 rounded w-full mt-2" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="py-12 px-6 border border-dashed border-slate-300 rounded-lg text-center space-y-3 bg-slate-50/50">
          <FileImage className="w-9 h-9 text-slate-400 mx-auto" />
          <p className="text-base font-semibold text-slate-900">
            No dataset products match your filter
          </p>
          <p className="text-sm text-slate-600">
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
              className="px-4 py-2 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((product) => {
            const frontImg = product.images[0];
            const isImporting = importingCode === product.code;
            const thumbFailed = failedThumbCodes[product.code];
            const proxyThumb = frontImg
              ? `/api/dataset/image-proxy?url=${encodeURIComponent(frontImg.thumbUrl)}`
              : null;

            return (
              <div
                key={product.code}
                className="border border-slate-200 rounded-lg overflow-hidden bg-white flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-50 border-b border-slate-200 overflow-hidden flex items-center justify-center p-2">
                    {proxyThumb && !thumbFailed ? (
                      <img
                        src={proxyThumb}
                        alt={`${product.brands} ${product.productName}`}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() =>
                          setFailedThumbCodes((prev) => ({ ...prev, [product.code]: true }))
                        }
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-400 gap-1.5 text-center px-4">
                        <FileImage className="w-8 h-8" />
                        <span className="text-xs font-medium text-slate-500 line-clamp-1">
                          {product.productName}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 space-y-1.5">
                    <h3 className="text-base font-semibold text-slate-900 line-clamp-1">
                      {product.productName}
                    </h3>
                    <p className="text-sm text-slate-600 line-clamp-1">
                      {product.brands} · {product.quantity}
                    </p>
                    <p className="text-xs text-slate-500 line-clamp-1">
                      {CATEGORY_LABELS[product.category]} · {product.origin === 'imported' ? 'Imported' : 'India'} ·{' '}
                      <span className="font-mono tabular-nums">{product.code}</span>
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-1 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
                    {product.images.length} side{product.images.length > 1 ? 's' : ''}
                  </span>
                  <button
                    type="button"
                    disabled={disabled || Boolean(importingCode)}
                    onClick={() => handleImportProduct(product)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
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
        <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <span className="tabular-nums">
            Showing {rangeStart}–{rangeEnd} of {total} products
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0 || isLoading}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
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
              className="inline-flex items-center gap-1 px-3 py-1.5 font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
