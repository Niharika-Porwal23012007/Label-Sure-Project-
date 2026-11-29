import assert from 'node:assert/strict';
import test from 'node:test';
import { computeScaledDimensions, shouldOptimizeImage } from './imageOptimizer';

test('computeScaledDimensions preserves aspect ratio and leaves smaller images untouched', () => {
  assert.deepEqual(computeScaledDimensions(1200, 900, 1800), {
    width: 1200,
    height: 900,
    scaled: false,
  });

  assert.deepEqual(computeScaledDimensions(3600, 1800, 1800), {
    width: 1800,
    height: 900,
    scaled: true,
  });

  assert.deepEqual(computeScaledDimensions(1080, 2400, 1800), {
    width: 810,
    height: 1800,
    scaled: true,
  });
});

test('shouldOptimizeImage triggers when size or dimensions exceed limits', () => {
  assert.equal(shouldOptimizeImage(300 * 1024, 1200, 900), false);
  assert.equal(shouldOptimizeImage(2 * 1024 * 1024, 1200, 900), true);
  assert.equal(shouldOptimizeImage(300 * 1024, 2400, 1600), true);
});
