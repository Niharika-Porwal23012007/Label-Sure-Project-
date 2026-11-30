import { ArrowUpRight } from 'lucide-react';
import packageOcrImg from '../assets/images/feature_package_ocr_1795966708887.jpg';
import webcamQrImg from '../assets/images/feature_webcam_qr_1795966711857.jpg';
import pdfReviewImg from '../assets/images/feature_pdf_review_1795966711088.jpg';
import geoHeatmapImg from '../assets/images/feature_geo_heatmap_1795966709728.jpg';
import complaintsImg from '../assets/images/feature_complaints_triage_1795966710914.jpg';
import ruleRepoImg from '../assets/images/feature_rule_repo_1795966711212.jpg';
import { getRoleSpec, type RoleFeatureId } from '../shared/rolePermissions';
import type { UserRole } from '../shared/types';

export type FeatureActionId = RoleFeatureId;

interface FeatureVisualMeta {
  imageSrc: string;
  imageAlt: string;
  cardTint: string;
  actionColor: string;
}

const FEATURE_VISUALS: Record<FeatureActionId, FeatureVisualMeta> = {
  upload_ocr: {
    imageSrc: packageOcrImg,
    imageAlt: 'Packaged food pouch showing OCR bounding-box highlights for MRP, net weight, and FSSAI',
    cardTint:
      'bg-gradient-to-b from-blue-50/60 to-white dark:from-blue-950/30 dark:to-slate-900 border-blue-200/70 dark:border-blue-900/50 hover:border-blue-400 dark:hover:border-blue-600',
    actionColor: 'text-blue-700 dark:text-blue-300',
  },
  live_webcam: {
    imageSrc: webcamQrImg,
    imageAlt: 'Inspection desk webcam scanning a product label and QR code',
    cardTint:
      'bg-gradient-to-b from-cyan-50/60 to-white dark:from-cyan-950/30 dark:to-slate-900 border-cyan-200/70 dark:border-cyan-900/50 hover:border-cyan-400 dark:hover:border-cyan-600',
    actionColor: 'text-cyan-700 dark:text-cyan-300',
  },
  reports_history: {
    imageSrc: pdfReviewImg,
    imageAlt: 'Magnifying glass inspecting a printed product label compliance report with pass and fail badges',
    cardTint:
      'bg-gradient-to-b from-emerald-50/60 to-white dark:from-emerald-950/30 dark:to-slate-900 border-emerald-200/70 dark:border-emerald-900/50 hover:border-emerald-400 dark:hover:border-emerald-600',
    actionColor: 'text-emerald-700 dark:text-emerald-300',
  },
  monitoring_heatmap: {
    imageSrc: geoHeatmapImg,
    imageAlt: 'India regional violation heatmap showing hotspot clusters and monitoring metrics',
    cardTint:
      'bg-gradient-to-b from-rose-50/55 to-white dark:from-rose-950/30 dark:to-slate-900 border-rose-200/70 dark:border-rose-900/50 hover:border-rose-400 dark:hover:border-rose-600',
    actionColor: 'text-rose-700 dark:text-rose-300',
  },
  consumer_complaints: {
    imageSrc: complaintsImg,
    imageAlt: 'Consumer capturing product and store receipt evidence on a smartphone',
    cardTint:
      'bg-gradient-to-b from-amber-50/60 to-white dark:from-amber-950/30 dark:to-slate-900 border-amber-200/70 dark:border-amber-900/50 hover:border-amber-400 dark:hover:border-amber-600',
    actionColor: 'text-amber-700 dark:text-amber-300',
  },
  rule_repository: {
    imageSrc: ruleRepoImg,
    imageAlt: 'Versioned regulatory rule cards with compliance checkmarks and version stamp',
    cardTint:
      'bg-gradient-to-b from-indigo-50/60 to-white dark:from-indigo-950/30 dark:to-slate-900 border-indigo-200/70 dark:border-indigo-900/50 hover:border-indigo-400 dark:hover:border-indigo-600',
    actionColor: 'text-indigo-700 dark:text-indigo-300',
  },
};

interface FeatureShowcaseProps {
  role: UserRole;
  onSelectFeature: (action: FeatureActionId) => void;
}

export function FeatureShowcase({ role, onSelectFeature }: FeatureShowcaseProps) {
  const roleSpec = getRoleSpec(role);
  const features = roleSpec.featureCards;
  const gridColsClass =
    features.length === 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : features.length <= 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <section aria-labelledby="platform-features-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="platform-features-heading"
            className="text-xl font-bold text-slate-900 dark:text-white"
          >
            {roleSpec.inspectPageCopy.capabilitiesHeading}
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {roleSpec.accessSummary}
          </p>
        </div>
      </div>

      <div className={`grid ${gridColsClass} gap-5`}>
        {features.map((feat) => {
          const visual = FEATURE_VISUALS[feat.id];
          return (
            <button
              key={feat.id}
              type="button"
              onClick={() => onSelectFeature(feat.id)}
              className={`group text-left border rounded-xl overflow-hidden shadow-xs hover:shadow-md transition-all focus-visible:outline-2 focus-visible:outline-indigo-600 flex flex-col ${visual.cardTint}`}
            >
              <div className="aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden border-b border-slate-200/80 dark:border-slate-800">
                <img
                  src={visual.imageSrc}
                  alt={visual.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {feat.description}
                  </p>
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold group-hover:underline ${visual.actionColor}`}
                >
                  <span>{feat.actionLabel}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
