'use strict';
const $=id=>document.getElementById(id);
const labels=['Front','Front · angled','Rear','Side · plain','Bottom · port','Side · buttons','Top'];
const evidence=[];
let selected=0,mode='photo';
let activeCase=null;
function notifyCaseChange(){if(typeof schedulePhotoScan==='function')void schedulePhotoScan();if(typeof scheduleReconstruction==='function')scheduleReconstruction();if(typeof saveSessionState==='function')return saveSessionState();return Promise.resolve(true)}
function thumbnails(){const list=$('thumbs');list.replaceChildren();evidence.forEach((e,i)=>{const b=document.createElement('button');b.className='thumb'+(i===selected?' selected':'');if(e.type==='image'){const img=document.createElement('img');img.src=e.url;img.alt='';b.append(img)}else{const v=document.createElement('span');v.textContent='▶';b.append(v)}const text=document.createElement('span'),title=document.createElement('b'),small=document.createElement('small');title.textContent=e.label;small.textContent=e.name;text.append(title,small);b.append(text);b.onclick=()=>selectEvidence(i);list.append(b)});$('photoCount').textContent=evidence.filter(e=>e.type==='image').length;$('count').textContent=String(evidence.length).padStart(2,'0');$('compareSelect').replaceChildren();evidence.forEach((e,i)=>{if(e.type!=='image')return;const op=new Option(`${i+1}. ${e.label}`,i);$('compareSelect').add(op)});$('compareSelect').value=selected===2?'1':'2';updateCompare()}
function selectEvidence(i){selected=i;const e=evidence[i];if(!e)return;$('emptyEvidence').hidden=true;$('photoStage').hidden=false;$('sourceLabel').textContent=`${String(i+1).padStart(2,'0')} / ${e.name}`;$('mainPhoto').hidden=e.type!=='image';$('mainVideo').hidden=e.type!=='video';$('mainVideo').pause();if(e.type==='image')$('mainPhoto').src=e.url;else $('mainVideo').src=e.url;$('zoom').value=1;zoomPhoto();thumbnails();setMode('photo')}
function zoomPhoto(){const z=Number($('zoom').value);$('mainPhoto').style.height=`${window.innerWidth>=1450?580:window.innerWidth<=650?400:490}px`;$('mainPhoto').style.transform=`scale(${z})`;if(z===1){$('photoStage').scrollTop=0;$('photoStage').scrollLeft=0}}
function setMode(m){if(typeof refreshCaseViews==='function')refreshCaseViews();mode=m;$('photoPane').hidden=m!=='photo';$('detailPane').hidden=m!=='detail';$('detailTab').classList.toggle('active',m==='detail');$('modelPane').hidden=m!=='model';$('photoTab').classList.toggle('active',m==='photo');$('modelTab').classList.toggle('active',m==='model');$('compare').hidden=m!=='photo';$('viewPill').textContent=m==='photo'?'SOURCE EVIDENCE':'ILLUSTRATIVE MODEL';$('captionText').textContent=m==='photo'?'Photographs record visible appearance. They do not establish when damage occurred or who caused it.':'Shape, scale and inspection-point positions are approximate. Orange overlays mark approximate locations of photographed lines and marks; their width is exaggerated for visibility. They do not show measured depth, severity or cause.';if(m==='model'){ $('mainVideo').pause();if(activeCase&&!activeCase.sample){if(typeof renderReconstruction==='function')renderReconstruction()}else{resize();draw()}}}
$('photoTab').onclick=()=>setMode('photo');$('modelTab').onclick=()=>setMode('model');$('zoom').oninput=zoomPhoto;$('resetPhoto').onclick=()=>{$('zoom').value=1;zoomPhoto()};$('compare').onclick=()=>{$('comparePane').hidden=!$('comparePane').hidden;$('compare').textContent=$('comparePane').hidden?'Compare':'Close comparison'};
function updateCompare(){const e=evidence[Number($('compareSelect').value)];if(e)$('comparePhoto').src=e.url}$('compareSelect').onchange=updateCompare;
document.querySelectorAll('[data-evidence]').forEach(b=>b.onclick=()=>selectEvidence(Number(b.dataset.evidence)));
// A real rotatable 3D mesh rendered with Canvas 2D. This is an illustration,
// not a recovered metric model. It deliberately does not fabricate cracks.
const canvas=$('scene'),ctx=canvas.getContext('2d');let W=600,H=520,rx=-.12,ry=-.4,scale=1,spinning=false,drag=null;const faces=[];
function polygon(points,color){const planar=points.every(p=>Math.abs(p[2]-points[0][2])<.00001);faces.push({points,color,normal:planar?[0,0,Math.sign(points[0][2])]:null})}
function rounded(w,h,r,z){const p=[];for(const [cx,cy,start] of [[w/2-r,h/2-r,0],[-w/2+r,h/2-r,90],[-w/2+r,-h/2+r,180],[w/2-r,-h/2+r,270]]){for(let j=0;j<=8;j++){const a=(start+j*90/8)*Math.PI/180;p.push([cx+r*Math.cos(a),cy+r*Math.sin(a),z])}}return p}
function body(w,h,d,r,color){const a=rounded(w,h,r,d/2),b=rounded(w,h,r,-d/2);polygon(a,color);polygon([...b].reverse(),color);for(let i=0;i<a.length;i++){const j=(i+1)%a.length;polygon([a[i],b[i],b[j],a[j]],'#626b70')}}
function disk(x,y,z,r,color){const pts=[];for(let i=0;i<40;i++){const a=i*Math.PI/20;pts.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z])}polygon(pts,color)}
body(2.25,4.9,.31,.19,'#43494c');polygon(rounded(2.09,4.69,.16,.16),'#111e24');polygon(rounded(2.10,4.74,.14,-.16),'#44494c');disk(0,2.12,.165,.048,'#50606a');
// Rear camera rings, projected onto the rear plane.
for(const y of [1.72,.94]){disk(.68,y,-.205,.36,'#242b2e');disk(.68,y,-.21,.30,'#9b8d5c');disk(.68,y,-.215,.273,'#18242a');disk(.68,y,-.22,.13,'#303e42');disk(.68,y,-.225,.065,'#657c80')}
disk(.08,1.72,-.19,.07,'#eedda0');
// Button silhouettes on the case's right edge.
for(const [y,len] of [[.97,.64],[.12,.34]])polygon([[1.13,y-len/2,-.07],[1.13,y+len/2,-.07],[1.13,y+len/2,.08],[1.13,y-len/2,.08]],'#899095');
polygon([[-.22,-2.451,-.065],[.22,-2.451,-.065],[.22,-2.451,.065],[-.22,-2.451,.065]],'#122126');
const spots=[{p:[.75,1.15,.18],normal:[0,0,1],e:1},{p:[-.25,0,-.24],normal:[0,0,-1],e:2},{p:[0,-2.47,0],normal:[0,-1,0],e:4}];spots.forEach((s,i)=>{const b=document.createElement('button');b.className='hotspot';b.textContent=i+1;b.title=`Inspect source: ${labels[s.e]}`;b.setAttribute('aria-label',b.title);b.onclick=()=>selectEvidence(s.e);$('hotspots').append(b);s.el=b});
function rotate(p){const x=p[0]*Math.cos(ry)+p[2]*Math.sin(ry),z=-p[0]*Math.sin(ry)+p[2]*Math.cos(ry);return[x,p[1]*Math.cos(rx)-z*Math.sin(rx),p[1]*Math.sin(rx)+z*Math.cos(rx)]}
function project(p){const q=rotate(p),k=Math.min(W/4.4,H/6.4)*scale*8/(8-q[2]);return[W/2+q[0]*k,H/2-q[1]*k,q[2]]}
function resize(){W=canvas.clientWidth||600;H=canvas.clientHeight||520;const d=Math.min(devicePixelRatio||1,2);canvas.width=W*d;canvas.height=H*d;ctx.setTransform(d,0,0,d,0,0)}
function draw(){if(mode!=='model'||(activeCase&&!activeCase.sample))return;ctx.clearRect(0,0,W,H);ctx.save();ctx.translate(W/2,H*.88);ctx.scale(1,.17);const g=ctx.createRadialGradient(0,0,0,0,0,130);g.addColorStop(0,'#253c3140');g.addColorStop(1,'#253c3100');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,130,0,7);ctx.fill();ctx.restore();const sorted=faces.filter(f=>!f.normal||rotate(f.normal)[2]>0).map(f=>({...f,q:f.points.map(project)})).sort((a,b)=>a.q.reduce((s,p)=>s+p[2],0)/a.q.length-b.q.reduce((s,p)=>s+p[2],0)/b.q.length);for(const f of sorted){ctx.beginPath();f.q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle='#71817c25';ctx.lineWidth=.5;ctx.stroke()}drawDamage();for(const s of spots){const p=project(s.p);s.el.hidden=rotate(s.normal)[2]<.15;s.el.style.left=`${p[0]-15}px`;s.el.style.top=`${p[1]+canvas.offsetTop-15}px`}}
canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);spinning=false;$('spin').textContent='Auto rotate'};canvas.onpointermove=e=>{if(!drag)return;ry+=(e.clientX-drag.x)*.009;rx=Math.max(-1.5,Math.min(1.5,rx+(e.clientY-drag.y)*.009));drag={x:e.clientX,y:e.clientY};draw()};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;canvas.onwheel=e=>{e.preventDefault();scale=Math.max(.65,Math.min(1.65,scale-e.deltaY*.001));draw()};canvas.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')ry-=.15;if(e.key==='ArrowRight')ry+=.15;if(e.key==='ArrowUp')rx-=.15;if(e.key==='ArrowDown')rx+=.15;draw()};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{spinning=false;$('spin').textContent='Auto rotate';scale=1;[rx,ry]=({front:[0,0],back:[0,Math.PI],left:[0,-Math.PI/2],bottom:[-1.35,0]})[b.dataset.view];draw()});$('reset3d').onclick=()=>{rx=-.12;ry=-.4;scale=1;draw()};$('spin').onclick=()=>{spinning=!spinning;$('spin').textContent=spinning?'Pause rotation':'Auto rotate'};let last=0;function animate(t){if(spinning&&mode==='model'){ry+=(t-last)*.0003;draw()}last=t;requestAnimationFrame(animate)}window.addEventListener('resize',()=>{resize();draw();zoomPhoto()});selectEvidence(1);resize();requestAnimationFrame(animate);

