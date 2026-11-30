import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDashboardPathForRole,
  parseRoleFromPath,
  REAL_IDENTITIES,
  validateCredentials,
} from './authTypes';

test('every role has a unique demoLoginId, email, and dedicated dashboardPath', () => {
  const roles = Object.values(REAL_IDENTITIES);
  assert.equal(roles.length, 4);

  const loginIds = new Set(roles.map((r) => r.demoLoginId));
  const emails = new Set(roles.map((r) => r.email));
  const paths = new Set(roles.map((r) => r.dashboardPath));

  assert.equal(loginIds.size, 4);
  assert.equal(emails.size, 4);
  assert.equal(paths.size, 4);

  assert.equal(getDashboardPathForRole('inspector'), '/inspector');
  assert.equal(getDashboardPathForRole('manufacturer'), '/msme');
  assert.equal(getDashboardPathForRole('maintainer'), '/admin');
  assert.equal(getDashboardPathForRole('public'), '/public');
});

test('validateCredentials authenticates by demoLoginId, email, or registration ID', () => {
  const inspById = validateCredentials('INSP-01', 'Inspector@2026');
  assert.equal(inspById.success, true);
  assert.equal(inspById.identity?.role, 'inspector');

  const msmeByEmail = validateCredentials('compliance@sahyadricrafts.in', 'MSMECompliance#26');
  assert.equal(msmeByEmail.success, true);
  assert.equal(msmeByEmail.identity?.role, 'manufacturer');

  const adminById = validateCredentials('admin-03', 'StandardsAdmin*2026');
  assert.equal(adminById.success, true);
  assert.equal(adminById.identity?.role, 'maintainer');

  const publicById = validateCredentials('PUBLIC-04', 'PublicViewer@2026');
  assert.equal(publicById.success, true);
  assert.equal(publicById.identity?.role, 'public');

  const badPass = validateCredentials('PUBLIC-04', 'wrong');
  assert.equal(badPass.success, false);
});

test('parseRoleFromPath resolves each dedicated dashboard route accurately', () => {
  assert.equal(parseRoleFromPath('/inspector'), 'inspector');
  assert.equal(parseRoleFromPath('/msme'), 'manufacturer');
  assert.equal(parseRoleFromPath('/admin'), 'maintainer');
  assert.equal(parseRoleFromPath('/public'), 'public');
  assert.equal(parseRoleFromPath('/login'), null);
  assert.equal(parseRoleFromPath('/'), null);
});
