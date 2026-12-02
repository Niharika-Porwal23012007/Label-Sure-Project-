import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EN_TRANSLATIONS,
  filterOfficialLanguages,
  getOfficialLanguageMeta,
  getTranslation,
  isValidOfficialLanguageCode,
  OFFICIAL_INDIAN_LANGUAGES,
  type TranslationKey,
} from './i18n';

test('registers English plus all 22 Eighth Schedule Official Languages of India (23 total)', () => {
  assert.equal(OFFICIAL_INDIAN_LANGUAGES.length, 23);
  const codes = new Set(OFFICIAL_INDIAN_LANGUAGES.map((l) => l.code));
  assert.equal(codes.size, 23);

  const expectedScheduled = [
    'en', 'hi', 'bn', 'te', 'mr', 'ta', 'ur', 'gu', 'kn', 'or', 'ml', 'pa',
    'as', 'mai', 'sat', 'ks', 'ne', 'kok', 'sd', 'doi', 'mni', 'brx', 'sa',
  ];
  for (const code of expectedScheduled) {
    assert.equal(codes.has(code as (typeof OFFICIAL_INDIAN_LANGUAGES)[number]['code']), true, `Missing ${code}`);
  }
});

test('filterOfficialLanguages matches by language name, native script, and Indian state', () => {
  assert.equal(filterOfficialLanguages('').length, 23);
  assert.equal(filterOfficialLanguages('Tamil')[0]?.code, 'ta');
  assert.equal(filterOfficialLanguages('தமிழ்')[0]?.code, 'ta');
  assert.equal(filterOfficialLanguages('Kerala')[0]?.code, 'ml');
  assert.equal(filterOfficialLanguages('Maharashtra').some((l) => l.code === 'mr'), true);
  assert.equal(filterOfficialLanguages('Jharkhand').some((l) => l.code === 'sat'), true);
});

test('every registered official language resolves non-empty strings for all translation keys', () => {
  const keys = Object.keys(EN_TRANSLATIONS) as TranslationKey[];
  for (const lang of OFFICIAL_INDIAN_LANGUAGES) {
    for (const key of keys) {
      const value = getTranslation(lang.code, key);
      assert.equal(typeof value, 'string');
      assert.ok(value.trim().length > 0, `Empty translation for ${lang.code}.${key}`);
    }
    assert.ok(lang.greetingPrompt.trim().length > 0, `Empty greetingPrompt for ${lang.code}`);
  }
  assert.notEqual(getTranslation('hi', 'chooseLanguageTitle'), EN_TRANSLATIONS.chooseLanguageTitle);
  assert.notEqual(getTranslation('ta', 'chooseLanguageTitle'), EN_TRANSLATIONS.chooseLanguageTitle);
  assert.notEqual(getTranslation('mr', 'chooseLanguageTitle'), EN_TRANSLATIONS.chooseLanguageTitle);
});

test('isValidOfficialLanguageCode and getOfficialLanguageMeta validate language codes safely', () => {
  assert.equal(isValidOfficialLanguageCode('ml'), true);
  assert.equal(isValidOfficialLanguageCode('sat'), true);
  assert.equal(isValidOfficialLanguageCode('invalid'), false);
  assert.equal(getOfficialLanguageMeta('gu').nativeName, 'ગુજરાતી');
});
