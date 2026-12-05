 'use strict';
// A single in-memory inspection. No IndexedDB or localStorage case history.
function storageStatus(message,error=false){$('storageStatus').textContent=message;$('storageStatus').classList.toggle('storage-error',error)}
async function saveSessionState(){if(!activeCase)return false;activeCase.updatedAt=new Date().toISOString();storageStatus('Session only · download JSON before leaving');return true}
function startInspection(title='New inspection',claim=''){
 if(typeof stopScannerCamera==='function')stopScannerCamera();
 if(typeof reconstructionTimer!=='undefined')clearTimeout(reconstructionTimer);
 if(typeof reconstructionRuns!=='undefined')for(const run of reconstructionRuns.values())run.stale=true;
 if(typeof stopVideoCapture==='function'){stopVideoCapture();releaseVideo()}
 stopCaptureCamera();releasePending();for(const shot of cap.shots)if(shot)URL.revokeObjectURL(shot.url);cap.shots=Array(8).fill(null);cap.step=0;
 $('mainVideo').pause();for(const e of evidence)if(e.url?.startsWith('blob:'))URL.revokeObjectURL(e.url);evidence.length=0;
 const now=new Date().toISOString();activeCase={id:`ER-${crypto.randomUUID().slice(0,8).toUpperCase()}`,title,claim,sample:false,createdAt:now,updatedAt:now};selected=0;spinning=false;
 $('caseLabel').textContent='CAPTURE → INSPECT → EXPORT';$('caseTitle').textContent=title;$('caseDescription').textContent='Prepare photo evidence for the next stage.';$('caseStatus').textContent='Current inspection';$('inspectionComplaint').value=claim;
 $('sampleBrief').hidden=true;$('newBrief').hidden=false;$('briefNote').textContent='Describe the complaint, inspect the evidence, then export your JSON.';$('viewCount').textContent='Not verified';
 $('comparePane').hidden=true;$('compare').textContent='Compare';$('mainPhoto').removeAttribute('src');$('mainVideo').removeAttribute('src');$('comparePhoto').removeAttribute('src');$('sourceLabel').textContent='No evidence yet';
 $('modelTab').hidden=false;$('detailTab').hidden=false;thumbnails();setMode('photo');$('emptyEvidence').hidden=false;$('photoStage').hidden=true;saveSessionState();if(typeof renderScanner==='function')renderScanner();
}
$('inspectionComplaint').oninput=()=>{activeCase.claim=$('inspectionComplaint').value;saveSessionState()};
$('newCaseOpen').onclick=()=>{$('newCaseForm').reset();$('newCaseError').textContent='';$('newCaseDialog').showModal()};$('newCaseClose').onclick=()=>$('newCaseDialog').close();
$('newCaseForm').onsubmit=ev=>{ev.preventDefault();if(!$('newCaseForm').reportValidity())return;startInspection($('newTitle').value.trim()||'New inspection',$('newClaim').value.trim());$('newCaseDialog').close();if(typeof openEvidenceGuide==='function')openEvidenceGuide()};
startInspection();
