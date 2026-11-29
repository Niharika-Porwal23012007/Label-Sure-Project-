import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fetchApiJson,
  isHtmlWarmupResponse,
  pollAnalysisUntilComplete,
} from './api';

test('isHtmlWarmupResponse detects Nginx warmup HTML returned with HTTP 200 or 502', () => {
  const warmupHtml = '<!doctype html><html><head><title>Starting Server...</title></head><body></body></html>';
  assert.equal(isHtmlWarmupResponse(200, warmupHtml), true);
  assert.equal(isHtmlWarmupResponse(502, '<html><body>Bad Gateway</body></html>'), true);
  assert.equal(isHtmlWarmupResponse(200, '{"ok":true}'), false);
});

test('fetchApiJson retries HTML warmup responses and succeeds once JSON returns', async () => {
  let calls = 0;
  const mockFetch = (async () => {
    calls += 1;
    if (calls < 3) {
      return new Response('<!doctype html><title>Starting Server...</title>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }
    return new Response(JSON.stringify({ ok: true, attempt: calls }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const { res, data } = await fetchApiJson<{ ok: boolean; attempt: number }>(
    '/api/health',
    undefined,
    { maxRetries: 4, baseDelayMs: 10, fetchFn: mockFetch }
  );

  assert.equal(calls, 3);
  assert.equal(res.ok, true);
  assert.deepEqual(data, { ok: true, attempt: 3 });
});

test('fetchApiJson throws clear error if server still returns HTML after retries exhaust', async () => {
  let calls = 0;
  const mockFetch = (async () => {
    calls += 1;
    return new Response('<!doctype html><title>Starting Server...</title>', { status: 200 });
  }) as typeof fetch;

  await assert.rejects(
    () =>
      fetchApiJson('/api/analyses', undefined, {
        maxRetries: 2,
        baseDelayMs: 5,
        fetchFn: mockFetch,
      }),
    /HTML page instead of JSON/
  );
  assert.equal(calls, 3);
});

test('fetchApiJson retries transient TypeError Failed to fetch and succeeds using init factory', async () => {
  let calls = 0;
  let initFactoryCalls = 0;
  const mockFetch = (async () => {
    calls += 1;
    if (calls < 3) {
      throw new TypeError('Failed to fetch');
    }
    return new Response(JSON.stringify({ analysis: { analysisId: 'ANA-1' } }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const { res, data } = await fetchApiJson<{ analysis: { analysisId: string } }>(
    '/api/analyses',
    () => {
      initFactoryCalls += 1;
      return { method: 'POST', body: 'ok' };
    },
    { maxRetries: 3, baseDelayMs: 5, fetchFn: mockFetch }
  );

  assert.equal(calls, 3);
  assert.equal(initFactoryCalls, 3);
  assert.equal(res.status, 201);
  assert.equal(data.analysis.analysisId, 'ANA-1');
});

test('fetchApiJson returns clear actionable message if Failed to fetch persists or HTTP 413 occurs', async () => {
  const failingFetch = (async () => {
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;

  await assert.rejects(
    () => fetchApiJson('/api/analyses', { method: 'POST' }, { maxRetries: 1, baseDelayMs: 5, fetchFn: failingFetch }),
    /network connection interrupted/i
  );

  const tooLargeFetch = (async () => new Response('<html>413 Request Entity Too Large</html>', { status: 413 })) as typeof fetch;
  await assert.rejects(
    () => fetchApiJson('/api/analyses', { method: 'POST' }, { maxRetries: 2, baseDelayMs: 5, fetchFn: tooLargeFetch }),
    /HTTP 413/
  );
});

test('pollAnalysisUntilComplete polls processing records until completed and surfaces pipeline failures', async () => {
  let polls = 0;
  const completed = await pollAnalysisUntilComplete(
    { analysisId: 'ANA-JOB-1', processingStatus: 'processing', errorMessage: null },
    {
      pollIntervalMs: 5,
      timeoutMs: 2000,
      fetchFn: (async () => {
        polls += 1;
        const status = polls < 3 ? 'processing' : 'completed';
        return new Response(
          JSON.stringify({
            analysis: { analysisId: 'ANA-JOB-1', processingStatus: status, errorMessage: null },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch,
    }
  );
  assert.equal(polls, 3);
  assert.equal(completed.processingStatus, 'completed');

  await assert.rejects(
    () =>
      pollAnalysisUntilComplete(
        { analysisId: 'ANA-JOB-2', processingStatus: 'processing', errorMessage: null },
        {
          pollIntervalMs: 5,
          timeoutMs: 2000,
          fetchFn: (async () =>
            new Response(
              JSON.stringify({
                analysis: {
                  analysisId: 'ANA-JOB-2',
                  processingStatus: 'failed',
                  errorMessage: 'OCR service quota exhausted.',
                },
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            )) as typeof fetch,
        }
      ),
    /OCR service quota exhausted/
  );
});
