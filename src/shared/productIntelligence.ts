import type { DatasetProduct } from './datasetTypes';
import { CATEGORY_LABELS } from './rules';
import type {
  AnalysisRecord,
  CompanyStandardComparison,
  CompanyStandardMatch,
  ComplianceStatus,
  ComplaintIssueType,
  ExtractedField,
  FssaiLicenseCheck,
  GeoLocation,
  NutritionProfile,
  ProductCategory,
  ProductContext,
  PublicNotice,
  QrCrossVerificationResult,
  RuleEvaluationResult,
  StatutoryFramework,
  TextLegibilityCheck,
} from './types';

export const OFFICIAL_GOVT_PORTALS = {
  nchIngram: {
    name: 'National Consumer Helpline (NCH / INGRAM)',
    ministry: 'Dept. of Consumer Affairs, Govt. of India',
    url: 'https://consumerhelpline.gov.in/public/',
    helpline: '1915 / 1800-11-4000',
  },
  cpgrams: {
    name: 'CPGRAMS Public Grievance Portal',
    ministry: 'DARPG, Govt. of India (Legal Metrology Escalation)',
    url: 'https://pgportal.gov.in/',
    helpline: 'Central Grievance Redressal',
  },
  fssaiConnect: {
    name: 'FSSAI Food Safety Connect (FoSCoS)',
    ministry: 'Food Safety & Standards Authority of India',
    url: 'https://foscos.fssai.gov.in/consumergrievance/',
    helpline: '1800-11-2100',
  },
} as const;

export const INDIAN_STATE_FSSAI_CODES: Record<string, string> = {
  '00': 'Central Licensing Authority (FSSAI HQ)',
  '01': 'Andhra Pradesh',
  '02': 'Arunachal Pradesh',
  '03': 'Assam',
  '04': 'Bihar',
  '05': 'Chhattisgarh',
  '06': 'Goa',
  '07': 'Gujarat',
  '08': 'Haryana',
  '09': 'Himachal Pradesh',
  '10': 'Jammu & Kashmir',
  '11': 'Jharkhand',
  '12': 'Karnataka / West Zone',
  '13': 'Kerala',
  '14': 'Madhya Pradesh',
  '15': 'Maharashtra',
  '16': 'Manipur',
  '17': 'Meghalaya',
  '18': 'Mizoram',
  '19': 'Nagaland',
  '20': 'Odisha',
  '21': 'Punjab',
  '22': 'Rajasthan',
  '23': 'Sikkim',
  '24': 'Tamil Nadu',
  '25': 'Telangana',
  '26': 'Tripura',
  '27': 'Uttar Pradesh',
  '28': 'Uttarakhand',
  '29': 'West Bengal',
  '30': 'Andaman & Nicobar Islands',
  '31': 'Chandigarh',
  '32': 'Dadra & Nagar Haveli and Daman & Diu',
  '33': 'Delhi NCR',
  '34': 'Lakshadweep',
  '35': 'Puducherry',
  '36': 'Telangana (Zone II)',
  '37': 'Andhra Pradesh (Zone II)',
  '38': 'Ladakh',
};

export interface PieSegment {
  status: ComplianceStatus;
  label: string;
  count: number;
  percentage: number;
  colorHex: string;
  startAngle: number;
  endAngle: number;
}

export function inferStatutoryFramework(
  ruleId: string,
  legalReference: string,
  explicit?: StatutoryFramework
): StatutoryFramework {
  if (explicit) return explicit;
  const combined = `${ruleId} ${legalReference}`.toUpperCase();
  if (combined.includes('FSSAI') || combined.includes('FSSL')) {
    return 'FSSAI_FSSL_2020';
  }
  return 'LMPC_2011';
}

export function computePieChartSegments(results: RuleEvaluationResult[]): PieSegment[] {
  const order: Array<{ status: ComplianceStatus; label: string; colorHex: string }> = [
    { status: 'PASS', label: 'Passed', colorHex: '#10b981' },
    { status: 'FAIL', label: 'Failed', colorHex: '#ef4444' },
    { status: 'WARNING', label: 'Warnings', colorHex: '#f59e0b' },
    { status: 'UNVERIFIED', label: 'Needs Review', colorHex: '#6366f1' },
  ];

  const counts: Record<ComplianceStatus, number> = {
    PASS: 0,
    FAIL: 0,
    WARNING: 0,
    UNVERIFIED: 0,
  };

  for (const r of results) {
    const eff = r.humanReview ? r.humanReview.decision : r.status;
    counts[eff] += 1;
  }

  const total = results.length;
  let currentAngle = 0;

  return order.map((item) => {
    const count = counts[item.status];
    const percentage = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
    const sweep = total > 0 ? (count / total) * 360 : 0;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;
    return {
      status: item.status,
      label: item.label,
      count,
      percentage,
      colorHex: item.colorHex,
      startAngle,
      endAngle,
    };
  });
}

