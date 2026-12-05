 'use strict';
$('loadPhoneDemo').onclick=async()=>{
 const button=$('loadPhoneDemo'),caseId=activeCase?.id;button.disabled=true;button.textContent='Loading phone demo…';const urls=[];
 try{const response=await fetch('/assets/phone-demo/demo.json');if(!response.ok)throw new Error('Demo data unavailable.');const demo=await response.json(),items=[];
 for(let i=0;i<7;i++){const n=7967+i,r=await fetch(`/assets/phone-demo/IMG_${n}.jpg`);if(!r.ok)throw new Error('Demo photo unavailable.');const blob=await r.blob(),url=URL.createObjectURL(blob);urls.push(url);const scan=demo.scans.find(p=>p.image===i);items.push({type:'image',name:`IMG_${n}.HEIC`,blob,url,label:['Front overview','Front damage view','Back','Left edge','Bottom edge','Right edge','Top edge'][i],source:'uploaded',scanState:'complete',scan,addedAt:demo.job.createdAt})}
 if(activeCase?.id!==caseId)throw new Error('The inspection changed while the demo was loading. Open the demo again.');
 startInspection('Phone damage · analysed demo',demo.complaint);evidence.push(...items);urls.length=0;activeCase.reconstruction={...demo.job,caseId:activeCase.id,signature:evidenceSignature(evidence)};activeCase.handoffPreset={...demo.preset,signature:evidenceSignature(evidence)};activeCase.detail={source:1,zoom:2.5,x:55,y:30};
 $('caseDescription').textContent=`Seven supplied photos · completed AI model · ${demo.preset.defects.length} reviewed front-screen findings`;thumbnails();selectEvidence(1);refreshCaseViews();renderScanner();setMode('model');await saveSessionState();
 }catch(error){urls.forEach(url=>URL.revokeObjectURL(url));storageStatus(error.message,true)}finally{button.disabled=false;button.textContent='Open analysed phone demo'}
};
