import { useEffect, useState } from "react";
import * as THREE from "three";
import { avatarById, avatarFrames } from "@/lib/avatar/catalog";
import { avatarPages } from "@/lib/avatar/pages";
const pages=new Map<string,Promise<THREE.Texture>>();
const textures=new Map<string,THREE.Texture>();
export function useAvatarTexture(id:string|null){
  const [texture,setTexture]=useState<THREE.Texture|null>(null);
  useEffect(()=>{
    let active=true;setTexture(null);
    const item=id?avatarById.get(id):undefined;const frame=item?.frames[0];const rect=frame?avatarFrames[String(frame.img)]:undefined;
    if(!id||!rect)return;
    const url=avatarPages[rect.page];if(!url)return;
    const cached=textures.get(id);if(cached){setTexture(cached);return;}
    let loading=pages.get(url);if(!loading){loading=new THREE.TextureLoader().loadAsync(url);pages.set(url,loading);}
    void loading.then(base=>{
      if(!active)return;
      const t=base.clone();t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;
      t.offset.set(rect.x/2048,1-(rect.y+rect.h)/2048);t.repeat.set(rect.w/2048,rect.h/2048);t.needsUpdate=true;
      if(textures.size>=64){const first=textures.keys().next().value;if(first){textures.delete(first);}}
      textures.set(id,t);setTexture(t);
    }).catch(()=>{pages.delete(url);});
    return ()=>{active=false;};
  },[id]);
  return texture;
}