import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export type ScanModel = { url: string; annotations: {label:string; observation:string; position:[number,number,number]}[] }

function dispose(object: THREE.Object3D) {
  object.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose()
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose()
        material.dispose()
      }
    }
  })
}

export default function ModelViewer({model}:{model:ScanModel}) {
  const host = useRef<HTMLDivElement>(null)
  const [status,setStatus] = useState('Loading 3D evidence…')
  const [selected,setSelected] = useState<number|null>(null)
  const annotations = useRef(model.annotations)
  useEffect(()=>{
    const element=host.current!
    let renderer:THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({antialias:true,alpha:true}) }
    catch { setStatus('3D is unavailable on this device. Switch to Photos to inspect the evidence.'); return }
    let disposed=false, frame=0, object:THREE.Object3D|undefined
    const scene=new THREE.Scene()
    const camera=new THREE.PerspectiveCamera(38,1,.01,100)
    renderer.setPixelRatio(Math.min(devicePixelRatio,2))
    renderer.toneMapping=THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.1
    element.prepend(renderer.domElement)
    const controls=new OrbitControls(camera,renderer.domElement)
    controls.enableDamping=true
    controls.enablePan=false
    controls.minDistance=3;controls.maxDistance=14
    controls.autoRotate=!window.matchMedia('(prefers-reduced-motion: reduce)').matches
    controls.autoRotateSpeed=.65
    const autorotate=controls.autoRotate
    controls.addEventListener('start',()=>{controls.autoRotate=false})
    controls.addEventListener('end',()=>{controls.autoRotate=autorotate})
    const room=new RoomEnvironment()
    const pmrem=new THREE.PMREMGenerator(renderer)
    const environment=pmrem.fromScene(room,.04)
    scene.environment=environment.texture
    room.dispose();pmrem.dispose()
    scene.add(new THREE.HemisphereLight(0xffeee0,0x554b64,2))
    const key=new THREE.DirectionalLight(0xffe4cd,3)
    key.position.set(3,4,5);scene.add(key)
    const rim=new THREE.DirectionalLight(0xb8d9ff,2)
    rim.position.set(-4,1,-3);scene.add(rim)
    camera.position.set(1.5,.65,6)
    controls.update()
    const resize=()=>{
      const w=element.clientWidth,h=element.clientHeight
      if(!w||!h)return
      renderer.setSize(w,h)
      camera.aspect=w/h
      camera.updateProjectionMatrix()
    }
    const observer=new ResizeObserver(resize);observer.observe(element);resize()
    const markers:{point:THREE.Vector3; button:HTMLButtonElement}[]=[]
    const raycaster=new THREE.Raycaster()
    new GLTFLoader().loadAsync(model.url).then(gltf=>{
      if(disposed){dispose(gltf.scene);return}
      object=gltf.scene
      const box=new THREE.Box3().setFromObject(object)
      const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3())
      const extent=Math.max(size.x,size.y,size.z)
      if(!Number.isFinite(extent)||extent<=0)throw new Error('Empty model')
      // Same normalization as the scanner: subtract original center, scale longest side to 3.
      const scale=3/extent
      const group=new THREE.Group()
      group.add(object);group.position.copy(center).multiplyScalar(-scale);group.scale.setScalar(scale)
      scene.add(group);group.updateMatrixWorld(true)
      annotations.current.forEach((annotation,i)=>{
        const point=new THREE.Vector3(...annotation.position).sub(center).multiplyScalar(scale)
        const button=document.createElement('button')
        button.className='model-marker';button.textContent=String(i+1)
        button.title=annotation.label;button.setAttribute('aria-label',annotation.label)
        button.onclick=()=>setSelected(i)
        element.append(button);markers.push({point,button})
      })
      setStatus('')
    }).catch(error=>{if(!disposed)setStatus('Could not display model: '+error.message+'. Try Photos.')})
    const tick=()=>{
      frame=requestAnimationFrame(tick)
      controls.update()
      renderer.render(scene,camera)
      for(const {point,button} of markers){
        const ndc=point.clone().project(camera)
        const direction=point.clone().sub(camera.position)
        const distance=direction.length()
        raycaster.set(camera.position,direction.normalize())
        const hit=object&&raycaster.intersectObject(object,true)[0]
        const visible=ndc.z>=-1&&ndc.z<=1&&Math.abs(ndc.x)<=1&&Math.abs(ndc.y)<=1&&(!hit||hit.distance>=distance-.065)
        button.hidden=!visible
        if(visible){button.style.left=(ndc.x*.5+.5)*100+'%';button.style.top=(-ndc.y*.5+.5)*100+'%'}
      }
    }
    tick()
    return()=>{
      disposed=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose()
      if(object)dispose(object)
      environment.dispose();renderer.dispose();renderer.domElement.remove()
      markers.forEach(marker=>marker.button.remove())
    }
  },[model.url])
  return <div className="model-shell"><div ref={host} className="model-canvas" aria-label="Interactive 3D phone model">
    {status&&<div className="model-status" role="status">{status}</div>}
    <span className="model-tag">3D SCAN · APPROXIMATE MODEL</span>
    {selected!==null&&<div className="model-observation"><button aria-label="Close annotation" onClick={()=>setSelected(null)}>×</button><b>{selected+1}. {model.annotations[selected].label}</b><p>{model.annotations[selected].observation}</p></div>}
  </div><div className="model-caption">Drag to orbit · Scroll or pinch to zoom <span>{model.annotations.length} observations</span></div></div>
}
