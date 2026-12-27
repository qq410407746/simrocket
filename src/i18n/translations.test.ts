import { describe, expect, it } from 'vitest';
import { createTranslator, HTML_LANGUAGE, isLanguage, LANGUAGES, LANGUAGE_NAMES } from './locale';
import { localizeBilingual, localizeEnglish } from './translations';
import { localizeMission } from './catalog';
import { MISSION_CATALOG } from '@/data/missions';

describe('additional languages', () => {
  it.each(['es', 'fr', 'ja'] as const)('selects %s and keeps unknown messages readable', (language) => {
    expect(isLanguage(language)).toBe(true);
    expect(HTML_LANGUAGE[language]).toBe(language);
    expect(LANGUAGE_NAMES[language]).toBeTruthy();
    expect(createTranslator(language)('语言', 'Language')).not.toBe('Language');
    expect(localizeEnglish('Unrecognized diagnostic xyz', language)).toBe('Unrecognized diagnostic xyz');
    expect(localizeBilingual(['语言', 'Language'], language)).toBe(createTranslator(language)('语言', 'Language'));
  });

  it.each(['es', 'fr', 'ja'] as const)('preserves runtime values in %s messages', (language) => {
    const text = localizeEnglish('Touched down at 7 m/s, within the limit (8 m/s).', language);
    expect(text).toContain('7');
    expect(text).toContain('8');
    expect(text).not.toMatch(/⟦\d+⟧/);
    expect(text).not.toBe('Touched down at 7 m/s, within the limit (8 m/s).');
  });

  it('preserves mission identifiers and physical objectives in every language', () => {
    for (const language of LANGUAGES) {
      for (const mission of MISSION_CATALOG) {
        const localized = localizeMission(mission, language);
        expect(localized.id).toBe(mission.id);
        expect(localized.objectives.map(({ title: _title, ...rest }) => rest))
          .toEqual(mission.objectives.map(({ title: _title, ...rest }) => rest));
        expect(localized.scoring.map(({ id }) => id)).toEqual(mission.scoring.map(({ id }) => id));
      }
    }
  });
});
