import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RuntimeConfig } from '../scenario/types';
import { createPlayer } from './player';
const hand = {id:'hand',asset:'hand',x:.5,y:.7,w:.2,anim:'bounce' as const};
const cfg: RuntimeConfig = {
  adapter:'mraid-playturbo',assets:{v:'video.mp4',t:'track.mp3',m:'music.mp3',c:'click.mp3',hand:'hand.png'},
  scenario:{version:1,video:'v',poster:null,audio:{mode:'track',track:'t',music:'m',click:'c'},
    start:{overlays:[hand]},stops:[{id:'a',time:4.8,overlays:[hand],resumeOn:'anywhere'},{id:'b',time:6,overlays:[hand],resumeOn:'overlay'}],
    final:{time:7.1,cta:hand,fullscreenCta:false},store:{ios:'6618155197',android:'com.example.app'}},
};
let frames: Map<number, FrameRequestCallback>, next: number, resize: ResizeObserverCallback;
let root: HTMLDivElement, destroy: (()=>void) | undefined;
const opened=vi.fn();
beforeEach(()=>{
  frames=new Map(); next=0;
  vi.spyOn(window,'requestAnimationFrame').mockImplementation(cb=>{frames.set(++next,cb);return next;});
  vi.spyOn(window,'cancelAnimationFrame').mockImplementation(id=>{frames.delete(id);});
  vi.stubGlobal('ResizeObserver',class { constructor(cb:ResizeObserverCallback){resize=cb;} observe(){} disconnect=vi.fn(); });
  vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});
  vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{});
  root=document.createElement('div');document.body.append(root); opened.mockClear();
});
afterEach(()=>{destroy?.();destroy=undefined;root.remove();vi.restoreAllMocks();vi.unstubAllGlobals();});
const mount=(config=cfg)=>{
  const player=createPlayer(root,config,{whenReady:cb=>cb(),openStore:opened});destroy=player.destroy;
  return root.querySelector('video')!;
};
const tap=(node:Element=root.querySelector('.pa-root')!)=>node.dispatchEvent(new Event('pointerup',{bubbles:true}));
const tick=(video:HTMLVideoElement,time:number)=>{
  video.currentTime=time;const callbacks=[...frames.values()];frames.clear();callbacks.forEach(cb=>cb(0));
};
const played=()=>vi.mocked(HTMLMediaElement.prototype.play).mock.contexts as HTMLMediaElement[];
it('pauses exactly at stops, ignores double taps, synchronizes track, and opens CTA once',()=>{
  const video=mount();expect(video.muted).toBe(true);
  tap();const track=played().find(el=>el.getAttribute('src')==='track.mp3')!;
  tick(video,5.2);expect(video.currentTime).toBe(4.8);expect(root.querySelector('[data-pa="overlay"]')).not.toBeNull();
  tap();tap();expect(track.currentTime).toBe(4.8);
  tick(video,6.3);expect(video.currentTime).toBe(6);
  tap();expect(root.querySelector('[data-pa="overlay"]')).not.toBeNull();
  tap(root.querySelector('[data-pa="overlay"] img')!);
  tick(video,7.3);expect(video.currentTime).toBe(7.1);
  tap(root.querySelector('[data-pa="cta"] img')!);
  expect(opened).toHaveBeenCalledExactlyOnceWith('https://play.google.com/store/apps/details?id=com.example.app');
});
it('keeps stopped video paused across page hide/show and mutes all media',()=>{
  const video=mount();tap();tick(video,5);
  const count=vi.mocked(video.play).mock.calls.length;
  window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));
  expect(vi.mocked(video.play).mock.calls.length).toBe(count+1); // only music resumes
  tap(root.querySelector('[data-pa="mute"]')!);
  expect(played().every(el=>el.muted)).toBe(true);
  expect(video.currentTime).toBe(4.8);
});
it('lays out overlays using the cover rectangle after container resize',()=>{
  const video=mount(),stage=root.querySelector('.pa-root')!;
  Object.defineProperties(video,{videoWidth:{value:1080},videoHeight:{value:1920}});
  Object.defineProperties(stage,{clientWidth:{configurable:true,value:390},clientHeight:{configurable:true,value:844}});
  resize([],null!);
  const overlay=root.querySelector<HTMLElement>('[data-pa="overlay"]')!;
  expect(overlay.style.left).toBe('195px');
  expect(parseFloat(overlay.style.width)).toBeCloseTo(94.95);
  Object.defineProperties(stage,{clientWidth:{value:820},clientHeight:{value:1180}});
  resize([],null!);expect(overlay.style.left).toBe('410px');
  expect(parseFloat(overlay.style.top)).toBeCloseTo(881.56,1);
});
it('respects timed final before a later stop',()=>{
  const video=mount({...cfg,scenario:{...cfg.scenario,final:{...cfg.scenario.final,time:4}}});
  tap();tick(video,8);expect(video.currentTime).toBe(4);expect(root.querySelector('[data-pa="cta"]')).not.toBeNull();
});
it('uses ended for end final and unmutes video audio only after first tap',()=>{
  const video=mount({...cfg,scenario:{...cfg.scenario,audio:{...cfg.scenario.audio,mode:'video'},final:{...cfg.scenario.final,time:'end'}}});
  expect(video.muted).toBe(true);tap();expect(video.muted).toBe(false);
  video.dispatchEvent(new Event('ended'));expect(root.querySelector('[data-pa="cta"]')).not.toBeNull();
});
it('removes listeners and frames and cancels pending play after destroy',async()=>{
  let resolve!:()=>void;
  vi.mocked(HTMLMediaElement.prototype.play).mockImplementation(()=>new Promise<void>(r=>{resolve=r;}));
  const video=mount();tap();
  const pause=vi.mocked(video.pause);destroy!();destroy=undefined;
  const count=pause.mock.calls.length;resolve();await Promise.resolve();
  expect(pause.mock.calls.length).toBeGreaterThan(count);
  expect(frames.size).toBe(0);expect(root.children.length).toBe(0);
  const playCount=vi.mocked(video.play).mock.calls.length;
  window.dispatchEvent(new Event('pageshow'));expect(vi.mocked(video.play).mock.calls.length).toBe(playCount);
});
it('honors MRAID visibility and removes its listener',()=>{
  const listeners=new Map<string,(visible:boolean)=>void>(), removeEventListener=vi.fn();
  Object.assign(window,{mraid:{getState:()=>'default',open:vi.fn(),isViewable:()=>false,addEventListener:(name:string,cb:(visible:boolean)=>void)=>listeners.set(name,cb),removeEventListener}});
  const video=mount();tap();expect(played()).toHaveLength(0);
  listeners.get('viewableChange')!(true);tap();expect(played()).toContain(video);
  listeners.get('viewableChange')!(false);
  destroy!();destroy=undefined;expect(removeEventListener).toHaveBeenCalledWith('viewableChange',expect.any(Function));
  delete (window as Window & {mraid?:unknown}).mraid;
});



