import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ZodiacArmorBuilder } from './zodiac-builder';
import { zodiacId } from '@/lib/zodiac';
/** User-supplied geometry is attached to existing animated sockets, never a replacement rig. */
export function ZodiacPiece({itemKey,part,side=0,plus=0}:{itemKey?:string|null|undefined;part:'helmet'|'armor'|'gloves'|'boots'|'wings'|'weapon'|'offhand';side?:number;plus?:number}) {
 const host=useRef<THREE.Group>(null);
 useEffect(()=>{
  const id=zodiacId(itemKey),parent=host.current;if(!id||!parent)return;
  const builder=new ZodiacArmorBuilder();let object:THREE.Group;
  if(part==='helmet')object=builder.buildHelmet(id);
  else if(part==='armor')object=builder.buildChestplate(id);
  else if(part==='wings')object=builder.buildWings(id);
  else if(part==='weapon'){object=builder.buildPrimaryWeapon(id,plus,itemKey?.endsWith('bow')?'bow':itemKey?.endsWith('staff')?'staff':'blade');object.rotation.set(0,0,-0.18);object.position.set(0,0,0);}
  else if(part==='offhand'){object=builder.buildShield(id);object.rotation.set(0,0,0);object.position.set(0,0,0.015);}
  else if(part==='gloves'){
   const pair=builder.buildGauntlets(id);object=side<0?pair.left:pair.right;
   const unused=side<0?pair.right:pair.left;unused.traverse(n=>{if(n instanceof THREE.Mesh)n.geometry.dispose();});
  }else{
   object=builder.buildBoots(id);const left=object.children[0],right=object.children[1];
   for(const child of [left,right])if(child instanceof THREE.Group)child.visible=(child===left)===(side<0);
   object.position.x=(side<0?0.17:-0.17)*0.2;
  }
  object.scale.setScalar(part==='helmet'?0.2:part==='armor'?0.19:0.2);
  if(part==='armor')object.position.y=0.145;
  if(part==='wings')object.position.set(0,0.16,-0.06);
  if(part==='gloves')object.position.y=-0.055;
  if(part==='boots')object.position.y=-0.025;
  parent.add(object);
  return()=>{
   parent.remove(object);const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>(),ts=new Set<THREE.Texture>();
   object.traverse(n=>{if(n instanceof THREE.Mesh){gs.add(n.geometry);for(const m of Array.isArray(n.material)?n.material:[n.material]){ms.add(m);for(const v of Object.values(m))if(v instanceof THREE.Texture)ts.add(v);}}});
   gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());builder.dispose();
  };
 },[itemKey,part,side,plus]);
 return <group ref={host} name={`zodiac-${part}-${itemKey??'empty'}`}/>;
}
