import hand from './assets/hand.png?inline';
import click from './assets/click.mp3?inline';
import cta from './assets/cta.png?inline';

export const BUILTINS: { id: 'hand' | 'click' | 'cta'; kind: 'image' | 'audio'; nameKey: string; url: string }[] = [
  { id: 'hand', kind: 'image', nameKey: 'library.hand', url: hand },
  { id: 'click', kind: 'audio', nameKey: 'library.click', url: click },
  { id: 'cta', kind: 'image', nameKey: 'library.cta', url: cta },
];
