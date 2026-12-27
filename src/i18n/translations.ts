import { FLIGHT_PLANS } from './reviewedFlightPlans';
import type { Language } from './locale';
import { JAPANESE_FLIGHT_PLANS, JAPANESE_MESSAGES } from './reviewedJapanese';
import { GLOSSARY } from './glossary';
import { TRANSLATIONS } from './translations.generated';

export type AdditionalLanguage = Exclude<Language, 'zh' | 'en'>;

const escapePattern = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const marker = /⟦(\d+)⟧/g;

/** Match interpolated English messages while preserving their runtime values. */
const templates = [...new Set([...Object.keys(TRANSLATIONS.es), ...Object.keys(GLOSSARY)])]
  .filter((key) => /⟦\d+⟧/.test(key) && key.replace(marker, '').trim().length >= 4)
  .sort((a, b) => b.replace(marker, '').length - a.replace(marker, '').length)
  .map((key) => {
    const indices: number[] = [];
    let end = 0;
    let pattern = '^';
    for (const match of key.matchAll(marker)) {
      pattern += escapePattern(key.slice(end, match.index)) + '([\\s\\S]*?)';
      indices.push(Number(match[1]));
      end = match.index + match[0].length;
    }
    return { key, indices, pattern: new RegExp(pattern + escapePattern(key.slice(end)) + '$') };
  });

export function localizeEnglish(text: string, language: AdditionalLanguage): string {
  if ((language === 'es' || language === 'fr') && Object.hasOwn(FLIGHT_PLANS, text)) return FLIGHT_PLANS[text]![language === 'es' ? 0 : 1];
  if (language === 'ja' && Object.hasOwn(JAPANESE_FLIGHT_PLANS, text)) return JAPANESE_FLIGHT_PLANS[text]!;
  if (language === 'ja' && Object.hasOwn(JAPANESE_MESSAGES, text)) return JAPANESE_MESSAGES[text]!;
  const dictionary = TRANSLATIONS[language];
  const glossary = Object.hasOwn(GLOSSARY, text) ? GLOSSARY[text] : undefined;
  if (glossary && !text.includes('⟦')) return glossary[({ es: 0, fr: 1, ja: 2 } as const)[language]];
  const exact = Object.hasOwn(dictionary, text) ? dictionary[text] : undefined;
  if (exact !== undefined) return exact;
  for (const template of templates) {
    const match = template.pattern.exec(text);
    if (!match) continue;
    const values = new Map(template.indices.map((index, i) => [index, match[i + 1] ?? '']));
    const reviewed = Object.hasOwn(GLOSSARY, template.key) ? GLOSSARY[template.key]?.[({ es: 0, fr: 1, ja: 2 } as const)[language]] : undefined;
    const japanese = language === 'ja' && Object.hasOwn(JAPANESE_MESSAGES, template.key) ? JAPANESE_MESSAGES[template.key] : undefined;
    return (japanese ?? reviewed ?? dictionary[template.key] ?? text).replace(marker, (_, index: string) => values.get(Number(index)) ?? '');
  }
  return text;
}

export function localizeBilingual(text: readonly [string, string], language: Language): string {
  if (language === 'zh') return text[0];
  return language === 'en' ? text[1] : localizeEnglish(text[1], language);
}
