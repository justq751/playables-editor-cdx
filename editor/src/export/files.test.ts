import { expect, it, vi } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { blobToDataUrl, exportBaseName, exportFiles } from './files';
const read=(blob:Blob)=>new Promise<ArrayBuffer>((resolve,reject)=>{
  const reader=new FileReader();reader.onload=()=>resolve(reader.result as ArrayBuffer);reader.onerror=()=>reject(reader.error);reader.readAsArrayBuffer(blob);
});
it('sanitizes project file names',()=>{
  expect(exportBaseName('DRM: Drowning?')).toBe('DRM_ Drowning_');
  expect(exportBaseName(' \\ / : * ? " < > | ')).toBe('_ _ _ _ _ _ _ _ _');
  expect(exportBaseName(' ')).toBe('Playable');
});
it('exports one HTML or a ZIP with uppercase language suffixes and UTF-8 content',async()=>{
  const single=exportFiles('Ad',[{lang:'ru',html:'hello'}]);
  expect(single.fileName).toBe('Ad.html');expect(strFromU8(new Uint8Array(await read(single.blob)))).toBe('hello');
  const zip=exportFiles('Ad',[{lang:'ru',html:'Привет'},{lang:'en',html:'Hello'}]);
  expect(zip.fileName).toBe('Ad.zip');expect(zip.blob.type).toBe('application/zip');
  const entries=unzipSync(new Uint8Array(await read(zip.blob)));
  expect(Object.keys(entries).sort()).toEqual(['Ad_EN.html','Ad_RU.html']);
  expect(strFromU8(entries['Ad_RU.html'])).toBe('Привет');
  expect(()=>exportFiles('Ad',[])).toThrow('No languages');
});
it('converts blobs to data URLs',async()=>{
  expect(await blobToDataUrl(new Blob(['hello'],{type:'text/plain'}))).toBe('data:text/plain;base64,aGVsbG8=');
});
it('rejects FileReader errors',async()=>{
  const read=vi.spyOn(FileReader.prototype,'readAsDataURL').mockImplementation(function(this:FileReader){
    Object.defineProperty(this,'error',{value:new DOMException('Read failed')});this.dispatchEvent(new Event('error'));
  });
  await expect(blobToDataUrl(new Blob())).rejects.toMatchObject({message:'Read failed'});
  read.mockRestore();
});

