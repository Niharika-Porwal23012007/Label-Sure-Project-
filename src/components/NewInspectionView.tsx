import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Compass,
  FileImage,
  Loader2,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  INDIAN_CITY_PRESETS,
  presetToGeoLocation,
} from '../shared/geoPresets';
import { CATEGORY_LABELS } from '../shared/rules';
import { getRoleSpec } from '../shared/rolePermissions';
import type { DatasetProduct } from '../shared/datasetTypes';
import type {
  AnalysisRecord,
  GeoLocation,
  PackageOrigin,
  PackageSideLabel,
  ProductCategory,
  UserRole,
} from '../shared/types';
import { MAX_IMAGE_SIZE_BYTES } from '../shared/validation';
import { fetchApiJson, pollAnalysisUntilComplete } from '../utils/api';
import { detectStandingLocation } from '../utils/geoLocationClient';
import { useLanguage } from '../utils/languageContext';
import {
  MAX_TOTAL_UPLOAD_BYTES,
  optimizeImagesForUploadBatch,
} from '../utils/imageOptimizer';
import { decodeQrFromImageFile } from '../utils/qrDecoder';
import {
  getSampleThumbnails,
  SAMPLE_FIXTURES,
  type SampleFixture,
} from '../utils/sampleFixtures';
import { DatasetCatalogSection } from './DatasetCatalogSection';
import { FeatureShowcase, type FeatureActionId } from './FeatureShowcase';
import { WebcamCapturePanel } from './WebcamCapturePanel';

interface QueuedSideImage {
  localId: string;
  file: File;
  previewUrl: string;
  side: PackageSideLabel;
  decodedQr: string | null;
}

interface NewInspectionViewProps {
  role: UserRole;
  activeVersionId: string;
  onAnalysisCompleted: (analysis: AnalysisRecord) => void;
  onNavigateTab: (tab: 'history' | 'monitoring' | 'complaints' | 'rules') => void;
}

const SIDE_OPTIONS: Array<{ value: PackageSideLabel; label: string }> = [
  { value: 'front', label: 'Front Panel' },
  { value: 'back', label: 'Back Declarations Panel' },
  { value: 'side_pricing', label: 'Side / Pricing Panel' },
  { value: 'bottom_batch', label: 'Bottom / Batch Panel' },
];

const PIPELINE_STEPS = [
  'Uploading and validating package images',
  'Running multilingual OCR & vision extraction',
  'Evaluating LMPC 2011 deterministic rules',
  'Generating explainable evidence & report',
];

function getSampleCardTone(outcome: string): string {
  const lower = outcome.toLowerCase();
  if (lower.includes('fail')) {
    return 'border-rose-200/90 dark:border-rose-900/60 bg-gradient-to-br from-rose-50/80 via-white to-orange-50/40 dark:from-rose-950/35 dark:via-slate-900 dark:to-slate-900 hover:border-rose-300 dark:hover:border-rose-700';
  }
  if (lower.includes('pass')) {
    return 'border-emerald-200/90 dark:border-emerald-900/60 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/40 dark:from-emerald-950/35 dark:via-slate-900 dark:to-slate-900 hover:border-emerald-300 dark:hover:border-emerald-700';
  }
  return 'border-amber-200/90 dark:border-amber-900/60 bg-gradient-to-br from-amber-50/80 via-white to-yellow-50/40 dark:from-amber-950/35 dark:via-slate-900 dark:to-slate-900 hover:border-amber-300 dark:hover:border-amber-700';
}

