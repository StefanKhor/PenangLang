'use strict';
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{execFile}=require('node:child_process'),{promisify}=require('node:util');
const exec=promisify(execFile),{hasHeifHeader}=require('../image-input.js');
let busy=false;
async function convertHeic(bytes){
 if(bytes.length>25*1024*1024)throw new Error('HEIC photos must be 25 MB or smaller.');
 if(!hasHeifHeader(bytes))throw new Error('The file is not a supported HEIC/HEIF image.');
 if(busy)throw new Error('Another HEIC image is converting. Please retry shortly.');
 busy=true;let dir;
 try{dir=await fs.mkdtemp(path.join(os.tmpdir(),'evidence-heic-'));const input=path.join(dir,'source.heic'),output=path.join(dir,'view.jpg');await fs.writeFile(input,bytes,{mode:0o600});
 await exec(process.env.HEIF_CONVERT_BIN||'heif-convert',['-q','92',input,output],{timeout:60000,maxBuffer:1024*1024});
 let result;try{result=await fs.readFile(output)}catch{const files=(await fs.readdir(dir)).filter(n=>/^view.*\.jpg$/.test(n)).sort();if(!files.length)throw new Error('No JPEG output.');result=await fs.readFile(path.join(dir,files[0]))}
 if(result[0]!==255||result[1]!==216)throw new Error('Invalid converted image.');return result;
 }catch(error){if(error.code==='ENOENT')throw new Error('HEIC converter is unavailable. Install libheif or set HEIF_CONVERT_BIN on the server.');throw new Error('This HEIC image could not be converted. It may be damaged or unsupported.');}
 finally{if(dir)await fs.rm(dir,{recursive:true,force:true});busy=false}
}
module.exports={convertHeic};
