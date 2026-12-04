import type { LangCode } from '../scenario/types';

export const LANGUAGES: { code: LangCode; name: string }[] = [
  { code: 'ru', name: 'Русский' }, { code: 'en', name: 'English' },
  { code: 'de', name: 'Deutsch' }, { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' }, { code: 'it', name: 'Italiano' },
  { code: 'pt', name: 'Português' }, { code: 'tr', name: 'Türkçe' },
  { code: 'pl', name: 'Polski' }, { code: 'uk', name: 'Українська' },
  { code: 'kk', name: 'Қазақша' }, { code: 'uz', name: 'Oʻzbekcha' },
  { code: 'ar', name: 'العربية' }, { code: 'hi', name: 'हिन्दी' },
  { code: 'id', name: 'Bahasa Indonesia' }, { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' }, { code: 'zh', name: '中文' },
  { code: 'vi', name: 'Tiếng Việt' }, { code: 'th', name: 'ไทย' },
];
