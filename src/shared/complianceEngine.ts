import type {
  ComplianceStatus,
  DeclarationFieldKey,
  ExtractedField,
  OverallReportStatus,
  ProductContext,
  QrComparisonItem,
  QrCrossVerificationResult,
  RuleDefinition,
  RuleEvaluationResult,
  SummaryCounts,
} from './types';
import { inferStatutoryFramework, verifyFssaiLicenseOriginality } from './productIntelligence';

export function validateConfidence(confidence: number): number {
  if (typeof confidence !== 'number' || Number.isNaN(confidence)) {
    throw new Error('Invalid confidence value: must be a finite number on [0, 1].');
  }
  if (confidence < 0 || confidence > 1) {
    throw new Error(`Out-of-range confidence value ${confidence}: expected [0, 1].`);
  }
  return Number(confidence.toFixed(4));
}

export interface ParsedNetQuantity {
  valid: boolean;
  value: number | null;
  unit: string | null;
  isStandardSi: boolean;
  reason: string;
}

const STANDARD_SI_UNITS = new Set([
  'g',
  'gm',
  'gms',
  'gram',
  'grams',
  'kg',
  'kilogram',
  'kilograms',
  'mg',
  'ml',
  'l',
  'ltr',
  'litre',
  'litres',
  'liter',
  'liters',
  'n',
  'u',
  'pc',
  'pcs',
  'piece',
  'pieces',
  'unit',
  'units',
  'm',
  'cm',
]);

const NON_SI_UNITS = new Set(['oz', 'fl oz', 'lb', 'lbs', 'pound', 'pounds', 'inch', 'inches', 'gal']);

export function parseNetQuantitySI(raw: string | null): ParsedNetQuantity {
  if (!raw || !raw.trim()) {
    return { valid: false, value: null, unit: null, isStandardSi: false, reason: 'No net quantity text detected.' };
  }

  const normalized = raw
    .replace(/ग्राम/g, 'g')
    .replace(/किलोग्राम/g, 'kg')
    .replace(/मिलीलीटर/g, 'ml')
    .replace(/लीटर/g, 'L')
    .trim();

  const match = normalized.match(/(\d+(?:[.,]\d+)?)\s*(fl\s*oz|[a-zA-Z]+)/i);
  if (!match) {
    return {
      valid: false,
      value: null,
      unit: null,
      isStandardSi: false,
      reason: `Could not parse numeric quantity and unit from "${raw}".`,
    };
  }

  const numericValue = Number.parseFloat(match[1].replace(',', '.'));
  const unitRaw = match[2].toLowerCase().replace(/\s+/g, ' ');

  if (Number.isNaN(numericValue) || numericValue <= 0) {
    return {
      valid: false,
      value: null,
      unit: unitRaw,
      isStandardSi: false,
      reason: `Invalid numeric quantity "${match[1]}".`,
    };
  }

  if (NON_SI_UNITS.has(unitRaw)) {
    return {
      valid: true,
      value: numericValue,
      unit: unitRaw,
      isStandardSi: false,
      reason: `Non-SI imperial unit "${match[2]}" detected; LMPC Rule 13 requires metric SI units (g, kg, ml, L, or N).`,
    };
  }

  const isSi = STANDARD_SI_UNITS.has(unitRaw);
  return {
    valid: isSi,
    value: numericValue,
    unit: unitRaw,
    isStandardSi: isSi,
    reason: isSi
      ? `Valid SI metric declaration: ${numericValue} ${match[2]}.`
      : `Unrecognized measurement unit "${match[2]}".`,
  };
}

export interface ParsedMrp {
  valid: boolean;
  amount: number | null;
  hasInclusiveTaxPhrase: boolean;
  hasCurrencyIndicator: boolean;
  reason: string;
}

