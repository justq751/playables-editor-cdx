import { useSyncExternalStore } from 'react';
import { ru } from './ru';
import { en } from './en';

export { ru, en };
export { LANGUAGES } from './languages';
type UiLang = 'ru' | 'en';
function readLang(): UiLang {
  try { return localStorage.getItem('pa.uiLang') === 'en' ? 'en' : 'ru'; } catch { return 'ru'; }
}
let lang = readLang();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const getSnapshot = () => lang;
function setLang(next: UiLang) {
  if (next !== 'ru' && next !== 'en') return;
  try { localStorage.setItem('pa.uiLang', next); } catch { /* Storage can be unavailable for file://. */ }
  if (lang === next) return;
  lang = next;
  listeners.forEach(listener => listener());
}
export function useUiLang(): [UiLang, (l: UiLang) => void] {
  return [useSyncExternalStore(subscribe, getSnapshot, getSnapshot), setLang];
}
export function t(key: keyof typeof ru, vars?: Record<string, string | number>): string {
  const text = (lang === 'en' ? en : ru)[key] ?? ru[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => vars?.[name] === undefined ? match : String(vars[name]));
}
