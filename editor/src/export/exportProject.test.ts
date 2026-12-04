import {beforeEach,expect,it} from 'vitest';
import {emptyProject} from '../project/model';
import {blobs} from '../project/blobs';
import {estimateSize,exportProject} from './exportProject';
import {blobToDataUrl} from './files';
beforeEach(()=>blobs.clear());
function fixture(){
 const p=emptyProject();p.languages=['ru','en'];p.scenario.video='v';
 p.scenario.final.cta={id:'cta',asset:'img',x:.5,y:.8,w:.4,anim:'none'};
 p.scenario.store={ios:'6618155197',android:'com.example.app'};
 for(const [id,kind,mime] of [['v','video','video/mp4'],['img','image','image/png'],['en','image','image/png']] as const){
  const blob=new Blob([id],{type:mime});blobs.set(id,blob);
  p.assets[id]={id,kind,mime,name:id,size:blob.size,...(kind==='video'?{codec:'h264' as const,duration:8}:{})};
 }
 p.variants.img={en:'en'};return p;
}
it('blocks invalid projects before reading assets',async()=>{await expect(exportProject(emptyProject())).rejects.toThrow('export.validationFailed')});
it('estimates resolved assets and packages multiple languages',async()=>{
 const p=fixture();expect(estimateSize(p,'en',100)).toBe(2156);
 const result=await exportProject(p);expect(result.fileName).toBe('Untitled.zip');
 expect(result.blob.size).toBeGreaterThan(100);
});
it('embeds resolved language bytes in a single HTML',async()=>{
 const p=fixture();p.languages=['en'];p.defaultLang='en';
 const result=await exportProject(p);
 expect(result.fileName).toBe('Untitled.html');
 const html=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsText(result.blob)});
 expect(html).toContain(await blobToDataUrl(blobs.get('en')!));
 expect(html).not.toContain('src="http');
});
it('fails instead of exporting absent media',async()=>{const p=fixture();blobs.delete('v');await expect(exportProject(p)).rejects.toThrow('project.missingAsset')});