export function parseMrpValue(raw: string | null): ParsedMrp {
  if (!raw || !raw.trim()) {
    return {
      valid: false,
      amount: null,
      hasInclusiveTaxPhrase: false,
      hasCurrencyIndicator: false,
      reason: 'MRP text not detected.',
    };
  }

  const hasCurrencyIndicator = /(?:₹|rs\.?|inr|रु\.?)/i.test(raw);
  const amountMatch = raw.match(/(?:₹|rs\.?|inr|mrp[:\s]*)\s*(\d+(?:[.,]\d{1,2})?)/i) ?? raw.match(/(\d+(?:[.,]\d{1,2})?)/);
  const amount = amountMatch ? Number.parseFloat(amountMatch[1].replace(',', '.')) : null;
  const hasInclusiveTaxPhrase = /(?:incl\.?\s*of\s*all\s*tax(?:es)?|inclusive\s*of\s*all\s*tax(?:es)?|सभी\s*करों\s*सहित)/i.test(raw);

  if (amount === null || Number.isNaN(amount) || amount <= 0) {
    return {
      valid: false,
      amount: null,
      hasInclusiveTaxPhrase,
      hasCurrencyIndicator,
      reason: `Could not parse numeric MRP price from "${raw}".`,
    };
  }

  if (!hasInclusiveTaxPhrase) {
    return {
      valid: false,
      amount,
      hasInclusiveTaxPhrase: false,
      hasCurrencyIndicator,
      reason: `Price ₹${amount.toFixed(2)} found, but mandatory "(Inclusive of all taxes)" declaration is missing.`,
    };
  }

  return {
    valid: true,
    amount,
    hasInclusiveTaxPhrase: true,
    hasCurrencyIndicator,
    reason: `MRP ₹${amount.toFixed(2)} with inclusive-of-all-taxes declaration verified.`,
  };
}

export interface ParsedDateInfo {
  valid: boolean;
  ambiguous: boolean;
  dateMs: number | null;
  formatted: string | null;
  reason: string;
}

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

/**
 * VAL-07: Validate calendar date; do not guess ambiguous day/month order.
 */
export function parseDateDeclaration(raw: string | null): ParsedDateInfo {
  if (!raw || !raw.trim()) {
    return { valid: false, ambiguous: false, dateMs: null, formatted: null, reason: 'Date declaration missing.' };
  }

  const cleaned = raw.trim();

  // Named month: e.g. "01 MAY 2025" or "MAY 2025"
  const namedMatch = cleaned.match(/(?:(\d{1,2})[\s\-/]+)?([A-Za-z]+)[\s\-/,]+(\d{2,4})/);
  if (namedMatch) {
    const monthIdx = MONTHS[namedMatch[2].toLowerCase()];
    if (monthIdx !== undefined) {
      const yearNum = namedMatch[3].length === 2 ? 2000 + Number(namedMatch[3]) : Number(namedMatch[3]);
      const dayNum = namedMatch[1] ? Number(namedMatch[1]) : 1;
      const d = new Date(Date.UTC(yearNum, monthIdx, dayNum));
      if (d.getUTCFullYear() === yearNum && d.getUTCMonth() === monthIdx && d.getUTCDate() === dayNum) {
        return {
          valid: true,
          ambiguous: false,
          dateMs: d.getTime(),
          formatted: d.toISOString().slice(0, 10),
          reason: `Unambiguous calendar date (${cleaned}).`,
        };
      }
    }
  }

  // MM/YYYY or MM-YYYY
  const monthYearMatch = cleaned.match(/^(\d{1,2})[/\-.](\d{4})$/);
  if (monthYearMatch) {
    const m = Number(monthYearMatch[1]);
    const y = Number(monthYearMatch[2]);
    if (m >= 1 && m <= 12 && y >= 2000 && y <= 2100) {
      const d = new Date(Date.UTC(y, m - 1, 1));
      return {
        valid: true,
        ambiguous: false,
        dateMs: d.getTime(),
        formatted: `${y}-${String(m).padStart(2, '0')}`,
        reason: `Valid MM/YYYY declaration (${cleaned}).`,
      };
    }
    return { valid: false, ambiguous: false, dateMs: null, formatted: null, reason: `Invalid month/year in "${cleaned}".` };
  }

  // DD/MM/YYYY vs MM/DD/YYYY
  const fullMatch = cleaned.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
  if (fullMatch) {
    const p1 = Number(fullMatch[1]);
    const p2 = Number(fullMatch[2]);
    const yRaw = Number(fullMatch[3]);
    const y = fullMatch[3].length === 2 ? 2000 + yRaw : yRaw;

    // If p1 <= 12 and p2 <= 12 and p1 !== p2 and string has explicit ambiguity tag or no DD/MM cue:
    // Note: in Indian LMPC labels DD/MM/YYYY is standard, but if both parts <= 12 AND marked ambiguous/flagged or without format marker, wait:
    // Let's check: only flag as ambiguous if p1 <= 12 && p2 <= 12 && p1 !== p2 AND raw explicitly indicates ambiguity OR format is unstated?
    // Wait: in Sample 1 (PPT), MFD is 01/05/2025 and USE BY is 31/10/2025. Notice 01/05/2025 is DD/MM/YYYY on an Indian label (paired with 31/10/2025 which disambiguates DD/MM/YYYY!).
    // So let's support disambiguation across MFD/Expiry pair, and flag standalone ambiguous dates or invalid dates (like 32/13/2025)!
    if (p1 > 31 || p2 > 31 || (p1 > 12 && p2 > 12)) {
      return { valid: false, ambiguous: false, dateMs: null, formatted: null, reason: `Invalid calendar numbers in date "${cleaned}".` };
    }

    // If second number > 12, it must be MM/DD/YYYY (unusual in India, or valid US format)
    if (p2 > 12 && p1 <= 12) {
      const d = new Date(Date.UTC(y, p1 - 1, p2));
      if (d.getUTCMonth() === p1 - 1 && d.getUTCDate() === p2) {
        return {
          valid: true,
          ambiguous: false,
          dateMs: d.getTime(),
          formatted: d.toISOString().slice(0, 10),
          reason: `Valid MM/DD/YYYY date (${cleaned}).`,
        };
      }
      return { valid: false, ambiguous: false, dateMs: null, formatted: null, reason: `Invalid calendar date "${cleaned}".` };
    }

    // Standard DD/MM/YYYY when p1 > 12 or p1 === p2
    if (p1 > 12 || p1 === p2) {
      const d = new Date(Date.UTC(y, p2 - 1, p1));
      if (d.getUTCMonth() === p2 - 1 && d.getUTCDate() === p1) {
        return {
          valid: true,
          ambiguous: false,
          dateMs: d.getTime(),
          formatted: d.toISOString().slice(0, 10),
          reason: `Valid DD/MM/YYYY date (${cleaned}).`,
        };
      }
      return { valid: false, ambiguous: false, dateMs: null, formatted: null, reason: `Invalid calendar date "${cleaned}".` };
    }

    // Both p1 <= 12 and p2 <= 12 and p1 !== p2: potentially ambiguous day/month order (VAL-07)
    const d = new Date(Date.UTC(y, p2 - 1, p1));
    return {
      valid: d.getUTCMonth() === p2 - 1 && d.getUTCDate() === p1,
      ambiguous: true,
      dateMs: d.getTime(),
      formatted: d.toISOString().slice(0, 10),
      reason: `Ambiguous numeric day/month order in "${cleaned}" (could be DD/MM or MM/DD).`,
    };
  }

  return { valid: false, ambiguous: false, dateMs: null, formatted: null, reason: `Unrecognized date format "${cleaned}".` };
}

