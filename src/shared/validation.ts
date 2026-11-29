import type { RuleDefinition } from './types';

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per image
export const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export interface FileValidationResult {
  valid: boolean;
  detectedMime: string | null;
  error: string | null;
}

/**
 * Validates actual file magic bytes (SEC-02, VAL-01, VAL-02, VAL-03)
 * rather than trusting filename extension or reported MIME type alone.
 */
export function validateImageBuffer(
  buffer: Uint8Array,
  declaredMime: string,
  sizeBytes: number
): FileValidationResult {
  if (sizeBytes <= 0 || buffer.length < 12) {
    return {
      valid: false,
      detectedMime: null,
      error: 'Uploaded file is empty or too small to be a valid image.',
    };
  }

  if (sizeBytes > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      detectedMime: null,
      error: `Image exceeds the maximum upload limit of ${Math.round(MAX_IMAGE_SIZE_BYTES / (1024 * 1024))} MB.`,
    };
  }

  let detectedMime: string | null = null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    detectedMime = 'image/png';
  }
  // JPEG: FF D8 FF
  else if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    detectedMime = 'image/jpeg';
  }
  // WEBP: RIFF....WEBP
  else if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    detectedMime = 'image/webp';
  }

  if (!detectedMime || !ALLOWED_MIME_TYPES.has(detectedMime)) {
    return {
      valid: false,
      detectedMime,
      error: `Unsupported or unreadable image content (${declaredMime || 'unknown'}). Allowed formats: PNG, JPEG, WEBP.`,
    };
  }

  return {
    valid: true,
    detectedMime,
    error: null,
  };
}

export function validateRuleConfiguration(rule: Partial<RuleDefinition>): string[] {
  const errors: string[] = [];
  if (!rule.ruleId || !rule.ruleId.trim()) errors.push('Rule ID is required.');
  if (!rule.title || !rule.title.trim()) errors.push('Rule title is required.');
  if (!rule.legalReference || !rule.legalReference.trim()) {
    errors.push('Authoritative legal citation is required.');
  }
  if (!rule.requiredField) errors.push('Required extraction field mapping is required.');
  if (!rule.evaluationType) errors.push('Deterministic evaluation type is required.');
  if (!rule.versionId || !rule.versionId.trim()) errors.push('Rule version ID is required.');
  if (
    typeof rule.confidenceThreshold !== 'number' ||
    Number.isNaN(rule.confidenceThreshold) ||
    rule.confidenceThreshold < 0 ||
    rule.confidenceThreshold > 1
  ) {
    errors.push('Confidence threshold must be between 0.00 and 1.00.');
  }
  return errors;
}
