import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_RULES_V1_2_0 } from './rules';
import {
  aggregateOverallStatus,
  crossVerifyQrData,
  evaluateCompliance,
  parseDateDeclaration,
  parseMrpValue,
  parseNetQuantitySI,
  sanitizeDetectedEvidence,
  selectApplicableRules,
  validateConfidence,
} from './complianceEngine';
import { validateImageBuffer, validateRuleConfiguration } from './validation';
import type { ExtractedField, ProductContext } from './types';

function makeField(
  fieldKey: ExtractedField['fieldKey'],
  rawValue: string | null,
  confidence = 0.95,
  extractionStatus: ExtractedField['extractionStatus'] = 'present',
  notes: string | null = null
): ExtractedField {
  return {
    fieldId: `F-${fieldKey}`,
    fieldKey,
    label: fieldKey,
    rawValue,
    normalizedValue: rawValue,
    language: 'en',
    confidence,
    extractionStatus,
    sourceImageId: 'IMG-1',
    sourceSide: 'back',
    boundingBox: [100, 100, 200, 400],
    notes,
  };
}

const FOOD_DOMESTIC_CTX: ProductContext = {
  productNameHint: 'Potato Chips',
  category: 'packaged_food',
  origin: 'domestic',
  isWholesale: false,
};

test('selectApplicableRules excludes draft/archived rules and non-applicable origin rules (BR-01, BR-05)', () => {
  const withDraft = [
    ...DEFAULT_RULES_V1_2_0,
    { ...DEFAULT_RULES_V1_2_0[0], ruleId: 'DRAFT-RULE', status: 'draft' as const },
  ];
  const selected = selectApplicableRules(withDraft, FOOD_DOMESTIC_CTX);
  assert.equal(selected.some((r) => r.ruleId === 'DRAFT-RULE'), false);
  assert.equal(selected.some((r) => r.ruleId === 'LMPC-R6-1F'), false);
  assert.equal(selected.some((r) => r.ruleId === 'FSSAI-R5-LIC'), true);
});

test('selectApplicableRules includes Country of Origin for imported products', () => {
  const importedCtx: ProductContext = {
    ...FOOD_DOMESTIC_CTX,
    origin: 'imported',
  };
  const selected = selectApplicableRules(DEFAULT_RULES_V1_2_0, importedCtx);
  assert.equal(selected.some((r) => r.ruleId === 'LMPC-R6-1F'), true);
});

test('parseNetQuantitySI accepts SI metric and Hindi units and rejects non-SI units', () => {
  assert.equal(parseNetQuantitySI('120g').isStandardSi, true);
  assert.equal(parseNetQuantitySI('250 ग्राम').isStandardSi, true);
  const nonSi = parseNetQuantitySI('12 oz');
  assert.equal(nonSi.isStandardSi, false);
  assert.equal(nonSi.valid, true);
});

test('parseMrpValue requires inclusive of all taxes phrase', () => {
  assert.equal(parseMrpValue('MRP ₹ 40.00 (Incl. of all taxes)').valid, true);
  const missingTax = parseMrpValue('MRP ₹ 40.00');
  assert.equal(missingTax.valid, false);
  assert.equal(missingTax.hasInclusiveTaxPhrase, false);
});

test('parseDateDeclaration flags ambiguous numeric dates (VAL-07)', () => {
  const amb = parseDateDeclaration('04/05/2026');
  assert.equal(amb.ambiguous, true);
  const unambiguous = parseDateDeclaration('24/05/2026');
  assert.equal(unambiguous.ambiguous, false);
  assert.equal(unambiguous.valid, true);
});

test('evaluateCompliance returns PASS for fully compliant food fixture (AT-05)', () => {
  const fields: ExtractedField[] = [
    makeField('product_name', 'MASALA CHAI PREMIX'),
    makeField('manufacturer_details', 'Tea Craft India Pvt. Ltd., 45 MG Road, Pune 411001'),
    makeField('net_quantity', '250 g'),
    makeField('mrp', 'MRP ₹ 180.00 (Inclusive of all taxes)'),
    makeField('unit_sale_price', 'USP ₹ 0.72 per g'),
    makeField('date_mfd', '01/05/2025'),
    makeField('date_expiry', '31/10/2026'),
    makeField('batch_number', 'MC-2025-88'),
    makeField('consumer_care', 'Care Desk: 1800-111-2222 | care@teacraft.in'),
    makeField('fssai_license', '10014022027110'),
    makeField('ingredients', 'Sugar, Milk Solids, Tea Extract, Cardamom'),
  ];

  const results = evaluateCompliance(DEFAULT_RULES_V1_2_0, fields, FOOD_DOMESTIC_CTX, 2);
  const summary = aggregateOverallStatus(results);
  assert.equal(summary.overallStatus, 'PASS');
  assert.equal(summary.summaryCounts.fail, 0);
  assert.equal(summary.summaryCounts.unverified, 0);
});

