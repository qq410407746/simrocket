import { localizeEnglish } from './translations';

export const LANGUAGES = ['zh', 'en', 'es', 'fr', 'ja'] as const;
export type Language = typeof LANGUAGES[number];
export const DEFAULT_LANGUAGE: Language = 'zh';
export const LANGUAGE_NAMES: Record<Language, string> = {
  zh: '简体中文', en: 'English', es: 'Español', fr: 'Français', ja: '日本語',
};
export const HTML_LANGUAGE: Record<Language, string> = {
  zh: 'zh-CN', en: 'en', es: 'es', fr: 'fr', ja: 'ja',
};

export const isLanguage = (value: unknown): value is Language =>
  typeof value === 'string' && (LANGUAGES as readonly string[]).includes(value);

export type Translator = (chinese: string, english: string) => string;

const TRANSLATORS: Record<Language, Translator> = {
  zh: (chinese) => chinese,
  en: (_chinese, english) => english,
  es: (_chinese, english) => localizeEnglish(english, 'es'),
  fr: (_chinese, english) => localizeEnglish(english, 'fr'),
  ja: (_chinese, english) => localizeEnglish(english, 'ja'),
};

/** Stable functions also make this safe in effect and memo dependencies. */
export const createTranslator = (language: Language): Translator => TRANSLATORS[language];