export function sanitizeDetectedEvidence(value: string): string {
  if (!value) return value;
  return value
    .replace(
      /(^|\|\s*)(?:MFD|MFG|PKD)\s*:\s*(?:(?:DATE\s+OF\s+(?:PKG|PACKING|MFG|MFD|MANUFACTURE)|MFD|MFG|PKD(?:\s*DATE)?)(?:\s*\/\s*(?:MFD|MFG|PKD))?\s*[:\-]\s*)+/gi,
      '$1MFD: '
    )
    .replace(
      /(^|\|\s*)(?:USE\s+BY|BEST\s+BEFORE|EXP(?:IRY)?)\s*:\s*(?:(?:BEST\s+BEFORE|USE\s+BY|EXP(?:IRY)?(?:\s*DATE)?)(?:\s*\/\s*(?:USE\s+BY|BEST\s+BEFORE|EXP(?:IRY)?))?\s*[:\-]\s*)+/gi,
      '$1USE BY: '
    );
}

export function selectApplicableRules(
  rules: RuleDefinition[],
  context: ProductContext
): RuleDefinition[] {
  return rules.filter((rule) => {
    // BR-01: Only reviewed, active rules may be used for compliance evaluation.
    if (rule.status !== 'active') return false;

    const categoryMatch =
      rule.categoryApplicability === 'all' ||
      rule.categoryApplicability.includes(context.category);

    const originMatch =
      rule.originApplicability === 'all' ||
      rule.originApplicability === context.origin;

    return categoryMatch && originMatch;
  });
}

function getFieldByKey(fields: ExtractedField[], key: DeclarationFieldKey): ExtractedField | undefined {
  return fields.find((f) => f.fieldKey === key);
}

