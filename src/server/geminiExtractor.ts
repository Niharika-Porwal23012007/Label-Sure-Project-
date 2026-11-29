import { GoogleGenAI, Type } from '@google/genai';
import type {
  BoundingBox,
  DeclarationFieldKey,
  ExtractedField,
  ImageAsset,
  PackageSideLabel,
  ProductContext,
} from '../shared/types';
import { validateConfidence } from '../shared/complianceEngine';
import {
  formatGeminiError,
  mapWithConcurrency,
  withModelRetryAndFallback,
} from './geminiUtils';

const FIELD_LABELS: Record<DeclarationFieldKey, string> = {
  product_name: 'Common / Generic Product Name',
  net_quantity: 'Net Quantity',
  mrp: 'Maximum Retail Price (MRP)',
  unit_sale_price: 'Unit Sale Price (USP)',
  date_mfd: 'Manufacture / Packing Date',
  date_expiry: 'Use By / Best Before Date',
  batch_number: 'Batch / Lot Number',
  manufacturer_details: 'Manufacturer / Packer Details',
  importer_details: 'Importer Details',
  country_of_origin: 'Country of Origin',
  consumer_care: 'Consumer Care Contact',
  fssai_license: 'FSSAI License Number',
  ingredients: 'Ingredients Declaration',
  veg_nonveg_mark: 'Veg / Non-Veg Symbol',
};

const VALID_FIELD_KEYS = new Set<DeclarationFieldKey>(
  Object.keys(FIELD_LABELS) as DeclarationFieldKey[]
);

interface GeminiImageExtraction {
  rawOcrText: string;
  detectedLanguages: string[];
  overallImageConfidence: number;
  qrOrBarcodeText: string | null;
  fields: Array<{
    fieldKey: string;
    rawValue: string | null;
    normalizedValue: string | null;
    language: string;
    confidence: number;
    extractionStatus: 'present' | 'missing' | 'ambiguous' | 'low_confidence';
    boundingBox: number[] | null;
    notes: string | null;
  }>;
}