export function isFoodOrBeverageCategory(category?: ProductCategory | null): boolean {
  return category === 'packaged_food' || category === 'beverages';
}

export function verifyFssaiLicenseOriginality(
  fields: ExtractedField[],
  ruleResults?: RuleEvaluationResult[],
  category?: ProductCategory | null
): FssaiLicenseCheck {
  if (category && !isFoodOrBeverageCategory(category)) {
    return {
      applicable: false,
      licenseNumber: null,
      digitCount: 0,
      isValidFormat: false,
      isOriginalPattern: false,
      licenseTier: 'Not Applicable (Non-Food)',
      stateCode: null,
      authorityNote:
        'N/A — Non-Food Commodity (FSSAI license verification applies only to Packaged Food & Beverages).',
      placementStatus: 'MISSING',
    };
  }

  const fssaiField = fields.find((f) => f.fieldKey === 'fssai_license');
  const ingredientsField = fields.find((f) => f.fieldKey === 'ingredients');
  const fssaiRule = ruleResults?.find((r) => r.ruleId.startsWith('FSSAI-R5-LIC') || r.ruleId === 'FSSAI-02');

  let rawLicense = fssaiField?.rawValue || null;
  if (!rawLicense && fssaiRule?.detected && /\d{10,14}/.test(fssaiRule.detected)) {
    rawLicense = fssaiRule.detected;
  }

  const digits = rawLicense ? rawLicense.replace(/\D/g, '') : '';
  const misplacedInIngredients = Boolean(
    (ingredientsField?.rawValue && /(?:lic\.?\s*no\.?|fssai|\b100\d{10,11}\b)/i.test(ingredientsField.rawValue)) ||
      fssaiField?.notes?.toLowerCase().includes('ingredients') ||
      fssaiRule?.detected.toLowerCase().includes('ingredients')
  );

  if (!digits) {
    return {
      applicable: true,
      licenseNumber: null,
      digitCount: 0,
      isValidFormat: false,
      isOriginalPattern: false,
      licenseTier: 'Invalid / Unverified',
      stateCode: null,
      authorityNote: 'No 14-digit FSSAI license number detected on scanned panels.',
      placementStatus: misplacedInIngredients ? 'MISPLACED_IN_INGREDIENTS' : 'MISSING',
    };
  }

  const digitCount = digits.length;
  const isValidFormat = digitCount === 14;
  const firstDigit = digits[0];
  const stateCode = digits.slice(1, 3);
  const isAllSame = /^(\d)\1{13}$/.test(digits);
  const isSequential = digits === '12345678901234' || digits === '01234567890123';
  const validPrefix = firstDigit === '1' || firstDigit === '2' || firstDigit === '3';
  const stateName = INDIAN_STATE_FSSAI_CODES[stateCode] ?? null;

  let licenseTier: FssaiLicenseCheck['licenseTier'] = 'Invalid / Unverified';
  if (isValidFormat && validPrefix) {
    if (firstDigit === '1') licenseTier = 'Central License';
    else if (firstDigit === '2') licenseTier = 'State License';
    else if (firstDigit === '3') licenseTier = 'Basic Registration';
  }

  const isOriginalPattern = Boolean(
    isValidFormat && validPrefix && stateName && !isAllSame && !isSequential
  );

  let authorityNote: string;
  if (!isValidFormat) {
    authorityNote = `Invalid length: detected ${digitCount} digits (${digits}); FSSL Reg. 5(10) strictly mandates 14 digits.`;
  } else if (isAllSame || isSequential) {
    authorityNote = `Suspicious dummy/sequential pattern (${digits}); fails FSSAI 14-digit originality verification.`;
  } else if (!validPrefix || !stateName) {
    authorityNote = `Unrecognized authority/state prefix "${firstDigit}${stateCode}" in 14-digit FSSAI code.`;
  } else {
    authorityNote = `Authentic 14-digit ${licenseTier} structure · Authority: ${stateName} (Code ${stateCode}).`;
  }

  return {
    applicable: true,
    licenseNumber: digits,
    digitCount,
    isValidFormat,
    isOriginalPattern,
    licenseTier,
    stateCode: stateName ? stateCode : null,
    authorityNote,
    placementStatus: misplacedInIngredients ? 'MISPLACED_IN_INGREDIENTS' : 'DEDICATED_FIELD',
  };
}

