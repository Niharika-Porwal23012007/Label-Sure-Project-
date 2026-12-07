import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardCopy,
  Compass,
  ExternalLink,
  FileImage,
  Landmark,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { sanitizeDetectedEvidence } from '../shared/complianceEngine';
import { INDIAN_CITY_PRESETS, presetToGeoLocation } from '../shared/geoPresets';
import { ISSUE_TYPE_LABELS } from '../shared/monitoringEngine';
import {
  buildGovtPortalDossier,
  getEnrichedAnalysisInsights,
} from '../shared/productIntelligence';
import { canRolePerform, getRoleSpec } from '../shared/rolePermissions';
import { CATEGORY_LABELS } from '../shared/rules';
import type {
  AnalysisRecord,
  ComplaintIssueType,
  ComplaintStatus,
  ConsumerComplaint,
  GeoLocation,
  ProductCategory,
  UserRole,
} from '../shared/types';
import { MAX_IMAGE_SIZE_BYTES } from '../shared/validation';
import { fetchApiJson } from '../utils/api';
import { detectStandingLocation } from '../utils/geoLocationClient';
import { useLanguage } from '../utils/languageContext';
import { WebcamCapturePanel } from './WebcamCapturePanel';

export interface ComplaintPrefill {
  productName?: string;
  brandOrSeller?: string;
  printedMrp?: string;
  fssaiLicense?: string;
  issueType?: ComplaintIssueType;
  category?: ProductCategory;
  location?: GeoLocation;
  linkedAnalysisId?: string;
  description?: string;
}

export function buildComplaintPrefillFromAnalysis(analysis: AnalysisRecord): ComplaintPrefill {
  const insights = getEnrichedAnalysisInsights(analysis);
  const nameField = analysis.extractedFields.find((f) => f.fieldKey === 'product_name');
  const mfgField = analysis.extractedFields.find((f) => f.fieldKey === 'manufacturer_details');
  const mrpField = analysis.extractedFields.find((f) => f.fieldKey === 'mrp');
  const fssaiField = analysis.extractedFields.find((f) => f.fieldKey === 'fssai_license');

  const mrpMatch = mrpField?.rawValue?.match(/(\d+(?:\.\d{1,2})?)/);
  const failedRules = analysis.ruleResults.filter(
    (r) => (r.humanReview ? r.humanReview.decision : r.status) === 'FAIL' || r.status === 'UNVERIFIED'
  );

  let issueType: ComplaintIssueType = 'missing_declarations';
  if (failedRules.some((r) => r.ruleId.startsWith('FSSAI'))) {
    issueType = 'misplaced_fssai';
  } else if (
    analysis.qrVerification.comparisons.some(
      (c) => c.field === 'MRP' && c.matchStatus === 'DISCREPANCY'
    )
  ) {
    issueType = 'overcharging_mrp';
  } else if (failedRules.some((r) => r.ruleId.includes('R2') || r.title.toLowerCase().includes('date'))) {
    issueType = 'expired_or_tampered_date';
  }

  const failedSummaries = failedRules
    .map((r) => `${r.ruleId} (${r.title}): ${sanitizeDetectedEvidence(r.detected)}`)
    .slice(0, 3)
    .join('; ');

  return {
    productName:
      analysis.productContext.productNameHint || nameField?.rawValue || 'Packaged Commodity',
    brandOrSeller:
      mfgField?.rawValue?.split(',')[0]?.trim() ||
      insights.companyStandardMatch.catalogBrand ||
      '',
    printedMrp: mrpMatch ? mrpMatch[1] : '',
    fssaiLicense: insights.fssaiVerification.licenseNumber || fssaiField?.rawValue || '',
    issueType,
    category: analysis.productContext.category,
    location: analysis.productContext.location,
    linkedAnalysisId: analysis.analysisId,
    description: failedSummaries
      ? `Report ${analysis.analysisId} flagged violations: ${failedSummaries}`
      : `Reported from verified product inspection ${analysis.analysisId}.`,
  };
}

