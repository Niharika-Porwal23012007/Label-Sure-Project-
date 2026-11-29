import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateGeoHotspots,
  computeAdminMetrics,
  computeComplaintSeverity,
  generateNotificationsForAnalysis,
  generateNotificationsForComplaint,
} from './monitoringEngine';
import type { AnalysisRecord, ConsumerComplaint, SmartNotification } from './types';

function makeAnalysis(overrides: Partial<AnalysisRecord>): AnalysisRecord {
  return {
    analysisId: 'ANA-TEST-1',
    createdAt: '2026-11-20T10:00:00.000Z',
    createdBy: 'Inspector',
    role: 'inspector',
    processingStatus: 'completed',
    errorMessage: null,
    productContext: {
      productNameHint: 'Test Chips',
      category: 'packaged_food',
      origin: 'domestic',
      isWholesale: false,
      location: {
        city: 'Indore',
        state: 'Madhya Pradesh',
        lat: 22.7196,
        lng: 75.8577,
        source: 'city_preset',
      },
    },
    ruleSetVersionId: 'LMPC-2011-v1.2.0',
    images: [],
    extractedFields: [],
    ruleResults: [
      {
        resultId: 'RES-1',
        ruleId: 'LMPC-03',
        title: 'Maximum Retail Price (MRP)',
        legalReference: 'Rule 6(1)(e)',
        severity: 'critical',
        status: 'FAIL',
        expected: 'MRP inclusive of all taxes',
        detected: 'Missing tax phrase',
        confidence: 0.94,
        rationale: 'Missing inclusive of all taxes phrase.',
        correctiveSuggestion: 'Print inclusive of all taxes.',
        evidenceImageId: 'IMG-1',
        evidenceSide: 'back',
        boundingBox: null,
        needsHumanReview: false,
        humanReview: null,
      },
    ],
    qrVerification: {
      available: false,
      source: 'none',
      rawPayload: null,
      parsedDigitalData: null,
      comparisons: [],
    },
    overallStatus: 'FAIL',
    summaryCounts: { pass: 5, fail: 1, warning: 0, unverified: 0, total: 6 },
    ...overrides,
  };
}

function makeComplaint(overrides: Partial<ConsumerComplaint> = {}): ConsumerComplaint {
  return {
    complaintId: 'CMP-TEST-1',
    createdAt: '2026-11-21T10:00:00.000Z',
    updatedAt: '2026-11-21T10:00:00.000Z',
    productName: 'Salted Snacks',
    brandOrSeller: 'Local Mart',
    category: 'packaged_food',
    issueType: 'overcharging_mrp',
    description: 'Charged Rs 50 instead of Rs 40 printed MRP.',
    printedMrp: 40,
    chargedPrice: 50,
    overchargeAmount: 10,
    location: {
      city: 'Mumbai',
      state: 'Maharashtra',
      lat: 19.076,
      lng: 72.8777,
      source: 'city_preset',
    },
    evidenceDataUrl: null,
    linkedAnalysisId: null,
    status: 'submitted',
    severity: 'critical',
    reporterName: 'Aarav',
    reporterContact: 'aarav@example.in',
    assignedOfficer: 'Regional Legal Metrology Desk',
    resolutionNote: null,
    ...overrides,
  };
}

test('computeComplaintSeverity calculates MRP overcharge and assigns critical severity >= Rs 5', () => {
  const res = computeComplaintSeverity('overcharging_mrp', 40, 50);
  assert.equal(res.overchargeAmount, 10);
  assert.equal(res.severity, 'critical');

  const minor = computeComplaintSeverity('overcharging_mrp', 40, 42);
  assert.equal(minor.overchargeAmount, 2);
  assert.equal(minor.severity, 'high');
});

test('aggregateGeoHotspots clusters inspections and complaints by city and respects filters', () => {
  const a1 = makeAnalysis({ analysisId: 'ANA-1', overallStatus: 'FAIL' });
  const a2 = makeAnalysis({
    analysisId: 'ANA-2',
    overallStatus: 'PASS',
    ruleResults: [],
    productContext: {
      productNameHint: 'Chai',
      category: 'beverages',
      origin: 'domestic',
      isWholesale: false,
      location: { city: 'Pune', state: 'Maharashtra', lat: 18.5204, lng: 73.8567, source: 'city_preset' },
    },
  });
  const c1 = makeComplaint({ complaintId: 'CMP-1' });

  const all = aggregateGeoHotspots([a1, a2], [c1]);
  assert.equal(all.length, 3);
  assert.equal(all[0].city, 'Indore');
  assert.equal(all[0].inspectionFails, 1);

  const criticalOnly = aggregateGeoHotspots([a1, a2], [c1], { severity: 'critical' });
  assert.equal(criticalOnly.length, 2);
  assert.ok(!criticalOnly.some((h) => h.city === 'Pune'));

  const complaintsOnly = aggregateGeoHotspots([a1, a2], [c1], { source: 'complaints' });
  assert.equal(complaintsOnly.length, 1);
  assert.equal(complaintsOnly[0].city, 'Mumbai');
});

test('computeAdminMetrics aggregates rule violations, state summary, and unread alert counts', () => {
  const a1 = makeAnalysis({ analysisId: 'ANA-1', overallStatus: 'FAIL' });
  const c1 = makeComplaint({ status: 'escalated' });
  const notifications: SmartNotification[] = [
    {
      notificationId: 'N1',
      createdAt: '2026-11-22T09:00:00.000Z',
      type: 'violation_detected',
      severity: 'critical',
      title: 'Alert',
      message: 'Test',
      regionLabel: 'Indore, Madhya Pradesh',
      city: 'Indore',
      state: 'Madhya Pradesh',
      targetTab: 'inspect',
      read: false,
      actionLabel: 'Open',
    },
  ];

  const metrics = computeAdminMetrics([a1], [c1], notifications);
  assert.equal(metrics.totalAnalyses, 1);
  assert.equal(metrics.violationCount, 1);
  assert.equal(metrics.escalatedComplaints, 1);
  assert.equal(metrics.unreadNotifications, 1);
  assert.equal(metrics.criticalNotifications, 1);
  assert.equal(metrics.ruleBreakdown[0].ruleId, 'LMPC-03');
  assert.equal(metrics.ruleBreakdown[0].failCount, 1);
});

test('generateNotificationsForAnalysis produces violation alert and regional hotspot spike', () => {
  let seq = 0;
  const nextId = (p: string) => `${p}-${++seq}`;
  const prior = makeAnalysis({ analysisId: 'ANA-PRIOR', overallStatus: 'FAIL' });
  const current = makeAnalysis({ analysisId: 'ANA-NEW', overallStatus: 'FAIL' });

  const alerts = generateNotificationsForAnalysis(current, [prior], nextId);
  assert.equal(alerts.length, 2);
  assert.equal(alerts[0].type, 'violation_detected');
  assert.equal(alerts[1].type, 'hotspot_spike');
});

test('generateNotificationsForComplaint triggers alert and regional escalation when complaints cluster', () => {
  let seq = 0;
  const nextId = (p: string) => `${p}-${++seq}`;
  const prior = makeComplaint({ complaintId: 'CMP-OLD' });
  const incoming = makeComplaint({ complaintId: 'CMP-NEW' });

  const alerts = generateNotificationsForComplaint(incoming, [prior], nextId);
  assert.equal(alerts.length, 2);
  assert.equal(alerts[0].type, 'consumer_complaint');
  assert.equal(alerts[1].type, 'hotspot_spike');
});