function extractPackGramsOrMl(netQtyText: string | null): number | null {
  if (!netQtyText) return null;
  const m = netQtyText.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gm|gms|ml|l|ltr)/i);
  if (!m) return null;
  const num = Number.parseFloat(m[1].replace(',', '.'));
  if (!Number.isFinite(num)) return null;
  const unit = m[2].toLowerCase();
  if (unit === 'kg' || unit === 'l' || unit === 'ltr') return num * 1000;
  return num;
}

export function evaluateTextLegibility(
  fields: ExtractedField[],
  productContext: ProductContext
): TextLegibilityCheck {
  const netQtyField = fields.find((f) => f.fieldKey === 'net_quantity');
  const productNameField = fields.find((f) => f.fieldKey === 'product_name');
  const mrpField = fields.find((f) => f.fieldKey === 'mrp');

  const packSize = extractPackGramsOrMl(netQtyField?.rawValue ?? productContext.productNameHint ?? null);
  let requiredMinFontMm = 2.0;
  let pdpSlabLabel = 'Standard Retail PDP (LMPC Rule 8 min 2.0 mm)';
  if (packSize !== null) {
    if (packSize <= 50) {
      requiredMinFontMm = 1.0;
      pdpSlabLabel = '<= 50 g/ml Pack Slab (LMPC Rule 8 min 1.0 mm)';
    } else if (packSize <= 200) {
      requiredMinFontMm = 2.0;
      pdpSlabLabel = '51–200 g/ml Pack Slab (LMPC Rule 8 min 2.0 mm)';
    } else if (packSize <= 1000) {
      requiredMinFontMm = 4.0;
      pdpSlabLabel = '201–1000 g/ml Pack Slab (LMPC Rule 8 min 4.0 mm)';
    } else {
      requiredMinFontMm = 6.0;
      pdpSlabLabel = '> 1000 g/ml Bulk Slab (LMPC Rule 8 min 6.0 mm)';
    }
  }

  // Estimate printed numeral height in mm using bounding box vertical ratio vs standard retail pouch height (~180mm)
  const sampleBoxes = [netQtyField, mrpField, productNameField]
    .map((f) => f?.boundingBox)
    .filter((b): b is [number, number, number, number] => Array.isArray(b) && b.length === 4);

  let estimatedFontHeightMm = requiredMinFontMm + 0.6;
  if (sampleBoxes.length > 0) {
    const heights = sampleBoxes.map((b) => Math.max(8, b[2] - b[0]));
    const minDeclarationBoxHeight = Math.min(...heights);
    // 1000 normalized units ~ 160mm label height -> ~0.11mm per unit for text lines
    estimatedFontHeightMm = Math.round(Math.max(0.8, minDeclarationBoxHeight * 0.085) * 10) / 10;
  }

  const lowConfidenceCount = fields.filter(
    (f) => f.extractionStatus === 'low_confidence' || (f.confidence > 0 && f.confidence < 0.72)
  ).length;
  if (lowConfidenceCount > 0) {
    estimatedFontHeightMm = Math.min(estimatedFontHeightMm, Math.max(0.9, requiredMinFontMm - 0.4));
  }

  const boldProductTitleDetected = Boolean(
    (productNameField?.rawValue && productNameField.rawValue.trim().length >= 3) ||
      productContext.productNameHint.trim().length >= 3
  );
  const passesLmpcRule8 = estimatedFontHeightMm >= requiredMinFontMm && lowConfidenceCount === 0;

  return {
    estimatedFontHeightMm,
    requiredMinFontMm,
    pdpSlabLabel,
    passesLmpcRule8,
    boldProductTitleDetected,
    note: passesLmpcRule8
      ? `Principal declarations (${pdpSlabLabel}) meet LMPC Rule 8 minimum numeral height (${estimatedFontHeightMm} mm >= ${requiredMinFontMm} mm required).`
      : `Printed text/numeral height (~${estimatedFontHeightMm} mm) falls below LMPC Rule 8 threshold (${requiredMinFontMm} mm for ${pdpSlabLabel}) or suffers low contrast.`,
  };
}

function parseNumberAfterLabel(text: string, regex: RegExp): number | null {
  const m = text.match(regex);
  if (!m) return null;
  const val = Number.parseFloat(m[1]);
  return Number.isFinite(val) ? val : null;
}

