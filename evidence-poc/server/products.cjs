 'use strict';
const fs=require('node:fs'),path=require('node:path');
function saveProductModel(job,data,destination){
 if(job.state!=='complete'||!job.glb)return null;
 if(!/^[a-f0-9]{32}$/.test(job.id)||job.glb!==`/models/${job.id}/model.glb`)throw new Error('Invalid product model path');
 const source=path.join(data,job.id,'model','model.glb');
 const header=Buffer.alloc(4),fd=fs.openSync(source,'r');try{fs.readSync(fd,header,0,4,0)}finally{fs.closeSync(fd)}
 if(header.toString()!=='glTF')throw new Error('Product model is not a GLB');
 fs.mkdirSync(destination,{recursive:true});const target=path.join(destination,`${job.id}.glb`);
 fs.copyFileSync(source,target+'.tmp');fs.renameSync(target+'.tmp',target);
 return target;
}
module.exports={saveProductModel};
