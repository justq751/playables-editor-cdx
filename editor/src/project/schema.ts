import type { Overlay } from '../scenario/types';
import type { Project } from './model';

const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown): v is string => typeof v === 'string';
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const safeId = (v: unknown): v is string => text(v) && v.length > 0 && !/[\\/]/.test(v) && !['.', '..', '__proto__', 'constructor', 'prototype'].includes(v);
const nullableId = (v: unknown) => v === null || safeId(v);
const oneOf = (v: unknown, values: unknown[]) => values.includes(v);
function overlay(v: unknown): v is Overlay {
  return record(v) && safeId(v.id) && safeId(v.asset) && finite(v.x) && v.x >= 0 && v.x <= 1 &&
    finite(v.y) && v.y >= 0 && v.y <= 1 && finite(v.w) && v.w > 0 && v.w <= 1 && oneOf(v.anim, ['none', 'bounce', 'vibrate', 'pulse']);
}
const overlayList = (v: unknown): v is Overlay[] => Array.isArray(v) && v.every(overlay);

// Validate imported structure before any typed traversal or state replacement.
export function isProject(v: unknown): v is Project {
  if (!record(v) || !safeId(v.id) || !text(v.name) || !Array.isArray(v.languages) || !v.languages.length ||
    !v.languages.every(safeId) || !safeId(v.defaultLang) || new Set(v.languages).size !== v.languages.length || !v.languages.includes(v.defaultLang) ||
    !record(v.assets) || !record(v.variants) || !record(v.scenario)) return false;
  for (const [id, meta] of Object.entries(v.assets)) {
    if (!safeId(id) || !record(meta) || meta.id !== id || !text(meta.name) || !text(meta.mime) ||
      !finite(meta.size) || !Number.isSafeInteger(meta.size) || meta.size < 0 || !oneOf(meta.kind, ['video', 'image', 'audio']) ||
      (meta.duration !== undefined && (!finite(meta.duration) || meta.duration < 0)) ||
      (meta.width !== undefined && (!finite(meta.width) || meta.width <= 0)) ||
      (meta.height !== undefined && (!finite(meta.height) || meta.height <= 0)) ||
      (meta.codec !== undefined && !oneOf(meta.codec, ['h264', 'other', 'unknown'])) ||
      (meta.autoPoster !== undefined && typeof meta.autoPoster !== 'boolean')) return false;
  }
  for (const [id, variants] of Object.entries(v.variants)) {
    if (!safeId(id) || !record(variants) || Object.entries(variants).some(([lang, asset]) => !safeId(lang) || !safeId(asset))) return false;
  }
  const s = v.scenario;
  if (s.version !== 1 || !nullableId(s.video) || !nullableId(s.poster) || !record(s.audio) ||
    !oneOf(s.audio.mode, ['video', 'track']) || !nullableId(s.audio.track) || !nullableId(s.audio.music) || !nullableId(s.audio.click) ||
    !record(s.start) || !overlayList(s.start.overlays) || !Array.isArray(s.stops) || !record(s.final) ||
    !(s.final.time === 'end' || finite(s.final.time)) || !(s.final.cta === null || overlay(s.final.cta)) ||
    typeof s.final.fullscreenCta !== 'boolean' || !record(s.store) || !text(s.store.ios) || !text(s.store.android)) return false;
  const stopIds = new Set<string>();
  const overlayIds = s.start.overlays.map(o => o.id);
  let previous = -Infinity;
  for (const stop of s.stops) {
    if (!record(stop) || !safeId(stop.id) || ['start', 'final'].includes(stop.id) || stopIds.has(stop.id) ||
      !finite(stop.time) || stop.time < previous || !overlayList(stop.overlays) || !oneOf(stop.resumeOn, ['anywhere', 'overlay'])) return false;
    previous = stop.time; stopIds.add(stop.id); overlayIds.push(...stop.overlays.map(o => o.id));
  }
  if (s.final.cta) overlayIds.push(s.final.cta.id);
  return new Set(overlayIds).size === overlayIds.length;
}