export interface MultiSideExtractionResult {
  perImageOcr: Array<{
    imageId: string;
    rawOcrText: string;
    detectedLanguages: string[];
    overallImageConfidence: number;
    ocrDetectedQrText: string | null;
  }>;
  mergedFields: ExtractedField[];
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Configure a valid Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampBox(rawBox: number[] | null | undefined): BoundingBox | null {
  if (!Array.isArray(rawBox) || rawBox.length !== 4) return null;
  const nums = rawBox.map((n) => Math.max(0, Math.min(1000, Math.round(Number(n) || 0))));
  const [ymin, xmin, ymax, xmax] = nums;
  if (ymax <= ymin || xmax <= xmin) return null;
  return [ymin, xmin, ymax, xmax];
}

export async function extractPackageImagesWithGemini(
  images: Array<{
    imageId: string;
    side: PackageSideLabel;
    mimeType: string;
    base64Data: string;
  }>,
  context: ProductContext
): Promise<MultiSideExtractionResult> {
  const ai = getAiClient();

  const perImageOcr: MultiSideExtractionResult['perImageOcr'] = [];
  const candidatesByField = new Map<DeclarationFieldKey, ExtractedField[]>();

  try {
    const perImageResults = await mapWithConcurrency(images, 3, async (img) => {
      const promptText = [
        'You are a high-precision multilingual OCR and structured label perception system for Indian packaged commodities.',
        'Your ONLY job is to read visible printed text from this package image and extract structured declaration fields with exact evidence coordinates.',
        'DO NOT make legal compliance pass/fail judgments. DO NOT invent or guess missing text.',
        `Product Context Hint: Category=${context.category}, Origin=${context.origin}, Side=${img.side}, NameHint="${context.productNameHint || 'Unknown'}".`,
        '',
        'Extract these specific fieldKey values if visible on this image:',
        '- product_name: Common or generic name of the commodity',
        '- net_quantity: Net weight/volume/count with units (supports English & Indian scripts like ग्राम/मिली)',
        '- mrp: Full MRP declaration including currency and "(Incl. of all taxes)" if present',
        '- unit_sale_price: Unit sale price e.g. "USP ₹ 0.33 per g"',
        '- date_mfd: Manufacture / Packing date text exactly as printed',
        '- date_expiry: Best before / Use by / Expiry date text exactly as printed',
        '- batch_number: Batch / Lot number',
        '- manufacturer_details: Manufactured/Packed by name & full address',
        '- importer_details: Imported by name & address (if imported)',
        '- country_of_origin: Country of origin text (if printed)',
        '- consumer_care: Customer care phone, email, or helpline address',
        '- fssai_license: 14-digit (or printed) FSSAI license number. IMPORTANT: If an FSSAI license number appears embedded inside the Ingredients text rather than its own license field, note that explicitly in "notes"!',
        '- ingredients: Full ingredients declaration text',
        '- veg_nonveg_mark: Vegetarian green dot or Non-veg brown triangle symbol if visible',
        '',
        'Rules for extractionStatus and confidence (0.0 to 1.0):',
        '- If text is blurry, heavily shadowed, cropped, or illegible, set extractionStatus="low_confidence" and confidence < 0.70.',
        '- If text is ambiguous (e.g., unclear digits or ambiguous date), set extractionStatus="ambiguous" and explain in notes.',
        '- If a field is NOT visible on this side, omit it or set rawValue=null and extractionStatus="missing".',
        '- Provide boundingBox as [ymin, xmin, ymax, xmax] normalized 0..1000 for each detected field.',
        '- Also extract any QR code / digital payload text or URL printed near QR/barcode in qrOrBarcodeText if readable.',
      ].join('\n');

      const { result: response } = await withModelRetryAndFallback(
        (model) =>
          ai.models.generateContent({
            model,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: img.mimeType,
                    data: img.base64Data,
                  },
                },
                { text: promptText },
              ],
            },
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  rawOcrText: {
                    type: Type.STRING,
                    description: 'All visible text transcribed verbatim from this package side, preserving multilingual scripts.',
                  },
                  detectedLanguages: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'ISO language codes detected on the label (e.g. "en", "hi", "ta").',
                  },
                  overallImageConfidence: {
                    type: Type.NUMBER,
                    description: 'Overall image readability confidence between 0.0 and 1.0.',
                  },
                  qrOrBarcodeText: {
                    type: Type.STRING,
                    nullable: true,
                    description: 'Any QR/barcode digital text or URL if explicitly printed/readable.',
                  },
                  fields: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        fieldKey: { type: Type.STRING },
                        rawValue: { type: Type.STRING, nullable: true },
                        normalizedValue: { type: Type.STRING, nullable: true },
                        language: { type: Type.STRING },
                        confidence: { type: Type.NUMBER },
                        extractionStatus: { type: Type.STRING },
                        boundingBox: {
                          type: Type.ARRAY,
                          items: { type: Type.NUMBER },
                          nullable: true,
                        },
                        notes: { type: Type.STRING, nullable: true },
                      },
                    },
                  },
                },
              },
            },
          }),
        { retriesPerModel: 1, baseDelayMs: 600, timeoutMs: 45000 }
      );

      const rawText = (response.text ?? '').trim();
      const cleanedJson = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      let parsed: GeminiImageExtraction;
      try {
        parsed = JSON.parse(cleanedJson || '{}') as GeminiImageExtraction;
      } catch {
        throw new Error('OCR service returned malformed extraction output. Please retry.');
      }

      return { img, parsed };
    });

    for (const { img, parsed } of perImageResults) {
      const imgConf = validateConfidence(
        typeof parsed.overallImageConfidence === 'number'
          ? Math.max(0, Math.min(1, parsed.overallImageConfidence))
          : 0.75
      );

      perImageOcr.push({
        imageId: img.imageId,
        rawOcrText: parsed.rawOcrText || '',
        detectedLanguages:
          Array.isArray(parsed.detectedLanguages) && parsed.detectedLanguages.length > 0
            ? parsed.detectedLanguages
            : ['en'],
        overallImageConfidence: imgConf,
        ocrDetectedQrText: parsed.qrOrBarcodeText ?? null,
      });

      for (const f of parsed.fields ?? []) {
        const key = f.fieldKey as DeclarationFieldKey;
        if (!VALID_FIELD_KEYS.has(key)) continue;

        const safeConf = validateConfidence(
          typeof f.confidence === 'number' ? Math.max(0, Math.min(1, f.confidence)) : 0.5
        );
        const status =
          f.extractionStatus === 'present' ||
          f.extractionStatus === 'missing' ||
          f.extractionStatus === 'ambiguous' ||
          f.extractionStatus === 'low_confidence'
            ? f.extractionStatus
            : f.rawValue
              ? 'present'
              : 'missing';

        if (!f.rawValue || status === 'missing') continue;

        const candidate: ExtractedField = {
          fieldId: `${img.imageId}-${key}`,
          fieldKey: key,
          label: FIELD_LABELS[key],
          rawValue: f.rawValue,
          normalizedValue: f.normalizedValue ?? f.rawValue,
          language: f.language || 'en',
          confidence: safeConf,
          extractionStatus: status,
          sourceImageId: img.imageId,
          sourceSide: img.side,
          boundingBox: clampBox(f.boundingBox),
          notes: f.notes ?? null,
        };

        const existing = candidatesByField.get(key) ?? [];
        existing.push(candidate);
        candidatesByField.set(key, existing);
      }
    }
  } catch (err) {
    throw new Error(formatGeminiError(err));
  }

  // Merge multi-side fields: pick highest-confidence present extraction per declaration key
  const mergedFields: ExtractedField[] = [];
  for (const key of VALID_FIELD_KEYS) {
    const list = candidatesByField.get(key);
    if (!list || list.length === 0) {
      mergedFields.push({
        fieldId: `MISSING-${key}`,
        fieldKey: key,
        label: FIELD_LABELS[key],
        rawValue: null,
        normalizedValue: null,
        language: 'unknown',
        confidence: 0,
        extractionStatus: 'missing',
        sourceImageId: null,
        sourceSide: null,
        boundingBox: null,
        notes: 'Not detected across submitted package sides.',
      });
      continue;
    }
    list.sort((a, b) => b.confidence - a.confidence);
    mergedFields.push(list[0]);
  }

  return { perImageOcr, mergedFields };
}
