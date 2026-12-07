export type UserRole = 'inspector' | 'manufacturer' | 'maintainer' | 'public';

export type ProductCategory =
  | 'packaged_food'
  | 'beverages'
  | 'cosmetics'
  | 'household_goods'
  | 'pharma_otc'
  | 'imported_goods';

export type PackageOrigin = 'domestic' | 'imported';

export type PackageSideLabel = 'front' | 'back' | 'side_pricing' | 'bottom_batch';

export type ComplianceStatus = 'PASS' | 'FAIL' | 'WARNING' | 'UNVERIFIED';

export type OverallReportStatus = 'PASS' | 'FAIL' | 'WARNING' | 'UNVERIFIED';

// Normalized [ymin, xmin, ymax, xmax] on 0..1000 scale
export type BoundingBox = [number, number, number, number];

export type DeclarationFieldKey =
  | 'product_name'
  | 'net_quantity'
  | 'mrp'
  | 'unit_sale_price'
  | 'date_mfd'
  | 'date_expiry'
  | 'batch_number'
  | 'manufacturer_details'
  | 'importer_details'
  | 'country_of_origin'
  | 'consumer_care'
  | 'fssai_license'
  | 'ingredients'
  | 'veg_nonveg_mark'
  | 'nutrition_facts';

export type ExtractionStatus = 'present' | 'missing' | 'ambiguous' | 'low_confidence';

export interface ExtractedField {
  fieldId: string;
  fieldKey: DeclarationFieldKey;
  label: string;
  rawValue: string | null;
  normalizedValue: string | null;
  language: string;
  confidence: number;
  extractionStatus: ExtractionStatus;
  sourceImageId: string | null;
  sourceSide: PackageSideLabel | null;
  boundingBox: BoundingBox | null;
  notes: string | null;
}

export type RuleEvaluationType =
  | 'required_presence'
  | 'mrp_inclusive_tax'
  | 'net_qty_si_unit'
  | 'date_validity_and_order'
  | 'unit_sale_price_rule'
  | 'consumer_care_contact'
  | 'fssai_format_and_placement'
  | 'country_of_origin_imported'
  | 'ingredients_placement';

export type RuleSeverity = 'critical' | 'major' | 'advisory';

export type StatutoryFramework = 'LMPC_2011' | 'FSSAI_FSSL_2020';

export interface RuleDefinition {
  ruleId: string;
  versionId: string;
  title: string;
  legalReference: string;
  statutoryFramework?: StatutoryFramework;
  categoryApplicability: ProductCategory[] | 'all';
  originApplicability: 'all' | 'domestic' | 'imported';
  requiredField: DeclarationFieldKey;
  evaluationType: RuleEvaluationType;
  confidenceThreshold: number;
  severity: RuleSeverity;
  expectationSummary: string;
  correctiveSuggestion: string;
  status: 'active' | 'draft' | 'archived';
  effectiveDate: string;
}

export interface RuleSetVersion {
  versionId: string;
  name: string;
  status: 'active' | 'draft' | 'archived';
  publishedAt: string | null;
  publishedBy: string | null;
  sourceCitation: string;
  rules: RuleDefinition[];
}

export interface HumanReviewRecord {
  reviewedBy: string;
  reviewedAt: string;
  decision: ComplianceStatus;
  note: string;
}

export interface RuleEvaluationResult {
  resultId: string;
  ruleId: string;
  title: string;
  legalReference: string;
  statutoryFramework?: StatutoryFramework;
  severity: RuleSeverity;
  status: ComplianceStatus;
  expected: string;
  detected: string;
  confidence: number | null;
  rationale: string;
  correctiveSuggestion: string | null;
  evidenceImageId: string | null;
  evidenceSide: PackageSideLabel | null;
  boundingBox: BoundingBox | null;
  needsHumanReview: boolean;
  humanReview: HumanReviewRecord | null;
}

export interface QrComparisonItem {
  field: string;
  printedValue: string | null;
  digitalValue: string | null;
  matchStatus: 'MATCH' | 'DISCREPANCY' | 'UNAVAILABLE';
  note: string;
}