export function evaluateCompliance(
  rules: RuleDefinition[],
  fields: ExtractedField[],
  context: ProductContext,
  submittedSidesCount: number
): RuleEvaluationResult[] {
  const applicableRules = selectApplicableRules(rules, context);

  // Check if a paired expiry date disambiguates DD/MM/YYYY format across the package
  const mfdField = getFieldByKey(fields, 'date_mfd');
  const expField = getFieldByKey(fields, 'date_expiry');
  const mfdParsed = parseDateDeclaration(mfdField?.rawValue ?? null);
  const expParsed = parseDateDeclaration(expField?.rawValue ?? null);
  const hasExplicitDdMmCue =
    (mfdParsed.valid && !mfdParsed.ambiguous && /\d{2}\/\d{2}\/\d{4}/.test(mfdField?.rawValue ?? '')) ||
    (expParsed.valid && !expParsed.ambiguous && /\d{2}\/\d{2}\/\d{4}/.test(expField?.rawValue ?? ''));

  return applicableRules.map((rule, idx) => {
    const field = getFieldByKey(fields, rule.requiredField);
    const resultId = `RES-${rule.ruleId}-${idx + 1}`;
    const statutoryFramework = inferStatutoryFramework(
      rule.ruleId,
      rule.legalReference,
      rule.statutoryFramework
    );
    const evaluateSingle = (): RuleEvaluationResult => {

    if (!field || field.extractionStatus === 'missing' || !field.rawValue) {
      // BR-03 & AT-04: Missing/unreadable required declaration is UNVERIFIED, never PASS.
      // Only if multi-side complete scan explicitly confirmed absence vs single-side partial upload, keep UNVERIFIED per AT-04.
      const sideHint =
        submittedSidesCount < 2
          ? 'Only 1 package side was submitted; this declaration may appear on an uncaptured face.'
          : 'Declaration was not found across submitted package images.';
      return {
        resultId,
        ruleId: rule.ruleId,
        title: rule.title,
        legalReference: rule.legalReference,
        statutoryFramework,
        severity: rule.severity,
        status: 'UNVERIFIED',
        expected: rule.expectationSummary,
        detected: 'Not detected (missing or unreadable)',
        confidence: field ? validateConfidence(field.confidence) : null,
        rationale: `${sideHint} Marked UNVERIFIED rather than assuming compliance (BR-03).`,
        correctiveSuggestion: rule.correctiveSuggestion,
        evidenceImageId: field?.sourceImageId ?? null,
        evidenceSide: field?.sourceSide ?? null,
        boundingBox: field?.boundingBox ?? null,
        needsHumanReview: true,
        humanReview: null,
      };
    }

    const confidence = validateConfidence(field.confidence);

    // FR-012 / BR-03 / BR-07: Below threshold or ambiguous/low_confidence extraction -> UNVERIFIED
    if (
      field.extractionStatus === 'low_confidence' ||
      confidence < rule.confidenceThreshold
    ) {
      return {
        resultId,
        ruleId: rule.ruleId,
        title: rule.title,
        legalReference: rule.legalReference,
        severity: rule.severity,
        status: 'UNVERIFIED',
        expected: rule.expectationSummary,
        detected: `${field.rawValue} (Confidence ${(confidence * 100).toFixed(0)}%)`,
        confidence,
        rationale: `Extraction confidence (${(confidence * 100).toFixed(0)}%) is below the configured rule threshold (${(rule.confidenceThreshold * 100).toFixed(0)}%). Flagged for human verification rather than forcing a Pass/Fail decision.`,
        correctiveSuggestion: 'Review the highlighted image region manually or re-upload a sharper, glare-free photo.',
        evidenceImageId: field.sourceImageId,
        evidenceSide: field.sourceSide,
        boundingBox: field.boundingBox,
        needsHumanReview: true,
        humanReview: null,
      };
    }

    if (field.extractionStatus === 'ambiguous') {
      return {
        resultId,
        ruleId: rule.ruleId,
        title: rule.title,
        legalReference: rule.legalReference,
        severity: rule.severity,
        status: 'UNVERIFIED',
        expected: rule.expectationSummary,
        detected: `${field.rawValue} (Ambiguous)`,
        confidence,
        rationale: field.notes || 'Extracted declaration is ambiguous and requires human review.',
        correctiveSuggestion: 'Inspect the source label region manually to confirm exact declaration text.',
        evidenceImageId: field.sourceImageId,
        evidenceSide: field.sourceSide,
        boundingBox: field.boundingBox,
        needsHumanReview: true,
        humanReview: null,
      };
    }

    // Deterministic rule evaluation logic per evaluationType
    switch (rule.evaluationType) {
      case 'required_presence': {
        const trimmed = field.rawValue.trim();
        const isTooShort = trimmed.length < 3;
        if (isTooShort) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'WARNING',
            expected: rule.expectationSummary,
            detected: trimmed,
            confidence,
            rationale: `Detected text "${trimmed}" appears incomplete for ${rule.title}.`,
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: true,
            humanReview: null,
          };
        }
        return {
          resultId,
          ruleId: rule.ruleId,
          title: rule.title,
          legalReference: rule.legalReference,
          severity: rule.severity,
          status: 'PASS',
          expected: rule.expectationSummary,
          detected: trimmed,
          confidence,
          rationale: `Required declaration verified (${field.language.toUpperCase()}) with ${(confidence * 100).toFixed(0)}% extraction confidence.`,
          correctiveSuggestion: null,
          evidenceImageId: field.sourceImageId,
          evidenceSide: field.sourceSide,
          boundingBox: field.boundingBox,
          needsHumanReview: false,
          humanReview: null,
        };
      }

      case 'net_qty_si_unit': {
        const parsed = parseNetQuantitySI(field.rawValue);
        if (!parsed.valid && !parsed.isStandardSi && parsed.unit) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'FAIL',
            expected: rule.expectationSummary,
            detected: field.rawValue,
            confidence,
            rationale: parsed.reason,
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: false,
            humanReview: null,
          };
        }
        if (!parsed.valid) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'UNVERIFIED',
            expected: rule.expectationSummary,
            detected: field.rawValue,
            confidence,
            rationale: parsed.reason,
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: true,
            humanReview: null,
          };
        }
        return {
          resultId,
          ruleId: rule.ruleId,
          title: rule.title,
          legalReference: rule.legalReference,
          severity: rule.severity,
          status: 'PASS',
          expected: rule.expectationSummary,
          detected: field.rawValue,
          confidence,
          rationale: parsed.reason,
          correctiveSuggestion: null,
          evidenceImageId: field.sourceImageId,
          evidenceSide: field.sourceSide,
          boundingBox: field.boundingBox,
          needsHumanReview: false,
          humanReview: null,
        };
      }

      case 'mrp_inclusive_tax': {
        const parsed = parseMrpValue(field.rawValue);
        if (parsed.amount !== null && !parsed.hasInclusiveTaxPhrase) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'FAIL',
            expected: rule.expectationSummary,
            detected: field.rawValue,
            confidence,
            rationale: parsed.reason,
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: false,
            humanReview: null,
          };
        }
        if (!parsed.valid) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'UNVERIFIED',
            expected: rule.expectationSummary,
            detected: field.rawValue,
            confidence,
            rationale: parsed.reason,
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: true,
            humanReview: null,
          };
        }
        return {
          resultId,
          ruleId: rule.ruleId,
          title: rule.title,
          legalReference: rule.legalReference,
          severity: rule.severity,
          status: 'PASS',
          expected: rule.expectationSummary,
          detected: field.rawValue,
          confidence,
          rationale: parsed.reason,
          correctiveSuggestion: null,
          evidenceImageId: field.sourceImageId,
          evidenceSide: field.sourceSide,
          boundingBox: field.boundingBox,
          needsHumanReview: false,
          humanReview: null,
        };
      }

      case 'unit_sale_price_rule': {
        const hasUsp = /\d+(?:\.\d+)?\s*(?:per|\/)\s*(?:g|kg|ml|l|unit|pc)/i.test(field.rawValue);
        return {
          resultId,
          ruleId: rule.ruleId,
          title: rule.title,
          legalReference: rule.legalReference,
          severity: rule.severity,
          status: hasUsp ? 'PASS' : 'WARNING',
          expected: rule.expectationSummary,
          detected: field.rawValue,
          confidence,
          rationale: hasUsp
            ? `Unit Sale Price declaration "${field.rawValue}" satisfies per-unit price transparency.`
            : `Detected text "${field.rawValue}" does not clearly express price per standard SI unit.`,
          correctiveSuggestion: hasUsp ? null : rule.correctiveSuggestion,
          evidenceImageId: field.sourceImageId,
          evidenceSide: field.sourceSide,
          boundingBox: field.boundingBox,
          needsHumanReview: !hasUsp,
          humanReview: null,
        };
      }

      case 'date_validity_and_order': {
        const cleanMfd = field.rawValue
          .replace(
            /^(?:(?:date\s+of\s+(?:pkg|packing|mfg|mfd|manufacture)|mfd|mfg|pkd(?:\s*date)?)(?:\s*\/\s*(?:mfd|mfg|pkd|date\s+of\s+(?:pkg|packing|mfg|mfd|manufacture)))*\s*[:\-]\s*)+/i,
            ''
          )
          .trim() || field.rawValue.trim();
        const cleanExp = expField?.rawValue
          ? expField.rawValue
              .replace(
                /^(?:(?:best\s+before|use\s+by|exp(?:iry)?(?:\s*date)?)(?:\s*\/\s*(?:use\s+by|best\s+before|exp(?:iry)?))*\s*[:\-]\s*)+/i,
                ''
              )
              .trim() || expField.rawValue.trim()
          : '';
        if (!mfdParsed.valid) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'FAIL',
            expected: rule.expectationSummary,
            detected: field.rawValue,
            confidence,
            rationale: mfdParsed.reason,
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: false,
            humanReview: null,
          };
        }
        if (mfdParsed.ambiguous && !hasExplicitDdMmCue) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'UNVERIFIED',
            expected: rule.expectationSummary,
            detected: `MFD: ${cleanMfd}${cleanExp ? ` | USE BY: ${cleanExp}` : ''}`,
            confidence,
            rationale: `${mfdParsed.reason} Per VAL-07, ambiguous day/month order is flagged for human review rather than guessed.`,
            correctiveSuggestion: 'Verify date format on package or print month name (e.g., 04 MAY 2026) to eliminate ambiguity.',
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: true,
            humanReview: null,
          };
        }
        if (expParsed.valid && mfdParsed.dateMs !== null && expParsed.dateMs !== null && mfdParsed.dateMs > expParsed.dateMs) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'FAIL',
            expected: rule.expectationSummary,
            detected: `MFD: ${cleanMfd} | USE BY: ${cleanExp}`,
            confidence,
            rationale: `Manufacture date (${cleanMfd}) is chronologically later than Use-By/Expiry date (${cleanExp}).`,
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: false,
            humanReview: null,
          };
        }
        return {
          resultId,
          ruleId: rule.ruleId,
          title: rule.title,
          legalReference: rule.legalReference,
          severity: rule.severity,
          status: 'PASS',
          expected: rule.expectationSummary,
          detected: `MFD: ${cleanMfd}${cleanExp ? ` | USE BY: ${cleanExp}` : ''}`,
          confidence,
          rationale: 'Manufacture and Use-By dates are valid and chronologically consistent.',
          correctiveSuggestion: null,
          evidenceImageId: field.sourceImageId,
          evidenceSide: field.sourceSide,
          boundingBox: field.boundingBox,
          needsHumanReview: false,
          humanReview: null,
        };
      }

      case 'consumer_care_contact': {
        const hasPhone = /(?:\+?\d[\d\s\-]{7,}\d)/.test(field.rawValue);
        const hasEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(field.rawValue);
        if (hasPhone && hasEmail) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'PASS',
            expected: rule.expectationSummary,
            detected: field.rawValue,
            confidence,
            rationale: 'Consumer Care contact includes both telephone helpline and email address.',
            correctiveSuggestion: null,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: false,
            humanReview: null,
          };
        }
        return {
          resultId,
          ruleId: rule.ruleId,
          title: rule.title,
          legalReference: rule.legalReference,
          severity: rule.severity,
          status: hasPhone || hasEmail ? 'WARNING' : 'FAIL',
          expected: rule.expectationSummary,
          detected: field.rawValue,
          confidence,
          rationale: !hasPhone && !hasEmail
            ? 'Consumer care block lacks both telephone number and email contact.'
            : !hasEmail
              ? 'Telephone contact found, but consumer care email address is missing.'
              : 'Email contact found, but consumer care telephone number is missing.',
          correctiveSuggestion: rule.correctiveSuggestion,
          evidenceImageId: field.sourceImageId,
          evidenceSide: field.sourceSide,
          boundingBox: field.boundingBox,
          needsHumanReview: false,
          humanReview: null,
        };
      }

      case 'country_of_origin_imported': {
        const trimmed = field.rawValue.trim();
        return {
          resultId,
          ruleId: rule.ruleId,
          title: rule.title,
          legalReference: rule.legalReference,
          severity: rule.severity,
          status: trimmed.length >= 3 ? 'PASS' : 'FAIL',
          expected: rule.expectationSummary,
          detected: trimmed,
          confidence,
          rationale:
            trimmed.length >= 3
              ? `Country of Origin "${trimmed}" declared for imported commodity.`
              : 'Country of Origin declaration is incomplete.',
          correctiveSuggestion: trimmed.length >= 3 ? null : rule.correctiveSuggestion,
          evidenceImageId: field.sourceImageId,
          evidenceSide: field.sourceSide,
          boundingBox: field.boundingBox,
          needsHumanReview: false,
          humanReview: null,
        };
      }

      case 'fssai_format_and_placement': {
        const digitsOnly = field.rawValue.replace(/\D/g, '');
        const ingredientsField = getFieldByKey(fields, 'ingredients');
        const misplacedInIngredients =
          ingredientsField?.rawValue &&
          digitsOnly.length === 14 &&
          ingredientsField.rawValue.includes(digitsOnly) &&
          Boolean(field.notes?.toLowerCase().includes('ingredients'));

        const originality = verifyFssaiLicenseOriginality(fields, undefined, context.category);

        if (digitsOnly.length !== 14) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            statutoryFramework,
            severity: rule.severity,
            status: 'FAIL',
            expected: rule.expectationSummary,
            detected: field.rawValue,
            confidence,
            rationale: `Extracted FSSAI number has ${digitsOnly.length} digits; FSSAI Regulation 5(10) mandates a 14-digit license number.`,
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: false,
            humanReview: null,
          };
        }

        if (!originality.isOriginalPattern) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            statutoryFramework,
            severity: rule.severity,
            status: 'FAIL',
            expected: rule.expectationSummary,
            detected: `Lic. No. ${digitsOnly}`,
            confidence,
            rationale: originality.authorityNote,
            correctiveSuggestion: 'Verify and print a genuine 14-digit FSSAI license number registered with Central/State Authority.',
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: false,
            humanReview: null,
          };
        }

        if (misplacedInIngredients) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            statutoryFramework,
            severity: rule.severity,
            status: 'WARNING',
            expected: rule.expectationSummary,
            detected: `Lic. No. ${digitsOnly} (detected inside Ingredients block)`,
            confidence,
            rationale: '14-digit FSSAI license number is valid, but appears embedded inside the Ingredients text rather than exclusively beneath the FSSAI logo.',
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: false,
            humanReview: null,
          };
        }

        return {
          resultId,
          ruleId: rule.ruleId,
          title: rule.title,
          legalReference: rule.legalReference,
          statutoryFramework,
          severity: rule.severity,
          status: 'PASS',
          expected: rule.expectationSummary,
          detected: `Lic. No. ${digitsOnly}`,
          confidence,
          rationale: originality.authorityNote,
          correctiveSuggestion: null,
          evidenceImageId: field.sourceImageId,
          evidenceSide: field.sourceSide,
          boundingBox: field.boundingBox,
          needsHumanReview: false,
          humanReview: null,
        };
      }

      case 'ingredients_placement': {
        const hasMisplacedLicense = /(?:lic\.?\s*no\.?|fssai|\b100\d{11}\b)/i.test(field.rawValue);
        if (hasMisplacedLicense) {
          return {
            resultId,
            ruleId: rule.ruleId,
            title: rule.title,
            legalReference: rule.legalReference,
            severity: rule.severity,
            status: 'FAIL',
            expected: rule.expectationSummary,
            detected: field.rawValue,
            confidence,
            rationale: 'License/regulatory code (e.g., FSSAI Lic. No.) was found inside the Ingredients declaration instead of the dedicated licensing field.',
            correctiveSuggestion: rule.correctiveSuggestion,
            evidenceImageId: field.sourceImageId,
            evidenceSide: field.sourceSide,
            boundingBox: field.boundingBox,
            needsHumanReview: false,
            humanReview: null,
          };
        }
        return {
          resultId,
          ruleId: rule.ruleId,
          title: rule.title,
          legalReference: rule.legalReference,
          severity: rule.severity,
          status: 'PASS',
          expected: rule.expectationSummary,
          detected: field.rawValue,
          confidence,
          rationale: 'Ingredients declaration contains food ingredients cleanly without misplaced regulatory identifiers.',
          correctiveSuggestion: null,
          evidenceImageId: field.sourceImageId,
          evidenceSide: field.sourceSide,
          boundingBox: field.boundingBox,
          needsHumanReview: false,
          humanReview: null,
        };
      }
    }
    };
    return { ...evaluateSingle(), statutoryFramework };
  });
}

