import {useEffect,useRef,useState} from 'react';
import {useProject} from '../project/store';
import {validateProject} from '../project/validate';
import {estimateSize,exportProject} from '../export/exportProject';
import {SIZE_LIMIT} from '../export/buildHtml';
import runtimeJs from '../../runtime-dist/runtime.js?raw';
import {t} from '../i18n';
export function ExportDialog({onClose}:{onClose:()=>void;device?:{w:number;h:number}}){
 const p=useProject(s=>s.project),dialog=useRef<HTMLDialogElement>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const issues=validateProject(p),blocked=issues.some(i=>i.level==='error');
 useEffect(()=>{dialog.current?.showModal()},[]);
 async function download(){
  setBusy(true);setError('');
  try{const file=await exportProject(p);const url=URL.createObjectURL(file.blob);const a=document.createElement('a');a.href=url;a.download=file.fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  catch(e){setError(t(e instanceof Error?e.message:'common.error'))}
  finally{setBusy(false)}
 }
 return <dialog ref={dialog} onCancel={onClose} aria-label={t('ui.export')}>
 <header><h2>{t('ui.export')}</h2><button autoFocus onClick={onClose}>{t('ui.close')}</button></header>
 {p.languages.map(lang=>{const size=estimateSize(p,lang,new TextEncoder().encode(runtimeJs).length);return <p key={lang} data-testid={'export-size-'+lang}>{lang.toUpperCase()} - {(size/1e6).toFixed(2)} MB {size>SIZE_LIMIT&&<strong data-testid="size-warning">{t('ui.sizeWarning')}</strong>}</p>})}
 <ul data-testid="issue-list">{issues.map((i,n)=><li className={i.level} key={n}>{t('issue.'+i.code,{lang:i.lang??'',ref:i.ref??'',asset:i.ref??''})} {i.lang} {i.ref}</li>)}</ul>
 {error&&<p role="alert">{error}</p>}
 <button data-testid="export-download" disabled={blocked||busy} onClick={download}>{t(busy?'ui.working':'ui.download')}</button></dialog>;
}
