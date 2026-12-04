import type { Overlay, RuntimeConfig } from '../scenario/types';
import { coverRect, overlayToPx } from '../scenario/geometry';
import { initialState, reduce, type Effect, type PEvent } from './machine';
import { findCrossedStop } from './stops';
import { pickStoreUrl, type AdWindow, type NetworkAdapter } from './adapter';
import { styles } from './styles';

export function createPlayer(root: HTMLElement, cfg: RuntimeConfig, adapter: NetworkAdapter): { destroy(): void } {
  const doc = root.ownerDocument, win = doc.defaultView! as AdWindow, sc = cfg.scenario;
  if (!doc.getElementById('pa-style')) {
    const style = doc.createElement('style'); style.id = 'pa-style'; style.textContent = styles; doc.head.append(style);
  }
  const stage = doc.createElement('div'); stage.className = 'pa-root';
  const video = doc.createElement('video'); video.muted = true; video.playsInline = true;
  video.setAttribute('webkit-playsinline', ''); video.preload = 'auto';
  const url = (id: string | null) => id ? cfg.assets[id] : undefined;
  if (url(sc.video)) video.src = url(sc.video)!;
  if (url(sc.poster)) video.poster = url(sc.poster)!;
  stage.append(video);
  const mute = doc.createElement('button'); mute.className = 'pa-mute'; mute.dataset.pa = 'mute'; mute.type = 'button';
  stage.append(mute); root.append(stage);
  const audio = (id: string | null, loop = false) => {
    if (!url(id)) return null;
    const element = doc.createElement('audio'); element.src = url(id)!; element.preload = 'auto'; element.loop = loop;
    return element;
  };
  const track = sc.audio.mode === 'track' ? audio(sc.audio.track) : null;
  const music = audio(sc.audio.music, true), click = audio(sc.audio.click);
  const media = [video, track, music, click].filter((el): el is HTMLMediaElement => el !== null);
  const wanted = new Set<HTMLMediaElement>();
  let state = initialState(), destroyed = false, previous = -Number.EPSILON;
  let frame: number | null = null, frameKind: 'video' | 'raf' = 'raf';
  let overlays: { overlay: Overlay; node: HTMLButtonElement }[] = [];
  let pageHidden = false, mraidVisible = win.mraid?.isViewable?.() ?? true;
  const play = (el: HTMLMediaElement | null) => {
    if (!el || destroyed || state.hidden) return;
    wanted.add(el);
    const pending = el.play();
    pending?.then(() => { if (destroyed || !wanted.has(el)) el.pause(); }).catch(() => {});
  };
  const pause = (el: HTMLMediaElement | null) => { if (el) { wanted.delete(el); el.pause(); } };
  const layout = () => {
    if (!video.videoWidth || !video.videoHeight || !stage.clientWidth || !stage.clientHeight) return;
    const rect = coverRect({ w: stage.clientWidth, h: stage.clientHeight }, { w: video.videoWidth, h: video.videoHeight });
    for (const { overlay, node } of overlays) {
      const px = overlayToPx(overlay, rect);
      Object.assign(node.style, { left: px.left + 'px', top: px.top + 'px', width: px.width + 'px' });
    }
  };
  const hide = () => { for (const { node } of overlays) node.remove(); overlays = []; };
  const show = (group: string) => {
    hide();
    const list = group === 'start' ? sc.start.overlays : group === 'final'
      ? sc.final.cta ? [sc.final.cta] : [] : sc.stops.find(s => s.id === group)?.overlays ?? [];
    for (const overlay of list) {
      const node = doc.createElement('button'); node.type = 'button'; node.className = 'pa-ov pa-' + overlay.anim;
      node.dataset.pa = group === 'final' ? 'cta' : 'overlay';
      node.setAttribute('aria-label', group === 'final' ? 'Install' : 'Continue');
      const img = doc.createElement('img'); img.src = url(overlay.asset) ?? ''; img.alt = ''; img.draggable = false;
      node.append(img); stage.append(node); overlays.push({ overlay, node });
    }
    layout();
  };
  const applyMute = () => {
    video.muted = sc.audio.mode !== 'video' || !state.started || state.muted;
    for (const el of [track, music, click]) if (el) el.muted = state.muted;
    mute.setAttribute('aria-label', state.muted ? 'Unmute' : 'Mute');
    mute.setAttribute('aria-pressed', String(state.muted));
    mute.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4Z"/>' +
      (state.muted ? '<path d="m16 9 6 6m0-6-6 6"/>' : '<path d="M15 8q6 4 0 8m3-11q9 7 0 14"/>') + '</svg>';
  };
  const syncTrack = () => {
    if (track) { track.currentTime = video.currentTime; if (state.phase.name === 'playing') play(track); }
  };
  const run = (effect: Effect) => {
    switch (effect.type) {
      case 'playVideo': applyMute(); play(video); break;
      case 'pauseVideo': pause(video); break;
      case 'seek': video.currentTime = effect.time; previous = effect.time - Number.EPSILON * Math.max(1, effect.time); break;
      case 'showOverlays': show(effect.group); break;
      case 'hideOverlays': hide(); break;
      case 'syncTrack': syncTrack(); break;
      case 'pauseAudio': for (const el of [track, music, click]) pause(el); break;
      case 'resumeMusic': if (state.started) play(music); break;
      case 'startAudio': syncTrack(); play(music); break;
      case 'playClick': if (click) { click.currentTime = 0; play(click); } break;
      case 'openStore': adapter.openStore(pickStoreUrl(win.navigator.userAgent, sc.store)); break;
      case 'applyMute': applyMute(); break;
    }
  };
  const dispatch = (event: PEvent) => {
    if (destroyed) return;
    const result = reduce(state, event, sc); state = result.state;
    if (frame !== null && (state.phase.name !== 'playing' || state.hidden)) {
      if (frameKind === 'video') video.cancelVideoFrameCallback(frame);
      else win.cancelAnimationFrame(frame);
      frame = null;
    }
    for (const effect of result.effects) run(effect);
    schedule();
  };
  const advance = () => {
    if (state.phase.name === 'playing' && !state.hidden) {
      const current = video.currentTime;
      const limit = typeof sc.final.time === 'number' ? Math.min(current, sc.final.time) : current;
      const stop = findCrossedStop(previous, limit, sc.stops, state.done);
      if (stop) dispatch({ type: 'crossed', stopId: stop });
      else if (typeof sc.final.time === 'number' && current >= sc.final.time) {
        dispatch({ type: 'final' }); video.currentTime = sc.final.time; previous = sc.final.time;
      } else previous = current;
    }
  };
  const tick = () => {
    frame = null;
    if (destroyed) return;
    advance(); schedule();
  };
  const schedule = () => {
    if (destroyed || frame !== null || state.hidden || state.phase.name !== 'playing') return;
    if (video.requestVideoFrameCallback && state.phase.name === 'playing' && !state.hidden) {
      frameKind = 'video'; frame = video.requestVideoFrameCallback(tick);
    } else { frameKind = 'raf'; frame = win.requestAnimationFrame(tick); }
  };
  const onPointer = (event: Event) => {
    const target = event.target instanceof win.Element ? event.target.closest<HTMLElement>('[data-pa]')?.dataset.pa : undefined;
    if (target === 'mute') dispatch({ type: 'mute' });
    else dispatch({ type: 'tap', target: target === 'overlay' || target === 'cta' ? target : 'background' });
  };
  const onKeyboard = (event: KeyboardEvent) => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof win.HTMLButtonElement) {
      event.preventDefault(); onPointer(event);
    }
  };
  const visibility = () => dispatch({ type: doc.hidden || pageHidden || !mraidVisible ? 'hidden' : 'visible' });
  const pagehide = () => { pageHidden = true; visibility(); };
  const pageshow = () => { pageHidden = false; visibility(); };
  const viewable = (visible: boolean) => { mraidVisible = visible; visibility(); };
  const ended = () => { advance(); if (sc.final.time === 'end') dispatch({ type: 'final' }); };
  stage.addEventListener('pointerup', onPointer);
  stage.addEventListener('keydown', onKeyboard);
  video.addEventListener('loadedmetadata', layout);
  video.addEventListener('ended', ended);
  doc.addEventListener('visibilitychange', visibility);
  win.addEventListener('pagehide', pagehide); win.addEventListener('pageshow', pageshow);
  win.mraid?.addEventListener('viewableChange', viewable);
  const observer = new win.ResizeObserver(layout); observer.observe(stage);
  applyMute(); show('start'); visibility(); schedule();
  return { destroy() {
    if (destroyed) return;
    destroyed = true;
    if (frame !== null) {
      if (frameKind === 'video') video.cancelVideoFrameCallback(frame);
      else win.cancelAnimationFrame(frame);
    }
    observer.disconnect();
    stage.removeEventListener('pointerup', onPointer); stage.removeEventListener('keydown', onKeyboard);
    video.removeEventListener('loadedmetadata', layout); video.removeEventListener('ended', ended);
    doc.removeEventListener('visibilitychange', visibility);
    win.removeEventListener('pagehide', pagehide); win.removeEventListener('pageshow', pageshow);
    win.mraid?.removeEventListener?.('viewableChange', viewable);
    for (const el of media) { pause(el); el.removeAttribute('src'); el.load(); }
    stage.remove();
  } };
}
