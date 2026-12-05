import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {MTLLoader} from 'three/addons/loaders/MTLLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const host=document.getElementById('generatedViewport'),byId=id=>document.getElementById(id);
let renderer,scene,camera,controls,mesh,jobId,loadingId,overlay,markerGroup,markers=[],activeJob,normalization,labelsVisible=true;
let damageGroup,damageVisible=true,damageEpoch=0;
const raycaster=new THREE.Raycaster();
function dispose(object){object?.traverse(o=>{o.geometry?.dispose();for(const m of (Array.isArray(o.material)?o.material:o.material?[o.material]:[])){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose()}})}
function clearAnnotations(){damageEpoch++;if(damageGroup){scene.remove(damageGroup);dispose(damageGroup);damageGroup=null}byId('generatedSurfaceStatus').textContent='';markers=[];overlay?.replaceChildren();if(markerGroup){scene.remove(markerGroup);dispose(markerGroup);markerGroup=null}byId('generatedDamageList').replaceChildren()}
function setup(){if(renderer)return;renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor('#e9eeeb');renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;host.append(renderer.domElement);overlay=document.createElement('div');overlay.className='generated-markers';host.append(overlay);scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(38,1,.01,100);controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.minDistance=1.3;controls.maxDistance=12;const environment=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(renderer);scene.environment=pmrem.fromScene(environment,.04).texture;environment.dispose();pmrem.dispose();scene.add(new THREE.HemisphereLight(0xffffff,0x647567,.8));const key=new THREE.DirectionalLight(0xfff4e8,2.5);key.position.set(3,5,4);scene.add(key);const rim=new THREE.DirectionalLight(0xdbe8ff,1.5);rim.position.set(-4,2,-4);scene.add(rim);new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}).observe(host);renderer.setAnimationLoop(()=>{if(!host.checkVisibility())return;controls.update();updateMarkers();renderer.render(scene,camera)})}
function updateMarkers(){
 if(!mesh)return;camera.updateMatrixWorld();mesh.updateMatrixWorld(true);
 const w=host.clientWidth,h=host.clientHeight,used={left:[],right:[]};
 for(const marker of markers){
  const point=marker.point,normal=marker.normal,toCamera=camera.position.clone().sub(point),ndc=point.clone().project(camera);
  let visible=labelsVisible&&normal.dot(toCamera)>0&&ndc.z>-1&&ndc.z<1&&Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1;
  if(visible&&!activeJob?.wireframe){raycaster.set(camera.position,point.clone().sub(camera.position).normalize());const hit=raycaster.intersectObject(mesh,true)[0];if(hit&&hit.distance<toCamera.length()-.065)visible=false}
  marker.button.hidden=marker.line.hidden=marker.dot.hidden=!visible;if(!visible)continue;
  const x=(ndc.x*.5+.5)*w,y=(-ndc.y*.5+.5)*h,side=x<w/2?'left':'right',lx=side==='left'?22:w-22;
  let ly=THREE.MathUtils.clamp(y+(y<h/2?-44:44),22,h-22);
  // Pick the nearest free vertical slot so adjacent callouts remain readable.
  const slots=[];for(let v=22;v<=h-22;v+=40)slots.push(v);
  if(used[side].some(v=>Math.abs(v-ly)<38))ly=slots.filter(v=>used[side].every(t=>Math.abs(t-v)>=38)).sort((a,b)=>Math.abs(a-ly)-Math.abs(b-ly))[0]??ly;
  used[side].push(ly);
  marker.button.style.left=`${lx}px`;marker.button.style.top=`${ly}px`;
  marker.dot.style.left=`${x}px`;marker.dot.style.top=`${y}px`;
  const dx=lx-x,dy=ly-y,length=Math.hypot(dx,dy);
  marker.line.style.left=`${x}px`;marker.line.style.top=`${y}px`;marker.line.style.width=`${Math.max(0,length-16)}px`;marker.line.style.transform=`rotate(${Math.atan2(dy,dx)}rad)`;
 }
 if(markerGroup)markerGroup.visible=false;
}
function focusAnnotation(marker){controls.target.copy(marker.point);camera.position.copy(marker.point).addScaledVector(marker.normal,4.4);controls.update();host.scrollIntoView({behavior:'smooth',block:'center'})}
function renderAnnotations(job){clearAnnotations();activeJob=job;markerGroup=new THREE.Group();scene.add(markerGroup);const annotations=job.annotations||[];byId('generatedDamageSummary').textContent=annotations.length?`${annotations.length} source-linked observation${annotations.length===1?'':'s'} · orange positions are approximate, not measured damage.`:job.schemaVersion>=2?'No damage labels were identified in the selected views. This does not establish that the item is undamaged.':'This model predates damage labels. Regenerate it to analyse the current evidence.';for(const a of annotations){const point=new THREE.Vector3(...a.position).sub(normalization.center).multiplyScalar(normalization.scale),normal=new THREE.Vector3(...a.normal).normalize();point.addScaledVector(normal,.018);const button=document.createElement('button');button.className='generated-marker';button.textContent=a.id;button.title=`${a.label} — open source evidence`;button.setAttribute('aria-label',`Inspection point ${a.id}: ${a.label}. Open source evidence.`);button.onclick=()=>window.inspectGeneratedDamage?.(a,job.caseId,false);const line=document.createElement('span'),dot=document.createElement('span');line.className='generated-leader';dot.className='generated-anchor';line.setAttribute('aria-hidden','true');dot.setAttribute('aria-hidden','true');overlay.append(line,dot,button);const marker={point,normal,button,line,dot};markers.push(marker);const card=document.createElement('article');card.className='generated-finding';const title=document.createElement('h3'),text=document.createElement('p'),source=document.createElement('small'),focus=document.createElement('button'),open=document.createElement('button');title.textContent=`${a.id}. ${a.label} · ${a.certainty}`;text.textContent=a.observation;source.textContent=`Source: ${a.sourceName}${a.sourceTime!==null?` · ${a.sourceTime.toFixed(1)}s`:''}`;focus.textContent='Locate on model';focus.onclick=()=>focusAnnotation(marker);open.textContent=a.sourceTime!==null?'View video evidence':'View source close-up';open.onclick=()=>window.inspectGeneratedDamage?.(a,job.caseId,true);card.append(title,text,source,focus,open);byId('generatedDamageList').append(card)}updateMarkers()}
function viewerMessage(job){if(job.wireframe)return "Hollow phone outline · three front-screen crack traces · drag to rotate and scroll to zoom.";if(job.damageLineOnly)return 'Solid locally built phone · three photo-traced front-screen lines. No photo texture; line depth and width are illustrative.';if(job.photoAligned)return 'Fresh locally built solid model · entire screen mapped from one perspective-corrected photograph. Drag to rotate; dimensions and screen boundaries are estimated.';if(job.generated)return 'Drag to orbit · Scroll to zoom · AI-modeled solid object. Photo damage patches use original pixels; placement, size and orientation are approximate. Inspect originals to verify marks.';return job.kind==='point-cloud'?'Historical point-cloud preview. Regenerate to create a solid model with source-linked labels.':'Photogrammetry model · verify all damage in the original photos.'}
byId('generatedLabelsToggle').onclick=()=>{labelsVisible=!labelsVisible;byId('generatedLabelsToggle').textContent=labelsVisible?'Hide damage labels':'Show damage labels';byId('generatedLabelsToggle').setAttribute('aria-pressed',String(labelsVisible))};
for(const [id,position] of [['generatedFront',[0,.1,5.4]],['generatedBack',[0,.1,-5.4]],['generatedReset',[2,.9,5.2]]])byId(id).onclick=()=>{if(!camera)return;camera.position.set(...position);controls.target.set(0,0,0);controls.update()};
window.showReconstructedModel=async job=>{const key=job.id+':'+job.createdAt;if(jobId===key){byId('modelViewerStatus').textContent=viewerMessage(job);return}if(loadingId===key)return;loadingId=key;byId('modelViewerStatus').textContent='Loading inspection model…';try{setup();clearAnnotations();if(mesh){scene.remove(mesh);dispose(mesh);mesh=null}let object;if(job.kind==='point-cloud'){const response=await fetch(job.points);if(!response.ok)throw new Error('Point cloud file is unavailable.');const data=await response.json(),geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(data.colors,3));object=new THREE.Points(geometry,new THREE.PointsMaterial({size:3,vertexColors:true,sizeAttenuation:false}));}else if(job.glb){const draco=new DRACOLoader().setDecoderPath('/node_modules/three/examples/jsm/libs/draco/gltf/');try{object=(await new GLTFLoader().setDRACOLoader(draco).loadAsync(job.glb)).scene;let count=0;object.traverse(o=>{if(o.isMesh||(job.wireframe&&o.isLineSegments))count++});if(!count)throw new Error('No supported model geometry found in the file.')}finally{draco.dispose()}}else{const loader=new OBJLoader();if(job.mtl){const materials=await new MTLLoader().loadAsync(job.mtl);materials.preload();loader.setMaterials(materials)}object=await loader.loadAsync(job.obj)}if(loadingId!==key){dispose(object);return}const box=new THREE.Box3().setFromObject(object),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),extent=Math.max(size.x,size.y,size.z);if(!Number.isFinite(extent)||extent<=0)throw new Error('The mesh is empty.');normalization={center,scale:3/extent};object.position.copy(center).multiplyScalar(-normalization.scale);object.scale.setScalar(normalization.scale);object.traverse(o=>{if(o.isMesh&&!job.mtl&&!job.glb)o.material=new THREE.MeshStandardMaterial({color:0x85978d,roughness:.7,side:THREE.DoubleSide})});scene.add(object);mesh=object;camera.position.set(2,.9,5.2);controls.target.set(0,0,0);controls.update();jobId=key;renderAnnotations(job);void renderDamageSurfaces(job);byId('modelViewerStatus').textContent=viewerMessage(job)}catch(error){jobId=null;byId('modelViewerStatus').textContent=`Model could not be displayed: ${error.message}`}finally{if(loadingId===key)loadingId=null}};

