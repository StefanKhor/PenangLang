'use strict';
let handoffNeedsRefresh=false;
let handoffCaseId,photoRows=[],defectRows=[],handoffRevision=0;
function handoffSelect(values,value){const select=document.createElement('select');for(const v of values)select.add(new Option(v||'Choose…',v));select.value=value||'';return select}
function handoffField(parent,label,control){const wrapper=document.createElement('label');wrapper.className=control.type==='checkbox'?'handoff-check':'handoff-field';wrapper.append(document.createTextNode(label),control);parent.append(wrapper);return control}
function handoffInput(type,value){const input=document.createElement('input');input.type=type;input.value=value??'';return input}
function addHandoffDefect(a){
 const card=document.createElement('fieldset');card.className='handoff-defect';const legend=document.createElement('legend');legend.textContent=a?.label||'Additional finding';card.append(legend);
 const include=handoffInput('checkbox');include.checked=true;handoffField(card,'Include this finding',include);
 const photo=document.createElement('select');photo.add(new Option('Choose source photo',''));for(const r of photoRows)photo.add(new Option(r.entry.name,String(r.index)));
 let index=a?.evidenceIndex;if(a&&evidence[index]?.name!==a.sourceName)index=evidence.findIndex(e=>e.name===a.sourceName);photo.value=photoRows.some(r=>r.index===index)?String(index):'';
 handoffField(card,'Source photo',photo);
 const type=handoffField(card,'Type',handoffSelect(['unknown','crack','scratch','dent','chip','scuff','other'],a?.damageType||'unknown'));
 const severity=handoffField(card,'Visual severity',handoffSelect(['unknown','minor','moderate','severe'],a?.visualSeverity||'unknown'));
 const region=a?.sourceRegion;
 const x=handoffField(card,'X (0–1, from left)',handoffInput('number',region?Math.min(1,region[0]+region[2]/2):''));
 const y=handoffField(card,'Y (0–1, from top)',handoffInput('number',region?Math.min(1,region[1]+region[3]/2):''));
 const confidence=handoffField(card,'Detection confidence (0–1; estimated, not calibrated)',handoffInput('number',a?.confidence));
 for(const input of [x,y,confidence]){input.min='0';input.max='1';input.step='any'}
 const description=document.createElement('textarea');description.rows=2;description.value=a?.observation||'';handoffField(card,'Description (one sentence)',description);
 const note=document.createElement('p');note.textContent=a?'Check this observation against the source photo. Unknown means the type or severity is not established.':'Manually entered finding. Set its photo coordinates and confidence after inspecting the evidence.';card.append(note);
 const originalObservation=a?structuredClone(a):null;
 const initialValues={type:type.value,severity:severity.value,evidenceIndex:photo.value===''?null:Number(photo.value),x:handoffNumber(x),y:handoffNumber(y),confidence:handoffNumber(confidence),description:description.value};
 photo.onchange=()=>{x.value='';y.value='';confidence.value='';note.textContent='Source photo changed. Review this photo and enter its coordinates and confidence before exporting.'};
 $('handoffDefects').append(card);defectRows.push({include,photo,type,severity,x,y,confidence,description,originalObservation,initialValues});invalidateHandoff();
}
$('handoffOpen').onclick=()=>{
 if(!activeCase){storageStatus('Create or open a case first.',true);return}
 const preset=activeCase.handoffPreset?.signature===evidenceSignature(evidence)?activeCase.handoffPreset:null;
 handoffNeedsRefresh=false;handoffCaseId=activeCase.id;handoffRevision++;photoRows=[];defectRows=[];$('handoffPhotos').replaceChildren();$('handoffDefects').replaceChildren();$('handoffComplaint').value=activeCase.claim||'';$('handoffViewer').value=activeCase.reconstruction?.state==='complete'&&activeCase.reconstruction?.glb?`Products_models/${activeCase.reconstruction.id}.glb`:'';$('handoffConfirm').checked=false;$('handoffMessage').textContent='';$('handoffPreview').textContent='';
 evidence.forEach((entry,index)=>{if(entry.type!=='image')return;const card=document.createElement('fieldset');card.className='handoff-photo';const img=document.createElement('img');img.src=entry.url;img.alt=entry.name;img.className='handoff-thumb';card.append(img);
 const selected=handoffInput('checkbox');selected.checked=!!preset?.selected.includes(index);const selectLabel=handoffField(card,entry.name,selected);selected.setAttribute('aria-label',`Select ${entry.name}`);img.onclick=()=>{selected.checked=!selected.checked;selected.dispatchEvent(new Event('change',{bubbles:true}))};selected.onchange=()=>{if(selected.checked&&photoRows.filter(r=>r.selected.checked).length>4){selected.checked=false;$('handoffSelectionStatus').textContent='You can select up to four photos. Uncheck one to choose another.'}else $('handoffSelectionStatus').textContent='';updateHandoffSummary()};
 const metadata=photoInfo(entry);
 const side=handoffField(card,'Side',handoffSelect(['','front','back','left','right'],metadata.side));side.onchange=()=>{side.dataset.edited='true';entry.side=side.value};
 const source=handoffField(card,'Source',handoffSelect(['captured','uploaded'],metadata.source));
 const note=document.createElement('small');note.textContent=knownPhotoSide(entry)?'Side from photo view label. Verify the view.':entry.scanState==='complete'?(metadata.side?'AI-suggested side. Please verify.':'Side uncertain. Choose manually.'):'Photo analysis pending; you can choose a side now.';card.append(note);
 $('handoffPhotos').append(card);photoRows.push({entry,index,selected,side,source,card,note});});
 const scanned=scannerFindings(),scannedIndices=new Set(evidence.map((e,i)=>e.scanState==='complete'?i:-1));const annotations=preset?preset.defects.map((d,i)=>({label:`Reviewed finding ${i+1}`,evidenceIndex:d.evidenceIndex,sourceName:evidence[d.evidenceIndex].name,sourceRegion:[d.x,d.y,0,0],damageType:d.type,visualSeverity:d.severity,confidence:d.confidence,observation:d.description})):[...scanned,...(activeCase.reconstruction?.annotations||[]).filter(a=>!scannedIndices.has(a.evidenceIndex))];annotations.forEach(addHandoffDefect);
 $('handoffNotes').textContent=`${photoRows.length} photos available. Videos are not exported by this contract; add still photos for video findings. ${annotations.length} existing observations loaded. Legacy observations may need confidence entered manually. An empty defects list is allowed; it does not certify that the item is undamaged.`;
 $('handoffSelectionStatus').textContent='';$('handoffPreviewPanel').hidden=true;updateHandoffSummary();$('handoffDialog').showModal();$('handoffDialog').querySelector('.handoff-scroll').scrollTop=0;
};
$('handoffClose').onclick=()=>$('handoffDialog').close();$('handoffAddDefect').onclick=()=>addHandoffDefect();
function handoffNumber(input){return input.value.trim()===''?NaN:Number(input.value)}
function updateHandoffSummary(){
 const count=photoRows.filter(r=>r.selected.checked).length,findings=defectRows.filter(r=>r.include.checked).length;
 $('handoffPhotoCount').textContent=`${count} / 4 selected`;$('handoffSummary').textContent=`${count} photo${count===1?'':'s'} · ${findings} finding${findings===1?'':'s'}`;
 for(const r of photoRows)r.card.classList.toggle('is-selected',r.selected.checked);

}
function invalidateHandoff(){handoffRevision++;$('handoffConfirm').checked=false;$('handoffPreview').textContent='';$('handoffMessage').textContent='';$('handoffPreviewPanel').hidden=true;updateHandoffSummary()}
$('handoffDialog').addEventListener('input',e=>{if(e.target.id!=='handoffConfirm')invalidateHandoff();else handoffRevision++});
$('handoffDialog').addEventListener('change',e=>{if(e.target.id!=='handoffConfirm')invalidateHandoff();else handoffRevision++});
async function makeHandoff(){
 if(handoffNeedsRefresh)throw new Error('New scanner findings are ready. Close and reopen the export to review them before downloading.');
 if(activeCase?.id!==handoffCaseId)throw new Error('The inspection changed. Reopen the export.');
 const revision=handoffRevision,chosen=photoRows.filter(r=>r.selected.checked).map(r=>({entry:r.entry,index:r.index,side:r.side.value,source:r.source.value}));
 if(chosen.some(r=>['queued','scanning'].includes(r.entry.scanState)))throw new Error('Photo scanning is still running. Wait for it to finish, then reopen the export to review the findings.');
 if(chosen.length<1||chosen.length>4)throw new Error('Select 1–4 photos.');
 const input={complaint:$('handoffComplaint').value,photos:[],defects:defectRows.map(r=>({include:r.include.checked,evidenceIndex:r.photo.value===''?null:Number(r.photo.value),type:r.type.value,severity:r.severity.value,x:handoffNumber(r.x),y:handoffNumber(r.y),confidence:handoffNumber(r.confidence),description:r.description.value})),viewerUrl:$('handoffViewer').value};
 for(const r of chosen){const img=new Image();await mediaReady(img,'load',()=>img.src=r.entry.url);input.photos.push({evidenceIndex:r.index,side:r.side,source:r.source,dataUrl:jpegCopy(img)})}
 if(activeCase?.id!==handoffCaseId||revision!==handoffRevision)throw new Error('The inspection or export fields changed. Review them and try again.');return buildStageHandoff(input);
}
async function runHandoff(download){
 $('handoffMessage').textContent='';if(download&&!$('handoffConfirm').checked){$('handoffMessage').textContent='Confirm that you reviewed the selected photos and findings.';return}
 $('handoffDownload').disabled=true;$('handoffValidate').disabled=true;
 try{
  const payload=await makeHandoff(),text=JSON.stringify(payload,null,2),blob=new Blob([text],{type:'application/json'});
  $('handoffPreviewPanel').hidden=false;$('handoffPreviewPanel').open=true;$('handoffPreview').textContent=JSON.stringify({...payload,photos:payload.photos.map(p=>({...p,dataUrl:'[JPEG image data included in downloaded JSON]'}))},null,2);
  const format='JSON';
  if(download){const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`${handoffCaseId}-stage1.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
  $('handoffMessage').textContent=`${format} ${download?'export ready':'validation passed'}: ${payload.photos.length} photos, ${payload.defects.length} findings · ${(blob.size/1024).toFixed(1)} KB. ${download?'Nothing was sent to another service.':'Preview omits image bytes; the download includes them.'}`;
 }catch(error){$('handoffMessage').textContent=error.message}finally{$('handoffDownload').disabled=false;$('handoffValidate').disabled=false}
}
$('handoffValidate').onclick=()=>runHandoff(false);$('handoffDownload').onclick=()=>runHandoff(true);

function refreshHandoffPhotoInfo(){if(!$('handoffDialog').open||handoffCaseId!==activeCase?.id)return;handoffNeedsRefresh=true;let changed=false;for(const row of photoRows){const info=photoInfo(row.entry);if(!row.side.dataset.edited&&row.side.value!==info.side){row.side.value=info.side;changed=true}row.note.textContent=row.entry.scanState==='failed'?'Scan failed. Choose a side manually or retry in the scanner.':knownPhotoSide(row.entry)?'Side from photo view label. Verify the view.':info.side?'AI-suggested side. Please verify.':'Side uncertain. Choose manually.'}if(changed)invalidateHandoff();$('handoffNotes').textContent='Photo analysis updated. Reopen this export to load newly completed scanner findings; your current finding edits are preserved.'}