// Source-linked annotations, not simulated fracture geometry.
let highlightDamage=true;
function trace(points,z,width,color){ctx.beginPath();points.forEach((p,i)=>{const q=project([p[0],p[1],z]);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])});ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
function drawDamage(){if(!highlightDamage)return;ctx.save();
if(rotate([0,0,1])[2]>.15){
// Curved line near the upper front, approximated from IMG_7968.
const line=[[-.03,2.24],[-.02,2.04],[.02,1.82],[.13,1.59],[.29,1.36],[.49,1.15],[.72,.97],[.98,.81]];
trace(line,.19,14*scale,'rgba(255,145,56,.20)');trace(line,.19,5*scale,'#ff9a3d');trace(line,.19,1.4*scale,'#ffe7bd');
}
if(rotate([0,0,-1])[2]>.15){
// Region marker: locations of rear-cover marks are approximate; no scratch is invented.
const boundary=[[-.8,.5],[.3,.65],[.8,.2],[.75,-1.4],[-.6,-1.65],[-.8,.5]];
ctx.setLineDash([6,5]);trace(boundary,-.25,2.5,'#ffad58');ctx.setLineDash([]);
const coords=boundary.map(p=>project([p[0],p[1],-.25]));ctx.beginPath();coords.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle='rgba(255,155,61,.14)';ctx.fill();
}
ctx.restore();}
$('damageToggle').onclick=()=>{highlightDamage=!highlightDamage;$('damageToggle').textContent=highlightDamage?'Hide damage overlay':'Show damage overlay';$('damageToggle').setAttribute('aria-pressed',String(highlightDamage));draw()};
$('focusFront').onclick=()=>{setMode('model');rx=0;ry=0;scale=1.1;spinning=false;$('spin').textContent='Auto rotate';highlightDamage=true;$('damageToggle').textContent='Hide damage overlay';$('damageToggle').setAttribute('aria-pressed','true');draw()};
$('focusRear').onclick=()=>{setMode('model');rx=0;ry=Math.PI;scale=1.1;spinning=false;$('spin').textContent='Auto rotate';highlightDamage=true;$('damageToggle').textContent='Hide damage overlay';$('damageToggle').setAttribute('aria-pressed','true');draw()};

$('detailTab').onclick=()=>{setMode('detail');$('viewPill').textContent='PROCESSED COPY';$('captionText').textContent='Same photographed region, shown with and without tonal processing. Enhancement makes details easier to inspect; it does not authenticate the photo or establish liability.'};$('fullSource').onclick=()=>selectEvidence(1);$('inspectLine').onclick=()=>$('focusFront').click();$('detailTab').click();
