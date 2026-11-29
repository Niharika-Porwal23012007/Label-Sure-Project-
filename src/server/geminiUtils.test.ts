import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatGeminiError,
  isTransientGeminiError,
  mapWithConcurrency,
  withModelRetryAndFallback,
} from './geminiUtils';

test('isTransientGeminiError detects 503 UNAVAILABLE and rate-limit errors', () => {
  const err503 = new Error(
    '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
  );
  const err429 = new Error('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED"}}');
  const errKey = new Error('GEMINI_API_KEY is not configured.');

  assert.equal(isTransientGeminiError(err503), true);
  assert.equal(isTransientGeminiError(err429), true);
  assert.equal(isTransientGeminiError(errKey), false);
});

test('formatGeminiError turns raw SDK JSON blobs into clear user messages', () => {
  const err503 = new Error(
    '{"error":{"code":503,"message":"This model is currently experiencing high demand. Spikes in demand are usually temporary.","status":"UNAVAILABLE"}}'
  );
  const formatted = formatGeminiError(err503);
  assert.equal(formatted.includes('{'), false);
  assert.match(formatted, /high demand/i);

  const errKey = new Error('API_KEY_INVALID: API key not valid');
  assert.match(formatGeminiError(errKey), /GEMINI_API_KEY/i);
});

test('withModelRetryAndFallback falls back from gemini-4-hydrogen to gemini-3.1-flash-lite on 503', async () => {
  const calledModels: string[] = [];
  const res = await withModelRetryAndFallback(
    async (model) => {
      calledModels.push(model);
      if (model === 'gemini-4-hydrogen') {
        throw new Error(
          '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
        );
      }
      return { ok: true, model };
    },
    {
      retriesPerModel: 1,
      baseDelayMs: 1,
      timeoutMs: 5000,
      sleepFn: async () => {},
    }
  );

  assert.deepEqual(calledModels, ['gemini-4-hydrogen', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite']);
  assert.equal(res.modelUsed, 'gemini-3.1-flash-lite');
  assert.equal(res.result.ok, true);
});

test('withModelRetryAndFallback fails fast on non-transient configuration errors', async () => {
  const calledModels: string[] = [];
  await assert.rejects(
    () =>
      withModelRetryAndFallback(
        async (model) => {
          calledModels.push(model);
          throw new Error('GEMINI_API_KEY is not configured.');
        },
        {
          retriesPerModel: 2,
          baseDelayMs: 1,
          sleepFn: async () => {},
        }
      ),
    /GEMINI_API_KEY/
  );
  assert.deepEqual(calledModels, ['gemini-4-hydrogen']);
});

test('mapWithConcurrency preserves output order under bounded concurrency', async () => {
  const items = [30, 5, 15, 2];
  const outputs = await mapWithConcurrency(items, 2, async (delay, idx) => {
    await new Promise((r) => setTimeout(r, delay));
    return `${idx}:${delay}`;
  });
  assert.deepEqual(outputs, ['0:30', '1:5', '2:15', '3:2']);
});
