import test from 'node:test';
import assert from 'node:assert/strict';
import type { DatasetProduct } from './datasetTypes';
import {
  buildGovtPortalDossier,
  buildPublicNotices,
  computeNutritionProfile,
  computePieChartSegments,
  evaluateTextLegibility,
  matchCompanyStandards,
  verifyFssaiLicenseOriginality,
} from './productIntelligence';
import type {
  ExtractedField,
  ProductContext,
  QrCrossVerificationResult,
  RuleEvaluationResult,
} from './types';

function makeField(
  fieldKey: ExtractedField['fieldKey'],
  rawValue: string | null,
  confidence = 0.95,
  boundingBox: ExtractedField['boundingBox'] = [100, 100, 140, 400],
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
    extractionStatus: confidence < 0.7 ? 'low_confidence' : 'present',
    sourceImageId: 'IMG-1',
    sourceSide: 'back',
    boundingBox,
    notes,
  };
}

const FOOD_CTX: ProductContext = {
  productNameHint: 'Classic Salted Potato Chips',
  category: 'packaged_food',
  origin: 'domestic',
  isWholesale: false,
};

test('verifyFssaiLicenseOriginality validates 14-digit Central/State licenses and rejects dummy or 13-digit codes', () => {
  const valid = verifyFssaiLicenseOriginality([makeField('fssai_license', 'FSSAI Lic. No. 10014022027110')]);
  assert.equal(valid.isValidFormat, true);
  assert.equal(valid.isOriginalPattern, true);
  assert.equal(valid.licenseTier, 'Central License');
  assert.equal(valid.stateCode, '00');

  const dummy = verifyFssaiLicenseOriginality([makeField('fssai_license', '11111111111111')]);
  assert.equal(dummy.isValidFormat, true);
  assert.equal(dummy.isOriginalPattern, false);

  const short13 = verifyFssaiLicenseOriginality([makeField('fssai_license', 'LIC. NO. 1001402202711')]);
  assert.equal(short13.digitCount, 13);
  assert.equal(short13.isValidFormat, false);
  assert.equal(short13.isOriginalPattern, false);
});

test('computeNutritionProfile parses OCR nutrition values and calculates Nutri-Score & alerts', () => {
  const fields: ExtractedField[] = [
    makeField('product_name', 'Salted Potato Crisps'),
    makeField(
      'nutrition_facts',
      'Energy: 540 kcal, Total Sugars: 3.0 g, Saturated Fat: 14.5 g, Sodium: 780 mg, Protein: 6.2 g, Dietary Fiber: 4.1 g'
    ),
  ];

  const profile = computeNutritionProfile(fields, FOOD_CTX);
  assert.equal(profile.available, true);
  assert.equal(profile.source, 'ocr_panel');
  assert.equal(profile.caloriesKcal, 540);
  assert.equal(profile.sodiumMg, 780);
  assert.ok(profile.healthScore < 60);
  assert.ok(profile.alerts.some((a) => a.includes('High Sodium')));
  assert.ok(profile.alerts.some((a) => a.includes('High Saturated Fat')));
});

test('evaluateTextLegibility checks LMPC Rule 8 minimum numeral height against pack weight', () => {
  const passing = evaluateTextLegibility(
    [
      makeField('product_name', 'MASALA CHAI PREMIX', 0.96, [120, 140, 190, 500]),
      makeField('net_quantity', '250 g', 0.96, [470, 150, 520, 400]), // height=50 -> ~4.25mm >= 4.0mm
      makeField('mrp', 'MRP ₹180 (Inclusive of all taxes)', 0.96, [100, 80, 150, 500]),
    ],
    FOOD_CTX
  );
  assert.equal(passing.requiredMinFontMm, 4.0);
  assert.equal(passing.passesLmpcRule8, true);

  const failingSmall = evaluateTextLegibility(
    [
      makeField('product_name', 'BULK FLOUR', 0.62, [100, 100, 114, 300]),
      makeField('net_quantity', '500 g', 0.65, [200, 100, 215, 250]),
    ],
    FOOD_CTX
  );
  assert.equal(failingSmall.passesLmpcRule8, false);
});

