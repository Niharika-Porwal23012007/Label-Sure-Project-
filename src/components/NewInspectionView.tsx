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
  findNearestIndianCity,
  INDIAN_CITY_PRESETS,
  presetToGeoLocation,
} from '../shared/geoPresets';
import { CATEGORY_LABELS } from '../shared/rules';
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

export function NewInspectionView({
  role,
  activeVersionId,
  onAnalysisCompleted,
  onNavigateTab,
}: NewInspectionViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadSectionRef = useRef<HTMLDivElement | null>(null);
  const [productNameHint, setProductNameHint] = useState('');
  const [category, setCategory] = useState<ProductCategory>('packaged_food');
  const [origin, setOrigin] = useState<PackageOrigin>('domestic');
  const [selectedCityId, setSelectedCityId] = useState<string>(INDIAN_CITY_PRESETS[0].id);
  const [gpsLocation, setGpsLocation] = useState<GeoLocation | null>(null);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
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

  function handleDetectGps() {
    if (!navigator.geolocation) return;
    setIsDetectingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = findNearestIndianCity(pos.coords.latitude, pos.coords.longitude);
        setSelectedCityId(nearest.id);
        setGpsLocation({
          city: nearest.city,
          state: nearest.state,
          district: nearest.district,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: 'gps',
        });
        setIsDetectingLocation(false);
      },
      () => {
        setIsDetectingLocation(false);
      },
      { timeout: 6000 }
    );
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
      // Clear previous URLs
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

    const queued: QueuedSideImage[] = [];
    for (const item of loadedFiles) {
      const decodedQr = await decodeQrFromImageFile(item.file);
      queued.push({
        localId: `off-${product.code}-${item.side}-${Date.now()}`,
        file: item.file,
        previewUrl: URL.createObjectURL(item.file),
        side: item.side,
        decodedQr,
      });
    }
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

      // Wake up preview server with lightweight health ping before uploading images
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

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Package Compliance Screening
        </h1>
        <div className="text-sm text-slate-500 font-mono tabular-nums whitespace-nowrap">
          Rules: <span className="font-semibold text-slate-800">{activeVersionId}</span>
        </div>
      </div>

      {/* Quick-Load Sample Packages */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Sample Packages</h2>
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
                className="text-left p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-100/80 hover:border-slate-300 transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 disabled:opacity-60 flex items-center gap-3.5"
              >
                <div className="w-16 h-12 rounded-md border border-slate-200 bg-white overflow-hidden shrink-0 flex items-center justify-center">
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
                    <span className="text-base font-semibold text-slate-900 truncate">
                      {fixture.title}
                    </span>
                    {isLoading && <Loader2 className="w-4 h-4 animate-spin text-slate-600 shrink-0" />}
                  </div>
                  <p className="mt-1 text-xs font-mono text-slate-600 truncate">{shortOutcome}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Inspection Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Product Details */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="text-lg font-semibold text-slate-900">1. Product Details</h2>

          <div>
            <label htmlFor="product-name-hint" className="block text-sm font-medium text-slate-800 mb-2">
              Product Name
            </label>
            <input
              id="product-name-hint"
              type="text"
              value={productNameHint}
              onChange={(e) => setProductNameHint(e.target.value)}
              placeholder="e.g., Classic Salted Potato Chips"
              className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          <div>
            <label htmlFor="product-category" className="block text-sm font-medium text-slate-800 mb-2">
              Category
            </label>
            <select
              id="product-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
              className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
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
            <span className="block text-sm font-medium text-slate-800 mb-2">
              Package Origin
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setOrigin('domestic')}
                className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  origin === 'domestic'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Domestic (India)
              </button>
              <button
                type="button"
                onClick={() => setOrigin('imported')}
                className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  origin === 'imported'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Imported
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="inspection-city" className="text-sm font-medium text-slate-800">
                Location
              </label>
              <button
                type="button"
                onClick={handleDetectGps}
                disabled={isDetectingLocation}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-800 hover:underline whitespace-nowrap shrink-0"
              >
                <Compass className="w-4 h-4" />
                <span>{isDetectingLocation ? 'Detecting...' : 'Detect GPS'}</span>
              </button>
            </div>
            <select
              id="inspection-city"
              value={selectedCityId}
              onChange={(e) => {
                setSelectedCityId(e.target.value);
                setGpsLocation(null);
              }}
              className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg"
            >
              {INDIAN_CITY_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.city}, {p.state}
                </option>
              ))}
            </select>
            {gpsLocation && (
              <p className="mt-1.5 text-sm font-mono tabular-nums text-emerald-700">
                GPS: {gpsLocation.lat.toFixed(4)}°N, {gpsLocation.lng.toFixed(4)}°E
              </p>
            )}
          </div>

          <div>
            <label htmlFor="digital-qr-input" className="block text-sm font-medium text-slate-800 mb-2">
              QR Payload (Optional)
            </label>
            <input
              id="digital-qr-input"
              type="text"
              value={digitalQrInput}
              onChange={(e) => setDigitalQrInput(e.target.value)}
              placeholder="Auto-decoded from label QR, or paste payload"
              className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
            {detectedQrPreview && (
              <div className="mt-2.5 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900">
                <div className="flex items-center gap-2 font-semibold">
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span>QR Code Detected</span>
                </div>
                <p className="mt-1 font-mono text-xs break-all text-emerald-800">
                  {detectedQrPreview}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Package Images */}
        <div ref={uploadSectionRef} className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                2. Package Images
              </h2>
              <p className="text-sm text-slate-500">
                PNG, JPEG, WEBP · Up to 6 sides
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowWebcam((v) => !v)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  showWebcam
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'text-slate-800 bg-slate-100 hover:bg-slate-200'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>{showWebcam ? 'Hide Camera' : 'Live Camera'}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>Add Images</span>
              </button>
            </div>
          </div>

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
              className="w-full py-14 px-6 border border-dashed border-slate-300 rounded-lg bg-slate-50/60 flex flex-col items-center justify-center text-center"
            >
              <FileImage className="w-10 h-10 text-slate-400 mb-3" />
              <span className="text-base font-semibold text-slate-900">
                Drop package images here
              </span>
              <span className="mt-1 text-sm text-slate-500">
                Include front and back panels
              </span>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload className="w-4 h-4" />
                  <span>Select Image Files</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowWebcam(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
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
                  className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50 flex flex-col"
                >
                  <div className="relative h-44 bg-slate-200">
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="w-full h-full object-contain bg-white"
                    />
                  </div>
                  <div className="p-3 space-y-2.5 border-t border-slate-200 bg-white">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-800 truncate">
                        {item.file.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeImage(item.localId)}
                        aria-label={`Remove ${item.file.name}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-sm transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <select
                      aria-label={`Package side for ${item.file.name}`}
                      value={item.side}
                      onChange={(e) => updateSide(item.localId, e.target.value as PackageSideLabel)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md font-medium"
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
              className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-900"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Processing Pipeline Indicator */}
          {isSubmitting && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
                  <span>Screening Package...</span>
                </div>
                {retryNotice && (
                  <span className="text-xs font-normal text-amber-700">{retryNotice}</span>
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
                          ? 'text-emerald-700'
                          : active
                            ? 'text-slate-900 font-medium'
                            : 'text-slate-400'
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

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-slate-600">
              {images.length === 0
                ? 'No images queued'
                : `${images.length} side${images.length > 1 ? 's' : ''} ready`}
            </span>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2.5 px-6 py-3 text-base font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5" />
                  <span>Run Compliance Check</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      <DatasetCatalogSection
        disabled={isSubmitting}
        onSelectProduct={handleLoadDatasetProduct}
      />

      <FeatureShowcase onSelectFeature={handleFeatureAction} />
    </div>
  );
}