export function NewInspectionView({
  role,
  activeVersionId,
  onAnalysisCompleted,
  onNavigateTab,
}: NewInspectionViewProps) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadSectionRef = useRef<HTMLDivElement | null>(null);
  const [productNameHint, setProductNameHint] = useState('');
  const [category, setCategory] = useState<ProductCategory>('packaged_food');
  const [origin, setOrigin] = useState<PackageOrigin>('domestic');
  const [selectedCityId, setSelectedCityId] = useState<string>(INDIAN_CITY_PRESETS[0].id);
  const [gpsLocation, setGpsLocation] = useState<GeoLocation | null>(null);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [digitalQrInput, setDigitalQrInput] = useState('');
  const [images, setImages] = useState<QueuedSideImage[]>([]);
  const [sampleThumbnails, setSampleThumbnails] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [retryNotice, setRetryNotice] = useState<string | null>(null);
  const [showWebcam, setShowWebcam] = useState(false);

  useEffect(() => {
    let active = true;
    void getSampleThumbnails().then((map) => {
      if (active) {
        setSampleThumbnails(map);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (role !== 'inspector') return;
    let active = true;
    setIsDetectingLocation(true);
    void detectStandingLocation().then((res) => {
      if (!active) return;
      if (res.ok && res.location) {
        setGpsLocation(res.location);
        const match = INDIAN_CITY_PRESETS.find(
          (p) => p.city.toLowerCase() === res.location?.city.toLowerCase()
        );
        if (match) setSelectedCityId(match.id);
        setLocationNotice(null);
      } else {
        setLocationNotice(res.reason || 'Using selected city coordinates.');
      }
      setIsDetectingLocation(false);
    });
    return () => {
      active = false;
    };
  }, [role]);

  function handleFeatureAction(action: FeatureActionId) {
    if (action === 'upload_ocr') {
      uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (action === 'live_webcam') {
      setShowWebcam(true);
      uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (action === 'reports_history') {
      onNavigateTab('history');
      return;
    }
    if (action === 'monitoring_heatmap') {
      onNavigateTab('monitoring');
      return;
    }
    if (action === 'consumer_complaints') {
      onNavigateTab('complaints');
      return;
    }
    if (action === 'rule_repository') {
      onNavigateTab('rules');
    }
  }

  async function handleDetectGps() {
    setIsDetectingLocation(true);
    setLocationNotice(null);
    const res = await detectStandingLocation();
    if (res.ok && res.location) {
      setGpsLocation(res.location);
      const match = INDIAN_CITY_PRESETS.find(
        (p) => p.city.toLowerCase() === res.location?.city.toLowerCase()
      );
      if (match) setSelectedCityId(match.id);
    } else {
      setLocationNotice(res.reason || 'Unable to acquire GPS; using selected city coordinates.');
    }
    setIsDetectingLocation(false);
  }

  async function addFiles(fileList: FileList | Array<{ file: File; side: PackageSideLabel }>) {
    setValidationError(null);
    const items: Array<{ file: File; side?: PackageSideLabel }> =
      Array.isArray(fileList)
        ? fileList
        : Array.from(fileList).map((f) => ({ file: f }));

    const nextImages: QueuedSideImage[] = [];
    for (let i = 0; i < items.length; i++) {
      const { file, side } = items[i];
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        setValidationError(
          `Unsupported file "${file.name}" (${file.type || 'unknown'}). Allowed formats: PNG, JPEG, WEBP.`
        );
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setValidationError(
          `File "${file.name}" exceeds the ${Math.round(MAX_IMAGE_SIZE_BYTES / (1024 * 1024))} MB limit.`
        );
        return;
      }
      if (images.length + nextImages.length >= 6) {
        setValidationError('Maximum of 6 package images per inspection.');
        return;
      }

      const decodedQr = await decodeQrFromImageFile(file);
      const defaultSide: PackageSideLabel =
        side ||
        (images.length + nextImages.length === 0
          ? 'front'
          : images.length + nextImages.length === 1
            ? 'back'
            : 'side_pricing');

      nextImages.push({
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        side: defaultSide,
        decodedQr,
      });
    }

    setImages((prev) => [...prev, ...nextImages]);
  }

  async function handleLoadSample(fixture: SampleFixture) {
    setValidationError(null);
    setLoadingSampleId(fixture.id);
    try {
      images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      setImages([]);
      setProductNameHint(fixture.productNameHint);
      setCategory(fixture.category);
      setOrigin(fixture.origin);
      setDigitalQrInput('');

      const built = await fixture.buildFiles();
      const queued: QueuedSideImage[] = [];
      for (const item of built) {
        const decodedQr = await decodeQrFromImageFile(item.file);
        queued.push({
          localId: `${fixture.id}-${item.side}-${Date.now()}`,
          file: item.file,
          previewUrl: URL.createObjectURL(item.file),
          side: item.side,
          decodedQr,
        });
      }
      setImages(queued);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to generate sample fixture.'
      );
    } finally {
      setLoadingSampleId(null);
    }
  }

  async function handleLoadDatasetProduct(
    product: DatasetProduct,
    loadedFiles: Array<{ file: File; side: PackageSideLabel }>
  ) {
    setValidationError(null);
    images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setImages([]);
    setProductNameHint(`${product.brands} ${product.productName}`.trim());
    setCategory(product.category);
    setOrigin(product.origin);
    setDigitalQrInput(product.qrGroundTruthJson);

    const queued: QueuedSideImage[] = await Promise.all(
      loadedFiles.map(async (item) => {
        let decodedQr: string | null = null;
        try {
          decodedQr = await decodeQrFromImageFile(item.file);
        } catch {
          decodedQr = null;
        }
        return {
          localId: `off-${product.code}-${item.side}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          file: item.file,
          previewUrl: URL.createObjectURL(item.file),
          side: item.side,
          decodedQr,
        };
      })
    );
    setImages(queued);
    uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function removeImage(localId: string) {
    setImages((prev) => {
      const target = prev.find((i) => i.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.localId !== localId);
    });
  }

  function updateSide(localId: string, side: PackageSideLabel) {
    setImages((prev) => prev.map((i) => (i.localId === localId ? { ...i, side } : i)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setValidationError(null);
    setRetryNotice(null);

    if (images.length === 0) {
      setValidationError(
        'Upload at least one package label image (or load a sample package below) before starting compliance verification.'
      );
      return;
    }

    setIsSubmitting(true);
    setActiveStepIdx(0);

    const stepTimer = window.setInterval(() => {
      setActiveStepIdx((prev) => (prev < PIPELINE_STEPS.length - 1 ? prev + 1 : prev));
    }, 1800);

    try {
      const preparedFiles = await optimizeImagesForUploadBatch(images.map((item) => item.file));
      const totalBytes = preparedFiles.reduce((acc, f) => acc + f.size, 0);
      if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
        throw new Error(
          `Combined image payload (${(totalBytes / (1024 * 1024)).toFixed(1)} MB) exceeds the 24 MB upload limit. Please remove or resize some images.`
        );
      }

      await fetchApiJson<{ ok: boolean }>('/api/health', undefined, {
        maxRetries: 3,
        baseDelayMs: 600,
        onRetry: (_attempt, reason) => setRetryNotice(reason),
      });

      const chosenPreset =
        INDIAN_CITY_PRESETS.find((p) => p.id === selectedCityId) ?? INDIAN_CITY_PRESETS[0];
      const activeLoc = gpsLocation ?? presetToGeoLocation(chosenPreset);
      const sidesJson = JSON.stringify(images.map((i) => i.side));
      const decodedQrsJson = JSON.stringify(images.map((i) => i.decodedQr));

      const buildRequestInit = (): RequestInit => {
        const formData = new FormData();
        formData.append('productNameHint', productNameHint);
        formData.append('category', category);
        formData.append('origin', origin);
        formData.append('role', role);
        formData.append('location', JSON.stringify(activeLoc));
        if (digitalQrInput.trim()) {
          formData.append('digitalQrInput', digitalQrInput.trim());
        }
        formData.append('sides', sidesJson);
        formData.append('decodedQrs', decodedQrsJson);
        for (const prepared of preparedFiles) {
          formData.append('images', prepared, prepared.name);
        }
        return {
          method: 'POST',
          body: formData,
        };
      };

      const { res, data } = await fetchApiJson<{ analysis?: AnalysisRecord; error?: string }>(
        '/api/analyses',
        buildRequestInit,
        {
          maxRetries: 3,
          baseDelayMs: 900,
          onRetry: (_attempt, reason) => setRetryNotice(reason),
        }
      );
      setRetryNotice(null);
      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Compliance screening failed.');
      }

      setActiveStepIdx(1);
      const finalAnalysis =
        data.analysis.processingStatus === 'completed'
          ? data.analysis
          : await pollAnalysisUntilComplete(data.analysis, {
              pollIntervalMs: 1000,
              timeoutMs: 120_000,
            });

      setActiveStepIdx(PIPELINE_STEPS.length - 1);
      onAnalysisCompleted(finalAnalysis);
    } catch (err) {
      setRetryNotice(null);
      setValidationError(
        err instanceof Error ? err.message : 'Unexpected network or OCR service error.'
      );
    } finally {
      window.clearInterval(stepTimer);
      setIsSubmitting(false);
    }
  }

  const detectedQrPreview = images.find((i) => i.decodedQr)?.decodedQr ?? null;
  const roleSpec = getRoleSpec(role);

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Compact Vibrant Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-6 sm:p-7 shadow-sm border border-indigo-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {roleSpec.inspectPageCopy.title}
          </h1>
          <p className="text-sm text-blue-100">
            {roleSpec.inspectPageCopy.subtitle}
          </p>
        </div>
        <div className="text-sm font-mono tabular-nums text-blue-100 bg-white/10 border border-white/15 px-3.5 py-2 rounded-xl whitespace-nowrap shrink-0">
          Rules: <span className="font-semibold text-white">{activeVersionId}</span>
        </div>
      </div>

      {/* Quick-Load Sample Packages */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Sample Packages</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SAMPLE_FIXTURES.map((fixture) => {
            const isLoading = loadingSampleId === fixture.id;
            const shortOutcome = fixture.expectedOutcome.replace(/^Expected:\s*/i, '');
            const thumbUrl = sampleThumbnails[fixture.id];
            return (
              <button
                key={fixture.id}
                type="button"
                disabled={isSubmitting || isLoading}
                onClick={() => handleLoadSample(fixture)}
                className={`text-left p-3.5 rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 disabled:opacity-60 flex items-center gap-3.5 ${getSampleCardTone(
                  shortOutcome
                )}`}
              >
                <div className="w-16 h-12 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden shrink-0 flex items-center justify-center">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={fixture.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <FileImage className="w-5 h-5 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {fixture.title}
                    </span>
                    {isLoading && (
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400 shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                    {shortOutcome}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Inspection Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Product Details */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-indigo-50/70 dark:from-blue-950/50 dark:to-indigo-950/40 border-b border-blue-100 dark:border-slate-800">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              1. Product Details
            </h2>
          </div>

          <div className="p-6 space-y-5">
            <div>
              <label
                htmlFor="product-name-hint"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
              >
                Product Name
              </label>
              <input
                id="product-name-hint"
                type="text"
                value={productNameHint}
                onChange={(e) => setProductNameHint(e.target.value)}
                placeholder="e.g., Classic Salted Potato Chips"
                className="w-full px-3.5 py-2.5 text-base bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600 focus:bg-white dark:focus:bg-slate-950"
              />
            </div>

            <div>
              <label
                htmlFor="product-category"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
              >
                Category
              </label>
              <select
                id="product-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full px-3.5 py-2.5 text-base bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600"
              >
                {(Object.entries(CATEGORY_LABELS) as Array<[ProductCategory, string]>).map(
                  ([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <span className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
                Package Origin
              </span>
              <div className="flex flex-wrap gap-2 p-1.5 bg-indigo-50/80 dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 rounded-xl">
                <button
                  type="button"
                  onClick={() => setOrigin('domestic')}
                  className={`flex-1 min-w-[140px] px-3 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    origin === 'domestic'
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Domestic (India)
                </button>
                <button
                  type="button"
                  onClick={() => setOrigin('imported')}
                  className={`flex-1 min-w-[120px] px-3 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    origin === 'imported'
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Imported
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="inspection-city"
                  dir="auto"
                  className="text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  {t('standingGpsHeading')}
                </label>
                <button
                  type="button"
                  onClick={() => void handleDetectGps()}
                  disabled={isDetectingLocation}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <Compass className="w-4 h-4" />
                  <span>{isDetectingLocation ? 'Fetching GPS...' : 'Refresh Standing GPS'}</span>
                </button>
              </div>
              <select
                id="inspection-city"
                value={selectedCityId}
                onChange={(e) => {
                  setSelectedCityId(e.target.value);
                  setGpsLocation(null);
                  setLocationNotice(null);
                }}
                className="w-full px-3.5 py-2.5 text-base bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
              >
                {INDIAN_CITY_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.city}, {p.state}
                  </option>
                ))}
              </select>
              {gpsLocation ? (
                <div
                  data-testid="inspector-standing-gps"
                  className="mt-2 p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200"
                >
                  <div className="font-bold">
                    Live Standing GPS:{' '}
                    {gpsLocation.locality ? `${gpsLocation.locality}, ` : ''}
                    {gpsLocation.city}, {gpsLocation.state}
                  </div>
                  <div className="font-mono tabular-nums mt-0.5">
                    {gpsLocation.lat.toFixed(4)}°N, {gpsLocation.lng.toFixed(4)}°E
                  </div>
                </div>
              ) : locationNotice ? (
                <p
                  data-testid="inspector-standing-gps"
                  className="mt-1.5 text-xs text-slate-600 dark:text-slate-400"
                >
                  {locationNotice}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="digital-qr-input"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
              >
                QR Payload (Optional)
              </label>
              <input
                id="digital-qr-input"
                type="text"
                value={digitalQrInput}
                onChange={(e) => setDigitalQrInput(e.target.value)}
                placeholder="Auto-decoded from label QR, or paste payload"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600"
              />
              {detectedQrPreview && (
                <div className="mt-2.5 p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm text-emerald-900 dark:text-emerald-200">
                  <div className="flex items-center gap-2 font-semibold">
                    <QrCode className="w-4 h-4 shrink-0" />
                    <span>QR Code Detected</span>
                  </div>
                  <p className="mt-1 font-mono text-xs break-all text-emerald-800 dark:text-emerald-300">
                    {detectedQrPreview}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Package Images */}
        <div
          ref={uploadSectionRef}
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
        >
          <div className="px-6 py-4 bg-gradient-to-r from-cyan-50 via-sky-50/70 to-indigo-50/60 dark:from-cyan-950/40 dark:via-slate-900 dark:to-indigo-950/40 border-b border-cyan-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                2. Package Images
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                PNG, JPEG, WEBP · Up to 6 sides
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowWebcam((v) => !v)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                  showWebcam
                    ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-xs'
                    : 'text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>{showWebcam ? 'Hide Camera' : 'Live Camera'}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>Add Images</span>
              </button>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void addFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />

            {showWebcam && (
              <WebcamCapturePanel
                maxRemaining={Math.max(0, 6 - images.length)}
                defaultSide={
                  images.length === 0 ? 'front' : images.length === 1 ? 'back' : 'side_pricing'
                }
                onCapture={async (file, side) => {
                  await addFiles([{ file, side }]);
                }}
                onClose={() => setShowWebcam(false)}
              />
            )}

            {/* Dropzone */}
            {images.length === 0 && !showWebcam ? (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files.length > 0) {
                    void addFiles(e.dataTransfer.files);
                  }
                }}
                className="w-full py-14 px-6 border-2 border-dashed border-indigo-200 dark:border-slate-700 rounded-2xl bg-gradient-to-br from-indigo-50/50 via-slate-50 to-cyan-50/50 dark:from-indigo-950/25 dark:via-slate-900 dark:to-cyan-950/25 flex flex-col items-center justify-center text-center"
              >
                <span className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center mb-3.5 shadow-sm">
                  <FileImage className="w-7 h-7" />
                </span>
                <span className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Drop package images here
                </span>
                <span className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Include front and back panels, or load from Real Product Dataset below
                </span>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Select Image Files</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowWebcam(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-cyan-600 to-blue-700 hover:from-cyan-500 hover:to-blue-600 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Open Live Webcam</span>
                  </button>
                </div>
              </div>
            ) : images.length === 0 ? null : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {images.map((item) => (
                  <div
                    key={item.localId}
                    className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-950 flex flex-col"
                  >
                    <div className="relative h-44 bg-gradient-to-br from-slate-100 to-indigo-50/40 dark:from-slate-800 dark:to-slate-900 p-2">
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="w-full h-full object-contain rounded-md bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div className="p-3 space-y-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                          {item.file.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeImage(item.localId)}
                          aria-label={`Remove ${item.file.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-sm transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <select
                        aria-label={`Package side for ${item.file.name}`}
                        value={item.side}
                        onChange={(e) => updateSide(item.localId, e.target.value as PackageSideLabel)}
                        className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"
                      >
                        {SIDE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Validation or Pipeline Error */}
            {validationError && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 flex items-start gap-3 text-sm text-red-900 dark:text-red-200"
              >
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Processing Pipeline Indicator */}
            {isSubmitting && (
              <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-400" />
                    <span>Screening Package...</span>
                  </div>
                  {retryNotice && (
                    <span className="text-xs font-normal text-amber-700 dark:text-amber-300">
                      {retryNotice}
                    </span>
                  )}
                </div>
                <div className="space-y-1.5 pl-1">
                  {PIPELINE_STEPS.map((label, idx) => {
                    const done = idx < activeStepIdx;
                    const active = idx === activeStepIdx;
                    return (
                      <div
                        key={label}
                        className={`flex items-center gap-2 text-sm ${
                          done
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : active
                              ? 'text-slate-900 dark:text-slate-100 font-medium'
                              : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {done ? (
                          <Check className="w-4 h-4 shrink-0" />
                        ) : (
                          <span className="w-4 h-4 inline-flex items-center justify-center font-mono text-xs">
                            {idx + 1}.
                          </span>
                        )}
                        <span>{label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {images.length === 0
                  ? 'No images queued'
                  : `${images.length} side${images.length > 1 ? 's' : ''} ready`}
              </span>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-base font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 rounded-xl transition-colors disabled:opacity-60 shadow-sm whitespace-nowrap shrink-0"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-5 h-5" />
                    <span dir="auto">{t('runScreeningBtn')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      <DatasetCatalogSection
        disabled={isSubmitting}
        onSelectProduct={handleLoadDatasetProduct}
      />

      <FeatureShowcase role={role} onSelectFeature={handleFeatureAction} />
    </div>
  );
}
