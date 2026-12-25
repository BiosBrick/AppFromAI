import { useSettings } from '../settings/SettingsContext';
import { extraStrings, type ExtraStrings } from './extra';
import { translations, detectLanguage, type Language, type Strings } from './translations';

export type { Language, Strings, ExtraStrings };

export function useI18n(): { t: Strings; x: ExtraStrings; lang: Language } {
  const { settings } = useSettings();
  const wanted = (settings.language as Language) || detectLanguage();
  const lang: Language = wanted in translations ? wanted : 'en';
  return { t: translations[lang], x: extraStrings[lang], lang };
}
