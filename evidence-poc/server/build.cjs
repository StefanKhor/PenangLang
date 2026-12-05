const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),runtime=path.join(root,'.runtime');fs.mkdirSync(runtime,{recursive:true});
if(process.platform!=='darwin'){console.error('Object Capture requires macOS. Install the COLMAP CPU fallback instead.');process.exit(1)}
const sdk=spawnSync('xcrun',['--show-sdk-path'],{encoding:'utf8'}).stdout.trim();
const args=['-parse-as-library','-sdk',sdk,'-module-cache-path',path.join(runtime,'swift-cache')];
// Some upgraded Command Line Tools installations retain two identical module maps.
// Hide the obsolete duplicate in the compiler's virtual filesystem only.
const duplicate='/Library/Developer/CommandLineTools/usr/include/swift/module.modulemap';
if(fs.existsSync(duplicate)&&fs.existsSync(path.join(path.dirname(duplicate),'bridging.modulemap'))){const empty=path.join(runtime,'empty.modulemap'),overlay=path.join(runtime,'overlay.json');fs.writeFileSync(empty,'');fs.writeFileSync(overlay,JSON.stringify({version:0,roots:[{type:'file',name:duplicate,'external-contents':empty}]}));args.push('-vfsoverlay',overlay)}
args.push(path.join(__dirname,'Reconstruct.swift'),'-o',path.join(runtime,'reconstruct'));
const result=spawnSync('swiftc',args,{stdio:'inherit'});process.exit(result.status??1);