it('uses video frame callbacks and cancels them while hidden or destroyed',()=>{
  const callbacks=new Map<number,VideoFrameRequestCallback>();let id=0;
  Object.defineProperty(HTMLVideoElement.prototype,'requestVideoFrameCallback',{configurable:true,value:vi.fn((cb:VideoFrameRequestCallback)=>{callbacks.set(++id,cb);return id;})});
  const cancel=vi.fn((value:number)=>{callbacks.delete(value);});
  Object.defineProperty(HTMLVideoElement.prototype,'cancelVideoFrameCallback',{configurable:true,value:cancel});
  try {
    const video=mount();tap();expect(callbacks.size).toBe(1);
    window.dispatchEvent(new Event('pagehide'));expect(callbacks.size).toBe(0);
    window.dispatchEvent(new Event('pageshow'));expect(callbacks.size).toBe(1);
    video.currentTime=5;const cb=[...callbacks.values()][0];callbacks.clear();cb(0,{} as VideoFrameCallbackMetadata);
    expect(video.currentTime).toBe(4.8);expect(callbacks.size).toBe(0);
    tap();expect(callbacks.size).toBe(1);destroy!();destroy=undefined;expect(callbacks.size).toBe(0);
  } finally {
    delete (HTMLVideoElement.prototype as Partial<HTMLVideoElement>).requestVideoFrameCallback;
    delete (HTMLVideoElement.prototype as Partial<HTMLVideoElement>).cancelVideoFrameCallback;
  }
});


it('checks crossed stops on ended even when no final frame callback arrives',()=>{
  const video=mount({...cfg,scenario:{...cfg.scenario,final:{...cfg.scenario.final,time:'end'}}});
  tap();video.currentTime=8;video.dispatchEvent(new Event('ended'));
  expect(video.currentTime).toBe(4.8);expect(root.querySelector('[data-pa="cta"]')).toBeNull();
  expect(root.querySelector('[data-pa="overlay"]')).not.toBeNull();
});


it('handles coincident stops and timed final after resuming each stop',()=>{
  const scenario={...cfg.scenario,stops:cfg.scenario.stops.map(stop=>({...stop,time:4.8,resumeOn:'anywhere' as const})),final:{...cfg.scenario.final,time:4.8}};
  const video=mount({...cfg,scenario});tap();tick(video,5);
  expect(root.querySelector('[data-pa="cta"]')).toBeNull();
  tap();tick(video,5);expect(root.querySelector('[data-pa="cta"]')).toBeNull();
  tap();tick(video,5);expect(root.querySelector('[data-pa="cta"]')).not.toBeNull();expect(video.currentTime).toBe(4.8);
});