test('evaluateCompliance flags low-confidence and missing fields as UNVERIFIED (AT-04, AT-07, BR-03)', () => {
  const fields: ExtractedField[] = [
    makeField('product_name', 'Herbal Honey', 0.92),
    makeField('mrp', 'MRP ₹ 250', 0.52, 'low_confidence'),
  ];

  const results = evaluateCompliance(DEFAULT_RULES_V1_2_0, fields, FOOD_DOMESTIC_CTX, 1);
  const mrpRes = results.find((r) => r.ruleId === 'LMPC-R6-1E');
  const netQtyRes = results.find((r) => r.ruleId === 'LMPC-R6-1C');

  assert.equal(mrpRes?.status, 'UNVERIFIED');
  assert.equal(mrpRes?.needsHumanReview, true);
  assert.equal(netQtyRes?.status, 'UNVERIFIED');
  assert.equal(aggregateOverallStatus(results).overallStatus, 'UNVERIFIED');
});

test('evaluateCompliance flags misplaced FSSAI license in Ingredients as FAIL (AT-06)', () => {
  const fields: ExtractedField[] = [
    makeField('product_name', 'POTATO CHIPS'),
    makeField('manufacturer_details', 'ABC Foods Pvt Ltd, Indore 452001'),
    makeField('net_quantity', '120g'),
    makeField('mrp', 'MRP ₹ 40.00 (Incl. of all taxes)'),
    makeField('unit_sale_price', 'USP ₹ 0.33 per g'),
    makeField('date_mfd', '01/05/2025'),
    makeField('date_expiry', '31/10/2025'),
    makeField('batch_number', 'A12345'),
    makeField('consumer_care', '1800-220-1234 | help@abcfoods.in'),
    makeField('fssai_license', '1001402202711', 0.94, 'present'),
    makeField('ingredients', 'Potatoes, Edible Oil, LIC. NO. 1001402202711, Salt'),
  ];

  const results = evaluateCompliance(DEFAULT_RULES_V1_2_0, fields, FOOD_DOMESTIC_CTX, 2);
  const fssaiRes = results.find((r) => r.ruleId === 'FSSAI-R5-LIC');
  const ingRes = results.find((r) => r.ruleId === 'FSSAI-R5-ING');

  assert.equal(fssaiRes?.status, 'FAIL'); // 13 digits instead of 14
  assert.equal(ingRes?.status, 'FAIL'); // License embedded in ingredients
  assert.equal(aggregateOverallStatus(results).overallStatus, 'FAIL');
});

test('crossVerifyQrData detects printed vs digital MRP discrepancy (AC-12)', () => {
  const fields = [
    makeField('mrp', 'MRP ₹ 40.00 (Incl. of all taxes)'),
    makeField('net_quantity', '120g'),
    makeField('batch_number', 'A12345'),
  ];
  const qr = JSON.stringify({ mrp: '45.00', net_quantity: '120g', batch_number: 'A12345' });
  const verification = crossVerifyQrData(fields, qr, 'qr_decoded');
  assert.equal(verification.available, true);
  const mrpCmp = verification.comparisons.find((c) => c.field === 'MRP');
  assert.equal(mrpCmp?.matchStatus, 'DISCREPANCY');
  const qtyCmp = verification.comparisons.find((c) => c.field === 'Net Quantity');
  assert.equal(qtyCmp?.matchStatus, 'MATCH');
});

test('validateConfidence rejects out-of-range values (VAL-08)', () => {
  assert.throws(() => validateConfidence(1.2));
  assert.throws(() => validateConfidence(-0.1));
  assert.equal(validateConfidence(0.875), 0.875);
});

test('validateImageBuffer checks actual magic bytes and rejects spoofed files (VAL-01, SEC-02)', () => {
  const fakePng = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(validateImageBuffer(fakePng, 'image/png', fakePng.length).valid, false);

  const realPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(validateImageBuffer(realPng, 'image/png', realPng.length).valid, true);
});

test('validateRuleConfiguration enforces required metadata (VAL-09)', () => {
  const errs = validateRuleConfiguration({ title: 'Incomplete rule' });
  assert.ok(errs.length >= 4);
});

test('evaluateCompliance strips duplicate MFD/USE BY prefixes in date findings', () => {
  const fields: ExtractedField[] = [
    makeField('product_name', 'MASALA CHAI PREMIX'),
    makeField('date_mfd', 'MFD: 01/05/2025'),
    makeField('date_expiry', 'Best Before: 31/10/2026'),
  ];
  const results = evaluateCompliance(DEFAULT_RULES_V1_2_0, fields, FOOD_DOMESTIC_CTX, 2);
  const dateRes = results.find((r) => r.ruleId === 'LMPC-R6-1D');
  assert.ok(dateRes);
  assert.equal(dateRes.detected.includes('MFD: MFD:'), false);
  assert.equal(dateRes.detected.includes('USE BY: Best Before:'), false);
  assert.ok(dateRes.detected.includes('MFD: 01/05/2025'));
});

test('sanitizeDetectedEvidence removes duplicate MFD and USE BY prefixes from stored findings', () => {
  assert.equal(
    sanitizeDetectedEvidence('MFD: MFD: 01/05/2025 | USE BY: USE BY: 31/10/2025'),
    'MFD: 01/05/2025 | USE BY: 31/10/2025'
  );
  assert.equal(
    sanitizeDetectedEvidence('MFD: DATE OF PKG / MFD: 15/06/2025 | USE BY: BEST BEFORE / USE BY: 14/12/2026'),
    'MFD: 15/06/2025 | USE BY: 14/12/2026'
  );
});

