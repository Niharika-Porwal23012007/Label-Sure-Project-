import type {
  AdminMetrics,
  AnalysisRecord,
  ComplaintIssueType,
  ComplaintSeverity,
  ConsumerComplaint,
  ProductCategory,
  SmartNotification,
  ViolationHotspot,
} from './types';

export const ISSUE_TYPE_LABELS: Record<ComplaintIssueType, string> = {
  overcharging_mrp: 'Overcharging Above Printed MRP',
  missing_declarations: 'Missing Mandatory Declarations (Qty / MFD / Address)',
  expired_or_tampered_date: 'Expired / Tampered Manufacturing or Expiry Date',
  misplaced_fssai: 'Missing or Misplaced FSSAI License Number',
  qr_mismatch: 'QR / Digital Label Price or Batch Mismatch',
  suspected_counterfeit: 'Suspected Counterfeit / Unverified Importer',
};

export interface HotspotFilterOptions {
  source?: 'all' | 'inspections' | 'complaints';
  severity?: 'all' | 'critical' | 'warning';
  category?: ProductCategory | 'all';
}

export function computeComplaintSeverity(
  issueType: ComplaintIssueType,
  printedMrp: number | null,
  chargedPrice: number | null
): { severity: ComplaintSeverity; overchargeAmount: number | null } {
  let overchargeAmount: number | null = null;
  if (
    printedMrp !== null &&
    chargedPrice !== null &&
    Number.isFinite(printedMrp) &&
    Number.isFinite(chargedPrice) &&
    chargedPrice > printedMrp
  ) {
    overchargeAmount = Math.round((chargedPrice - printedMrp) * 100) / 100;
  }

  if (
    issueType === 'expired_or_tampered_date' ||
    issueType === 'suspected_counterfeit' ||
    (issueType === 'overcharging_mrp' && (overchargeAmount === null || overchargeAmount >= 5))
  ) {
    return { severity: 'critical', overchargeAmount };
  }

  if (
    issueType === 'overcharging_mrp' ||
    issueType === 'qr_mismatch' ||
    issueType === 'missing_declarations'
  ) {
    return { severity: 'high', overchargeAmount };
  }

  return { severity: 'medium', overchargeAmount };
}

