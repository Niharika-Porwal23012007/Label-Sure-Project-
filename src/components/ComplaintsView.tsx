import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Compass,
  FileImage,
  Loader2,
  MapPin,
  Search,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  findNearestIndianCity,
  INDIAN_CITY_PRESETS,
  presetToGeoLocation,
} from '../shared/geoPresets';
import { ISSUE_TYPE_LABELS } from '../shared/monitoringEngine';
import { CATEGORY_LABELS } from '../shared/rules';
import type {
  ComplaintIssueType,
  ComplaintStatus,
  ConsumerComplaint,
  GeoLocation,
  ProductCategory,
  UserRole,
} from '../shared/types';
import { MAX_IMAGE_SIZE_BYTES } from '../shared/validation';
import { fetchApiJson } from '../utils/api';
import { WebcamCapturePanel } from './WebcamCapturePanel';

export interface ComplaintPrefill {
  productName?: string;
  category?: ProductCategory;
  location?: GeoLocation;
  linkedAnalysisId?: string;
  description?: string;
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
  submitted: { label: 'Submitted', textClass: 'text-blue-800' },
  under_review: { label: 'Under Review', textClass: 'text-amber-800' },
  escalated: { label: 'Escalated', textClass: 'text-red-700' },
  resolved: { label: 'Resolved', textClass: 'text-emerald-700' },
  dismissed: { label: 'Dismissed', textClass: 'text-slate-500' },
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [productName, setProductName] = useState('');
  const [brandOrSeller, setBrandOrSeller] = useState('');
  const [category, setCategory] = useState<ProductCategory>('packaged_food');
  const [issueType, setIssueType] = useState<ComplaintIssueType>('overcharging_mrp');
  const [printedMrp, setPrintedMrp] = useState('');
  const [chargedPrice, setChargedPrice] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(INDIAN_CITY_PRESETS[0].id);
  const [customGpsLocation, setCustomGpsLocation] = useState<GeoLocation | null>(null);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [description, setDescription] = useState('');
  const [linkedAnalysisId, setLinkedAnalysisId] = useState<string | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [showWebcam, setShowWebcam] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccessId, setSubmitSuccessId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Triage / Tracker state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [selectedComplaintId, setSelectedComplaintId] = useState<string | null>(
    highlightedComplaintId ?? complaints[0]?.complaintId ?? null
  );
  const [triageStatus, setTriageStatus] = useState<ComplaintStatus>('under_review');
  const [triageNote, setTriageNote] = useState('');
  const [triageError, setTriageError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.productName) setProductName(prefill.productName);
    if (prefill.category) setCategory(prefill.category);
    if (prefill.linkedAnalysisId) setLinkedAnalysisId(prefill.linkedAnalysisId);
    if (prefill.description) setDescription(prefill.description);
    if (prefill.location) {
      const matched = INDIAN_CITY_PRESETS.find(
        (p) => p.city.toLowerCase() === prefill.location?.city.toLowerCase()
      );
      if (matched) {
        setSelectedPresetId(matched.id);
        setCustomGpsLocation(null);
      } else {
        setCustomGpsLocation(prefill.location);
      }
    }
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
      setTriageNote(selectedComplaint.resolutionNote ?? '');
      setTriageError(null);
    }
  }, [selectedComplaint]);

  function handleDetectGps() {
    setSubmitError(null);
    if (!navigator.geolocation) {
      setSubmitError('Geolocation is not supported in this browser. Please select a city below.');
      return;
    }
    setIsDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nearest = findNearestIndianCity(pos.coords.latitude, pos.coords.longitude);
        setSelectedPresetId(nearest.id);
        setCustomGpsLocation({
          city: nearest.city,
          state: nearest.state,
          district: nearest.district,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          source: 'gps',
        });
        setIsDetectingGps(false);
      },
      () => {
        setSubmitError('Unable to read GPS coordinates; using selected city coordinates instead.');
        setIsDetectingGps(false);
      },
      { timeout: 6000 }
    );
  }

  async function handleSubmitComplaint(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccessId(null);

    if (!productName.trim() || !brandOrSeller.trim() || !description.trim()) {
      setSubmitError('Please provide product name, retailer/brand, and a brief issue summary.');
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('productName', productName.trim());
      formData.append('brandOrSeller', brandOrSeller.trim());
      formData.append('category', category);
      formData.append('issueType', issueType);
      formData.append('description', description.trim());
      formData.append('location', JSON.stringify(activeLocation));
      if (printedMrp.trim()) formData.append('printedMrp', printedMrp.trim());
      if (chargedPrice.trim()) formData.append('chargedPrice', chargedPrice.trim());
      if (reporterName.trim()) formData.append('reporterName', reporterName.trim());
      if (reporterContact.trim()) formData.append('reporterContact', reporterContact.trim());
      if (linkedAnalysisId) formData.append('linkedAnalysisId', linkedAnalysisId);
      if (evidenceFile) formData.append('evidence', evidenceFile, evidenceFile.name);

      const { res, data } = await fetchApiJson<{
        complaint?: ConsumerComplaint;
        error?: string;
      }>('/api/complaints', {
        method: 'POST',
        body: formData,
      });
      if (!res.ok || !data.complaint) {
        throw new Error(data.error || 'Failed to register consumer complaint.');
      }

      onComplaintCreated(data.complaint);
      setSubmitSuccessId(data.complaint.complaintId);
      setSelectedComplaintId(data.complaint.complaintId);
      setProductName('');
      setBrandOrSeller('');
      setPrintedMrp('');
      setChargedPrice('');
      setDescription('');
      setEvidenceFile(null);
      setLinkedAnalysisId(null);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit complaint.');
    } finally {
      setIsSubmitting(false);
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

  const canTriage = role === 'inspector' || role === 'maintainer';

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Consumer Complaints
        </h1>
        <div className="text-sm font-mono tabular-nums text-slate-500 whitespace-nowrap">
          {complaints.length} ticket{complaints.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Main Split: Left Filing Form | Right Ticket Tracker & Triage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Consumer Filing Form */}
        <form
          onSubmit={handleSubmitComplaint}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">
              File a Complaint
            </h2>
            {linkedAnalysisId && (
              <span className="font-mono text-xs text-blue-800">
                Linked: {linkedAnalysisId}
              </span>
            )}
          </div>

          <div>
            <label htmlFor="cmp-product" className="block text-sm font-medium text-slate-800 mb-2">
              Product Name
            </label>
            <input
              id="cmp-product"
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g., Classic Salted Potato Chips (120g)"
              className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          <div>
            <label htmlFor="cmp-seller" className="block text-sm font-medium text-slate-800 mb-2">
              Brand or Seller
            </label>
            <input
              id="cmp-seller"
              type="text"
              value={brandOrSeller}
              onChange={(e) => setBrandOrSeller(e.target.value)}
              placeholder="e.g., Metro Mart, Vijay Nagar"
              className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label htmlFor="cmp-category" className="block text-sm font-medium text-slate-800 mb-2">
                Category
              </label>
              <select
                id="cmp-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg"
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
              <label htmlFor="cmp-issue" className="block text-sm font-medium text-slate-800 mb-2">
                Issue Type
              </label>
              <select
                id="cmp-issue"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as ComplaintIssueType)}
                className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg"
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="cmp-mrp" className="block text-sm font-medium text-slate-800 mb-2">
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
                className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="cmp-charged" className="block text-sm font-medium text-slate-800 mb-2">
                Charged Price (₹)
              </label>
              <input
                id="cmp-charged"
                type="number"
                step="0.01"
                min="0"
                value={chargedPrice}
                onChange={(e) => setChargedPrice(e.target.value)}
                placeholder="55.00"
                className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {liveOvercharge !== null && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
              <span>
                Overcharge: <strong className="font-mono tabular-nums">₹{liveOvercharge.toFixed(2)}</strong> above MRP
              </span>
            </div>
          )}

          {/* Geo-Tag Location */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="cmp-city" className="text-sm font-medium text-slate-800">
                Location
              </label>
              <button
                type="button"
                onClick={handleDetectGps}
                disabled={isDetectingGps}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-800 hover:underline whitespace-nowrap shrink-0"
              >
                <Compass className="w-4 h-4" />
                <span>{isDetectingGps ? 'Detecting...' : 'Detect GPS'}</span>
              </button>
            </div>
            <select
              id="cmp-city"
              value={selectedPresetId}
              onChange={(e) => {
                setSelectedPresetId(e.target.value);
                setCustomGpsLocation(null);
              }}
              className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg"
            >
              {INDIAN_CITY_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.city}, {p.state}
                </option>
              ))}
            </select>
            {customGpsLocation && (
              <p className="mt-1.5 text-sm font-mono tabular-nums text-emerald-700">
                GPS: {customGpsLocation.lat.toFixed(4)}°N, {customGpsLocation.lng.toFixed(4)}°E
              </p>
            )}
          </div>

          <div>
            <label htmlFor="cmp-description" className="block text-sm font-medium text-slate-800 mb-2">
              Details
            </label>
            <textarea
              id="cmp-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the violation..."
              className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cmp-reporter" className="block text-sm font-medium text-slate-800 mb-2">
                Your Name (Optional)
              </label>
              <input
                id="cmp-reporter"
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Name"
                className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label htmlFor="cmp-contact" className="block text-sm font-medium text-slate-800 mb-2">
                Phone / Email (Optional)
              </label>
              <input
                id="cmp-contact"
                type="text"
                value={reporterContact}
                onChange={(e) => setReporterContact(e.target.value)}
                placeholder="Contact"
                className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Optional Evidence Photo */}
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
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <FileImage className="w-4 h-4" />
                  <span>{evidenceFile ? 'Change Photo' : 'Attach Photo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowWebcam((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Camera className="w-4 h-4" />
                  <span>{showWebcam ? 'Hide Camera' : 'Live Camera'}</span>
                </button>
              </div>
              {evidenceFile && (
                <span className="text-sm text-slate-600 truncate max-w-[200px]">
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
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-900"
            >
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {submitSuccessId && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-sm text-emerald-900"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Ticket <strong className="font-mono">{submitSuccessId}</strong> submitted.
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-base font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Submitting...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>Submit Complaint</span>
              </>
            )}
          </button>
        </form>

        {/* Ticket Tracker + Inspector Triage */}
        <div className="lg:col-span-7 space-y-6">
          {/* Search & Status Filter */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  aria-label="Search complaint tickets"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ticket ID, product, or city..."
                  className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-blue-700"
                />
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
                {(
                  [
                    ['all', 'All'],
                    ['submitted', 'Submitted'],
                    ['under_review', 'Reviewing'],
                    ['escalated', 'Escalated'],
                    ['resolved', 'Resolved'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStatusFilter(key)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      statusFilter === key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredComplaints.length === 0 ? (
              <div className="py-12 text-center text-base text-slate-500">
                No complaints match your filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border-t border-slate-200">
                {filteredComplaints.map((c) => {
                  const isSelected = selectedComplaint?.complaintId === c.complaintId;
                  const st = STATUS_LABELS[c.status];
                  return (
                    <button
                      key={c.complaintId}
                      type="button"
                      onClick={() => setSelectedComplaintId(c.complaintId)}
                      className={`w-full text-left py-4 px-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-sm font-semibold text-slate-700 shrink-0">
                            {c.complaintId}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 shrink-0">·</span>
                          <span className="text-base font-semibold text-slate-900 truncate">
                            {c.productName}
                          </span>
                        </div>
                        <div className="text-sm text-slate-600 flex flex-wrap items-center gap-2">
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
                              ? 'text-red-700'
                              : c.severity === 'high'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {c.severity.toUpperCase()}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className={`font-semibold text-sm ${st.textClass}`}>
                          {st.label}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Complaint Details & Triage Panel */}
          {selectedComplaint && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-mono text-slate-500">
                    {selectedComplaint.complaintId} · {new Date(selectedComplaint.createdAt).toLocaleString()}
                  </div>
                  <h3 className="mt-1 text-xl font-bold text-slate-900">
                    {selectedComplaint.productName}
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {selectedComplaint.brandOrSeller} · {selectedComplaint.location.city}, {selectedComplaint.location.state}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <div className={`font-semibold ${STATUS_LABELS[selectedComplaint.status].textClass}`}>
                    {STATUS_LABELS[selectedComplaint.status].label}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {selectedComplaint.assignedOfficer}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-slate-200 text-sm">
                <div>
                  <span className="text-slate-500 block text-xs">Issue Type</span>
                  <span className="font-medium text-slate-900">
                    {ISSUE_TYPE_LABELS[selectedComplaint.issueType]}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs">Printed MRP</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {selectedComplaint.printedMrp !== null
                      ? `₹${selectedComplaint.printedMrp.toFixed(2)}`
                      : 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs">Charged Price</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {selectedComplaint.chargedPrice !== null
                      ? `₹${selectedComplaint.chargedPrice.toFixed(2)}`
                      : 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-xs">Reporter</span>
                  <span className="font-medium text-slate-900">
                    {selectedComplaint.reporterName}
                  </span>
                </div>
              </div>

              <p className="text-sm text-slate-800 leading-relaxed">
                {selectedComplaint.description}
              </p>

              {selectedComplaint.evidenceDataUrl && (
                <div>
                  <span className="block text-xs font-semibold text-slate-600 mb-2">
                    Evidence Photo
                  </span>
                  <img
                    src={selectedComplaint.evidenceDataUrl}
                    alt={`Evidence for ${selectedComplaint.complaintId}`}
                    className="max-h-64 rounded-lg border border-slate-200 object-contain bg-slate-50"
                  />
                </div>
              )}

              {selectedComplaint.resolutionNote && (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800">
                  <span className="font-semibold text-slate-900">Action Note: </span>
                  {selectedComplaint.resolutionNote}
                </div>
              )}

              {/* Inspector / Maintainer Triage Controls */}
              <form onSubmit={handleUpdateStatus} className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Update Status
                  </h4>
                  {!canTriage && (
                    <span className="text-xs text-slate-500">
                      Inspector or Admin role required.
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="triage-status" className="sr-only">
                      Ticket Status
                    </label>
                    <select
                      id="triage-status"
                      disabled={!canTriage}
                      value={triageStatus}
                      onChange={(e) => setTriageStatus(e.target.value as ComplaintStatus)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                    >
                      <option value="submitted">Submitted</option>
                      <option value="under_review">Under Review</option>
                      <option value="escalated">Escalated</option>
                      <option value="resolved">Resolved</option>
                      <option value="dismissed">Dismissed</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="triage-note" className="sr-only">
                      Resolution or Inspection Note
                    </label>
                    <input
                      id="triage-note"
                      type="text"
                      disabled={!canTriage}
                      value={triageNote}
                      onChange={(e) => setTriageNote(e.target.value)}
                      placeholder="Enter action or resolution note..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                    />
                  </div>
                </div>

                {triageError && (
                  <p className="text-sm text-red-700">{triageError}</p>
                )}

                {canTriage && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isUpdatingStatus}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
                    >
                      {isUpdatingStatus ? 'Saving...' : 'Save Status'}
                    </button>
                  </div>
                )}
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