export interface QrCrossVerificationResult {
  available: boolean;
  source: 'qr_decoded' | 'ocr_detected' | 'manual_input' | 'none';
  rawPayload: string | null;
  parsedDigitalData: Record<string, string> | null;
  comparisons: QrComparisonItem[];
}

export interface NutritionProfile {
  available: boolean;
  healthScore: number; // 0 to 100
  nutriGrade: 'A' | 'B' | 'C' | 'D' | 'E';
  caloriesKcal: number | null;
  sugarG: number | null;
  saturatedFatG: number | null;
  sodiumMg: number | null;
  proteinG: number | null;
  fiberG: number | null;
  novaGroup: 1 | 2 | 3 | 4 | null;
  source: 'ocr_panel' | 'openfoodfacts_catalog' | 'ingredient_estimate';
  alerts: string[];
}

export interface FssaiLicenseCheck {
  applicable?: boolean;
  licenseNumber: string | null;
  digitCount: number;
  isValidFormat: boolean;
  isOriginalPattern: boolean;
  licenseTier:
    | 'Central License'
    | 'State License'
    | 'Basic Registration'
    | 'Invalid / Unverified'
    | 'Not Applicable (Non-Food)';
  stateCode: string | null;
  authorityNote: string;
  placementStatus: 'DEDICATED_FIELD' | 'MISPLACED_IN_INGREDIENTS' | 'MISSING';
}

export interface TextLegibilityCheck {
  estimatedFontHeightMm: number;
  requiredMinFontMm: number;
  pdpSlabLabel?: string;
  passesLmpcRule8: boolean;
  boldProductTitleDetected: boolean;
  note: string;
}

export interface CompanyStandardComparison {
  attribute: string;
  scannedValue: string;
  companyStandardValue: string;
  status: 'MATCH' | 'MISMATCH' | 'MISSING';
}

export interface CompanyStandardMatch {
  matched: boolean;
  overallMatchStatus: 'MATCH' | 'PARTIAL_MISMATCH' | 'UNVERIFIED';
  catalogCode: string | null;
  catalogProductName: string | null;
  catalogBrand: string | null;
  confidencePct: number;
  summary: string;
  comparisons: CompanyStandardComparison[];
}

export interface PublicNotice {
  noticeId: string;
  severity: 'critical' | 'warning' | 'info';
  category: 'compliance' | 'nutrition' | 'authenticity' | 'legibility';
  title: string;
  detail: string;
}

export interface ImageAsset {
  imageId: string;
  side: PackageSideLabel;
  filename: string;
  mediaType: string;
  sizeBytes: number;
  dataUrl: string;
  rawOcrText: string;
  detectedLanguages: string[];
  overallImageConfidence: number;
  qrPayloadDecoded: string | null;
}

export interface GeoLocation {
  city: string;
  state: string;
  district?: string;
  locality?: string;
  lat: number;
  lng: number;
  source: 'gps' | 'city_preset' | 'manual';
}

export interface ProductContext {
  productNameHint: string;
  category: ProductCategory;
  origin: PackageOrigin;
  isWholesale: boolean;
  digitalQrInput?: string;
  location?: GeoLocation;
}

export interface SummaryCounts {
  pass: number;
  fail: number;
  warning: number;
  unverified: number;
  total: number;
}

export type EnforcementActionType =
  | 'show_cause_notice'
  | 'seizure_memo'
  | 'compounding_order';

export interface EnforcementActionRecord {
  actionId: string;
  actionType: EnforcementActionType;
  issuedAt: string;
  officerId: string;
  officerName: string;
  jurisdiction: string;
  retailerName: string;
  retailerGstin: string;
  premisesAddress: string;
  locationLabel: string;
  lat: number | null;
  lng: number | null;
  statutorySection: string;
  compoundingFeeInr?: number | null;
  seizedQuantity?: string | null;
  notes: string;
}

export interface InspectorVerificationRecord {
  verificationId: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  role: 'inspector' | 'maintainer';
  fullName: string;
  officialEmail: string;
  authChannel: 'gov_email' | 'parichay_sso';
  gazettedOfficerId: string;
  jurisdictionCircle: string;
  status: 'pending' | 'approved' | 'revoked';
  reviewNote: string | null;
}

