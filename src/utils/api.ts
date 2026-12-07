import type { UserRole } from '../shared/types';
import { parseValidUserRole } from '../shared/rolePermissions';

let activeApiClientRole: UserRole | null = null;
const TRACKER_ID_KEY = 'labelsure_public_tracker_id';
let fallbackTrackerId: string | null = null;

export function setApiClientRole(role: UserRole | null): void {
  activeApiClientRole = role ? parseValidUserRole(role) : null;
}

export function getApiClientRole(): UserRole | null {
  return activeApiClientRole;
}

export function getClientTrackerId(): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      let existing = localStorage.getItem(TRACKER_ID_KEY);
      if (!existing) {
        const rand =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        existing = `TRK-${rand}`;
        localStorage.setItem(TRACKER_ID_KEY, existing);
      }
      return existing;
    }
  } catch {
    // ignore storage errors
  }
  if (!fallbackTrackerId && typeof window !== 'undefined') {
    fallbackTrackerId = `TRK-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  return fallbackTrackerId;
}

export function isHtmlWarmupResponse(status: number, text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed.startsWith('<')) return false;
  if (
    trimmed.includes('Starting Server...') ||
    trimmed.includes('warmup') ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    status === 200
  ) {
    return true;
  }
  return false;
}

export async function parseApiResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  const trimmed = text.trim();

  if (!trimmed) {
    if (!res.ok) {
      throw new Error(`Request failed with HTTP ${res.status}.`);
    }
    return {} as T;
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    if (trimmed.startsWith('<')) {
      throw new Error(
        `Server returned an HTML page instead of JSON (HTTP ${res.status}). If the preview server just restarted or is warming up, please wait a few seconds and retry.`
      );
    }
    throw new Error(`Unexpected non-JSON response from server (HTTP ${res.status}).`);
  }
}

export function isTransientNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (err.name === 'AbortError') return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === 'TypeError' ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('fetch failed') ||
    msg.includes('network request failed') ||
    msg.includes('connection reset') ||
    msg.includes('econnreset')
  );
}

export interface FetchApiJsonOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  fetchFn?: typeof fetch;
  onRetry?: (attempt: number, reason: string) => void;
}

export async function fetchApiJson<T>(
  input: string,
  init?: RequestInit | (() => RequestInit | Promise<RequestInit>),
  options: FetchApiJsonOptions = {}
): Promise<{ res: Response; data: T }> {
  const maxRetries = options.maxRetries ?? 5;
  const baseDelayMs = options.baseDelayMs ?? 1200;
  const fetchImpl = options.fetchFn ?? fetch;

  let lastStatus = 0;
  let lastWasHtml = false;
  let lastNetworkError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let res: Response;
    let trimmed = '';
    try {
      const resolvedInit = typeof init === 'function' ? await init() : init;
      const mergedHeaders = new Headers(resolvedInit?.headers);
      if (activeApiClientRole && !mergedHeaders.has('X-User-Role')) {
        mergedHeaders.set('X-User-Role', activeApiClientRole);
      }
      const trackerId = getClientTrackerId();
      if (trackerId && !mergedHeaders.has('X-Client-Tracker-Id')) {
        mergedHeaders.set('X-Client-Tracker-Id', trackerId);
      }
      const finalInit: RequestInit | undefined =
        activeApiClientRole || trackerId || resolvedInit
          ? {
              ...resolvedInit,
              headers: mergedHeaders,
            }
          : undefined;
      res = await fetchImpl(input, finalInit);
      lastStatus = res.status;
      lastNetworkError = null;
      const text = await res.text();
      trimmed = text.trim();
    } catch (err) {
      if (isTransientNetworkError(err) && attempt < maxRetries) {
        lastNetworkError = err instanceof Error ? err : new Error(String(err));
        const waitMs = Math.min(3500, Math.round(baseDelayMs * Math.pow(1.4, attempt)));
        options.onRetry?.(attempt + 1, 'Connection interrupted — retrying request...');
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      if (isTransientNetworkError(err)) {
        throw new Error(
          'Unable to reach the compliance screening server (network connection interrupted). If the server is warming up or images are large, wait a moment and try again.'
        );
      }
      throw err;
    }

    if (res.status === 413) {
      throw new Error(
        'Uploaded images exceed the server request limit (HTTP 413). Please upload fewer or smaller images and retry.'
      );
    }

    if (!trimmed) {
      if (!res.ok) {
        if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxRetries) {
          const waitMs = Math.min(3500, Math.round(baseDelayMs * Math.pow(1.4, attempt)));
          options.onRetry?.(attempt + 1, `Server busy (HTTP ${res.status}) — retrying...`);
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        throw new Error(`Request failed with HTTP ${res.status}.`);
      }
      return { res, data: {} as T };
    }

    try {
      const data = JSON.parse(trimmed) as T;
      return { res, data };
    } catch {
      lastWasHtml = trimmed.startsWith('<');
      if (isHtmlWarmupResponse(res.status, trimmed) && attempt < maxRetries) {
        const waitMs = Math.min(3500, Math.round(baseDelayMs * Math.pow(1.4, attempt)));
        options.onRetry?.(attempt + 1, 'Preview server is warming up — retrying...');
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      if (lastWasHtml) {
        throw new Error(
          `Server returned an HTML page instead of JSON (HTTP ${lastStatus}). If the preview server just restarted or is warming up, please wait a few seconds and retry.`
        );
      }
      throw new Error(`Unexpected non-JSON response from server (HTTP ${lastStatus}).`);
    }
  }

  if (lastNetworkError) {
    throw new Error(
      'Unable to reach the compliance screening server (network connection interrupted). Please wait a moment and retry.'
    );
  }

  throw new Error(
    lastWasHtml
      ? `Server returned an HTML page instead of JSON (HTTP ${lastStatus}). Please wait a few seconds and retry.`
      : `Request failed with HTTP ${lastStatus}.`
  );
}

export interface PollAnalysisOptions<T extends { processingStatus: string; errorMessage?: string | null }> {
  pollIntervalMs?: number;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  onTick?: (record: T) => void;
}

export async function pollAnalysisUntilComplete<
  T extends { analysisId: string; processingStatus: string; errorMessage?: string | null },
>(
  initial: T,
  options: PollAnalysisOptions<T> = {}
): Promise<T> {
  if (initial.processingStatus === 'completed') {
    return initial;
  }
  if (initial.processingStatus === 'failed') {
    throw new Error(initial.errorMessage || 'Compliance screening failed.');
  }

  const pollIntervalMs = options.pollIntervalMs ?? 1100;
  const timeoutMs = options.timeoutMs ?? 120_000;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, pollIntervalMs));
    const { res, data } = await fetchApiJson<{ analysis?: T; error?: string }>(
      `/api/analyses/${encodeURIComponent(initial.analysisId)}`,
      undefined,
      {
        maxRetries: 4,
        baseDelayMs: 900,
        fetchFn: options.fetchFn,
      }
    );

    if (!res.ok || !data.analysis) {
      throw new Error(data.error || 'Unable to read compliance screening status.');
    }

    options.onTick?.(data.analysis);

    if (data.analysis.processingStatus === 'completed') {
      return data.analysis;
    }
    if (data.analysis.processingStatus === 'failed') {
      throw new Error(data.analysis.errorMessage || 'Compliance screening failed.');
    }
  }

  throw new Error('Compliance screening timed out while awaiting OCR results. Please check History or retry.');
}
