import { z } from 'zod';

/**
 * Mirrors unguided-processing's pydantic models
 * (unguided_processing/data_models). Keep in sync.
 * The category list is normally served by the dev server from
 * categories.yaml; this is only the fallback.
 */
export const FALLBACK_CATEGORIES = [
  'park',
  'landmark',
  'neighbourhood',
  'pub',
  'building',
  'street',
  'statue',
  'museum',
  'nature'
];

export const SOURCE_ID_RE = /^[a-z0-9][a-z0-9_]*$/;

export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export interface InterestForm {
  sourceId: string;
  name: string;
  category: string;
  is_premium: boolean;
  priority: number;
  lang: 'en';
  transcript: string;
  image_url: string;
}

export const EMPTY_FORM: InterestForm = {
  sourceId: '',
  name: '',
  category: '',
  is_premium: false,
  priority: 0,
  lang: 'en',
  transcript: '',
  image_url: ''
};

export function makeFormSchema(categories: string[]) {
  return z.object({
    sourceId: z
      .string()
      .regex(SOURCE_ID_RE, 'Use lowercase letters, digits and underscores'),
    name: z.string().trim().min(1, 'Name is required'),
    category: z
      .string()
      .refine((c) => categories.includes(c), 'Choose a category'),
    is_premium: z.boolean(),
    priority: z.number().int('Priority must be a whole number'),
    lang: z.literal('en'),
    transcript: z.string().trim().min(1, 'Transcript is required'),
    image_url: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || /^https?:\/\//.test(v),
        'Must be an http(s) URL'
      )
  });
}

/** Returns field -> message. Empty object means valid. */
export function validateForm(
  form: InterestForm,
  categories: string[]
): Partial<Record<keyof InterestForm, string>> {
  const res = makeFormSchema(categories).safeParse(form);
  if (res.success) return {};
  const out: Partial<Record<keyof InterestForm, string>> = {};
  for (const issue of res.error.issues) {
    const key = issue.path[0] as keyof InterestForm;
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Rough audio length: ~150 words per minute. */
export function estimateAudioSeconds(transcript: string): number {
  const words = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;
  return Math.round((words / 150) * 60);
}