export interface AnalysisRecord {
  analysisId: string;
  createdAt: string;
  createdBy: string;
  role: UserRole;
  processingStatus: 'queued' | 'processing' | 'completed' | 'failed';
  errorMessage: string | null;
  productContext: ProductContext;
  ruleSetVersionId: string;
  images: ImageAsset[];
  extractedFields: ExtractedField[];
  ruleResults: RuleEvaluationResult[];
  qrVerification: QrCrossVerificationResult;
  overallStatus: OverallReportStatus;
  summaryCounts: SummaryCounts;
  nutritionProfile?: NutritionProfile;
  fssaiVerification?: FssaiLicenseCheck;
  textLegibility?: TextLegibilityCheck;
  companyStandardMatch?: CompanyStandardMatch;
  publicNotices?: PublicNotice[];
  enforcementActions?: EnforcementActionRecord[];
}

export interface AuditEvent {
  eventId: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  action: string;
  target: string;
  outcome: 'success' | 'denied' | 'error';
  details: string;
}

export type ComplaintIssueType =
  | 'overcharging_mrp'
  | 'missing_declarations'
  | 'expired_or_tampered_date'
  | 'misplaced_fssai'
  | 'qr_mismatch'
  | 'suspected_counterfeit';

export type ComplaintStatus =
  | 'submitted'
  | 'under_review'
  | 'escalated'
  | 'resolved'
  | 'dismissed';

export type ComplaintSeverity = 'critical' | 'high' | 'medium';

export interface ConsumerComplaint {
  complaintId: string;
  createdAt: string;
  updatedAt: string;
  productName: string;
  brandOrSeller: string;
  category: ProductCategory;
  issueType: ComplaintIssueType;
  description: string;
  printedMrp: number | null;
  chargedPrice: number | null;
  overchargeAmount: number | null;
  location: GeoLocation;
  evidenceDataUrl: string | null;
  linkedAnalysisId: string | null;
  status: ComplaintStatus;
  severity: ComplaintSeverity;
  reporterName: string;
  reporterContact: string;
  assignedOfficer: string;
  resolutionNote: string | null;
  submitterToken?: string;
  govtPortalName?: string;
  govtPortalRef?: string;
  forwardedToGovtAt?: string;
}

export type NotificationType =
  | 'violation_detected'
  | 'hotspot_spike'
  | 'consumer_complaint'
  | 'human_review_required'
  | 'rule_update';

export type NotificationSeverity = 'critical' | 'warning' | 'info';

export interface SmartNotification {
  notificationId: string;
  createdAt: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  regionLabel: string;
  city: string;
  state: string;
  targetTab: 'monitoring' | 'complaints' | 'inspect' | 'rules';
  targetId?: string;
  read: boolean;
  actionLabel: string;
}

export interface ViolationHotspot {
  regionKey: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  totalIncidents: number;
  inspectionFails: number;
  inspectionWarnings: number;
  inspectionUnverified: number;
  inspectionPasses: number;
  complaintCount: number;
  criticalCount: number;
  intensityScore: number;
  topViolatedRules: Array<{ ruleId: string; title: string; count: number }>;
  linkedAnalysisIds: string[];
  linkedComplaintIds: string[];
}

export interface AdminMetrics {
  totalAnalyses: number;
  compliantCount: number;
  violationCount: number;
  unverifiedCount: number;
  warningCount: number;
  totalComplaints: number;
  openComplaints: number;
  escalatedComplaints: number;
  unreadNotifications: number;
  criticalNotifications: number;
  activeHotspotsCount: number;
  ruleBreakdown: Array<{
    ruleId: string;
    title: string;
    failCount: number;
    warningCount: number;
    unverifiedCount: number;
  }>;
  categoryBreakdown: Array<{
    category: ProductCategory;
    total: number;
    fails: number;
    complaints: number;
  }>;
  stateSummary: Array<{
    state: string;
    inspections: number;
    fails: number;
    complaints: number;
    openComplaints: number;
  }>;
}