export function aggregateGeoHotspots(
  analyses: AnalysisRecord[],
  complaints: ConsumerComplaint[],
  filters: HotspotFilterOptions = {}
): ViolationHotspot[] {
  const sourceFilter = filters.source ?? 'all';
  const severityFilter = filters.severity ?? 'all';
  const categoryFilter = filters.category ?? 'all';

  const clusters: Record<
    string,
    {
      regionKey: string;
      city: string;
      state: string;
      latSum: number;
      lngSum: number;
      coordCount: number;
      totalIncidents: number;
      inspectionFails: number;
      inspectionWarnings: number;
      inspectionUnverified: number;
      inspectionPasses: number;
      complaintCount: number;
      criticalCount: number;
      ruleCounts: Record<string, { ruleId: string; title: string; count: number }>;
      linkedAnalysisIds: string[];
      linkedComplaintIds: string[];
    }
  > = {};

  function ensureCluster(city: string, state: string, lat: number, lng: number) {
    const key = `${city.trim().toLowerCase()}|${state.trim().toLowerCase()}`;
    if (!clusters[key]) {
      clusters[key] = {
        regionKey: key,
        city: city.trim(),
        state: state.trim(),
        latSum: 0,
        lngSum: 0,
        coordCount: 0,
        totalIncidents: 0,
        inspectionFails: 0,
        inspectionWarnings: 0,
        inspectionUnverified: 0,
        inspectionPasses: 0,
        complaintCount: 0,
        criticalCount: 0,
        ruleCounts: {},
        linkedAnalysisIds: [],
        linkedComplaintIds: [],
      };
    }
    clusters[key].latSum += lat;
    clusters[key].lngSum += lng;
    clusters[key].coordCount += 1;
    return clusters[key];
  }

  if (sourceFilter === 'all' || sourceFilter === 'inspections') {
    for (const analysis of analyses) {
      if (analysis.processingStatus !== 'completed') continue;
      if (!analysis.productContext.location) continue;
      if (categoryFilter !== 'all' && analysis.productContext.category !== categoryFilter) {
        continue;
      }

      const isCritical = analysis.overallStatus === 'FAIL';
      const isWarning =
        analysis.overallStatus === 'WARNING' || analysis.overallStatus === 'UNVERIFIED';

      if (severityFilter === 'critical' && !isCritical) continue;
      if (severityFilter === 'warning' && !isWarning) continue;

      const loc = analysis.productContext.location;
      const cluster = ensureCluster(loc.city, loc.state, loc.lat, loc.lng);
      cluster.totalIncidents += 1;
      cluster.linkedAnalysisIds.push(analysis.analysisId);

      if (analysis.overallStatus === 'FAIL') {
        cluster.inspectionFails += 1;
        cluster.criticalCount += 1;
      } else if (analysis.overallStatus === 'WARNING') {
        cluster.inspectionWarnings += 1;
      } else if (analysis.overallStatus === 'UNVERIFIED') {
        cluster.inspectionUnverified += 1;
      } else if (analysis.overallStatus === 'PASS') {
        cluster.inspectionPasses += 1;
      }

      for (const rr of analysis.ruleResults) {
        const eff = rr.humanReview ? rr.humanReview.decision : rr.status;
        if (eff === 'FAIL' || eff === 'WARNING') {
          if (!cluster.ruleCounts[rr.ruleId]) {
            cluster.ruleCounts[rr.ruleId] = { ruleId: rr.ruleId, title: rr.title, count: 0 };
          }
          cluster.ruleCounts[rr.ruleId].count += 1;
        }
      }
    }
  }

  if (sourceFilter === 'all' || sourceFilter === 'complaints') {
    for (const complaint of complaints) {
      if (categoryFilter !== 'all' && complaint.category !== categoryFilter) continue;
      const isCritical = complaint.severity === 'critical';
      const isWarning = complaint.severity === 'high' || complaint.severity === 'medium';

      if (severityFilter === 'critical' && !isCritical) continue;
      if (severityFilter === 'warning' && !isWarning) continue;

      const loc = complaint.location;
      const cluster = ensureCluster(loc.city, loc.state, loc.lat, loc.lng);
      cluster.totalIncidents += 1;
      cluster.complaintCount += 1;
      cluster.linkedComplaintIds.push(complaint.complaintId);
      if (complaint.severity === 'critical') {
        cluster.criticalCount += 1;
      }
    }
  }

  const hotspots: ViolationHotspot[] = Object.values(clusters).map((c) => {
    const weightedRisk =
      c.inspectionFails * 28 +
      c.complaintCount * 22 +
      c.inspectionUnverified * 14 +
      c.inspectionWarnings * 10 +
      c.criticalCount * 8;
    const intensityScore = Math.min(100, Math.max(c.totalIncidents > 0 ? 15 : 0, weightedRisk));
    const topViolatedRules = Object.values(c.ruleCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);

    return {
      regionKey: c.regionKey,
      city: c.city,
      state: c.state,
      lat: c.coordCount > 0 ? c.latSum / c.coordCount : 22.5937,
      lng: c.coordCount > 0 ? c.lngSum / c.coordCount : 78.9629,
      totalIncidents: c.totalIncidents,
      inspectionFails: c.inspectionFails,
      inspectionWarnings: c.inspectionWarnings,
      inspectionUnverified: c.inspectionUnverified,
      inspectionPasses: c.inspectionPasses,
      complaintCount: c.complaintCount,
      criticalCount: c.criticalCount,
      intensityScore,
      topViolatedRules,
      linkedAnalysisIds: c.linkedAnalysisIds,
      linkedComplaintIds: c.linkedComplaintIds,
    };
  });

  return hotspots.sort((a, b) => b.intensityScore - a.intensityScore || b.totalIncidents - a.totalIncidents);
}

