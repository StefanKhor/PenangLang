import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
const host=document.getElementById('viewport'),status=document.getElementById('status');
try{
 const id=location.pathname.split('/').pop();if(!/^[a-f0-9]{32}$/.test(id))throw new Error('Invalid viewer link.');
 const response=await fetch(`/api/viewer/${id}`);if(!response.ok)throw new Error('This model is unavailable or has not finished generating.');const job=await response.json();
 const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor('#e9eeeb');renderer.toneMapping=THREE.ACESFilmicToneMapping;host.append(renderer.domElement);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(38,1,.01,100),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;
 const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();scene.environment=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();scene.add(new THREE.HemisphereLight(0xffffff,0x647567,2));
 const draco=new DRACOLoader().setDecoderPath('/node_modules/three/examples/jsm/libs/draco/gltf/');let model;try{model=(await new GLTFLoader().setDRACOLoader(draco).loadAsync(job.glb)).scene}finally{draco.dispose()}
 const box=new THREE.Box3().setFromObject(model),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),extent=Math.max(size.x,size.y,size.z);if(!Number.isFinite(extent)||extent<=0)throw new Error('The model is empty.');const scale=3/extent;model.scale.setScalar(scale);model.position.copy(center).multiplyScalar(-scale);scene.add(model);
 const reset=()=>{camera.position.set(2,.9,5.2);controls.target.set(0,0,0);controls.update()};reset();document.getElementById('reset').onclick=reset;
 let visible=true;document.getElementById('labels').onclick=e=>{visible=!visible;e.target.textContent=visible?'Hide labels':'Show labels'};
 const markers=[];for(const a of job.annotations){const card=document.createElement('article'),title=document.createElement('h2'),text=document.createElement('p');title.textContent=`${a.id}. ${a.label}`;text.textContent=a.observation;card.append(title,text);document.getElementById('findings').append(card);if(Array.isArray(a.position)&&a.position.length===3){const el=document.createElement('span');el.className='marker';el.textContent=a.id;host.append(el);markers.push({el,point:new THREE.Vector3(...a.position).sub(center).multiplyScalar(scale)})}}
 new ResizeObserver(()=>{const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}).observe(host);
 const ray=new THREE.Raycaster();renderer.setAnimationLoop(()=>{controls.update();camera.updateMatrixWorld();model.updateMatrixWorld(true);for(const m of markers){const p=m.point.clone().project(camera);ray.set(camera.position,m.point.clone().sub(camera.position).normalize());const hit=ray.intersectObject(model,true)[0],occluded=hit&&hit.distance<camera.position.distanceTo(m.point)-.07;m.el.hidden=!visible||occluded||Math.abs(p.x)>1||Math.abs(p.y)>1||p.z< -1||p.z>1;m.el.style.left=`${(p.x*.5+.5)*host.clientWidth}px`;m.el.style.top=`${(-p.y*.5+.5)*host.clientHeight}px`}renderer.render(scene,camera)});status.textContent='Model ready. Label positions are approximate.';
}catch(error){status.textContent=error.message}