interface ComplaintsViewProps {
  role: UserRole;
  complaints: ConsumerComplaint[];
  prefill: ComplaintPrefill | null;
  highlightedComplaintId: string | null;
  onClearPrefill: () => void;
  onComplaintCreated: (complaint: ConsumerComplaint) => void;
  onComplaintUpdated: (complaint: ConsumerComplaint) => void;
}

const STATUS_LABELS: Record<ComplaintStatus, { label: string; textClass: string }> = {
  submitted: { label: 'Submitted', textClass: 'text-blue-700 dark:text-blue-400' },
  under_review: { label: 'Under Review', textClass: 'text-amber-700 dark:text-amber-400' },
  escalated: { label: 'Escalated', textClass: 'text-red-700 dark:text-red-400' },
  resolved: { label: 'Resolved', textClass: 'text-emerald-700 dark:text-emerald-400' },
  dismissed: { label: 'Dismissed', textClass: 'text-slate-500 dark:text-slate-400' },
};

export function ComplaintsView({
  role,
  complaints,
  prefill,
  highlightedComplaintId,
  onClearPrefill,
  onComplaintCreated,
  onComplaintUpdated,
}: ComplaintsViewProps) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [productName, setProductName] = useState('');
  const [brandOrSeller, setBrandOrSeller] = useState('');
  const [category, setCategory] = useState<ProductCategory>('packaged_food');
  const [issueType, setIssueType] = useState<ComplaintIssueType>('overcharging_mrp');
  const [printedMrp, setPrintedMrp] = useState('');
  const [chargedPrice, setChargedPrice] = useState('');
  const [fssaiLicense, setFssaiLicense] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(INDIAN_CITY_PRESETS[0].id);
  const [customGpsLocation, setCustomGpsLocation] = useState<GeoLocation | null>(null);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState<string | null>(null);
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [description, setDescription] = useState('');
  const [linkedAnalysisId, setLinkedAnalysisId] = useState<string | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [showWebcam, setShowWebcam] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPreparingPortal, setIsPreparingPortal] = useState(false);
  const [govtHandoffReady, setGovtHandoffReady] = useState<{
    grievanceCode: string;
    portalName: string;
    portalMinistry: string;
    portalUrl: string;
    summaryText: string;
    copiedToClipboard: boolean;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(
    highlightedComplaintId ?? complaints[0]?.complaintId ?? null
  );
  const [triageStatus, setTriageStatus] = useState<ComplaintStatus>('under_review');
  const [triageOfficer, setTriageOfficer] = useState('');
  const [triageNote, setTriageNote] = useState('');
  const [triageError, setTriageError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Auto-fetch standing GPS location on mount for Public General User and Inspector
  useEffect(() => {
    if (role !== 'public' && role !== 'inspector') return;
    let active = true;
    setIsDetectingGps(true);
    void detectStandingLocation().then((res) => {
      if (!active) return;
      if (res.ok && res.location) {
        setCustomGpsLocation(res.location);
        const match = INDIAN_CITY_PRESETS.find(
          (p) => p.city.toLowerCase() === res.location?.city.toLowerCase()
        );
        if (match) setSelectedPresetId(match.id);
        setGpsStatusMessage(null);
      } else {
        setGpsStatusMessage(res.reason || 'Using selected city coordinates.');
      }
      setIsDetectingGps(false);
    });
    return () => {
      active = false;
    };
  }, [role]);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.productName) setProductName(prefill.productName);
    if (prefill.brandOrSeller) setBrandOrSeller(prefill.brandOrSeller);
    if (prefill.printedMrp) setPrintedMrp(prefill.printedMrp);
    if (prefill.fssaiLicense) setFssaiLicense(prefill.fssaiLicense);
    if (prefill.issueType) setIssueType(prefill.issueType);
    if (prefill.category) setCategory(prefill.category);
    if (prefill.linkedAnalysisId) setLinkedAnalysisId(prefill.linkedAnalysisId);
    if (prefill.description) setDescription(prefill.description);
    if (prefill.location) {
      const matched = INDIAN_CITY_PRESETS.find(
        (p) => p.city.toLowerCase() === prefill.location?.city.toLowerCase()
      );
      if (matched) {
        setSelectedPresetId(matched.id);
        setCustomGpsLocation(prefill.location);
      } else {
        setCustomGpsLocation(prefill.location);
      }
    }
    setGovtHandoffReady(null);
    onClearPrefill();
  }, [prefill, onClearPrefill]);

  useEffect(() => {
    if (highlightedComplaintId) {
      setSelectedComplaintId(highlightedComplaintId);
    }
  }, [highlightedComplaintId]);

  const activeLocation: GeoLocation = useMemo(() => {
    if (customGpsLocation) return customGpsLocation;
    const preset =
      INDIAN_CITY_PRESETS.find((p) => p.id === selectedPresetId) ?? INDIAN_CITY_PRESETS[0];
    return presetToGeoLocation(preset);
  }, [customGpsLocation, selectedPresetId]);

  const liveOvercharge = useMemo(() => {
    const p = Number(printedMrp);
    const c = Number(chargedPrice);
    if (printedMrp && chargedPrice && Number.isFinite(p) && Number.isFinite(c) && c > p) {
      return Math.round((c - p) * 100) / 100;
    }
    return null;
  }, [printedMrp, chargedPrice]);

  const liveDossierPreview = useMemo(
    () =>
      buildGovtPortalDossier({
        productName,
        brandOrSeller,
        category,
        issueType,
        description,
        printedMrp,
        chargedPrice,
        location: activeLocation,
        linkedAnalysisId,
        reporterName,
        reporterContact,
        fssaiLicense,
      }),
    [
      productName,
      brandOrSeller,
      category,
      issueType,
      description,
      printedMrp,
      chargedPrice,
      activeLocation,
      linkedAnalysisId,
      reporterName,
      reporterContact,
      fssaiLicense,
    ]
  );

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.complaintId.toLowerCase().includes(q) ||
        c.productName.toLowerCase().includes(q) ||
        c.brandOrSeller.toLowerCase().includes(q) ||
        c.location.city.toLowerCase().includes(q) ||
        c.location.state.toLowerCase().includes(q)
      );
    });
  }, [complaints, searchQuery, statusFilter]);

  const selectedComplaint =
    complaints.find((c) => c.complaintId === selectedComplaintId) ??
    filteredComplaints[0] ??
    null;

  useEffect(() => {
    if (selectedComplaint) {
      setTriageStatus(selectedComplaint.status);
      setTriageOfficer(selectedComplaint.assignedOfficer ?? '');
      setTriageNote(selectedComplaint.resolutionNote ?? '');
      setTriageError(null);
    }
  }, [selectedComplaint]);

  async function handleDetectGps() {
    setSubmitError(null);
    setGpsStatusMessage(null);
    setIsDetectingGps(true);
    const res = await detectStandingLocation();
    if (res.ok && res.location) {
      setCustomGpsLocation(res.location);
      const match = INDIAN_CITY_PRESETS.find(
        (p) => p.city.toLowerCase() === res.location?.city.toLowerCase()
      );
      if (match) setSelectedPresetId(match.id);
    } else {
      setGpsStatusMessage(res.reason || 'Unable to acquire GPS; using selected city coordinates.');
    }
    setIsDetectingGps(false);
  }

  async function handlePrepareGovtPortalRedirect(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setGovtHandoffReady(null);

    if (!productName.trim() || !description.trim()) {
      setSubmitError(
        'Please provide the Product Name and Violation Details (or open any inspection report and click File Complaint to auto-fill).'
      );
      return;
    }

    setIsPreparingPortal(true);
    try {
      const dossier = liveDossierPreview;
      let copiedToClipboard = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(dossier.summaryText);
          copiedToClipboard = true;
        }
      } catch {
        copiedToClipboard = false;
      }

      await fetchApiJson('/api/complaints/govt-handoff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grievanceCode: dossier.grievanceCode,
          portalName: dossier.targetPortal.name,
          portalUrl: dossier.targetPortal.url,
          productName: productName.trim(),
          linkedAnalysisId,
          role,
        }),
      }).catch(() => undefined);

      setGovtHandoffReady({
        grievanceCode: dossier.grievanceCode,
        portalName: dossier.targetPortal.name,
        portalMinistry: dossier.targetPortal.ministry,
        portalUrl: dossier.targetPortal.url,
        summaryText: dossier.summaryText,
        copiedToClipboard,
      });
    } finally {
      setIsPreparingPortal(false);
    }
  }

  async function handleCopyDossierAgain() {
    if (!govtHandoffReady) return;
    try {
      await navigator.clipboard?.writeText(govtHandoffReady.summaryText);
      setGovtHandoffReady((prev) => (prev ? { ...prev, copiedToClipboard: true } : prev));
    } catch {
      // Clipboard blocked in current frame
    }
  }

  async function handleUpdateStatus(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedComplaint) return;
    setTriageError(null);
    setIsUpdatingStatus(true);
    try {
      const { res, data } = await fetchApiJson<{
        complaint?: ConsumerComplaint;
        error?: string;
      }>(`/api/complaints/${selectedComplaint.complaintId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          status: triageStatus,
          assignedOfficer: triageOfficer.trim() || undefined,
          resolutionNote: triageNote,
        }),
      });
      if (!res.ok || !data.complaint) {
        throw new Error(data.error || 'Failed to update complaint status.');
      }
      onComplaintUpdated(data.complaint);
    } catch (err) {
      setTriageError(err instanceof Error ? err.message : 'Unable to update complaint.');
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  const roleSpec = getRoleSpec(role);
  const canTriage = canRolePerform(role, 'triage_complaint');
  const isOfficerPortal = role === 'inspector' || role === 'maintainer';
  // Keep reference to onComplaintCreated for prop contract compatibility
  void onComplaintCreated;

  const triageCounts = useMemo(() => {
    return {
      submitted: complaints.filter((c) => c.status === 'submitted').length,
      underReview: complaints.filter((c) => c.status === 'under_review').length,
      escalated: complaints.filter((c) => c.status === 'escalated').length,
      resolved: complaints.filter((c) => c.status === 'resolved').length,
    };
  }, [complaints]);

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Page Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-rose-900 via-indigo-900 to-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-rose-700/40 shadow-sm">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {roleSpec.complaintsPageCopy.title}
          </h1>
          <p className="mt-1 text-sm text-rose-100">
            {isOfficerPortal
              ? 'Investigate citizen MRP overcharging & label grievances, assign Legal Metrology circle officers, and update statutory enforcement status.'
              : 'Pre-fill your grievance details from product reports and register directly on the official Government of India consumer / food safety portal in one click.'}
          </p>
        </div>
        <div className="text-sm font-mono tabular-nums text-white bg-white/10 border border-white/15 px-3.5 py-2 rounded-xl whitespace-nowrap shrink-0">
          {complaints.length} tracked ticket{complaints.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Main Split: Left (Officer Triage Queue OR Public Citizen Grievance Form) | Right Escalation & Triage Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {isOfficerPortal ? (
          <aside
            data-testid="officer-triage-summary-panel"
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
          >
            <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-indigo-50/70 dark:from-blue-950/45 dark:to-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                Enforcement Triage &amp; Officer Assignment
              </h2>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setStatusFilter('submitted')}
                  className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-left hover:border-blue-400 transition-colors"
                >
                  <div className="text-xs font-semibold text-blue-800 dark:text-blue-300">
                    New Submitted
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono text-blue-700 dark:text-blue-400">
                    {triageCounts.submitted}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('under_review')}
                  className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-left hover:border-amber-400 transition-colors"
                >
                  <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Under Review
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono text-amber-700 dark:text-amber-400">
                    {triageCounts.underReview}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('escalated')}
                  className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-left hover:border-rose-400 transition-colors"
                >
                  <div className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                    Escalated
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono text-red-700 dark:text-red-400">
                    {triageCounts.escalated}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('resolved')}
                  className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-left hover:border-emerald-400 transition-colors"
                >
                  <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    Resolved
                  </div>
                  <div className="mt-1 text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
                    {triageCounts.resolved}
                  </div>
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Priority Escalations Queue
                  </span>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Show All
                  </button>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {complaints
                    .filter((c) => c.status === 'escalated' || c.status === 'submitted')
                    .slice(0, 4)
                    .map((c) => (
                      <button
                        key={c.complaintId}
                        type="button"
                        onClick={() => setSelectedComplaintId(c.complaintId)}
                        className="w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {c.productName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {c.complaintId} · {c.location.city}, {c.location.state}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-bold text-rose-700 dark:text-rose-400 shrink-0">
                          {STATUS_LABELS[c.status].label}
                        </span>
                      </button>
                    ))}
                  {complaints.filter((c) => c.status === 'escalated' || c.status === 'submitted')
                    .length === 0 && (
                    <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                      No pending escalated or unreviewed tickets.
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div className="font-bold text-slate-900 dark:text-white">
                  Inspector Workflow
                </div>
                <p className="leading-relaxed">
                  Select any ticket on the right to inspect MRP/FSSAI proof photos, assign a Legal Metrology circle officer, or transition ticket status to <strong>Under Review</strong>, <strong>Escalated</strong>, or <strong>Resolved</strong>.
                </p>
              </div>
            </div>
          </aside>
        ) : (
          /* Left: Pre-Filled Govt Portal Grievance Box (Public Consumer Portal only) */
          <form
            onSubmit={handlePrepareGovtPortalRedirect}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
          >
          <div className="px-6 py-4 bg-gradient-to-r from-rose-50 to-amber-50/70 dark:from-rose-950/45 dark:to-slate-900 border-b border-rose-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Landmark className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0" />
              <h2 dir="auto" className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                {t('govtComplaintCardTitle')}
              </h2>
            </div>
            {linkedAnalysisId && (
              <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                {linkedAnalysisId}
              </span>
            )}
          </div>

          <div className="p-6 space-y-5">
            {/* Official Destination Banner */}
            <div className="p-3.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs space-y-1">
              <div className="font-extrabold text-indigo-950 dark:text-indigo-100">
                Target Official Portal: {liveDossierPreview.targetPortal.name}
              </div>
              <div className="text-indigo-800 dark:text-indigo-300">
                {liveDossierPreview.targetPortal.ministry} · Helpline:{' '}
                <span className="font-mono font-bold">{liveDossierPreview.targetPortal.helpline}</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="cmp-product"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2"
              >
                Product Name
              </label>
              <input
                id="cmp-product"
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g., Classic Salted Potato Chips (120g)"
                className="w-full px-3.5 py-2.5 text-base font-bold bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="cmp-seller"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2"
              >
                Brand, Manufacturer or Retailer
              </label>
              <input
                id="cmp-seller"
                type="text"
                value={brandOrSeller}
                onChange={(e) => setBrandOrSeller(e.target.value)}
                placeholder="e.g., ABC Foods Pvt. Ltd. / Retail Mart"
                className="w-full px-3.5 py-2.5 text-base bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div>
                <label
                  htmlFor="cmp-category"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2"
                >
                  Category
                </label>
                <select
                  id="cmp-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                >
                  {(Object.entries(CATEGORY_LABELS) as Array<[ProductCategory, string]>).map(
                    ([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="cmp-issue"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2"
                >
                  Issue Type
                </label>
                <select
                  id="cmp-issue"
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value as ComplaintIssueType)}
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                >
                  {(Object.entries(ISSUE_TYPE_LABELS) as Array<[ComplaintIssueType, string]>).map(
                    ([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="cmp-mrp"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Printed MRP (₹)
                </label>
                <input
                  id="cmp-mrp"
                  type="number"
                  step="0.01"
                  min="0"
                  value={printedMrp}
                  onChange={(e) => setPrintedMrp(e.target.value)}
                  placeholder="40.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div>
                <label
                  htmlFor="cmp-charged"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Charged (₹)
                </label>
                <input
                  id="cmp-charged"
                  type="number"
                  step="0.01"
                  min="0"
                  value={chargedPrice}
                  onChange={(e) => setChargedPrice(e.target.value)}
                  placeholder="55.00"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label
                  htmlFor="cmp-fssai"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  FSSAI No.
                </label>
                <input
                  id="cmp-fssai"
                  type="text"
                  value={fssaiLicense}
                  onChange={(e) => setFssaiLicense(e.target.value)}
                  placeholder="14-digit"
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>
            </div>

            {liveOvercharge !== null && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-sm text-red-900 dark:text-red-200 flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
                <span>
                  Overcharge:{' '}
                  <strong className="font-mono tabular-nums">₹{liveOvercharge.toFixed(2)}</strong> above MRP
                </span>
              </div>
            )}

            {/* Live Standing GPS Geo-Tag */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <label
                  htmlFor="cmp-city"
                  dir="auto"
                  className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  {t('standingGpsHeading')}
                </label>
                <button
                  type="button"
                  onClick={() => void handleDetectGps()}
                  disabled={isDetectingGps}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  <Compass className="w-4 h-4" />
                  <span>{isDetectingGps ? 'Fetching GPS...' : 'Refresh Standing GPS'}</span>
                </button>
              </div>
              <select
                id="cmp-city"
                value={selectedPresetId}
                onChange={(e) => {
                  setSelectedPresetId(e.target.value);
                  setCustomGpsLocation(null);
                  setGpsStatusMessage(null);
                }}
                className="w-full px-3.5 py-2.5 text-base bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
              >
                {INDIAN_CITY_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.city}, {p.state}
                  </option>
                ))}
              </select>
              {customGpsLocation ? (
                <div
                  data-testid="standing-gps-status"
                  className="mt-2 p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200"
                >
                  <div className="font-bold">
                    Live Standing GPS:{' '}
                    {customGpsLocation.locality ? `${customGpsLocation.locality}, ` : ''}
                    {customGpsLocation.city}, {customGpsLocation.state}
                  </div>
                  <div className="font-mono tabular-nums mt-0.5">
                    {customGpsLocation.lat.toFixed(4)}°N, {customGpsLocation.lng.toFixed(4)}°E
                  </div>
                </div>
              ) : gpsStatusMessage ? (
                <p
                  data-testid="standing-gps-status"
                  className="mt-1.5 text-xs text-slate-600 dark:text-slate-400"
                >
                  {gpsStatusMessage}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="cmp-description"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2"
              >
                Violation &amp; Grievance Summary
              </label>
              <textarea
                id="cmp-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Extracted automatically from inspection report, or type violation details..."
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="cmp-reporter"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Your Name (Optional)
                </label>
                <input
                  id="cmp-reporter"
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Name"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>
              <div>
                <label
                  htmlFor="cmp-contact"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Phone / Email (Optional)
                </label>
                <input
                  id="cmp-contact"
                  type="text"
                  value={reporterContact}
                  onChange={(e) => setReporterContact(e.target.value)}
                  placeholder="Contact"
                  className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                />
              </div>
            </div>

            {/* Optional Supporting Photo for Government Attachment */}
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > MAX_IMAGE_SIZE_BYTES) {
                    setSubmitError('Evidence image exceeds 10 MB limit.');
                    return;
                  }
                  setEvidenceFile(file);
                  setSubmitError(null);
                }}
              />
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    <FileImage className="w-4 h-4" />
                    <span>{evidenceFile ? 'Change Photo' : 'Attach Proof Photo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowWebcam((v) => !v)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{showWebcam ? 'Hide Camera' : 'Live Camera'}</span>
                  </button>
                </div>
                {evidenceFile && (
                  <span className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[180px]">
                    {evidenceFile.name}
                  </span>
                )}
              </div>
              {showWebcam && (
                <WebcamCapturePanel
                  maxRemaining={1}
                  showSideSelector={false}
                  captureButtonLabel="Capture Photo"
                  onCapture={(file) => {
                    setEvidenceFile(file);
                    setShowWebcam(false);
                    setSubmitError(null);
                  }}
                  onClose={() => setShowWebcam(false)}
                />
              )}
            </div>

            {submitError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 flex items-start gap-2.5 text-sm text-red-900 dark:text-red-200"
              >
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* 1-Click Prepare & Redirect Confirmation + Direct Official Portal Link */}
            {govtHandoffReady && (
              <div
                role="status"
                data-testid="govt-handoff-ready"
                className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border-2 border-emerald-300 dark:border-emerald-800 space-y-3"
              >
                <div className="flex items-start gap-2.5 text-sm text-emerald-950 dark:text-emerald-100">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-extrabold">
                      Pre-Filled Dossier Ready ({govtHandoffReady.grievanceCode})
                    </div>
                    <div className="text-xs opacity-90 mt-0.5">
                      {govtHandoffReady.copiedToClipboard
                        ? 'Copied to clipboard! Paste directly into the grievance description box on the official government website.'
                        : 'Summary generated below. Copy and paste directly on the official government website.'}
                    </div>
                  </div>
                </div>

                <pre className="text-[11px] font-mono bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 border border-emerald-200 dark:border-emerald-900 rounded-lg p-3 whitespace-pre-wrap max-h-44 overflow-y-auto">
                  {govtHandoffReady.summaryText}
                </pre>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={govtHandoffReady.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="govt-portal-link"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-600 hover:to-teal-600 rounded-xl shadow-xs transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open Official {govtHandoffReady.portalName.split('(')[0].trim()}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyDossierAgain()}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 rounded-xl hover:bg-emerald-100/60"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isPreparingPortal}
              data-testid="govt-portal-redirect-btn"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-base font-bold text-white bg-gradient-to-r from-rose-700 via-red-700 to-indigo-700 hover:from-rose-600 hover:to-indigo-600 rounded-xl transition-colors disabled:opacity-60 shadow-sm"
            >
              {isPreparingPortal ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Preparing Govt Grievance Dossier...</span>
                </>
              ) : (
                <>
                  <Landmark className="w-5 h-5" />
                  <span dir="auto">{t('oneClickGovtRedirectBtn')}</span>
                </>
              )}
            </button>
          </div>
        </form>
        )}

        {/* Right: Tracked Enforcement Cases & Escalations */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-indigo-500 dark:text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  aria-label="Search complaint tickets"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ticket ID, product, or city..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-indigo-50/80 dark:bg-slate-800 border border-indigo-100 dark:border-slate-700 rounded-xl max-w-full">
                {(
                  [
                    ['all', 'All'],
                    ['submitted', 'Submitted'],
                    ['under_review', 'Under Review'],
                    ['escalated', 'Escalated'],
                    ['resolved', 'Resolved'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === key
                        ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredComplaints.length === 0 ? (
              <div className="py-12 text-center text-base text-slate-500 dark:text-slate-400">
                No complaints match your filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                {filteredComplaints.map((c) => {
                  const isSelected = selectedComplaint?.complaintId === c.complaintId;
                  const st = STATUS_LABELS[c.status];
                  return (
                    <button
                      key={c.complaintId}
                      type="button"
                      onClick={() => setSelectedComplaintId(c.complaintId)}
                      className={`w-full text-left py-4 px-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-indigo-50/60 dark:bg-indigo-950/30'
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-sm font-semibold text-indigo-700 dark:text-indigo-400 shrink-0">
                            {c.complaintId}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700 shrink-0">
                            ·
                          </span>
                          <span className="text-base font-extrabold text-slate-900 dark:text-slate-100 truncate">
                            {c.productName}
                          </span>
                        </div>
                        <div className="text-sm text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-2">
                          <span>{c.brandOrSeller}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>
                              {c.location.city}, {c.location.state}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-sm shrink-0">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            c.severity === 'critical'
                              ? 'text-red-700 dark:text-red-400'
                              : c.severity === 'high'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {c.severity.toUpperCase()}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                          ·
                        </span>
                        <span className={`font-semibold text-sm ${st.textClass}`}>{st.label}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {selectedComplaint && (
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-mono text-slate-500 dark:text-slate-400">
                    {selectedComplaint.complaintId} ·{' '}
                    {new Date(selectedComplaint.createdAt).toLocaleString()}
                  </div>
                  <h3 className="mt-1 text-xl font-extrabold text-slate-900 dark:text-slate-100">
                    {selectedComplaint.productName}
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                    {selectedComplaint.brandOrSeller} · {selectedComplaint.location.city},{' '}
                    {selectedComplaint.location.state}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <div className={`font-semibold ${STATUS_LABELS[selectedComplaint.status].textClass}`}>
                    {STATUS_LABELS[selectedComplaint.status].label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedComplaint.assignedOfficer}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-slate-200 dark:border-slate-800 text-sm">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-xs">Issue Type</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {ISSUE_TYPE_LABELS[selectedComplaint.issueType]}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-xs">Printed MRP</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {selectedComplaint.printedMrp !== null
                      ? `₹${selectedComplaint.printedMrp.toFixed(2)}`
                      : 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-xs">Charged Price</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {selectedComplaint.chargedPrice !== null
                      ? `₹${selectedComplaint.chargedPrice.toFixed(2)}`
                      : 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-xs">Reporter</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {selectedComplaint.reporterName}
                  </span>
                </div>
              </div>

              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {selectedComplaint.description}
              </p>

              {selectedComplaint.evidenceDataUrl && (
                <div>
                  <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-2">
                    Evidence Photo
                  </span>
                  <img
                    src={selectedComplaint.evidenceDataUrl}
                    alt={`Evidence for ${selectedComplaint.complaintId}`}
                    className="max-h-64 rounded-xl border border-slate-200 dark:border-slate-700 object-contain bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              )}

              {selectedComplaint.resolutionNote && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Action Note:{' '}
                  </span>
                  {selectedComplaint.resolutionNote}
                </div>
              )}

              {canTriage ? (
                <form
                  onSubmit={handleUpdateStatus}
                  className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Update Enforcement Status
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="triage-status"
                        className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                      >
                        Ticket Status
                      </label>
                      <select
                        id="triage-status"
                        value={triageStatus}
                        onChange={(e) => setTriageStatus(e.target.value as ComplaintStatus)}
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-xl"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="under_review">Under Review</option>
                        <option value="escalated">Escalated</option>
                        <option value="resolved">Resolved</option>
                        <option value="dismissed">Dismissed</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="triage-officer"
                        className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                      >
                        Assigned Inspector / Circle Desk
                      </label>
                      <input
                        id="triage-officer"
                        type="text"
                        value={triageOfficer}
                        onChange={(e) => setTriageOfficer(e.target.value)}
                        placeholder="e.g., Inspector R. Sharma (West Circle)"
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-xl"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="triage-note"
                        className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                      >
                        Resolution or Inspection Note
                      </label>
                      <input
                        id="triage-note"
                        type="text"
                        value={triageNote}
                        onChange={(e) => setTriageNote(e.target.value)}
                        placeholder="Enter action or resolution note..."
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-xl"
                      />
                    </div>
                  </div>

                  {triageError && (
                    <p className="text-sm text-red-700 dark:text-red-400">{triageError}</p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isUpdatingStatus}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 rounded-xl transition-colors disabled:opacity-60"
                    >
                      {isUpdatingStatus ? 'Saving...' : 'Save Status'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <div className="p-4 rounded-xl bg-violet-50/70 dark:bg-violet-950/35 border border-violet-200 dark:border-violet-900/60 space-y-1.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-violet-950 dark:text-violet-200">
                        Officer Investigation Status (Read-Only)
                      </span>
                      <span className={`font-semibold ${STATUS_LABELS[selectedComplaint.status].textClass}`}>
                        {STATUS_LABELS[selectedComplaint.status].label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      Assigned Desk: <span className="font-medium">{selectedComplaint.assignedOfficer}</span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {selectedComplaint.resolutionNote
                        ? selectedComplaint.resolutionNote
                        : 'Pending verification and triage by a Legal Metrology Inspector or Administrator.'}
                    </p>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
