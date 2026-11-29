import { ArrowUpRight } from 'lucide-react';
import packageOcrImg from '../assets/images/feature_package_ocr_1795966708887.jpg';
import webcamQrImg from '../assets/images/feature_webcam_qr_1795966711857.jpg';
import pdfReviewImg from '../assets/images/feature_pdf_review_1795966711088.jpg';
import geoHeatmapImg from '../assets/images/feature_geo_heatmap_1795966709728.jpg';
import complaintsImg from '../assets/images/feature_complaints_triage_1795966710914.jpg';
import ruleRepoImg from '../assets/images/feature_rule_repo_1795966711212.jpg';

export type FeatureActionId =
  | 'upload_ocr'
  | 'live_webcam'
  | 'reports_history'
  | 'monitoring_heatmap'
  | 'consumer_complaints'
  | 'rule_repository';

interface FeatureItem {
  id: FeatureActionId;
  title: string;
  description: string;
  actionLabel: string;
  imageSrc: string;
  imageAlt: string;
}

const FEATURES: FeatureItem[] = [
  {
    id: 'upload_ocr',
    title: 'Multi-Side Package OCR',
    description:
      'Extract MRP, net weight, FSSAI, and dates across up to 6 package sides with bounding boxes.',
    actionLabel: 'Upload Labels',
    imageSrc: packageOcrImg,
    imageAlt: 'Packaged food pouch showing OCR bounding-box highlights for MRP, net weight, and FSSAI',
  },
  {
    id: 'live_webcam',
    title: 'Live Webcam & QR Scan',
    description:
      'Capture package panels from your webcam and verify printed declarations against QR payloads.',
    actionLabel: 'Open Camera',
    imageSrc: webcamQrImg,
    imageAlt: 'Inspection desk webcam scanning a product label and QR code',
  },
  {
    id: 'reports_history',
    title: 'Inspector Review & PDF Export',
    description:
      'Confirm flagged items with human-in-the-loop sign-off and export audit-ready compliance PDFs.',
    actionLabel: 'View Reports',
    imageSrc: pdfReviewImg,
    imageAlt: 'Magnifying glass inspecting a printed product label compliance report with pass and fail badges',
  },
  {
    id: 'monitoring_heatmap',
    title: 'Geo Violation Heatmap',
    description:
      'Monitor city violation clusters, state compliance rates, and live enforcement alerts.',
    actionLabel: 'Open Heatmap',
    imageSrc: geoHeatmapImg,
    imageAlt: 'India regional violation heatmap showing hotspot clusters and monitoring metrics',
  },
  {
    id: 'consumer_complaints',
    title: 'Consumer Complaints',
    description:
      'Log MRP overcharging or tampered dates with geo-tagged photo evidence and officer triage.',
    actionLabel: 'File Complaint',
    imageSrc: complaintsImg,
    imageAlt: 'Consumer capturing product and store receipt evidence on a smartphone',
  },
  {
    id: 'rule_repository',
    title: 'Versioned Rule Governance',
    description:
      'Draft, validate, and publish LMPC 2011 rule sets with a complete immutable audit trail.',
    actionLabel: 'Manage Rules',
    imageSrc: ruleRepoImg,
    imageAlt: 'Versioned regulatory rule cards with compliance checkmarks and version stamp',
  },
];

interface FeatureShowcaseProps {
  onSelectFeature: (action: FeatureActionId) => void;
}

export function FeatureShowcase({ onSelectFeature }: FeatureShowcaseProps) {
  return (
    <section aria-labelledby="platform-features-heading" className="space-y-4">
      <h2 id="platform-features-heading" className="text-lg font-semibold text-slate-900">
        Platform Features
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {FEATURES.map((feat) => (
          <button
            key={feat.id}
            type="button"
            onClick={() => onSelectFeature(feat.id)}
            className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 flex flex-col"
          >
            <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden border-b border-slate-200">
              <img
                src={feat.imageSrc}
                alt={feat.imageAlt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
              />
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {feat.title}
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  {feat.description}
                </p>
              </div>

              <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-800 group-hover:underline">
                <span>{feat.actionLabel}</span>
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
