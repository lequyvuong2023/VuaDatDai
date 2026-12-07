import { useEffect, useState } from 'react';
import * as T from 'three';
import { DIAMOND_COLLECTIONS } from '@/lib/diamond-fashion';
import { portraitScene, disposeFashion } from '@/lib/diamond-fashion-art';

const cache:Record<string,string>={};
let rendering:Promise<void>|undefined;
async function renderPortraits(){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(240,280);renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,240/280,0.01,10);
  camera.position.set(0.35,0.33,0.9);camera.lookAt(0,0.2,0);
  const ambient=new T.HemisphereLight(0xffffff,0x8fabc7,2),sun=new T.DirectionalLight(0xffffff,2.5);
  sun.position.set(1,2,3);scene.add(ambient,sun);
  try {
    for(const c of DIAMOND_COLLECTIONS){
      if(cache[c.id])continue;
      const model=portraitScene(c);scene.add(model);renderer.render(scene,camera);
      cache[c.id]=renderer.domElement.toDataURL('image/png');
      scene.remove(model);disposeFashion(model);
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
    }
  } finally { renderer.dispose();renderer.forceContextLoss(); }
}
export function useFashionPortraits(){
  const [portraits,setPortraits]=useState<Record<string,string>>(()=>({...cache}));
  useEffect(()=>{
    let alive=true;
    rendering??=renderPortraits().catch(()=>{rendering=undefined;});
    void rendering.then(()=>{if(alive)setPortraits({...cache});});
    return ()=>{alive=false;};
  },[]);
  return portraits;
}