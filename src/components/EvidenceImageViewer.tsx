import { useState } from 'react';
import { Eye, EyeOff, FileText, QrCode, ScanSearch } from 'lucide-react';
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
}

const SIDE_NAMES: Record<string, string> = {
  front: 'Front Panel',
  back: 'Back Panel',
  side_pricing: 'Side / Pricing',
  bottom_batch: 'Bottom / Batch',
};

function boxToPercentStyle(box: BoundingBox) {
  const [ymin, xmin, ymax, xmax] = box;
  return {
    top: `${(ymin / 10).toFixed(2)}%`,
    left: `${(xmin / 10).toFixed(2)}%`,
    height: `${((ymax - ymin) / 10).toFixed(2)}%`,
    width: `${((xmax - xmin) / 10).toFixed(2)}%`,
  };
}

export function EvidenceImageViewer({
  images,
  extractedFields,
  activeResult,
}: EvidenceImageViewerProps) {
  const [manualImageId, setManualImageId] = useState<string | null>(null);
  const [showAllBoxes, setShowAllBoxes] = useState(false);
  const [showRawOcr, setShowRawOcr] = useState(false);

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
      <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-sm text-slate-500">
        No package images attached to this inspection.
      </div>
    );
  }

  const fieldsOnThisImage = extractedFields.filter(
    (f) => f.sourceImageId === currentImage.imageId && f.boundingBox !== null
  );

  const activeBox =
    activeResult &&
    activeResult.evidenceImageId === currentImage.imageId &&
    activeResult.boundingBox
      ? activeResult.boundingBox
      : null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-slate-900">Evidence Preview</h3>
          <p className="text-sm text-slate-500">
            {SIDE_NAMES[currentImage.side] ?? currentImage.side} ·{' '}
            <span className="font-mono tabular-nums">
              {Math.round(currentImage.overallImageConfidence * 100)}%
            </span>{' '}
            · {currentImage.detectedLanguages.join(', ').toUpperCase()}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowAllBoxes((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showAllBoxes
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {showAllBoxes ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{showAllBoxes ? 'All Regions' : 'Active Region'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRawOcr((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              showRawOcr
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Raw OCR</span>
          </button>
        </div>
      </div>

      {/* Multi-side selector tabs */}
      {images.length > 1 && (
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
          {images.map((img, idx) => {
            const selected = img.imageId === currentImage.imageId;
            return (
              <button
                key={img.imageId}
                type="button"
                onClick={() => setManualImageId(img.imageId)}
                className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  selected
                    ? 'bg-white text-slate-900 border border-slate-300 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {idx + 1}. {SIDE_NAMES[img.side] ?? img.side}
              </button>
            );
          })}
        </div>
      )}

      {/* Image + Bounding Box Overlay */}
      <div className="p-5 bg-slate-100">
        <div className="relative w-full bg-slate-900/5 rounded-lg overflow-hidden border border-slate-200">
          <img
            src={currentImage.dataUrl}
            alt={`Package ${currentImage.side} evidence`}
            referrerPolicy="no-referrer"
            className="w-full h-auto block select-none"
          />

          {/* Secondary bounding boxes when toggled */}
          {showAllBoxes &&
            fieldsOnThisImage.map((f) =>
              f.boundingBox ? (
                <div
                  key={f.fieldId}
                  style={boxToPercentStyle(f.boundingBox)}
                  className="absolute border border-blue-500/70 bg-blue-500/10 pointer-events-none"
                >
                  <span className="absolute -top-5 left-0 bg-blue-700 text-white text-xs font-mono px-1.5 py-0.5 rounded-xs whitespace-nowrap">
                    {f.fieldKey}
                  </span>
                </div>
              ) : null
            )}

          {/* Primary highlighted region for active finding */}
          {activeBox && (
            <div
              data-testid="active-evidence-box"
              style={boxToPercentStyle(activeBox)}
              className="absolute border-2 border-red-600 bg-red-500/15 pointer-events-none transition-all duration-150"
            >
              <span className="absolute -top-6 left-0 bg-red-700 text-white text-xs font-mono font-semibold px-2 py-0.5 rounded-xs whitespace-nowrap shadow-xs">
                {activeResult?.ruleId} · {activeResult?.status}
              </span>
            </div>
          )}
        </div>

        {/* Evidence footnote */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
          {activeResult ? (
            <div className="flex items-center gap-2 min-w-0">
              <ScanSearch className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="truncate">
                <span className="font-mono font-semibold text-slate-800">{activeResult.ruleId}</span>:{' '}
                {activeBox
                  ? `${SIDE_NAMES[currentImage.side] ?? currentImage.side}`
                  : activeResult.evidenceImageId
                    ? `On ${activeResult.evidenceSide}`
                    : 'Not detected on image'}
              </span>
            </div>
          ) : (
            <span>Select a rule to highlight its region.</span>
          )}

          {currentImage.qrPayloadDecoded && (
            <div className="flex items-center gap-1.5 text-emerald-700 font-mono text-sm shrink-0">
              <QrCode className="w-4 h-4" />
              <span>QR Decoded</span>
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Raw Multilingual OCR Transcript */}
      {showRawOcr && (
        <div className="p-5 border-t border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-sm font-semibold text-slate-800">
              OCR Text ({currentImage.filename})
            </span>
            <span className="text-xs font-mono text-slate-500">
              {currentImage.detectedLanguages.join(' + ').toUpperCase()}
            </span>
          </div>
          <pre className="text-sm font-mono text-slate-700 bg-white border border-slate-200 rounded-lg p-3.5 whitespace-pre-wrap max-h-56 overflow-y-auto">
            {currentImage.rawOcrText || 'No legible text detected on this image.'}
          </pre>
        </div>
      )}
    </div>
  );
}