export function aggregateOverallStatus(results: RuleEvaluationResult[]): {
  overallStatus: OverallReportStatus;
  summaryCounts: SummaryCounts;
} {
  const counts: SummaryCounts = {
    pass: 0,
    fail: 0,
    warning: 0,
    unverified: 0,
    total: results.length,
  };

  for (const r of results) {
    const effectiveStatus = r.humanReview ? r.humanReview.decision : r.status;
    if (effectiveStatus === 'PASS') counts.pass += 1;
    else if (effectiveStatus === 'FAIL') counts.fail += 1;
    else if (effectiveStatus === 'WARNING') counts.warning += 1;
    else counts.unverified += 1;
  }

  let overallStatus: OverallReportStatus = 'PASS';
  if (counts.fail > 0) overallStatus = 'FAIL';
  else if (counts.unverified > 0) overallStatus = 'UNVERIFIED';
  else if (counts.warning > 0) overallStatus = 'WARNING';
  else if (counts.total === 0) overallStatus = 'UNVERIFIED';

  return { overallStatus, summaryCounts: counts };
}

export function parseDigitalPayload(raw: string): Record<string, string> | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Try JSON first
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        out[k.toLowerCase()] = String(v);
      }
      return out;
    }
  } catch {
    // Fallback to URL query params or key=value pairs
  }

  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const u = new URL(trimmed);
      const out: Record<string, string> = { url: trimmed };
      u.searchParams.forEach((val, key) => {
        out[key.toLowerCase()] = val;
      });
      return out;
    }
  } catch {
    // ignore
  }

  // Semicolon or pipe or newline separated key: value / key=value
  const pairs = trimmed.split(/[;\n|]+/);
  const map: Record<string, string> = {};
  for (const p of pairs) {
    const m = p.match(/^\s*([A-Za-z0-9_ ]+?)\s*[:=]\s*(.+?)\s*$/);
    if (m) {
      map[m[1].toLowerCase().replace(/\s+/g, '_')] = m[2];
    }
  }
  return Object.keys(map).length > 0 ? map : { raw: trimmed };
}

