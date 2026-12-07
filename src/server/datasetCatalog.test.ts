import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOffBarcodeFolder,
  buildOffImageUrls,
  inferPackageOrigin,
  mapOffCategory,
  normalizeRawOffProduct,
  parseDuckDbCsv,
  pickLocalizedText,
  searchDatasetProducts,
  validateOffImageProxyUrl,
} from './datasetCatalog';

test('buildOffBarcodeFolder partitions 13-digit and short barcodes per Open Food Facts spec', () => {
  assert.equal(buildOffBarcodeFolder('8901719134845'), '890/171/913/4845');
  assert.equal(buildOffBarcodeFolder('4902430574051'), '490/243/057/4051');
  assert.equal(buildOffBarcodeFolder('12345678'), '12345678');
  assert.equal(buildOffBarcodeFolder('123456789012'), '012/345/678/9012');
  assert.equal(buildOffBarcodeFolder('invalid-code'), null);
});

test('buildOffImageUrls builds valid thumb and full URLs for named and numeric keys', () => {
  const named = buildOffImageUrls('4902430574051', {
    key: 'front_en',
    rev: 5,
    sizes: { '400': { h: 400, w: 147 }, full: { h: 4160, w: 1526 } },
  });
  assert.deepEqual(named, {
    thumbUrl: 'https://images.openfoodfacts.org/images/products/490/243/057/4051/front_en.5.400.jpg',
    fullUrl: 'https://images.openfoodfacts.org/images/products/490/243/057/4051/front_en.5.full.jpg',
  });

  const numeric = buildOffImageUrls('8901719134845', { key: '1', rev: null });
  assert.deepEqual(numeric, {
    thumbUrl: 'https://images.openfoodfacts.org/images/products/890/171/913/4845/1.400.jpg',
    fullUrl: 'https://images.openfoodfacts.org/images/products/890/171/913/4845/1.jpg',
  });
});

test('pickLocalizedText prefers English, then main, then Hindi, then first available', () => {
  assert.equal(
    pickLocalizedText([
      { lang: 'fr', text: 'Biscuits' },
      { lang: 'hi', text: 'बिस्कुट' },
      { lang: 'en', text: 'Parle-G Biscuit' },
    ]),
    'Parle-G Biscuit'
  );
  assert.equal(
    pickLocalizedText([{ lang: 'main', text: 'Maggi 2-Minute Noodles' }]),
    'Maggi 2-Minute Noodles'
  );
  assert.equal(pickLocalizedText([]), null);
});

test('inferPackageOrigin and mapOffCategory classify domestic Indian food vs imported vs beauty', () => {
  assert.equal(
    inferPackageOrigin(['en:india'], 'India', 'Mumbai, Maharashtra', '8901719134845'),
    'domestic'
  );
  assert.equal(
    inferPackageOrigin(['en:india'], 'Italy', 'Alba, Italy', '8000500037560'),
    'imported'
  );

  assert.equal(
    mapOffCategory(['en:beverages', 'en:carbonated-drinks'], 'Soft Drinks', 'food.parquet', 'domestic'),
    'beverages'
  );
  assert.equal(
    mapOffCategory(['en:snacks'], 'Biscuits', 'food.parquet', 'domestic'),
    'packaged_food'
  );
  assert.equal(
    mapOffCategory(
      ['en:plant-based-foods-and-beverages', 'en:snacks', 'en:potato-crisps'],
      'Potato crisps',
      'food.parquet',
      'domestic'
    ),
    'packaged_food'
  );
  assert.equal(
    mapOffCategory(null, null, 'beauty.parquet', 'domestic'),
    'cosmetics'
  );
});

test('normalizeRawOffProduct rejects incomplete rows and constructs valid DatasetProduct', () => {
  const rejected = normalizeRawOffProduct({
    code: '0088582000939',
    product_name: [{ lang: 'en', text: '2' }],
    brands: '1',
    quantity: '1 g',
    images: [{ key: 'front_en', rev: 3 }],
  });
  assert.equal(rejected, null);

  const valid = normalizeRawOffProduct({
    code: '8901719134845',
    product_name: [{ lang: 'en', text: 'Parle-G Original Gluco Biscuits' }],
    brands: 'Parle',
    quantity: '250 g',
    categories: 'Snacks, Biscuits',
    categories_tags: ['en:snacks', 'en:biscuits'],
    countries_tags: ['en:india'],
    manufacturing_places: 'Mumbai, India',
    scans_n: 42,
    images: [
      { key: 'front_en', rev: 11, sizes: { full: { h: 1200, w: 900 } } },
      { key: 'ingredients_en', rev: 8, sizes: { full: { h: 1000, w: 800 } } },
    ],
  });
  assert.ok(valid);
  assert.equal(valid.category, 'packaged_food');
  assert.equal(valid.origin, 'domestic');
  assert.equal(valid.images.length, 2);
  assert.equal(valid.images[0].side, 'front');
  assert.equal(valid.images[1].side, 'back');
  assert.ok(valid.qrGroundTruthJson.includes('8901719134845'));
});

