 'use strict';
function viewerOrigin(value){if(!value)return null;const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw new Error('PUBLIC_VIEWER_ORIGIN must be an HTTPS origin without a path or credentials.');return u.origin}
function viewerPath(id){if(!/^[a-f0-9]{32}$/.test(id))throw new Error('Invalid model ID');return `/viewer/${id}`}
function isViewerRead(method,path){return method==='GET'&&(/^\/Products_models\/[a-f0-9]{32}\.glb$/.test(path)||/^\/viewer\/[a-f0-9]{32}$/.test(path)||/^\/api\/viewer\/[a-f0-9]{32}$/.test(path)||/^\/models\/[a-f0-9]{32}\/[^/]+\.glb$/.test(path)||['/viewer.js','/viewer.css'].includes(path)||path.startsWith('/node_modules/three/'))}
function viewerManifest(job){if(!job||job.state!=='complete'||!job.glb||!new RegExp(`^/models/${job.id}/[^/]+\\.glb$`).test(job.glb))return null;return {id:job.id,glb:job.glb,annotations:(job.annotations||[]).map(a=>({id:a.id,label:a.label,observation:a.observation,position:a.position}))}}
module.exports={viewerOrigin,viewerPath,isViewerRead,viewerManifest};