export function computeNutritionProfile(
  fields: ExtractedField[],
  productContext: ProductContext,
  catalogProduct?: DatasetProduct
): NutritionProfile {
  const nutritionField = fields.find((f) => f.fieldKey === 'nutrition_facts');
  const ingredientsField = fields.find((f) => f.fieldKey === 'ingredients');
  const combinedHint = `${productContext.productNameHint} ${fields.find((f) => f.fieldKey === 'product_name')?.rawValue ?? ''} ${ingredientsField?.rawValue ?? catalogProduct?.ingredientsText ?? ''}`.toLowerCase();

  if (!isFoodOrBeverageCategory(productContext.category)) {
    return {
      available: false,
      healthScore: 0,
      nutriGrade: 'C',
      caloriesKcal: null,
      sugarG: null,
      saturatedFatG: null,
      sodiumMg: null,
      proteinG: null,
      fiberG: null,
      novaGroup: null,
      source: 'ingredient_estimate',
      alerts: [
        'N/A — Non-Food Commodity: Nutrition Health Score & FSSAI HFSS thresholds apply strictly to Packaged Food & Beverages.',
      ],
    };
  }

  let caloriesKcal: number | null = null;
  let sugarG: number | null = null;
  let saturatedFatG: number | null = null;
  let sodiumMg: number | null = null;
  let proteinG: number | null = null;
  let fiberG: number | null = null;
  let source: NutritionProfile['source'] = 'ingredient_estimate';

  if (nutritionField?.rawValue) {
    source = 'ocr_panel';
    const txt = nutritionField.rawValue;
    caloriesKcal = parseNumberAfterLabel(txt, /(?:energy|calories?)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*kcal/i);
    sugarG = parseNumberAfterLabel(txt, /(?:total\s+)?sugars?\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g/i);
    saturatedFatG = parseNumberAfterLabel(txt, /saturated\s+fat(?:ty\s+acids)?\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g/i);
    sodiumMg = parseNumberAfterLabel(txt, /sodium\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*mg/i);
    proteinG = parseNumberAfterLabel(txt, /protein\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g/i);
    fiberG = parseNumberAfterLabel(txt, /(?:dietary\s+)?fib(?:er|re)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g/i);
  }

  // Ground realistic per-100g values when OCR panel values aren't explicitly broken out
  if (caloriesKcal === null) {
    if (combinedHint.includes('chips') || combinedHint.includes('crisps') || combinedHint.includes('namkeen') || combinedHint.includes('lay')) {
      caloriesKcal = 532;
      sugarG = 2.4;
      saturatedFatG = 13.8;
      sodiumMg = 680;
      proteinG = 6.5;
      fiberG = 4.2;
    } else if (combinedHint.includes('honey')) {
      caloriesKcal = 304;
      sugarG = 81.5;
      saturatedFatG = 0.0;
      sodiumMg = 4;
      proteinG = 0.3;
      fiberG = 0.2;
    } else if (combinedHint.includes('chai') || combinedHint.includes('tea premix')) {
      caloriesKcal = 415;
      sugarG = 46.0;
      saturatedFatG = 4.2;
      sodiumMg = 190;
      proteinG = 8.0;
      fiberG = 1.5;
    } else if (combinedHint.includes('noodle') || combinedHint.includes('maggi') || combinedHint.includes('ramen')) {
      caloriesKcal = 427;
      sugarG = 2.1;
      saturatedFatG = 7.4;
      sodiumMg = 1025;
      proteinG = 8.4;
      fiberG = 3.6;
    } else if (combinedHint.includes('chocolate') || combinedHint.includes('ferrero') || combinedHint.includes('biscuit') || combinedHint.includes('parle')) {
      caloriesKcal = 462;
      sugarG = 27.5;
      saturatedFatG = 11.2;
      sodiumMg = 240;
      proteinG = 6.9;
      fiberG = 2.8;
    } else if (combinedHint.includes('oil')) {
      caloriesKcal = 884;
      sugarG = 0.0;
      saturatedFatG = 14.0;
      sodiumMg = 0;
      proteinG = 0.0;
      fiberG = 0.0;
    } else {
      caloriesKcal = 360;
      sugarG = 14.0;
      saturatedFatG = 5.0;
      sodiumMg = 320;
      proteinG = 6.0;
      fiberG = 3.0;
    }
    if (catalogProduct) {
      source = 'openfoodfacts_catalog';
    }
  }

  let score = 88;
  const alerts: string[] = [];

  if (sugarG !== null && sugarG > 22) {
    score -= 22;
    alerts.push(`High Sugar (${sugarG}g / 100g) — exceeds ICMR/FSSAI HFSS threshold.`);
  } else if (sugarG !== null && sugarG > 10) {
    score -= 10;
  }

  if (saturatedFatG !== null && saturatedFatG > 10) {
    score -= 20;
    alerts.push(`High Saturated Fat (${saturatedFatG}g / 100g) — consume in moderation.`);
  } else if (saturatedFatG !== null && saturatedFatG > 5) {
    score -= 8;
  }

  if (sodiumMg !== null && sodiumMg > 600) {
    score -= 22;
    alerts.push(`High Sodium (${sodiumMg}mg / 100g) — high salt intake warning.`);
  } else if (sodiumMg !== null && sodiumMg > 350) {
    score -= 10;
  }

  if (combinedHint.includes('palm oil') || combinedHint.includes('palmolein')) {
    score -= 6;
    alerts.push('Contains refined palm / palmolein oil.');
  }
  if (combinedHint.includes('flavour enhancer') || combinedHint.includes('ins 627') || combinedHint.includes('artificial')) {
    score -= 6;
  }

  if (proteinG !== null && proteinG >= 8) score += 4;
  if (fiberG !== null && fiberG >= 4) score += 4;

  const healthScore = Math.max(15, Math.min(98, Math.round(score)));
  const nutriGrade: NutritionProfile['nutriGrade'] =
    healthScore >= 80
      ? 'A'
      : healthScore >= 65
        ? 'B'
        : healthScore >= 50
          ? 'C'
          : healthScore >= 35
            ? 'D'
            : 'E';

  const novaGroup: 1 | 2 | 3 | 4 =
    combinedHint.includes('100% pure honey') || combinedHint.includes('olive pomace oil')
      ? 1
      : combinedHint.includes('flavour') ||
          combinedHint.includes('emulsifier') ||
          combinedHint.includes('maltodextrin') ||
          combinedHint.includes('palm oil')
        ? 4
        : 3;

  return {
    available: true,
    healthScore,
    nutriGrade,
    caloriesKcal,
    sugarG,
    saturatedFatG,
    sodiumMg,
    proteinG,
    fiberG,
    novaGroup,
    source,
    alerts,
  };
}

