import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { artColors, drawFish, fishName, fishRarity } from "@/lib/fishing/art";
import { nibbleTimes } from "@/lib/fishing/catalog";
import type { ShowcaseFish, WorldFishing } from "@/lib/fishing/world";
import { SceneHtml } from "./scene-label";

export function WorldFish({ fish, label = true }: { fish: ShowcaseFish; label?: boolean }) {
  const sprite = useRef<THREE.Sprite>(null);
  const last = useRef(0);
  const art = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = 360; canvas.height = 220;
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, texture, colors: artColors() };
  }, []);
  useEffect(() => () => art.texture.dispose(), [art]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (sprite.current) sprite.current.position.y = 0.48 + Math.sin(t * 3) * 0.018;
    if (t - last.current < 0.1) return;
    last.current = t;
    const g = art.canvas.getContext("2d"); if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 360, 220);
    g.translate(180, 110); g.scale(2, 2); drawFish(g, fish.fish_id, art.colors, t);
    art.texture.needsUpdate = true;
  });
  return <>
    <sprite ref={sprite} position={[0, 0.48, 0]} scale={[0.62, 0.38, 1]}>
      <spriteMaterial map={art.texture} transparent depthWrite={false} toneMapped={false} />
    </sprite>
    {label && <SceneHtml position={[0, 0.76, 0]} center style={{ pointerEvents: "none" }}>
      <div className={`world-fish-label world-fish-${fishRarity(fish.fish_id).toLowerCase()}`}>
        <b>{fishName(fish.fish_id)}</b><span>{Number(fish.size_decimal ?? fish.size_cm).toFixed(1)} cm{fish.new_record ? " · KỶ LỤC" : ""}</span>
      </div>
    </SceneHtml>}
  </>;
}

export function WorldRod({ fishing }: { fishing: WorldFishing }) {
  const rod = useRef<THREE.Group>(null), bobber = useRef<THREE.Mesh>(null);
  const wave = useRef<THREE.Mesh>(null), line = useRef<THREE.Line>(null);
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
    if (rod.current) rod.current.rotation.x=fishing.stage==="casting" ? -Math.sin(Math.min(age,1)*Math.PI)*0.7 : 0;
  });
  return <>
    <group ref={rod} visible={fishing.stage !== "caught"} position={[0.08,0.16,0.06]} rotation={[0.5,0,0]}>
      <mesh position={[0,0.25,0]} castShadow><cylinderGeometry args={[0.006,0.009,0.6,8]}/><meshStandardMaterial color={colors[fishing.rod==="carbon" ? "piece-black" : "gold"] ?? new THREE.Color()}/></mesh>
      <mesh position={[0,0,0]}><cylinderGeometry args={[0.013,0.013,0.13,8]}/><meshStandardMaterial color={colors["table-wood-dark"] ?? new THREE.Color()}/></mesh>
      <mesh position={[0,-0.02,0.015]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[0.022,0.022,0.018,12]}/><meshStandardMaterial color={colors["fish-silver"] ?? new THREE.Color()}/></mesh>
    </group>
    <primitive ref={line} object={thread}/>
    <mesh ref={bobber}><sphereGeometry args={[0.025,12,12]}/><meshStandardMaterial color={colors["fish-orange"] ?? new THREE.Color()}/></mesh>
    <mesh ref={wave} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[0.08,0.095,32]}/><meshBasicMaterial color={colors["playing-card"] ?? new THREE.Color()} transparent opacity={0.6} depthWrite={false}/></mesh>
    {fishing.stage==="bite" && <SceneHtml position={[0,0.9,0]} center style={{pointerEvents:"none"}}><span className="fishing-bite-mark">!</span></SceneHtml>}
    {fishing.session?.catch && ["reeling","caught"].includes(fishing.stage) && <WorldFish fish={fishing.session.catch} label={false}/>}
  </>;
}