export function computeAdminMetrics(
  analyses: AnalysisRecord[],
  complaints: ConsumerComplaint[],
  notifications: SmartNotification[]
): AdminMetrics {
  const completed = analyses.filter((a) => a.processingStatus === 'completed');
  const compliantCount = completed.filter((a) => a.overallStatus === 'PASS').length;
  const violationCount = completed.filter((a) => a.overallStatus === 'FAIL').length;
  const unverifiedCount = completed.filter((a) => a.overallStatus === 'UNVERIFIED').length;
  const warningCount = completed.filter((a) => a.overallStatus === 'WARNING').length;

  const openComplaints = complaints.filter(
    (c) => c.status === 'submitted' || c.status === 'under_review' || c.status === 'escalated'
  ).length;
  const escalatedComplaints = complaints.filter((c) => c.status === 'escalated').length;

  const unreadNotifications = notifications.filter((n) => !n.read).length;
  const criticalNotifications = notifications.filter(
    (n) => !n.read && n.severity === 'critical'
  ).length;

  const ruleMap: Record<
    string,
    { ruleId: string; title: string; failCount: number; warningCount: number; unverifiedCount: number }
  > = {};

  for (const analysis of completed) {
    for (const rr of analysis.ruleResults) {
      const eff = rr.humanReview ? rr.humanReview.decision : rr.status;
      if (eff === 'PASS') continue;
      if (!ruleMap[rr.ruleId]) {
        ruleMap[rr.ruleId] = {
          ruleId: rr.ruleId,
          title: rr.title,
          failCount: 0,
          warningCount: 0,
          unverifiedCount: 0,
        };
      }
      if (eff === 'FAIL') ruleMap[rr.ruleId].failCount += 1;
      else if (eff === 'WARNING') ruleMap[rr.ruleId].warningCount += 1;
      else if (eff === 'UNVERIFIED') ruleMap[rr.ruleId].unverifiedCount += 1;
    }
  }

  const ruleBreakdown = Object.values(ruleMap).sort(
    (a, b) =>
      b.failCount * 3 + b.unverifiedCount * 2 + b.warningCount -
      (a.failCount * 3 + a.unverifiedCount * 2 + a.warningCount)
  );

  const catMap: Record<ProductCategory, { category: ProductCategory; total: number; fails: number; complaints: number }> = {
    packaged_food: { category: 'packaged_food', total: 0, fails: 0, complaints: 0 },
    beverages: { category: 'beverages', total: 0, fails: 0, complaints: 0 },
    cosmetics: { category: 'cosmetics', total: 0, fails: 0, complaints: 0 },
    household_goods: { category: 'household_goods', total: 0, fails: 0, complaints: 0 },
    pharma_otc: { category: 'pharma_otc', total: 0, fails: 0, complaints: 0 },
    imported_goods: { category: 'imported_goods', total: 0, fails: 0, complaints: 0 },
  };

  for (const a of completed) {
    const entry = catMap[a.productContext.category];
    if (entry) {
      entry.total += 1;
      if (a.overallStatus === 'FAIL') entry.fails += 1;
    }
  }
  for (const c of complaints) {
    const entry = catMap[c.category];
    if (entry) {
      entry.complaints += 1;
    }
  }

  const stateMap: Record<
    string,
    { state: string; inspections: number; fails: number; complaints: number; openComplaints: number }
  > = {};

  for (const a of completed) {
    const state = a.productContext.location?.state || 'Unspecified';
    if (!stateMap[state]) {
      stateMap[state] = { state, inspections: 0, fails: 0, complaints: 0, openComplaints: 0 };
    }
    stateMap[state].inspections += 1;
    if (a.overallStatus === 'FAIL') stateMap[state].fails += 1;
  }
  for (const c of complaints) {
    const state = c.location.state || 'Unspecified';
    if (!stateMap[state]) {
      stateMap[state] = { state, inspections: 0, fails: 0, complaints: 0, openComplaints: 0 };
    }
    stateMap[state].complaints += 1;
    if (c.status === 'submitted' || c.status === 'under_review' || c.status === 'escalated') {
      stateMap[state].openComplaints += 1;
    }
  }

  const hotspots = aggregateGeoHotspots(analyses, complaints);
  const activeHotspotsCount = hotspots.filter((h) => h.inspectionFails + h.complaintCount > 0).length;

  return {
    totalAnalyses: completed.length,
    compliantCount,
    violationCount,
    unverifiedCount,
    warningCount,
    totalComplaints: complaints.length,
    openComplaints,
    escalatedComplaints,
    unreadNotifications,
    criticalNotifications,
    activeHotspotsCount,
    ruleBreakdown,
    categoryBreakdown: Object.values(catMap).filter((c) => c.total > 0 || c.complaints > 0),
    stateSummary: Object.values(stateMap).sort(
      (a, b) => b.fails + b.complaints - (a.fails + a.complaints)
    ),
  };
}

