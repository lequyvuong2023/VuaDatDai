import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { fashionModel, disposeFashion } from '@/lib/diamond-fashion-art';

export function DiamondWearable({id,sleeve=false}:{id:string;sleeve?:boolean}){
  const model=useMemo(()=>fashionModel(id,sleeve?'sleeve':'full'),[id,sleeve]);
  useEffect(()=>()=>disposeFashion(model),[model]);
  useFrame(({clock})=>{
    const t=clock.elapsedTime;
    for(const child of model.children){
      const side=child.userData['flutter'];
      if(typeof side==='number')child.rotation.y=side*(0.12+Math.sin(t*3)*0.12);
      if(child.userData['sway'])child.rotation.z=Math.sin(t*2)*0.045;
    }
    if(model.userData['bob'])model.position.y=0.03+Math.sin(t*2)*0.008;
  });
  return <primitive object={model} dispose={null}/>;
}