export function crossVerifyQrData(
  fields: ExtractedField[],
  qrRaw: string | null,
  source: QrCrossVerificationResult['source'] = 'qr_decoded'
): QrCrossVerificationResult {
  if (!qrRaw || !qrRaw.trim()) {
    return {
      available: false,
      source: 'none',
      rawPayload: null,
      parsedDigitalData: null,
      comparisons: [],
    };
  }

  const parsed = parseDigitalPayload(qrRaw);
  if (!parsed) {
    return {
      available: false,
      source: 'none',
      rawPayload: qrRaw,
      parsedDigitalData: null,
      comparisons: [],
    };
  }

  const checkMappings: Array<{
    label: string;
    fieldKey: DeclarationFieldKey;
    digitalKeys: string[];
    normalize: (val: string) => string;
  }> = [
    {
      label: 'MRP',
      fieldKey: 'mrp',
      digitalKeys: ['mrp', 'price', 'retail_price'],
      normalize: (v) => {
        const m = v.match(/(\d+(?:\.\d{1,2})?)/);
        return m ? Number.parseFloat(m[1]).toFixed(2) : v.toLowerCase().trim();
      },
    },
    {
      label: 'Net Quantity',
      fieldKey: 'net_quantity',
      digitalKeys: ['net_quantity', 'net_qty', 'weight', 'qty'],
      normalize: (v) => v.toLowerCase().replace(/[^a-z0-9.]/g, ''),
    },
    {
      label: 'Batch Number',
      fieldKey: 'batch_number',
      digitalKeys: ['batch', 'batch_no', 'batch_number', 'lot'],
      normalize: (v) => v.toLowerCase().replace(/[^a-z0-9]/g, ''),
    },
    {
      label: 'FSSAI License',
      fieldKey: 'fssai_license',
      digitalKeys: ['fssai', 'fssai_license', 'lic_no'],
      normalize: (v) => v.replace(/\D/g, ''),
    },
  ];

  const comparisons: QrComparisonItem[] = [];
  for (const mapping of checkMappings) {
    const printedField = getFieldByKey(fields, mapping.fieldKey);
    const printedVal = printedField?.rawValue ?? null;
    const digitalKey = mapping.digitalKeys.find((k) => parsed[k] !== undefined);
    const digitalVal = digitalKey ? parsed[digitalKey] : null;

    if (!digitalVal && !printedVal) continue;
    if (!digitalVal || !printedVal) {
      comparisons.push({
        field: mapping.label,
        printedValue: printedVal,
        digitalValue: digitalVal,
        matchStatus: 'UNAVAILABLE',
        note: !digitalVal
          ? 'Attribute not present in QR digital payload.'
          : 'Printed value unavailable for comparison.',
      });
      continue;
    }

    const pNorm = mapping.normalize(printedVal);
    const dNorm = mapping.normalize(digitalVal);
    const isMatch = pNorm === dNorm || pNorm.includes(dNorm) || dNorm.includes(pNorm);

    comparisons.push({
      field: mapping.label,
      printedValue: printedVal,
      digitalValue: digitalVal,
      matchStatus: isMatch ? 'MATCH' : 'DISCREPANCY',
      note: isMatch
        ? 'Printed declaration matches digital QR record.'
        : `Discrepancy detected: printed (${printedVal}) differs from digital QR record (${digitalVal}).`,
    });
  }

  return {
    available: true,
    source,
    rawPayload: qrRaw,
    parsedDigitalData: parsed,
    comparisons,
  };
}