export function generateNotificationsForAnalysis(
  analysis: AnalysisRecord,
  existingAnalyses: AnalysisRecord[],
  createId: (prefix: string) => string
): SmartNotification[] {
  const alerts: SmartNotification[] = [];
  const loc = analysis.productContext.location;
  const city = loc?.city || 'Regional Desk';
  const state = loc?.state || 'National';
  const regionLabel = loc ? `${loc.city}, ${loc.state}` : 'Unspecified Region';
  const productLabel = analysis.productContext.productNameHint || 'Scanned Package';

  if (analysis.overallStatus === 'FAIL') {
    const failedTitles = analysis.ruleResults
      .filter((r) => r.status === 'FAIL')
      .map((r) => r.ruleId)
      .slice(0, 3)
      .join(', ');

    alerts.push({
      notificationId: createId('NTF'),
      createdAt: analysis.createdAt,
      type: 'violation_detected',
      severity: 'critical',
      title: `LMPC Violation Flagged: ${productLabel}`,
      message: `${analysis.summaryCounts.fail} non-compliance finding(s) detected (${failedTitles || 'Mandatory rules'}). Review bounding-box evidence before enforcement action.`,
      regionLabel,
      city,
      state,
      targetTab: 'inspect',
      targetId: analysis.analysisId,
      read: false,
      actionLabel: 'Open Report',
    });

    if (loc) {
      const priorRegionalFails = existingAnalyses.filter(
        (a) =>
          a.analysisId !== analysis.analysisId &&
          a.overallStatus === 'FAIL' &&
          a.productContext.location?.city.toLowerCase() === loc.city.toLowerCase()
      ).length;

      if (priorRegionalFails >= 1) {
        alerts.push({
          notificationId: createId('NTF'),
          createdAt: analysis.createdAt,
          type: 'hotspot_spike',
          severity: 'warning',
          title: `Violation Cluster Alert in ${loc.city}`,
          message: `${priorRegionalFails + 1} failed inspections now logged in ${regionLabel}. Dispatch field inspection drive on packaged retail stock.`,
          regionLabel,
          city,
          state,
          targetTab: 'monitoring',
          read: false,
          actionLabel: 'View Heatmap',
        });
      }
    }
  } else if (analysis.overallStatus === 'UNVERIFIED') {
    alerts.push({
      notificationId: createId('NTF'),
      createdAt: analysis.createdAt,
      type: 'human_review_required',
      severity: 'warning',
      title: `Inspector Sign-Off Needed: ${productLabel}`,
      message: `${analysis.summaryCounts.unverified} declaration(s) returned low OCR confidence or missing panel visibility. Human verification required.`,
      regionLabel,
      city,
      state,
      targetTab: 'inspect',
      targetId: analysis.analysisId,
      read: false,
      actionLabel: 'Verify Now',
    });
  }

  return alerts;
}

export function generateNotificationsForComplaint(
  complaint: ConsumerComplaint,
  existingComplaints: ConsumerComplaint[],
  createId: (prefix: string) => string
): SmartNotification[] {
  const alerts: SmartNotification[] = [];
  const regionLabel = `${complaint.location.city}, ${complaint.location.state}`;
  const issueLabel = ISSUE_TYPE_LABELS[complaint.issueType];
  const overchargeNote =
    complaint.overchargeAmount !== null && complaint.overchargeAmount > 0
      ? ` (₹${complaint.overchargeAmount.toFixed(2)} above MRP)`
      : '';

  alerts.push({
    notificationId: createId('NTF'),
    createdAt: complaint.createdAt,
    type: 'consumer_complaint',
    severity: complaint.severity === 'critical' ? 'critical' : 'warning',
    title: `Consumer Complaint ${complaint.complaintId}: ${complaint.productName}`,
    message: `${issueLabel}${overchargeNote} reported against ${complaint.brandOrSeller} in ${regionLabel}.`,
    regionLabel,
    city: complaint.location.city,
    state: complaint.location.state,
    targetTab: 'complaints',
    targetId: complaint.complaintId,
    read: false,
    actionLabel: 'Triage Ticket',
  });

  const cityComplaints = existingComplaints.filter(
    (c) =>
      c.complaintId !== complaint.complaintId &&
      c.location.city.toLowerCase() === complaint.location.city.toLowerCase() &&
      c.status !== 'resolved' &&
      c.status !== 'dismissed'
  ).length;

  if (cityComplaints >= 1) {
    alerts.push({
      notificationId: createId('NTF'),
      createdAt: complaint.createdAt,
      type: 'hotspot_spike',
      severity: 'critical',
      title: `Rising Consumer Complaints in ${complaint.location.city}`,
      message: `${cityComplaints + 1} open consumer reports clustered in ${regionLabel}. Prioritise local enforcement inspection.`,
      regionLabel,
      city: complaint.location.city,
      state: complaint.location.state,
      targetTab: 'monitoring',
      read: false,
      actionLabel: 'Inspect Cluster',
    });
  }

  return alerts;
}
