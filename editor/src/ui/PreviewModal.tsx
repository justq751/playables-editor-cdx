import {useEffect,useRef,useState} from 'react';
import {useProject} from '../project/store';
import {blobs} from '../project/blobs';
import {toRuntimeConfig} from '../project/toRuntime';
import {createPlayer} from '../runtime/player';
import {t} from '../i18n';
export function PreviewModal({onClose,device}:{onClose:()=>void;device:{w:number;h:number}}){
 const project=useProject(s=>s.project),lang=useProject(s=>s.editLang);
 const root=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null);
 const [message,setMessage]=useState('');
 useEffect(()=>{dialog.current?.showModal()},[]);
 useEffect(()=>{
  let cancelled=false;let player:ReturnType<typeof createPlayer>|undefined;const urls:string[]=[];
  toRuntimeConfig(project,lang,async id=>{const b=blobs.get(id);if(!b)throw new Error('project.missingAsset');const u=URL.createObjectURL(b);urls.push(u);return u})
   .then(cfg=>{if(!cancelled&&root.current)player=createPlayer(root.current,cfg,{whenReady:cb=>cb(),openStore:url=>setMessage(t('ui.storeOpened',{url}))})})
   .catch(e=>{if(!cancelled)setMessage(t(e.message))});
  return()=>{cancelled=true;player?.destroy();urls.forEach(u=>URL.revokeObjectURL(u))};
 },[project,lang]);
 const scale=Math.min(1,520/device.h,650/device.w);
 return <dialog ref={dialog} onCancel={onClose} className="preview-modal" aria-label={t('ui.preview')}>
 <header><h2>{t('ui.preview')}  /  {lang.toUpperCase()}</h2><button autoFocus onClick={onClose}>{t('ui.close')}</button></header>
 <div ref={root} data-testid="preview-stage" style={{width:device.w*scale,height:device.h*scale,margin:'auto',position:'relative',background:'#000'}}/>
 <p role="status">{message}</p></dialog>;
}
