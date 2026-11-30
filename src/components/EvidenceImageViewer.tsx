import { useState } from 'react';
import { Circle, Eye, EyeOff, FileText, QrCode, ScanSearch, Square } from 'lucide-react';
import type {
  BoundingBox,
  ExtractedField,
  ImageAsset,
  RuleEvaluationResult,
} from '../shared/types';

interface EvidenceImageViewerProps {
  images: ImageAsset[];
  extractedFields: ExtractedField[];
  activeResult: RuleEvaluationResult | null;
  allResults?: RuleEvaluationResult[];
  onSelectResult?: (resultId: string) => void;
}

type MarkerShape = 'square' | 'circle';

const SIDE_NAMES: Record<string, string> = {
  front: 'Front Panel',
  back: 'Back Panel',
  side_pricing: 'Side / Pricing',
  bottom_batch: 'Bottom / Batch',
};

function boxToPercentStyle(box: BoundingBox, asCircle = false) {
  const [ymin, xmin, ymax, xmax] = box;
  if (!asCircle) {
    return {
      top: `${(ymin / 10).toFixed(2)}%`,
      left: `${(xmin / 10).toFixed(2)}%`,
      height: `${((ymax - ymin) / 10).toFixed(2)}%`,
      width: `${((xmax - xmin) / 10).toFixed(2)}%`,
    };
  }

  // Pad around the box so the circular spotlight ring clearly frames the entire violation
  const padY = Math.max(18, (ymax - ymin) * 0.25);
  const padX = Math.max(18, (xmax - xmin) * 0.14);
  const cTop = Math.max(0, ymin - padY);
  const cLeft = Math.max(0, xmin - padX);
  const cBottom = Math.min(1000, ymax + padY);
  const cRight = Math.min(1000, xmax + padX);

  return {
    top: `${(cTop / 10).toFixed(2)}%`,
    left: `${(cLeft / 10).toFixed(2)}%`,
    height: `${((cBottom - cTop) / 10).toFixed(2)}%`,
    width: `${((cRight - cLeft) / 10).toFixed(2)}%`,
  };
}