test('validateOffImageProxyUrl enforces strict Open Food Facts HTTPS allowlist against SSRF', () => {
  assert.equal(
    validateOffImageProxyUrl(
      'https://images.openfoodfacts.org/images/products/490/243/057/4051/front_en.5.400.jpg'
    ).valid,
    true
  );
  assert.equal(
    validateOffImageProxyUrl('http://127.0.0.1:3000/api/health.jpg').valid,
    false
  );
  assert.equal(
    validateOffImageProxyUrl('https://169.254.169.254/latest/meta-data.jpg').valid,
    false
  );
  assert.equal(
    validateOffImageProxyUrl(
      'https://images.openfoodfacts.org/images/products/../../../etc/passwd.jpg'
    ).valid,
    false
  );
  assert.equal(
    validateOffImageProxyUrl('https://evil.example.com/images/products/123/front.jpg').valid,
    false
  );
});

test('searchDatasetProducts filters by keyword, category, and origin accurately', () => {
  const sampleA = normalizeRawOffProduct({
    code: '8901719134845',
    product_name: [{ lang: 'en', text: 'Parle-G Biscuit' }],
    brands: 'Parle',
    quantity: '250 g',
    categories_tags: ['en:biscuits'],
    countries_tags: ['en:india'],
    images: [{ key: 'front_en', rev: 2 }],
  })!;
  const sampleB = normalizeRawOffProduct({
    code: '8901058851755',
    product_name: [{ lang: 'en', text: 'Maggi Masala Noodles' }],
    brands: 'Nestle',
    quantity: '70 g',
    categories_tags: ['en:noodles'],
    countries_tags: ['en:india'],
    images: [{ key: 'front_en', rev: 4 }],
  })!;
  const sampleC = normalizeRawOffProduct({
    code: '4902430574051',
    product_name: [{ lang: 'en', text: 'Olay Cream Cleanser' }],
    brands: 'Olay',
    quantity: '100 g',
    source_split: 'beauty.parquet',
    countries_tags: ['en:india'],
    images: [{ key: 'front_en', rev: 5 }],
  })!;

  const list = [sampleA, sampleB, sampleC];
  assert.equal(searchDatasetProducts(list, { q: 'parle' }).total, 1);
  assert.equal(searchDatasetProducts(list, { category: 'cosmetics' }).products[0].code, '4902430574051');
  assert.equal(searchDatasetProducts(list, { q: '8901058851755' }).total, 1);
});

test('parseDuckDbCsv correctly converts DuckDB export into DatasetProducts', () => {
  const dummyCsv = [
    'code,product_name,generic_name,brands,quantity,manufacturing_places,origins,countries_tags,images',
    '8901058852233,"Maggi 2-Minute Noodles","Instant Noodles","Nestle Maggi","70 g","Una, HP",India,"[\'en:india\']","[{\\"key\\":\\"front_en\\",\\"rev\\":14}]"',
    '7622210287412,"Ferrero Rocher Chocolates","Pralines","Ferrero","200 g","Alba, Italy",Italy,"[\'en:india\', \'en:italy\']","[{\\"key\\":\\"front_en\\",\\"rev\\":9}]"',
  ].join('\n');

  const products = parseDuckDbCsv(dummyCsv);
  assert.equal(products.length, 2);

  const maggi = products.find((p) => p.code === '8901058852233');
  assert.ok(maggi);
  assert.equal(maggi.brands, 'Nestle Maggi');
  assert.equal(maggi.origin, 'domestic');
  assert.equal(maggi.quantity, '70 g');
  assert.ok(maggi.images.length > 0);

  const ferrero = products.find((p) => p.code === '7622210287412');
  assert.ok(ferrero);
  assert.equal(ferrero.origin, 'imported');
});

test('mapOffCategory accurately classifies Perly as packaged_food and Eno fruit salt / Iodex as pharma_otc', () => {
  assert.equal(
    mapOffCategory(['en:yogurts'], 'Dairy yogurt snack (Perly)', 'beauty.parquet', 'domestic'),
    'packaged_food'
  );
  assert.equal(
    mapOffCategory(
      ['en:antacids'],
      'Effervescent antacid fruit salt (Eno)',
      'beauty.parquet',
      'domestic'
    ),
    'pharma_otc'
  );
  assert.equal(
    mapOffCategory([], 'Pain relief balm (Iodex)', 'beauty.parquet', 'domestic'),
    'pharma_otc'
  );
});

