'use strict';
function hasHeifHeader(bytes){
 if(bytes.length<16||String.fromCharCode(...bytes.slice(4,8))!=='ftyp')return false;
 const brands=['heic','heix','hevc','hevx','heim','heis','hevm','hevs','mif1','msf1'];
 const end=Math.min(bytes.length,128);
 for(let i=8;i+4<=end;i+=4){if(i===12)continue;if(brands.includes(String.fromCharCode(...bytes.slice(i,i+4))))return true}
 return false;
}
if(typeof module!=='undefined')module.exports={hasHeifHeader};
async function normalizeEvidenceImage(file){
 // Inspect bytes, not extension or MIME: renamed HEIC files still need decoding.
 if(!file.slice)return {blob:file};
 const bytes=new Uint8Array(await file.slice(0,128).arrayBuffer());
 if(!hasHeifHeader(bytes))return {blob:file};
 if(file.size>25*1024*1024)throw new Error('HEIC photos must be 25 MB or smaller.');
 let response;try{response=await fetch('/api/convert-heic',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:file,signal:AbortSignal.timeout(65000)})}catch{throw new Error('HEIC conversion could not reach the local server. Start the server and retry.')}
 if(!response.ok){let data;try{data=await response.json()}catch{}throw new Error(data?.error||'HEIC conversion failed.')}
 const blob=await response.blob();return {blob,originalBlob:file,conversion:'HEIC → JPEG viewing copy',originalType:file.type};
}