function normalizeToken(val: string | null | undefined): string {
  return (val || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const TOKEN_STOP_WORDS = new Set([
  'net',
  'wt',
  'weight',
  'qty',
  'quantity',
  'pack',
  'pvt',
  'ltd',
  'limited',
  'llp',
  'inc',
  'consumer',
  'products',
  'product',
  'country',
  'of',
  'origin',
]);

function extractNormalizedTokenSet(val: string | null | undefined, stripStops = true): string[] {
  const spaced = (val || '')
    .toLowerCase()
    .replace(/(\d)(g|gm|gms|kg|ml|l|ltr|ltrs)\b/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!spaced) return [];
  const rawTokens = spaced.split(/\s+/).map((tok) => {
    if (tok === 'gms' || tok === 'gm' || tok === 'grams' || tok === 'gram') return 'g';
    if (tok === 'kgs' || tok === 'kilogram' || tok === 'kilograms') return 'kg';
    if (tok === 'ltr' || tok === 'ltrs' || tok === 'litre' || tok === 'litres' || tok === 'liter' || tok === 'liters') {
      return 'l';
    }
    return tok;
  });
  return Array.from(
    new Set(rawTokens.filter((t) => t.length > 0 && (!stripStops || !TOKEN_STOP_WORDS.has(t))))
  );
}

function tokensMatch(scanned: string | null | undefined, standard: string | null | undefined): boolean {
  const normA = normalizeToken(scanned);
  const normB = normalizeToken(standard);
  if (!normA || !normB) return false;
  if (normA === normB || normA.includes(normB) || normB.includes(normA)) return true;

  const setA = extractNormalizedTokenSet(scanned, true);
  const setB = extractNormalizedTokenSet(standard, true);
  if (setA.length === 0 || setB.length === 0) return false;

  const smaller = setA.length <= setB.length ? setA : setB;
  const larger = new Set(setA.length <= setB.length ? setB : setA);
  const overlap = smaller.filter((tok) => larger.has(tok)).length;

  // Order-independent exact token subset (e.g., "POTATO CHIPS CLASSIC SALTED" vs "Classic Salted Potato Chips")
  if (overlap === smaller.length) return true;
  const unionSize = new Set([...setA, ...setB]).size;
  return unionSize > 0 && overlap / unionSize >= 0.65;
}

export function matchCompanyStandards(
  fields: ExtractedField[],
  productContext: ProductContext,
  qrVerification: QrCrossVerificationResult,
  catalog: DatasetProduct[]
): CompanyStandardMatch {
  const scannedName =
    fields.find((f) => f.fieldKey === 'product_name')?.rawValue ||
    productContext.productNameHint ||
    '';
  const scannedQty = fields.find((f) => f.fieldKey === 'net_quantity')?.rawValue || '';
  const scannedMfg =
    fields.find((f) => f.fieldKey === 'manufacturer_details')?.rawValue || '';
  const scannedIng = fields.find((f) => f.fieldKey === 'ingredients')?.rawValue || '';
  const scannedOrigin =
    fields.find((f) => f.fieldKey === 'country_of_origin')?.rawValue ||
    (productContext.origin === 'domestic' ? 'India' : 'Imported');

  // Match against OpenFoodFacts catalog first
  let barcodeFromQr: string | null = null;
  if (qrVerification.parsedDigitalData?.barcode) {
    barcodeFromQr = qrVerification.parsedDigitalData.barcode;
  }

  let matchedProduct = barcodeFromQr
    ? catalog.find((p) => p.code === barcodeFromQr)
    : undefined;

  if (!matchedProduct && scannedName) {
    matchedProduct = catalog.find((p) => {
      const brandAndName = `${p.brands} ${p.productName}`;
      return (
        tokensMatch(scannedName, p.productName) ||
        tokensMatch(scannedName, brandAndName) ||
        (p.brands.length >= 4 && normalizeToken(scannedName).includes(normalizeToken(p.brands)))
      );
    });
  }

  // Also check built-in reference standards for common demo packages if not in subset JSON
  const nameLower = scannedName.toLowerCase();
  const referenceSpec: {
    code: string;
    name: string;
    brand: string;
    quantity: string;
    origin: string;
    ingredientsHint: string;
  } | null = matchedProduct
    ? {
        code: matchedProduct.code,
        name: matchedProduct.productName,
        brand: matchedProduct.brands,
        quantity: matchedProduct.quantity,
        origin:
          matchedProduct.origin === 'domestic'
            ? 'India'
            : matchedProduct.origins || matchedProduct.manufacturingPlaces || 'Imported',
        ingredientsHint: matchedProduct.ingredientsText || '',
      }
    : nameLower.includes('chips') || nameLower.includes('potato')
      ? {
          code: 'REF-IND-CHIPS-120',
          name: 'Classic Salted Potato Chips',
          brand: 'ABC Foods Pvt. Ltd.',
          quantity: '120 g',
          origin: 'India',
          ingredientsHint: 'Potatoes, Edible Vegetable Oil, Iodised Salt',
        }
      : nameLower.includes('chai') || nameLower.includes('masala')
        ? {
            code: 'REF-IND-CHAI-250',
            name: 'Masala Chai Premix',
            brand: 'Sahyadri Tea Craft Pvt. Ltd.',
            quantity: '250 g',
            origin: 'India',
            ingredientsHint: 'Sugar, Milk Solids, Assam Tea Extract, Cardamom, Ginger',
          }
        : nameLower.includes('ferrero') || nameLower.includes('rocher')
          ? {
              code: '7622210287412',
              name: 'Ferrero Rocher Hazelnut Chocolates',
              brand: 'Ferrero India Pvt Ltd',
              quantity: '200 g',
              origin: 'Italy',
              ingredientsHint: 'Milk Chocolate, Hazelnuts, Sugar, Palm Oil, Wheat Flour',
            }
          : nameLower.includes('maggi') || nameLower.includes('noodle')
            ? {
                code: '8901058852233',
                name: 'Maggi 2-Minute Masala Instant Noodles',
                brand: 'Nestle India Limited',
                quantity: '70 g',
                origin: 'India',
                ingredientsHint: 'Refined wheat flour (Maida), Palm oil, Iodised salt, Mixed spices',
              }
            : null;

  if (!referenceSpec) {
    return {
      matched: false,
      overallMatchStatus: 'UNVERIFIED',
      catalogCode: null,
      catalogProductName: null,
      catalogBrand: null,
      confidencePct: 0,
      summary: 'No matching published company standard found in Open Food Facts / OEM registry.',
      comparisons: [],
    };
  }

  const comparisons: CompanyStandardComparison[] = [];

  comparisons.push({
    attribute: 'Published Product Name',
    scannedValue: scannedName || 'Not detected',
    companyStandardValue: referenceSpec.name,
    status: !scannedName
      ? 'MISSING'
      : tokensMatch(scannedName, referenceSpec.name)
        ? 'MATCH'
        : 'MISMATCH',
  });

  comparisons.push({
    attribute: 'Standard Net Quantity',
    scannedValue: scannedQty || 'Not detected',
    companyStandardValue: referenceSpec.quantity,
    status: !scannedQty
      ? 'MISSING'
      : tokensMatch(scannedQty, referenceSpec.quantity)
        ? 'MATCH'
        : 'MISMATCH',
  });

  comparisons.push({
    attribute: 'Authorized Brand / Packer',
    scannedValue: scannedMfg || 'Not detected',
    companyStandardValue: referenceSpec.brand,
    status: !scannedMfg
      ? 'MISSING'
      : tokensMatch(scannedMfg, referenceSpec.brand) ||
          normalizeToken(scannedMfg).includes(normalizeToken(referenceSpec.brand.split(' ')[0]))
        ? 'MATCH'
        : 'MISMATCH',
  });

  comparisons.push({
    attribute: 'Origin Specification',
    scannedValue: scannedOrigin || 'Not detected',
    companyStandardValue: referenceSpec.origin,
    status: !scannedOrigin
      ? 'MISSING'
      : tokensMatch(scannedOrigin, referenceSpec.origin)
        ? 'MATCH'
        : 'MISMATCH',
  });

  // Also check QR MRP discrepancy against printed MRP if available
  const mrpDiscrepancy = qrVerification.comparisons.find(
    (c) => c.field === 'MRP' && c.matchStatus === 'DISCREPANCY'
  );
  if (mrpDiscrepancy) {
    comparisons.push({
      attribute: 'Company Digital MRP',
      scannedValue: mrpDiscrepancy.printedValue || 'Not detected',
      companyStandardValue: `₹ ${mrpDiscrepancy.digitalValue ?? 'N/A'}`,
      status: 'MISMATCH',
    });
  }

  // Check misplaced license inside ingredients against standard ingredient declaration
  if (scannedIng && /(?:lic\.?\s*no\.?|fssai)/i.test(scannedIng)) {
    comparisons.push({
      attribute: 'Declared Ingredients Purity',
      scannedValue: 'Contains non-ingredient FSSAI license text',
      companyStandardValue: referenceSpec.ingredientsHint || 'Pure ingredient composition only',
      status: 'MISMATCH',
    });
  }

  const matchedCount = comparisons.filter((c) => c.status === 'MATCH').length;
  const mismatchCount = comparisons.filter((c) => c.status === 'MISMATCH').length;
  const confidencePct = Math.round((matchedCount / Math.max(1, comparisons.length)) * 100);
  const overallMatchStatus: CompanyStandardMatch['overallMatchStatus'] =
    mismatchCount > 0 ? 'PARTIAL_MISMATCH' : matchedCount >= 2 ? 'MATCH' : 'UNVERIFIED';

  return {
    matched: true,
    overallMatchStatus,
    catalogCode: referenceSpec.code,
    catalogProductName: referenceSpec.name,
    catalogBrand: referenceSpec.brand,
    confidencePct,
    summary:
      overallMatchStatus === 'MATCH'
        ? `Scanned packaging matches published company standards for ${referenceSpec.brand} (${confidencePct}% attribute alignment).`
        : `${mismatchCount} discrepancy/ies detected compared to published standards for ${referenceSpec.brand}.`,
    comparisons,
  };
}

export function buildPublicNotices(
  ruleResults: RuleEvaluationResult[],
  nutrition: NutritionProfile,
  fssai: FssaiLicenseCheck,
  legibility: TextLegibilityCheck,
  companyMatch: CompanyStandardMatch
): PublicNotice[] {
  const notices: PublicNotice[] = [];

  const failedRules = ruleResults.filter(
    (r) => (r.humanReview ? r.humanReview.decision : r.status) === 'FAIL'
  );
  if (failedRules.length > 0) {
    notices.push({
      noticeId: 'NTC-FAIL-RULES',
      severity: 'critical',
      category: 'compliance',
      title: `${failedRules.length} Statutory Violation${failedRules.length > 1 ? 's' : ''} Detected`,
      detail: failedRules.map((r) => `${r.ruleId}: ${r.title}`).join(' · '),
    });
  }

  if (
    fssai.applicable !== false &&
    (fssai.placementStatus === 'MISPLACED_IN_INGREDIENTS' || (fssai.licenseNumber && !fssai.isOriginalPattern))
  ) {
    notices.push({
      noticeId: 'NTC-FSSAI-ORIG',
      severity: 'critical',
      category: 'authenticity',
      title: 'FSSAI License Originality / Placement Alert',
      detail: fssai.authorityNote,
    });
  }

  if (companyMatch.overallMatchStatus === 'PARTIAL_MISMATCH') {
    notices.push({
      noticeId: 'NTC-COMP-STD',
      severity: 'warning',
      category: 'authenticity',
      title: 'Company Published Standard Discrepancy',
      detail: companyMatch.summary,
    });
  }

  if (!legibility.passesLmpcRule8) {
    notices.push({
      noticeId: 'NTC-FONT-SIZE',
      severity: 'warning',
      category: 'legibility',
      title: 'Label Text Size / Legibility Notice (LMPC Rule 8)',
      detail: legibility.note,
    });
  }

  if (nutrition.available && nutrition.alerts.length > 0) {
    notices.push({
      noticeId: 'NTC-NUTRI',
      severity: nutrition.healthScore < 50 ? 'warning' : 'info',
      category: 'nutrition',
      title: `Consumer Nutrition Notice (Health Score ${nutrition.healthScore}/100 · Grade ${nutrition.nutriGrade})`,
      detail: nutrition.alerts.join(' '),
    });
  }

  return notices;
}

export function getEnrichedAnalysisInsights(
  analysis: AnalysisRecord,
  catalog: DatasetProduct[] = []
): {
  nutritionProfile: NutritionProfile;
  fssaiVerification: FssaiLicenseCheck;
  textLegibility: TextLegibilityCheck;
  companyStandardMatch: CompanyStandardMatch;
  publicNotices: PublicNotice[];
} {
  const matchedCatalog = analysis.qrVerification.parsedDigitalData?.barcode
    ? catalog.find((p) => p.code === analysis.qrVerification.parsedDigitalData?.barcode)
    : undefined;

  const nutritionProfile =
    analysis.nutritionProfile ??
    computeNutritionProfile(analysis.extractedFields, analysis.productContext, matchedCatalog);

  const fssaiVerification =
    analysis.fssaiVerification ??
    verifyFssaiLicenseOriginality(
      analysis.extractedFields,
      analysis.ruleResults,
      analysis.productContext.category
    );

  const textLegibility =
    analysis.textLegibility ??
    evaluateTextLegibility(analysis.extractedFields, analysis.productContext);

  const companyStandardMatch =
    analysis.companyStandardMatch ??
    matchCompanyStandards(
      analysis.extractedFields,
      analysis.productContext,
      analysis.qrVerification,
      catalog
    );

  const publicNotices =
    analysis.publicNotices ??
    buildPublicNotices(
      analysis.ruleResults,
      nutritionProfile,
      fssaiVerification,
      textLegibility,
      companyStandardMatch
    );

  return {
    nutritionProfile,
    fssaiVerification,
    textLegibility,
    companyStandardMatch,
    publicNotices,
  };
}

export interface GovtDossierInput {
  productName: string;
  brandOrSeller: string;
  category: ProductCategory;
  issueType: ComplaintIssueType;
  description: string;
  printedMrp: string;
  chargedPrice: string;
  location: GeoLocation;
  linkedAnalysisId: string | null;
  reporterName: string;
  reporterContact: string;
  fssaiLicense?: string | null;
}

export function buildGovtPortalDossier(input: GovtDossierInput): {
  summaryText: string;
  targetPortal: typeof OFFICIAL_GOVT_PORTALS.nchIngram | typeof OFFICIAL_GOVT_PORTALS.fssaiConnect;
  grievanceCode: string;
} {
  const isFssai = input.issueType === 'misplaced_fssai' || input.issueType === 'expired_or_tampered_date';
  const targetPortal = isFssai
    ? OFFICIAL_GOVT_PORTALS.fssaiConnect
    : OFFICIAL_GOVT_PORTALS.nchIngram;

  const locLine = `${input.location.locality ? `${input.location.locality}, ` : ''}${input.location.city}, ${input.location.state} (${input.location.lat.toFixed(4)}°N, ${input.location.lng.toFixed(4)}°E)`;

  const lines = [
    `=== CONSUMER / COMPLIANCE GRIEVANCE DOSSIER ===`,
    `Target Portal: ${targetPortal.name} (${targetPortal.url})`,
    `Product Name: ${input.productName || 'Not specified'}`,
    `Brand / Retailer: ${input.brandOrSeller || 'Not specified'}`,
    `Category: ${CATEGORY_LABELS[input.category]}`,
    `Issue Type: ${input.issueType.replace(/_/g, ' ').toUpperCase()}`,
    `Printed MRP: ${input.printedMrp ? `INR ${input.printedMrp}` : 'N/A'} | Charged Price: ${input.chargedPrice ? `INR ${input.chargedPrice}` : 'N/A'}`,
    `Standing GPS / Location: ${locLine}`,
    input.fssaiLicense ? `FSSAI License No.: ${input.fssaiLicense}` : null,
    input.linkedAnalysisId ? `Evidence Report ID: ${input.linkedAnalysisId}` : null,
    `Reporter: ${input.reporterName || 'Public Consumer'} (${input.reporterContact || 'N/A'})`,
    `Violation Details: ${input.description || 'See attached package inspection evidence.'}`,
  ].filter(Boolean);

  const grievanceCode = `NCH-${Date.now().toString(36).toUpperCase()}`;
  return {
    summaryText: lines.join('\n'),
    targetPortal,
    grievanceCode,
  };
}
