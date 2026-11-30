import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPackageImagesWithGemini } from './geminiExtractor';
import type { ProductContext } from '../shared/types';

test('extractPackageImagesWithGemini extracts simulated fields for potato chips fixture without API key', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;

    const context: ProductContext = {
      productNameHint: 'Potato Chips (Classic Salted)',
      category: 'packaged_food',
      origin: 'domestic',
      isWholesale: false,
    };

    const dummyImages = [
      { imageId: 'IMG-1', side: 'front' as const, mimeType: 'image/png', base64Data: 'dummy1' },
      { imageId: 'IMG-2', side: 'back' as const, mimeType: 'image/png', base64Data: 'dummy2' },
    ];

    const result = await extractPackageImagesWithGemini(dummyImages, context);
    assert.ok(result);
    assert.strictEqual(result.perImageOcr.length, 2);

    const mrpField = result.mergedFields.find((f) => f.fieldKey === 'mrp');
    assert.ok(mrpField);
    assert.ok(mrpField?.rawValue?.includes('40.00'));

    const fssaiField = result.mergedFields.find((f) => f.fieldKey === 'fssai_license');
    assert.ok(fssaiField);
    assert.ok(fssaiField?.rawValue?.includes('1001402202711'));
  } finally {
    if (previousKey) process.env.GEMINI_API_KEY = previousKey;
  }
});

test('extractPackageImagesWithGemini extracts simulated fields for masala chai pass fixture', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;

    const context: ProductContext = {
      productNameHint: 'Masala Chai Premix',
      category: 'beverages',
      origin: 'domestic',
      isWholesale: false,
    };

    const dummyImages = [
      { imageId: 'IMG-1', side: 'front' as const, mimeType: 'image/png', base64Data: 'dummy1' },
      { imageId: 'IMG-2', side: 'back' as const, mimeType: 'image/png', base64Data: 'dummy2' },
    ];

    const result = await extractPackageImagesWithGemini(dummyImages, context);
    const netQty = result.mergedFields.find((f) => f.fieldKey === 'net_quantity');
    assert.ok(netQty);
    assert.ok(netQty?.rawValue?.includes('250 g'));
  } finally {
    if (previousKey) process.env.GEMINI_API_KEY = previousKey;
  }
});

test('extractPackageImagesWithGemini throws actionable guidance when custom product is uploaded without GEMINI_API_KEY', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;

    const context: ProductContext = {
      productNameHint: 'Unrecognized Custom Brand 999',
      category: 'household_goods',
      origin: 'domestic',
      isWholesale: false,
    };

    const dummyImages = [
      { imageId: 'IMG-1', side: 'front' as const, mimeType: 'image/png', base64Data: 'dummy1' },
    ];

    await assert.rejects(
      async () => {
        await extractPackageImagesWithGemini(dummyImages, context);
      },
      (err: Error) => {
        assert.ok(err.message.includes('GEMINI_API_KEY is not configured'));
        return true;
      }
    );
  } finally {
    if (previousKey) process.env.GEMINI_API_KEY = previousKey;
  }
});

test('extractPackageImagesWithGemini extracts grounded fields for loaded Open Food Facts dataset product without API key', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  try {
    delete process.env.GEMINI_API_KEY;

    const context: ProductContext = {
      productNameHint: 'Parle Parle-G Biscuit',
      category: 'packaged_food',
      origin: 'domestic',
      isWholesale: false,
      digitalQrInput: JSON.stringify({
        barcode: '8901719134845',
        product_name: 'Parle-G Biscuit',
        brand: 'Parle',
        net_quantity: '45gm',
      }),
    };

    const dummyImages = [
      { imageId: 'IMG-1', side: 'front' as const, mimeType: 'image/jpeg', base64Data: 'dummy1' },
      { imageId: 'IMG-2', side: 'back' as const, mimeType: 'image/jpeg', base64Data: 'dummy2' },
    ];

    const result = await extractPackageImagesWithGemini(dummyImages, context);
    assert.ok(result);
    assert.strictEqual(result.perImageOcr.length, 2);

    const nameField = result.mergedFields.find((f) => f.fieldKey === 'product_name');
    assert.ok(nameField?.rawValue?.includes('Parle-G'));
    const netQtyField = result.mergedFields.find((f) => f.fieldKey === 'net_quantity');
    assert.ok(netQtyField?.rawValue?.includes('45gm'));
  } finally {
    if (previousKey) process.env.GEMINI_API_KEY = previousKey;
  }
});
