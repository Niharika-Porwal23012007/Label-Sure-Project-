export const DEFAULT_OCR_MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;

export interface RetryFallbackOptions {
  models?: readonly string[];
  retriesPerModel?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  sleepFn?: (ms: number) => Promise<void>;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractRawErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message || err.name || 'Unknown error';
  }
  if (typeof err === 'string') {
    return err;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

function tryParseJsonError(raw: string): { code?: number; status?: string; message?: string } | null {
  const trimmed = raw.trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end <= start) return null;

  try {
    const parsed = JSON.parse(trimmed.slice(start, end + 1)) as {
      error?: { code?: number; status?: string; message?: string };
      code?: number;
      status?: string;
      message?: string;
    };
    const inner = parsed.error ?? parsed;
    if (inner && (inner.code !== undefined || inner.status || inner.message)) {
      return inner;
    }
  } catch {
    // ignore non-JSON text
  }
  return null;
}

export function isTransientGeminiError(err: unknown): boolean {
  const raw = extractRawErrorMessage(err);
  const parsed = tryParseJsonError(raw);
  const code = Number(
    parsed?.code ??
      (typeof err === 'object' && err !== null ? (err as { status?: unknown; code?: unknown }).status ?? (err as { code?: unknown }).code : NaN)
  );
  const statusStr = String(parsed?.status ?? '').toUpperCase();
  const haystack = `${raw} ${parsed?.message ?? ''} ${statusStr}`.toLowerCase();

  if ([429, 500, 502, 503, 504].includes(code)) {
    return true;
  }

  return (
    haystack.includes('unavailable') ||
    haystack.includes('resource_exhausted') ||
    haystack.includes('deadline_exceeded') ||
    haystack.includes('high demand') ||
    haystack.includes('try again later') ||
    haystack.includes('overloaded') ||
    haystack.includes('rate limit') ||
    haystack.includes('temporarily') ||
    haystack.includes('econnreset') ||
    haystack.includes('etimedout') ||
    haystack.includes('eai_again') ||
    haystack.includes('fetch failed') ||
    haystack.includes('timed out') ||
    haystack.includes('socket hang up')
  );
}

export function formatGeminiError(err: unknown): string {
  const raw = extractRawErrorMessage(err);
  const parsed = tryParseJsonError(raw);
  const code = Number(parsed?.code ?? NaN);
  const statusStr = String(parsed?.status ?? '').toUpperCase();
  const detail = (parsed?.message || raw).trim();
  const lower = detail.toLowerCase();

  if (lower.includes('gemini_api_key') || lower.includes('api key not valid') || lower.includes('api_key_invalid')) {
    return 'GEMINI_API_KEY is missing or invalid. Please configure a valid Gemini API key in Settings > Secrets.';
  }

  if (code === 503 || statusStr === 'UNAVAILABLE' || lower.includes('high demand')) {
    return 'The AI OCR service is temporarily experiencing high demand. Please wait a few seconds and retry.';
  }

  if (code === 429 || statusStr === 'RESOURCE_EXHAUSTED' || lower.includes('rate limit') || lower.includes('quota')) {
    return 'The AI OCR service rate limit was temporarily reached. Please wait a moment and retry.';
  }

  if (lower.includes('timed out') || statusStr === 'DEADLINE_EXCEEDED') {
    return 'The AI OCR service timed out while reading the package label. Please retry or use clearer images.';
  }

  if (code === 400 || statusStr === 'INVALID_ARGUMENT') {
    return 'One or more uploaded images could not be read by the OCR service. Please upload clear PNG, JPEG, or WEBP images.';
  }

  if (lower.includes('fetch failed') || lower.includes('econnreset') || lower.includes('eai_again')) {
    return 'Connection to the AI OCR service was temporarily interrupted. Please retry in a few seconds.';
  }

  if (parsed?.message) {
    return parsed.message;
  }

  return detail || 'OCR processing failed. Please retry.';
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return promise;
  }
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`OCR request timed out after ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);

    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function withModelRetryAndFallback<T>(
  fn: (model: string) => Promise<T>,
  options: RetryFallbackOptions = {}
): Promise<{ result: T; modelUsed: string; attempts: number }> {
  const models = options.models && options.models.length > 0 ? options.models : DEFAULT_OCR_MODELS;
  const retriesPerModel = options.retriesPerModel ?? 1;
  const baseDelayMs = options.baseDelayMs ?? 600;
  const timeoutMs = options.timeoutMs ?? 45000;
  const sleep = options.sleepFn ?? defaultSleep;

  let lastError: unknown;
  let attempts = 0;

  for (let mIdx = 0; mIdx < models.length; mIdx++) {
    const model = models[mIdx];
    for (let retry = 0; retry <= retriesPerModel; retry++) {
      attempts += 1;
      try {
        const result = await runWithTimeout(fn(model), timeoutMs);
        return { result, modelUsed: model, attempts };
      } catch (err) {
        lastError = err;
        const transient = isTransientGeminiError(err);
        if (!transient) {
          throw err;
        }
        const hasMoreRetriesOnModel = retry < retriesPerModel;
        const hasFallbackModel = mIdx < models.length - 1;
        if (hasMoreRetriesOnModel) {
          const waitMs = Math.round(baseDelayMs * Math.pow(1.8, retry));
          await sleep(waitMs);
        } else if (hasFallbackModel) {
          await sleep(Math.min(400, baseDelayMs));
        }
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error(extractRawErrorMessage(lastError));
}

export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.min(concurrency, items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current], current);
    }
  }

  await Promise.all(Array.from({ length: limit }, () => runWorker()));
  return results;
}
