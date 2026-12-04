import { createElement, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { ru, en, t, useUiLang, LANGUAGES } from './index';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });

it('has matching, nonempty RU/EN dictionaries and interpolates values literally', () => {
  expect(Object.keys(en).sort()).toEqual(Object.keys(ru).sort());
  expect(Object.values(en).every(Boolean)).toBe(true);
  expect(Object.values(ru).every(Boolean)).toBe(true);
  expect(t('export.sizeWarning', { size: '5.1' })).toContain('5.1');
  expect(t('assets.size', { size: '$&' })).toContain('$&');
});

it('provides all documented language codes without duplicates', () => {
  expect(LANGUAGES.map(l => l.code)).toEqual('ru en de es fr it pt tr pl uk kk uz ar hi id ja ko zh vi th'.split(' '));
  expect(LANGUAGES.every(l => l.name)).toBe(true);
});

it('updates every subscriber, persists the toggle, and survives unavailable storage', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  let setLang!: (lang: 'ru' | 'en') => void;
  function Label() {
    const [lang, set] = useUiLang();
    setLang = set;
    return createElement('span', null, lang + ':' + t('library.hand'));
  }
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    act(() => root.render(createElement('div', null, createElement(Label), createElement(Label))));
    expect(host.textContent).toBe('ru:Рукаru:Рука');
    act(() => setLang('en'));
    expect(host.textContent).toBe('en:Handen:Hand');
    expect(localStorage.getItem('pa.uiLang')).toBe('en');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Denied'); });
    act(() => setLang('ru'));
    expect(host.textContent).toBe('ru:Рукаru:Рука');
  } finally { act(() => root.unmount()); }
});

it('restores persisted English and defaults to Russian when storage cannot be read', async () => {
  localStorage.setItem('pa.uiLang', 'en');
  vi.resetModules();
  expect((await import('./index')).t('library.hand')).toBe('Hand');
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('Denied'); });
  vi.resetModules();
  expect((await import('./index')).t('library.hand')).toBe('Рука');
});