export function EvidenceImageViewer({
  images,
  extractedFields,
  activeResult,
  allResults = [],
  onSelectResult,
}: EvidenceImageViewerProps) {
  const [manualImageId, setManualImageId] = useState<string | null>(null);
  const [showAllBoxes, setShowAllBoxes] = useState(false);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [markerShape, setMarkerShape] = useState<MarkerShape>('square');

  const preferredImageId =
    activeResult?.evidenceImageId && images.some((i) => i.imageId === activeResult.evidenceImageId)
      ? activeResult.evidenceImageId
      : images[0]?.imageId ?? null;

  const activeImageId =
    manualImageId && images.some((i) => i.imageId === manualImageId)
      ? manualImageId
      : preferredImageId;

  const currentImage = images.find((i) => i.imageId === activeImageId) ?? images[0];

  if (!currentImage) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center text-sm text-slate-500 dark:text-slate-400">
        No package images attached to this inspection.
      </div>
    );
  }

  const fieldsOnThisImage = extractedFields.filter(
    (f) => f.sourceImageId === currentImage.imageId && f.boundingBox !== null
  );

  const violationsOnThisImage = allResults.filter((r) => {
    const eff = r.humanReview ? r.humanReview.decision : r.status;
    return (
      (eff === 'FAIL' || eff === 'WARNING') &&
      r.evidenceImageId === currentImage.imageId &&
      r.boundingBox !== null &&
      r.resultId !== activeResult?.resultId
    );
  });

  const activeBox =
    activeResult &&
    activeResult.evidenceImageId === currentImage.imageId &&
    activeResult.boundingBox
      ? activeResult.boundingBox
      : null;

  const activeEffectiveStatus = activeResult
    ? activeResult.humanReview
      ? activeResult.humanReview.decision
      : activeResult.status
    : null;

  const activeOverlayClass =
    activeEffectiveStatus === 'FAIL'
      ? 'border-[3px] border-red-600 bg-red-500/20 ring-4 ring-red-500/35 shadow-lg'
      : activeEffectiveStatus === 'WARNING'
        ? 'border-[3px] border-amber-500 bg-amber-500/20 ring-4 ring-amber-400/30 shadow-md'
        : activeEffectiveStatus === 'UNVERIFIED'
          ? 'border-[3px] border-indigo-600 bg-indigo-500/15 ring-4 ring-indigo-400/30 shadow-md'
          : 'border-[3px] border-emerald-600 bg-emerald-500/15 ring-2 ring-emerald-400/25 shadow-sm';

  const activeLabelClass =
    activeEffectiveStatus === 'FAIL'
      ? 'bg-red-700 text-white'
      : activeEffectiveStatus === 'WARNING'
        ? 'bg-amber-700 text-white'
        : activeEffectiveStatus === 'UNVERIFIED'
          ? 'bg-indigo-700 text-white'
          : 'bg-emerald-700 text-white';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
      <div className="px-5 py-4 bg-gradient-to-r from-indigo-50/80 to-blue-50/50 dark:from-indigo-950/50 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Evidence Preview</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {SIDE_NAMES[currentImage.side] ?? currentImage.side} ·{' '}
            <span className="font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
              {Math.round(currentImage.overallImageConfidence * 100)}%
            </span>{' '}
            · {currentImage.detectedLanguages.join(', ').toUpperCase()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Square Box vs Circle Violation Marker Toggle */}
          <div
            role="group"
            aria-label="Violation marker shape"
            className="inline-flex items-center p-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <button
              type="button"
              data-testid="marker-shape-square"
              onClick={() => setMarkerShape('square')}
              aria-pressed={markerShape === 'square'}
              title="Square Box Highlight"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                markerShape === 'square'
                  ? 'bg-red-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Square className="w-3.5 h-3.5" />
              <span>Box</span>
            </button>
            <button
              type="button"
              data-testid="marker-shape-circle"
              onClick={() => setMarkerShape('circle')}
              aria-pressed={markerShape === 'circle'}
              title="Circle Ring Highlight"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                markerShape === 'circle'
                  ? 'bg-red-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Circle className="w-3.5 h-3.5" />
              <span>Circle</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAllBoxes((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showAllBoxes
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            {showAllBoxes ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showAllBoxes ? 'All Regions' : 'Active Region'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRawOcr((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showRawOcr
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-transparent'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Raw OCR</span>
          </button>
        </div>
      </div>

      {/* Multi-side selector tabs */}
      {images.length > 1 && (
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 overflow-x-auto">
          {images.map((img, idx) => {
            const selected = img.imageId === currentImage.imageId;
            const sideFailCount = allResults.filter((r) => {
              const eff = r.humanReview ? r.humanReview.decision : r.status;
              return eff === 'FAIL' && r.evidenceImageId === img.imageId;
            }).length;
            return (
              <button
                key={img.imageId}
                type="button"
                onClick={() => setManualImageId(img.imageId)}
                className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  selected
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <span>
                  {idx + 1}. {SIDE_NAMES[img.side] ?? img.side}
                </span>
                {sideFailCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 text-[11px] font-mono font-bold rounded ${
                      selected ? 'bg-red-500 text-white' : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                    }`}
                  >
                    {sideFailCount} FAIL
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Image + Bounding Box / Circle Violation Overlay */}
      <div className="p-5 bg-slate-100/80 dark:bg-slate-950">
        <div className="relative w-full bg-white dark:bg-slate-900 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
          <img
            src={currentImage.dataUrl}
            alt={`Package ${currentImage.side} evidence`}
            referrerPolicy="no-referrer"
            className="w-full h-auto block select-none"
          />

          {/* Secondary detected fields when "All Regions" is toggled */}
          {showAllBoxes &&
            fieldsOnThisImage.map((f) =>
              f.boundingBox ? (
                <div
                  key={f.fieldId}
                  style={boxToPercentStyle(f.boundingBox, false)}
                  className="absolute border border-blue-500/70 bg-blue-500/10 pointer-events-none"
                >
                  <span className="absolute -top-5 left-0 bg-blue-700 text-white text-[10px] font-mono px-1.5 py-0.5 rounded-xs whitespace-nowrap">
                    {f.fieldKey}
                  </span>
                </div>
              ) : null
            )}

          {/* Always highlight other FAIL / WARNING violation hotspots on this panel */}
          {violationsOnThisImage.map((v) => {
            if (!v.boundingBox) return null;
            const eff = v.humanReview ? v.humanReview.decision : v.status;
            const isFail = eff === 'FAIL';
            return (
              <button
                key={v.resultId}
                type="button"
                onClick={() => onSelectResult?.(v.resultId)}
                title={`${v.ruleId}: ${v.title}`}
                style={boxToPercentStyle(v.boundingBox, markerShape === 'circle')}
                className={`absolute transition-all cursor-pointer ${
                  markerShape === 'circle' ? 'rounded-full' : 'rounded-sm'
                } ${
                  isFail
                    ? 'border-2 border-dashed border-red-500/90 bg-red-500/10 hover:bg-red-500/20'
                    : 'border-2 border-dashed border-amber-500/90 bg-amber-500/10 hover:bg-amber-500/20'
                }`}
              >
                <span
                  className={`absolute -bottom-5 left-0 text-white text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-xs whitespace-nowrap shadow-xs ${
                    isFail ? 'bg-red-600/95' : 'bg-amber-600/95'
                  }`}
                >
                  {v.ruleId}
                </span>
              </button>
            );
          })}

          {/* Primary highlighted violation/finding region (Square Box or Circle Ring) */}
          {activeBox && (
            <div
              data-testid="active-evidence-box"
              data-marker-shape={markerShape}
              style={boxToPercentStyle(activeBox, markerShape === 'circle')}
              className={`absolute pointer-events-none transition-all duration-150 ${
                markerShape === 'circle' ? 'rounded-full' : 'rounded-sm'
              } ${activeOverlayClass}`}
            >
              <span
                className={`absolute -top-6 left-0 text-xs font-mono font-bold px-2 py-0.5 rounded-xs whitespace-nowrap shadow-sm ${activeLabelClass}`}
              >
                {activeEffectiveStatus === 'FAIL'
                  ? `VIOLATION: ${activeResult?.ruleId}`
                  : `${activeResult?.ruleId} · ${activeEffectiveStatus}`}
              </span>
            </div>
          )}
        </div>

        {/* Evidence footnote */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600 dark:text-slate-300">
          {activeResult ? (
            <div className="flex items-center gap-2 min-w-0">
              <ScanSearch className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span className="truncate">
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                  {activeResult.ruleId}
                </span>
                :{' '}
                {activeBox
                  ? `${SIDE_NAMES[currentImage.side] ?? currentImage.side} (${markerShape === 'circle' ? 'Circle Spotlight' : 'Square Box'})`
                  : activeResult.evidenceImageId
                    ? `On ${activeResult.evidenceSide}`
                    : 'Not detected on image'}
              </span>
            </div>
          ) : (
            <span>Select a rule to highlight its violation region.</span>
          )}

          {currentImage.qrPayloadDecoded && (
            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-mono text-sm shrink-0">
              <QrCode className="w-4 h-4" />
              <span>QR Decoded</span>
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Raw Multilingual OCR Transcript */}
      {showRawOcr && (
        <div className="p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              OCR Text ({currentImage.filename})
            </span>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {currentImage.detectedLanguages.join(' + ').toUpperCase()}
            </span>
          </div>
          <pre className="text-sm font-mono text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 whitespace-pre-wrap max-h-56 overflow-y-auto">
            {currentImage.rawOcrText || 'No legible text detected on this image.'}
          </pre>
        </div>
      )}
    </div>
  );
}
