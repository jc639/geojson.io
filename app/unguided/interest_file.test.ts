import { describe, expect, it } from 'vitest';
import {
  buildInterestFile,
  parseInterestFile,
  serializeInterestFile
} from './interest_file';
import {
  EMPTY_FORM,
  estimateAudioSeconds,
  FALLBACK_CATEGORIES,
  slugify,
  validateForm
} from './schema';

const form = {
  ...EMPTY_FORM,
  sourceId: 'the_carpenters_arms',
  name: "The Carpenter's Arms",
  category: 'pub',
  transcript: ' A pub. '
};
const cw: [number, number][] = [
  [0, 0],
  [0, 1],
  [1, 1],
  [1, 0],
  [0, 0]
];

describe('slugify', () => {
  it('matches the existing source_id convention', () => {
    expect(slugify("The Carpenter's Arms")).toBe('the_carpenters_arms');
    expect(slugify('Great Wilbraham Recreation Ground')).toBe(
      'great_wilbraham_recreation_ground'
    );
    expect(slugify('  Café  Rouge!! ')).toBe('cafe_rouge');
  });
});

describe('validateForm', () => {
  it('accepts a good form', () => {
    expect(validateForm(form, FALLBACK_CATEGORIES)).toEqual({});
  });
  it('flags problems', () => {
    const errs = validateForm(
      { ...form, category: 'zoo', transcript: '', sourceId: 'Bad Id' },
      FALLBACK_CATEGORIES
    );
    expect(Object.keys(errs).sort()).toEqual([
      'category',
      'sourceId',
      'transcript'
    ]);
  });
  it('rejects non-url image', () => {
    expect(
      validateForm({ ...form, image_url: 'foo' }, FALLBACK_CATEGORIES)
    ).toHaveProperty('image_url');
  });
});

describe('buildInterestFile', () => {
  it('orders polygon then point, trims, omits empty image_url', () => {
    const f = buildInterestFile(form, {
      polygon: { type: 'Polygon', coordinates: [cw] },
      point: { type: 'Point', coordinates: [0.5, 0.5] }
    });
    expect(f.features).toHaveLength(2);
    expect(f.features[0].properties).toEqual({
      name: "The Carpenter's Arms",
      category: 'pub',
      is_premium: false,
      priority: 0,
      lang: 'en',
      transcript: 'A pub.'
    });
    expect(f.features[1].properties).toEqual({});
  });
  it('winds exterior counter-clockwise and rounds to 7dp', () => {
    const f = buildInterestFile(form, {
      polygon: {
        type: 'Polygon',
        coordinates: [cw.map(([x, y]) => [x + 0.123456789, y])]
      },
      point: null
    });
    const ring = (f.features[0].geometry as any).coordinates[0];
    expect(ring[0][0]).toBe(0.1234568);
    expect(ring[1]).not.toEqual([0.1234568, 1]); // reversed from CW input
  });
  it('throws without polygon', () => {
    expect(() =>
      buildInterestFile(form, { polygon: null, point: null })
    ).toThrow();
  });
});

describe('round trip', () => {
  it('parses what it serializes', () => {
    const geometry = {
      polygon: { type: 'Polygon', coordinates: [cw] } as any,
      point: { type: 'Point', coordinates: [0.5, 0.5] } as any
    };
    const text = serializeInterestFile({ ...form, priority: 2 }, geometry);
    expect(text.endsWith('\n')).toBe(true);
    const parsed = parseInterestFile('the_carpenters_arms', JSON.parse(text));
    expect(parsed.form.priority).toBe(2);
    expect(parsed.form.transcript).toBe('A pub.');
    expect(parsed.point?.coordinates).toEqual([0.5, 0.5]);
  });
  it('is lenient with junk', () => {
    const parsed = parseInterestFile('x', { nope: true });
    expect(parsed.polygon).toBeNull();
    expect(parsed.form.sourceId).toBe('x');
  });
});

describe('estimateAudioSeconds', () => {
  it('is zero for empty and ~150wpm otherwise', () => {
    expect(estimateAudioSeconds('')).toBe(0);
    expect(estimateAudioSeconds(Array(150).fill('w').join(' '))).toBe(60);
  });
});
