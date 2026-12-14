import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, SRGBColorSpace, type Group } from "three";
import { useTitleMotion } from "@/hooks/use-title-motion";
import { titleVisual } from "@/lib/live-titles";
// Scene-local procedural ornaments; no extra canvas, lights, texture downloads or React frame updates.
export function TitleOrnament({ title, height = 0.83, scale = 1 }: { title?: string | null; height?: number; scale?: number }) {
  const group = useRef<Group>(null);
  const [palette, setPalette] = useState<Record<string, Color>>({});
  useEffect(() => {
    const css = getComputedStyle(document.documentElement);
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    setPalette(Object.fromEntries(["gold","silver","bronze","farm","fishing"].map(role => {
      ctx.fillStyle = css.getPropertyValue(`--title-model-${role}`).trim(); ctx.fillRect(0,0,1,1);
      const d = ctx.getImageData(0,0,1,1).data;
      return [role,new Color().setRGB((d[0] ?? 0)/255,(d[1] ?? 0)/255,(d[2] ?? 0)/255,SRGBColorSpace)];
    })));
  }, []);
  const { playing } = useTitleMotion();
  const visual = titleVisual(title);
  useFrame(({ clock },dt) => {
    if (!group.current) return;
    group.current.position.y = height + (playing ? Math.sin(clock.elapsedTime * 1.7) * 0.018 * scale : 0);
    if (playing) group.current.rotation.y += Math.min(dt,0.05) * 0.65;
  });
  if (!title) return null;
  const color = palette[visual.rank === 2 ? "silver" : visual.rank === 3 ? "bronze" : visual.category === "farm" || visual.category === "fishing" ? visual.category : "gold"] ?? new Color();
  const gold = palette["gold"] ?? new Color();
  return <group ref={group} position={[0,height,0]} scale={scale} name="title-ornament">
    {visual.ornament === "crown" ? <>
      <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[0.083,0.012,6,16]}/><meshStandardMaterial color={gold} metalness={0.75} roughness={0.23}/></mesh>
      {Array.from({length:5},(_,i) => { const a=i*Math.PI*2/5; return <group key={i} position={[Math.sin(a)*0.075,0.025,Math.cos(a)*0.075]}><mesh><coneGeometry args={[0.022,0.09,4]}/><meshStandardMaterial color={gold} metalness={0.7} roughness={0.25}/></mesh><mesh position={[0,0.055,0]}><octahedronGeometry args={[0.013,0]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3}/></mesh></group>; })}
    </> : <mesh><octahedronGeometry args={[0.055,0]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} metalness={0.45} roughness={0.18}/></mesh>}
    <mesh rotation={[Math.PI/2,0,0]} position={[0,-0.035,0]}><torusGeometry args={[0.12,0.004,4,24]}/><meshBasicMaterial color={color} transparent opacity={0.55}/></mesh>
    {[0,1,2].map(i => <mesh key={i} position={[Math.cos(i*2.094)*0.12,0.025+i*0.02,Math.sin(i*2.094)*0.12]}><octahedronGeometry args={[0.009,0]}/><meshBasicMaterial color={color}/></mesh>)}
  </group>;
}