test('matchCompanyStandards compares scanned declarations against OpenFoodFacts catalog standards', () => {
  const catalog: DatasetProduct[] = [
    {
      code: '8901491101837',
      productName: 'Lays Classics Salted',
      brands: "Lay's",
      quantity: '50g',
      category: 'packaged_food',
      origin: 'domestic',
      manufacturingPlaces: 'India',
      origins: null,
      categoriesText: 'Potato crisps',
      ingredientsText: 'Potato, Edible Vegetable Oil, Salt',
      labelsTags: [],
      scansCount: 24,
      sourceSplit: 'food.parquet',
      qrGroundTruthJson: '{"barcode":"8901491101837"}',
      images: [],
    },
  ];
  const qr: QrCrossVerificationResult = {
    available: true,
    source: 'qr_decoded',
    rawPayload: '{"barcode":"8901491101837","mrp":"20.00"}',
    parsedDigitalData: { barcode: '8901491101837', mrp: '20.00' },
    comparisons: [
      {
        field: 'MRP',
        printedValue: '₹25.00',
        digitalValue: '20.00',
        matchStatus: 'DISCREPANCY',
        note: 'Mismatch',
      },
    ],
  };
  const match = matchCompanyStandards(
    [
      makeField('product_name', 'Lays Classics Salted'),
      makeField('net_quantity', '50g'),
      makeField('manufacturer_details', "Lay's India Pvt Ltd"),
    ],
    { ...FOOD_CTX, productNameHint: "Lay's Classics Salted" },
    qr,
    catalog
  );

  assert.equal(match.matched, true);
  assert.equal(match.overallMatchStatus, 'PARTIAL_MISMATCH');
  assert.ok(match.comparisons.some((c) => c.attribute === 'Company Digital MRP' && c.status === 'MISMATCH'));
});

test('computePieChartSegments aggregates effective statuses and angles summing to 360', () => {
  const mockResults: RuleEvaluationResult[] = [
    {
      resultId: '1',
      ruleId: 'LMPC-R6-1B',
      title: 'Product Name',
      legalReference: 'LMPC Rule 6(1)(b)',
      severity: 'critical',
      status: 'PASS',
      expected: '',
      detected: '',
      confidence: 0.95,
      rationale: '',
      correctiveSuggestion: null,
      evidenceImageId: null,
      evidenceSide: null,
      boundingBox: null,
      needsHumanReview: false,
      humanReview: null,
    },
    {
      resultId: '2',
      ruleId: 'FSSAI-R5-LIC',
      title: 'FSSAI License',
      legalReference: 'FSSAI Reg 5(10)',
      severity: 'critical',
      status: 'FAIL',
      expected: '',
      detected: '',
      confidence: 0.9,
      rationale: '',
      correctiveSuggestion: null,
      evidenceImageId: null,
      evidenceSide: null,
      boundingBox: null,
      needsHumanReview: false,
      humanReview: null,
    },
    {
      resultId: '3',
      ruleId: 'LMPC-R6-1EA',
      title: 'USP',
      legalReference: 'LMPC Rule 6(1)(e)',
      severity: 'advisory',
      status: 'UNVERIFIED',
      expected: '',
      detected: '',
      confidence: 0.5,
      rationale: '',
      correctiveSuggestion: null,
      evidenceImageId: null,
      evidenceSide: null,
      boundingBox: null,
      needsHumanReview: true,
      humanReview: {
        reviewedBy: 'Inspector',
        reviewedAt: '2026-11-30T00:00:00.000Z',
        decision: 'PASS',
        note: 'Verified visually',
      },
    },
  ];

  const segments = computePieChartSegments(mockResults);
  const passSeg = segments.find((s) => s.status === 'PASS');
  const failSeg = segments.find((s) => s.status === 'FAIL');
  const unvSeg = segments.find((s) => s.status === 'UNVERIFIED');
  assert.equal(passSeg?.count, 2);
  assert.equal(failSeg?.count, 1);
  assert.equal(unvSeg?.count, 0);
  const lastEnd = segments[segments.length - 1].endAngle;
  assert.ok(Math.abs(lastEnd - 360) < 0.01);
});