async function renderDamageSurfaces(job){
 byId('generatedSurfaceToggle').hidden=!!job.photoAligned;
 if(job.wireframe){byId('generatedSurfaceStatus').textContent='Outline and crack lines only. No filled surfaces, grid or photo texture.';return}
 if(job.damageLineOnly){byId('generatedSurfaceStatus').textContent='Closed solid screen and body. Only traced front-screen lines are shown; no photo patches or reflections.';return}
 if(job.photoAligned){byId('generatedSurfaceStatus').textContent='Original screen photograph embedded in the model. No individually positioned damage patches; reflections and occlusions remain visible.';return}
 const epoch=damageEpoch,object=mesh,group=new THREE.Group();damageGroup=group;group.visible=damageVisible;scene.add(group);
 const annotations=job.annotations||[],status=byId('generatedSurfaceStatus');
 if(!annotations.length){status.textContent='No source regions are available for surface overlays.';return}
 status.textContent='Loading original-photo damage patches…';let count=0;
 for(const a of annotations){
  try{
   const crop=await window.getDamagePhotoCrop(a,job.caseId);
   if(epoch!==damageEpoch)return;
   const point=new THREE.Vector3(...a.position).sub(normalization.center).multiplyScalar(normalization.scale),normal=new THREE.Vector3(...a.normal).normalize();
   object.updateMatrixWorld(true);
   // Find the actual front-facing surface along the annotation normal, not a floating plane.
   const ray=new THREE.Raycaster(point.clone().addScaledVector(normal,1),normal.clone().negate(),0,2);
   const hit=ray.intersectObject(object,true).find(h=>h.object.isMesh&&h.face&&h.face.normal.clone().transformDirection(h.object.matrixWorld).dot(normal)>.35);
   if(!hit)continue;
   const surfaceNormal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
   const orientation=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),surfaceNormal));
   const aspect=crop.width/crop.height,region=a.sourceRegion;
   const height=THREE.MathUtils.clamp(region[3]*3,.16,.85),width=THREE.MathUtils.clamp(height*aspect,.1,1.05);
   // Feather only the outside border. Interior pixels remain unchanged; no synthetic crack strokes.
   const ctx=crop.getContext('2d'),pixels=ctx.getImageData(0,0,crop.width,crop.height),edge=Math.max(1,Math.min(crop.width,crop.height)*.06);
   for(let y=0;y<crop.height;y++)for(let x=0;x<crop.width;x++)pixels.data[(y*crop.width+x)*4+3]=Math.round(255*Math.min(1,Math.min(x,y,crop.width-1-x,crop.height-1-y)/edge));
   ctx.putImageData(pixels,0,0);
   const texture=new THREE.CanvasTexture(crop);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=renderer.capabilities.getMaxAnisotropy();
   const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,toneMapped:false});
   const geometry=new DecalGeometry(hit.object,hit.point,orientation,new THREE.Vector3(width,height,.12));
   const decal=new THREE.Mesh(geometry,material);decal.renderOrder=2;group.add(decal);count++;
  }catch(error){if(epoch!==damageEpoch)return;console.warn('Damage photo patch unavailable:',error.message)}
 }
 if(epoch===damageEpoch)status.textContent=`${count} of ${annotations.length} original-photo patches applied. Photo lighting and reflections are retained. Placement and scale are estimated; these patches do not establish crack depth or cause.${count<annotations.length?' Some source regions could not be placed; use their source close-ups.':''}`;
}
byId('generatedSurfaceToggle').onclick=()=>{damageVisible=!damageVisible;if(damageGroup)damageGroup.visible=damageVisible;byId('generatedSurfaceToggle').textContent=damageVisible?'Hide photo damage':'Show photo damage';byId('generatedSurfaceToggle').setAttribute('aria-pressed',String(damageVisible))};
