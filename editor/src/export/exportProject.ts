import type {Project} from '../project/model';
import {resolveAsset,scenarioAssetIds} from '../project/model';
import {validateProject} from '../project/validate';
import {toRuntimeConfig} from '../project/toRuntime';
import {blobs} from '../project/blobs';
import {base64Len,buildAdHtml} from './buildHtml';
import {blobToDataUrl,exportFiles} from './files';
import runtimeJs from '../../runtime-dist/runtime.js?raw';
export function estimateSize(p:Project,lang:string,runtimeBytes:number):number {
 return runtimeBytes+2048+[...scenarioAssetIds(p)].reduce((sum,id)=>sum+base64Len(p.assets[resolveAsset(p,id,lang)]?.size??0),0);
}
export async function exportProject(p:Project):Promise<{fileName:string;blob:Blob}> {
 if(validateProject(p).some(i=>i.level==='error')) throw new Error('export.validationFailed');
 const perLang=[];
 for(const lang of p.languages){
  const cfg=await toRuntimeConfig(p,lang,async id=>{const blob=blobs.get(id);if(!blob)throw new Error('project.missingAsset');return blobToDataUrl(blob)});
  perLang.push({lang,html:buildAdHtml(cfg,runtimeJs)});
 }
 return exportFiles(p.name,perLang);
}
