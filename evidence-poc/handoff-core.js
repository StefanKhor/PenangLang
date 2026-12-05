'use strict';
function buildStageHandoff({complaint,photos,defects,viewerUrl}){
 if(typeof complaint!=='string'||!complaint.trim())throw new Error('A complaint is required.');
 if(!Array.isArray(photos)||photos.length<1||photos.length>4)throw new Error('Select 1–4 photos.');
 const indices=new Map();
 const outputPhotos=photos.map((p,i)=>{
  if(!Number.isInteger(p.evidenceIndex)||indices.has(p.evidenceIndex))throw new Error('Each selected photo must be unique.');indices.set(p.evidenceIndex,i);
  if(!['front','back','left','right'].includes(p.side))throw new Error('Assign a side to every selected photo.');
  if(!['captured','uploaded'].includes(p.source))throw new Error('Assign captured or uploaded to each photo.');
  if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.dataUrl))throw new Error('A selected photo could not be encoded.');
  return {side:p.side,dataUrl:p.dataUrl,source:p.source};
 });
 if(!Array.isArray(defects))throw new Error('Defects must be an array.');
 const outputDefects=defects.filter(d=>d.include!==false).map(d=>{
  if(!indices.has(d.evidenceIndex))throw new Error('An included defect references a photo you have not selected. Select that photo or exclude the finding.');
  if(!['crack','scratch','dent','chip','scuff','other','unknown'].includes(d.type))throw new Error('Choose a defect type.');
  if(!['minor','moderate','severe','unknown'].includes(d.severity))throw new Error('Choose a visual severity.');
  for(const k of ['x','y','confidence'])if(typeof d[k]!=='number'||!Number.isFinite(d[k])||d[k]<0||d[k]>1)throw new Error(`${k} must be a number from 0 to 1.`);
  if(typeof d.description!=='string'||!d.description.trim())throw new Error('Each defect needs a description.');
  return {type:d.type,severity:d.severity,photo:indices.get(d.evidenceIndex),x:d.x,y:d.y,confidence:d.confidence,description:d.description.trim()};
 });
 const output={complaint:complaint.trim(),photos:outputPhotos,defects:outputDefects};
 if(viewerUrl?.trim()){
  if(/^Products_models\/[a-f0-9]{32}\.glb$/.test(viewerUrl.trim())){output.viewerUrl=viewerUrl.trim();return output}
  let url;try{url=new URL(viewerUrl.trim())}catch{throw new Error('Enter a valid shared HTTPS viewer URL or leave it blank.')}
  const localViewer=url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)&&/^\/viewer\/[a-f0-9]{32}$/.test(url.pathname)&&!url.search&&!url.hash;
  if((!localViewer&&(url.protocol!=='https:'||/^(localhost|127\.|\[::1\])/.test(url.hostname)))||url.username||url.password)throw new Error('Use an HTTPS viewer URL or a generated local viewer link.');
  output.viewerUrl=url.href;
 }
 return output;
}
if(typeof module!=='undefined')module.exports={buildStageHandoff};
