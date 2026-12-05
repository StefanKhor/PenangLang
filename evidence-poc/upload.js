'use strict';
async function validateEvidenceUpload(file){
 const image=['image/jpeg','image/png','image/webp'].includes(file.type),video=['video/mp4','video/webm'].includes(file.type);
 if(!image&&!video)throw new Error('Choose JPEG, PNG, WebP, MP4 or WebM. Convert HEIC to JPEG first.');
 if(!file.size)throw new Error('The file is empty.');
 if(file.size>(image?25:100)*1024*1024)throw new Error(image?'Photos must be 25 MB or smaller.':'Videos must be 100 MB or smaller.');
 const url=URL.createObjectURL(file);let media;
 try{
  media=image?new Image():document.createElement('video');
  if(video){media.preload='metadata';media.muted=true}
  await mediaReady(media,image?'load':'loadedmetadata',()=>{media.src=url;if(video)media.load()});
  const width=image?media.naturalWidth:media.videoWidth,height=image?media.naturalHeight:media.videoHeight;
  if(!width||!height)throw new Error('No readable image dimensions.');
  if(video&&(!Number.isFinite(media.duration)||media.duration<=0||media.duration>60))throw new Error('Choose a video of 60 seconds or less with readable duration.');
  return {type:image?'image':'video',width,height,...(video?{duration:media.duration}:{})};
 }finally{if(video&&media){media.pause();media.removeAttribute('src');media.load()}URL.revokeObjectURL(url)}
}
$('bulkUpload').onclick=()=>$('upload').click();
$('captureBulkUpload').onclick=()=>{$('captureDialog').close();$('upload').click()};
$('upload').onchange=async ev=>{
 const input=ev.target,files=Array.from(input.files),caseId=activeCase?.id,status=$('uploadStatus');input.value='';
 if(!files.length)return;
 if(!caseId){status.textContent='Start an inspection before adding files.';return}
 input.disabled=true;$('bulkUpload').disabled=true;$('captureBulkUpload').disabled=true;const accepted=[],errors=[];
 try{
  for(const [index,file] of files.entries()){
   status.textContent=`Preparing ${index+1} of ${files.length}: ${file.name}…`;
   try{const converted=await normalizeEvidenceImage(file);const metadata=await validateEvidenceUpload(converted.blob);accepted.push({label:'Additional evidence',name:file.name,...converted,...metadata,addedAt:new Date().toISOString()})}catch(error){errors.push(`${file.name}: ${error.message}`)}
   if(activeCase?.id!==caseId){status.textContent='Upload cancelled because the active inspection changed. Add the files again in the intended inspection.';return}
  }
  if(accepted.length){evidence.push(...accepted.map(e=>({...e,url:URL.createObjectURL(e.blob)})));thumbnails();selectEvidence(evidence.length-1);const saved=await notifyCaseChange();if(saved===false)errors.push('The inspection changed. Add the files again to the intended inspection.')}
  status.textContent=[accepted.length?`Added ${accepted.length} file${accepted.length===1?'':'s'}.`:'No files added.',...errors].join(' ');
 }finally{input.disabled=false;$('bulkUpload').disabled=false;$('captureBulkUpload').disabled=false}
};
