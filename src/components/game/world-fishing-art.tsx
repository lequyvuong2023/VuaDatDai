import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { artColors, fishName, fishRarity } from "@/lib/fishing/art";
import { SizedFish } from "./sized-fish";
import { fishWorldLength } from "@/lib/fishing/size";
import { nibbleTimes } from "@/lib/fishing/catalog";
import type { ShowcaseFish, WorldFishing } from "@/lib/fishing/world";
import { SceneHtml } from "./scene-label";

export function WorldFish({ fish, label = true, pose = "show" }: { fish: ShowcaseFish; label?: boolean; pose?: "show" | "fight" }) {
  const g = useRef<THREE.Group>(null);
  const sizeCm = Number(fish.size_decimal ?? fish.size_cm);
  const lift = Math.max(0.5, fishWorldLength(sizeCm) * 0.28);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, el = g.current; if (!el) return;
    if (pose === "fight") { el.position.set(Math.sin(t * 13) * 0.04, lift + Math.abs(Math.sin(t * 9)) * 0.08, 0.5); el.rotation.set(Math.sin(t * 11) * 0.5, Math.PI / 2, Math.sin(t * 7) * 0.4); }
    else { el.position.set(0, lift + Math.sin(t * 3) * 0.02, 0.02); el.rotation.set(0, Math.sin(t * 1.2) * 0.35, Math.sin(t * 6) * 0.08); }
  });
  return <>
    <group ref={g}><SizedFish id={fish.fish_id} sizeCm={sizeCm} swim={pose === "fight" ? 1.8 : 0.8} /></group>
    {label && <SceneHtml position={[0, lift + Math.max(0.28, fishWorldLength(sizeCm) * 0.32), 0]} center style={{ pointerEvents: "none" }}>
      <div className={`world-fish-label world-fish-${fishRarity(fish.fish_id).toLowerCase()}`}>
        <b>{fishName(fish.fish_id)}</b><span>{Number(fish.size_decimal ?? fish.size_cm).toFixed(1)} cm{fish.new_record ? " · KỶ LỤC" : ""}</span>
      </div>
    </SceneHtml>}
  </>;
}

