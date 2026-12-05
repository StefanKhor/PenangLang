 'use strict';
function knownPhotoSide(entry){const label=(entry.label||'').replace(/^Captured · /,'').toLowerCase();return /^(front|back|rear|left|right)\b/.test(label)?label.startsWith('rear')?'back':label.match(/^(front|back|left|right)/)[1]:''}
function photoInfo(entry){return {side:entry.side||knownPhotoSide(entry)||(entry.scan?.sideConfidence>=.8&&entry.scan.side!=='unknown'?entry.scan.side:''),source:entry.source==='live camera'||entry.source==='captured'?'captured':'uploaded'}}
let photoScanRunning=false;
async function schedulePhotoScan(){
 for(const e of evidence)if(e.type==='image'&&!e.scanState)e.scanState='queued';
 renderScanner();if(photoScanRunning)return;photoScanRunning=true;
 try{while(true){const caseId=activeCase?.id,batch=evidence.filter(e=>e.type==='image'&&e.scanState==='queued').slice(0,4);if(!batch.length)break;batch.forEach(e=>e.scanState='scanning');renderScanner();
 try{const images=[];for(const entry of batch){const img=new Image();await mediaReady(img,'load',()=>img.src=entry.url);images.push({data:jpegCopy(img)})}if(activeCase?.id!==caseId)continue;const result=await apiJSON('/api/scan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({images})});if(activeCase?.id!==caseId)continue;if(!Array.isArray(result.photos)||result.photos.length!==batch.length)throw new Error('Incomplete scanner results.');batch.forEach((entry,i)=>{entry.scan=result.photos[i];entry.scanState='complete';entry.scanError=''});
 }catch(error){if(activeCase?.id===caseId)batch.forEach(entry=>{entry.scanState='failed';entry.scanError=error.message})}
 if(activeCase?.id===caseId){renderScanner();if(typeof refreshHandoffPhotoInfo==='function')refreshHandoffPhotoInfo();}
 }}finally{photoScanRunning=false;renderScanner()}
}
function scannerFindings(){return evidence.flatMap((e,i)=>e.scanState==='complete'?(e.scan?.defects||[]).map((d,n)=>({label:`Photo ${i+1} · finding ${n+1}`,sourceName:e.name,evidenceIndex:i,sourceRegion:d.region,damageType:d.type,visualSeverity:d.severity,confidence:d.confidence,observation:d.description})):[])}
if(typeof module!=='undefined')module.exports={photoInfo,knownPhotoSide};
