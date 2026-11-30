import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRolePerform,
  filterAnalysesForRole,
  getAllowedTabsForRole,
  getDefaultTabForRole,
  getRoleSpec,
  isTabAllowedForRole,
  parseValidUserRole,
} from './rolePermissions';
import type { AnalysisRecord } from './types';

function makeAnalysis(id: string, role: AnalysisRecord['role']): AnalysisRecord {
  return {
    analysisId: id,
    createdAt: '2026-11-30T10:00:00.000Z',
    createdBy: 'Test User',
    role,
    processingStatus: 'completed',
    errorMessage: null,
    productContext: {
      productNameHint: `Product ${id}`,
      category: 'packaged_food',
      origin: 'domestic',
      isWholesale: false,
    },
    ruleSetVersionId: 'LMPC-2011-v1.2.0',
    images: [],
    extractedFields: [],
    ruleResults: [],
    qrVerification: {
      available: false,
      source: 'none',
      rawPayload: null,
      parsedDigitalData: null,
      comparisons: [],
    },
    overallStatus: 'PASS',
    summaryCounts: { pass: 10, fail: 0, warning: 0, unverified: 0, total: 10 },
  };
}

test('not every role sees every feature tab and each role has an authorized default tab', () => {
  assert.deepEqual(getAllowedTabsForRole('inspector'), ['inspect', 'history', 'monitoring', 'complaints']);
  assert.equal(isTabAllowedForRole('inspector', 'rules'), false);
  assert.equal(getDefaultTabForRole('inspector'), 'inspect');

  assert.deepEqual(getAllowedTabsForRole('manufacturer'), ['inspect', 'history']);
  assert.equal(isTabAllowedForRole('manufacturer', 'monitoring'), false);
  assert.equal(isTabAllowedForRole('manufacturer', 'complaints'), false);
  assert.equal(isTabAllowedForRole('manufacturer', 'rules'), false);
  assert.equal(getDefaultTabForRole('manufacturer'), 'inspect');

  assert.deepEqual(getAllowedTabsForRole('maintainer'), ['monitoring', 'history', 'complaints', 'rules']);
  assert.equal(isTabAllowedForRole('maintainer', 'inspect'), false);
  assert.equal(getDefaultTabForRole('maintainer'), 'monitoring');

  assert.deepEqual(getAllowedTabsForRole('public'), ['history', 'complaints']);
  assert.equal(isTabAllowedForRole('public', 'inspect'), false);
  assert.equal(isTabAllowedForRole('public', 'monitoring'), false);
  assert.equal(isTabAllowedForRole('public', 'rules'), false);
  assert.equal(getDefaultTabForRole('public'), 'history');
});

test('General Public Viewer can view reports and file complaints, but cannot screen, triage, review, or edit rules', () => {
  assert.equal(canRolePerform('public', 'view_reports'), true);
  assert.equal(canRolePerform('public', 'file_complaint'), true);
  assert.equal(canRolePerform('public', 'run_inspection'), false);
  assert.equal(canRolePerform('public', 'adjudicate_review'), false);
  assert.equal(canRolePerform('public', 'triage_complaint'), false);
  assert.equal(canRolePerform('public', 'manage_rules'), false);
  assert.equal(canRolePerform('public', 'delete_analysis'), false);
  assert.equal(canRolePerform('public', 'view_monitoring'), false);
});

test('Inspector, MSME, and Admin action permissions enforce strict separation of duties', () => {
  // Inspector
  assert.equal(canRolePerform('inspector', 'run_inspection'), true);
  assert.equal(canRolePerform('inspector', 'adjudicate_review'), true);
  assert.equal(canRolePerform('inspector', 'triage_complaint'), true);
  assert.equal(canRolePerform('inspector', 'manage_rules'), false);
  assert.equal(canRolePerform('inspector', 'delete_analysis'), false);

  // MSME Manufacturer
  assert.equal(canRolePerform('manufacturer', 'run_inspection'), true);
  assert.equal(canRolePerform('manufacturer', 'adjudicate_review'), false);
  assert.equal(canRolePerform('manufacturer', 'file_complaint'), false);
  assert.equal(canRolePerform('manufacturer', 'triage_complaint'), false);
  assert.equal(canRolePerform('manufacturer', 'view_monitoring'), false);
  assert.equal(canRolePerform('manufacturer', 'manage_rules'), false);

  // Admin Maintainer
  assert.equal(canRolePerform('maintainer', 'manage_rules'), true);
  assert.equal(canRolePerform('maintainer', 'delete_analysis'), true);
  assert.equal(canRolePerform('maintainer', 'view_monitoring'), true);
  assert.equal(canRolePerform('maintainer', 'triage_complaint'), true);
  assert.equal(canRolePerform('maintainer', 'run_inspection'), false);
  assert.equal(canRolePerform('maintainer', 'adjudicate_review'), false);
});

test('filterAnalysesForRole isolates MSME self-checks while allowing public, inspector, and admin to view reports', () => {
  const mixed = [
    makeAnalysis('A-INSP', 'inspector'),
    makeAnalysis('A-MSME', 'manufacturer'),
  ];

  assert.deepEqual(
    filterAnalysesForRole(mixed, 'manufacturer').map((a) => a.analysisId),
    ['A-MSME']
  );
  assert.equal(filterAnalysesForRole(mixed, 'inspector').length, 2);
  assert.equal(filterAnalysesForRole(mixed, 'maintainer').length, 2);
  assert.equal(filterAnalysesForRole(mixed, 'public').length, 2);
});

test('every role has tailored feature cards and role-specific copy', () => {
  assert.equal(getRoleSpec('inspector').featureCards.some((f) => f.id === 'rule_repository'), false);
  assert.equal(getRoleSpec('manufacturer').featureCards.length, 3);
  assert.equal(getRoleSpec('maintainer').featureCards.some((f) => f.id === 'rule_repository'), true);
  assert.deepEqual(
    getRoleSpec('public').featureCards.map((f) => f.id),
    ['reports_history', 'consumer_complaints']
  );
  assert.equal(parseValidUserRole('public'), 'public');
  assert.equal(parseValidUserRole('invalid'), null);
});