export function WorldRod({ fishing }: { fishing: WorldFishing }) {
  const rod = useRef<THREE.Group>(null), bobber = useRef<THREE.Mesh>(null);
  const wave = useRef<THREE.Mesh>(null), line = useRef<THREE.Line>(null), shadow = useRef<THREE.Group>(null), splash = useRef<THREE.Group>(null);
  const started = useRef(performance.now());
  const colors = useMemo(() => {
    // Canvas resolves semantic CSS colors into the sRGB values accepted by Three.
    const c = document.createElement("canvas"), g = c.getContext("2d");
    return Object.fromEntries(Object.entries(artColors()).map(([k,v]) => {
      if (!g) return [k,v]; g.fillStyle=v; g.fillRect(0,0,1,1);
      const a=g.getImageData(0,0,1,1).data; return [k,`rgb(${a[0] ?? 0},${a[1] ?? 0},${a[2] ?? 0})`];
    }));
  }, []);
  const thread = useMemo(() => new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: colors["playing-card"] ?? new THREE.Color(), transparent: true, opacity: 0.85 })), [colors]);
  useEffect(() => { started.current = performance.now(); }, [fishing.stage]);
  useEffect(() => () => { thread.geometry.dispose(); (thread.material as THREE.Material).dispose(); }, [thread]);
  useFrame(({ clock }) => {
    const age = (performance.now() - started.current) / 750;
    const flight = fishing.stage === "casting" ? Math.min(1, age) : ["idle", "missed", "reeling", "caught"].includes(fishing.stage) ? Math.max(0, 1-age*2) : 1;
    const now = Date.now()+fishing.clockOffset;
    const nibble = fishing.stage === "waiting" && nibbleTimes(Date.parse(fishing.session?.bite_at ?? ""), fishing.session?.nibble_count ?? 1).some(n => now>=n && now<n+300);
    const z = 0.15 + flight*1.4, y = -0.05 + Math.sin(flight*Math.PI)*0.6 + (nibble ? Math.sin(now*0.04)*0.03 : 0);
    if (bobber.current) { bobber.current.position.set(0,y,z); bobber.current.visible=flight>0; }
    if (wave.current) { wave.current.position.set(0,-0.045,z); wave.current.scale.setScalar(0.6+(clock.elapsedTime*1.5)%1); wave.current.visible=flight>0.95; }
    const attr=thread.geometry.getAttribute("position"); attr.setXYZ(0,0.08,0.69,0.37); attr.setXYZ(1,0,y,z); attr.needsUpdate=true; thread.geometry.computeBoundingSphere();
    thread.visible=flight>0;
    // Play Together-style fish shadow: circles wide in open water, tightens onto the bobber as the bite nears.
    if (shadow.current) {
      const left=(Date.parse(fishing.session?.bite_at ?? "")-now)/1000;
      const near=fishing.stage==="waiting" && Number.isFinite(left) ? Math.min(1,Math.max(0,left/6)) : 0;
      const a=clock.elapsedTime*(fishing.stage==="bite"?5:1.4), r=0.08+near*0.55;
      shadow.current.visible=flight>0.95 && ["waiting","bite"].includes(fishing.stage);
      shadow.current.position.set(Math.cos(a)*r,-0.06,z+Math.sin(a)*r);
      shadow.current.rotation.y=-a;
      const tier=(fishing.session as { size_tier?: number } | null)?.size_tier ?? 2;
      shadow.current.scale.setScalar(0.7+tier*0.18);
    }
    if (splash.current) {
      splash.current.visible=fishing.stage==="bite";
      splash.current.position.set(0,-0.04,z);
      splash.current.children.forEach((d,i)=>{ const p=(clock.elapsedTime*2.2+i/8)%1; d.position.set(Math.cos(i*0.8)*0.06*(1+p),Math.sin(p*Math.PI)*0.18,Math.sin(i*0.8)*0.06*(1+p)); d.scale.setScalar(1-p*0.6); });
    }
    if (rod.current) {
      const k=Math.min(age,1), t=clock.elapsedTime;
      rod.current.rotation.x = fishing.stage==="casting" ? (k<0.4 ? -1.3*(k/0.4) : -1.3+2.0*Math.min(1,(k-0.4)/0.25))
        : fishing.stage==="bite" ? -0.5+Math.sin(t*25)*0.12
        : fishing.stage==="reeling" ? -0.9+Math.sin(t*18)*0.15
        : nibble ? Math.sin(t*30)*0.06 : 0.2+Math.sin(t*1.5)*0.03;
      rod.current.rotation.z = fishing.stage==="reeling" ? Math.sin(t*6)*0.25 : 0;
    }
  });
  return <>
    <group ref={rod} visible={fishing.stage !== "caught"} position={[0.08,0.16,0.06]} rotation={[0.5,0,0]}>
      <mesh position={[0,0.25,0]} castShadow><cylinderGeometry args={[0.006,0.009,0.6,8]}/><meshStandardMaterial color={colors[fishing.rod==="carbon" ? "piece-black" : "gold"] ?? new THREE.Color()}/></mesh>
      <mesh position={[0,0,0]}><cylinderGeometry args={[0.013,0.013,0.13,8]}/><meshStandardMaterial color={colors["table-wood-dark"] ?? new THREE.Color()}/></mesh>
      <mesh position={[0,-0.02,0.015]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[0.022,0.022,0.018,12]}/><meshStandardMaterial color={colors["fish-silver"] ?? new THREE.Color()}/></mesh>
    </group>
    <primitive ref={line} object={thread}/>
    <mesh ref={bobber}><sphereGeometry args={[0.025,12,12]}/><meshStandardMaterial color={colors["fish-orange"] ?? new THREE.Color()}/></mesh>
    <group ref={shadow} visible={false}>
      <mesh rotation={[-Math.PI/2,0,0]}><circleGeometry args={[0.09,20]}/><meshBasicMaterial color="#0b2a3a" transparent opacity={0.45} depthWrite={false}/></mesh>
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,0,0.12]} scale={[1,0.6,1]}><circleGeometry args={[0.05,3]}/><meshBasicMaterial color="#0b2a3a" transparent opacity={0.4} depthWrite={false}/></mesh>
    </group>
    <group ref={splash} visible={false}>{Array.from({length:8},(_,i)=><mesh key={i}><sphereGeometry args={[0.018,6,6]}/><meshBasicMaterial color="#e8f9ff" transparent opacity={0.9}/></mesh>)}</group>
    <mesh ref={wave} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[0.08,0.095,32]}/><meshBasicMaterial color={colors["playing-card"] ?? new THREE.Color()} transparent opacity={0.6} depthWrite={false}/></mesh>
    {fishing.stage==="bite" && <SceneHtml position={[0,0.9,0]} center style={{pointerEvents:"none"}}><span className="fishing-bite-mark">!</span></SceneHtml>}
    {fishing.session?.catch && ["reeling","caught"].includes(fishing.stage) && <WorldFish fish={fishing.session.catch} label={false} pose={fishing.stage==="reeling"?"fight":"show"}/>}
  </>;
}