test('buildPublicNotices and buildGovtPortalDossier surface critical notices and NCH/FSSAI URLs', () => {
  const nutrition = computeNutritionProfile([makeField('product_name', 'Salted Potato Chips')], FOOD_CTX);
  const fssai = verifyFssaiLicenseOriginality([makeField('fssai_license', '1001402202711')]);
  const legibility = evaluateTextLegibility([], FOOD_CTX);
  const companyMatch = matchCompanyStandards([], FOOD_CTX, {
    available: false,
    source: 'none',
    rawPayload: null,
    parsedDigitalData: null,
    comparisons: [],
  }, []);

  const notices = buildPublicNotices([], nutrition, fssai, legibility, companyMatch);
  assert.ok(notices.some((n) => n.noticeId === 'NTC-FSSAI-ORIG'));

  const dossier = buildGovtPortalDossier({
    productName: 'Classic Salted Potato Chips',
    brandOrSeller: 'Metro Mart',
    category: 'packaged_food',
    issueType: 'overcharging_mrp',
    description: 'Charged ₹55 over MRP ₹40',
    printedMrp: '40',
    chargedPrice: '55',
    location: { city: 'Indore', state: 'Madhya Pradesh', lat: 22.7196, lng: 75.8577, source: 'gps' },
    linkedAnalysisId: 'ANA-123',
    reporterName: 'Citizen',
    reporterContact: '9999999999',
  });
  assert.ok(dossier.targetPortal.url.includes('consumerhelpline.gov.in'));
  assert.ok(dossier.summaryText.includes('Classic Salted Potato Chips'));
  assert.ok(dossier.summaryText.includes('ANA-123'));
});

test('verifyFssaiLicenseOriginality and computeNutritionProfile return Not Applicable for non-food categories', () => {
  for (const cat of ['cosmetics', 'household_goods', 'pharma_otc'] as const) {
    const fssai = verifyFssaiLicenseOriginality([], undefined, cat);
    assert.equal(fssai.applicable, false);
    assert.equal(fssai.licenseTier, 'Not Applicable (Non-Food)');

    const nutri = computeNutritionProfile([], {
      productNameHint: 'Hand Cream',
      category: cat,
      origin: 'domestic',
      isWholesale: false,
    });
    assert.equal(nutri.available, false);
    assert.ok(nutri.alerts[0].includes('Non-Food Commodity'));
  }
});

test('matchCompanyStandards matches reordered uppercase product tokens like POTATO CHIPS CLASSIC SALTED', () => {
  const catalog: DatasetProduct[] = [
    {
      code: '8901491101837',
      productName: 'Classic Salted Potato Chips',
      brands: 'Uncle Chipps',
      quantity: '120 g',
      category: 'packaged_food',
      origin: 'domestic',
      manufacturingPlaces: 'Indore, India',
      origins: null,
      categoriesText: 'Potato chips',
      ingredientsText: 'Potatoes, Edible Vegetable Oil, Salt',
      labelsTags: [],
      scansCount: 15,
      sourceSplit: 'food.parquet',
      qrGroundTruthJson: '{"barcode":"8901491101837"}',
      images: [],
    },
  ];

  const match = matchCompanyStandards(
    [
      makeField('product_name', 'POTATO CHIPS CLASSIC SALTED'),
      makeField('net_quantity', '120g'),
      makeField('manufacturer_details', 'Uncle Chipps Foods Pvt Ltd'),
    ],
    { ...FOOD_CTX, productNameHint: 'POTATO CHIPS CLASSIC SALTED' },
    { available: false, source: 'none', rawPayload: null, parsedDigitalData: null, comparisons: [] },
    catalog
  );

  assert.equal(match.matched, true);
  const nameRow = match.comparisons.find((c) => c.attribute === 'Published Product Name');
  const qtyRow = match.comparisons.find((c) => c.attribute === 'Standard Net Quantity');
  assert.equal(nameRow?.status, 'MATCH');
  assert.equal(qtyRow?.status, 'MATCH');
  assert.equal(match.overallMatchStatus, 'MATCH');
});

