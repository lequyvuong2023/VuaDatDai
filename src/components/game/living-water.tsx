import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGraphics } from "@/hooks/use-graphics";
import { artColors } from "@/lib/fishing/art";

function tokenColor(token: string) {
  const c = document.createElement("canvas"); c.width = c.height = 1;
  const g = c.getContext("2d");
  if (!g) return new THREE.Color();
  g.fillStyle = artColors()[token] ?? ""; g.fillRect(0, 0, 1, 1);
  const d = g.getImageData(0, 0, 1, 1).data;
  return new THREE.Color().setRGB((d[0] ?? 0)/255, (d[1] ?? 0)/255, (d[2] ?? 0)/255, THREE.SRGBColorSpace);
}
export function LivingWater({ x, z, radius, y = -0.075 }: { x: number; z: number; radius: number; y?: number }) {
  const { settings } = useGraphics();
  const time = useMemo(() => ({ value: 0 }), []);
  const color = useMemo(() => tokenColor("fish-aqua"), []);
  const normal = useMemo(() => {
    const n = 128, data = new Uint8Array(n*n*4);
    for (let j=0;j<n;j++) for(let i=0;i<n;i++) {
      const k=(j*n+i)*4;
      data[k]=128+Math.round(24*Math.sin(i/n*Math.PI*8+j/n*Math.PI*4));
      data[k+1]=128+Math.round(24*Math.cos(j/n*Math.PI*10-i/n*Math.PI*2)); data[k+2]=250;data[k+3]=255;
    }
    const t = new THREE.DataTexture(data,n,n); t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);t.needsUpdate=true; return t;
  }, []);
  useEffect(() => () => normal.dispose(), [normal]);
  useFrame((_, delta) => { time.value += Math.min(delta,0.05); normal.offset.set(time.value*0.012,time.value*0.008); });
  return <mesh position={[x,y,z]} rotation={[-Math.PI/2,0,0]} receiveShadow>
    <ringGeometry args={[0, radius, settings.shadows ? 96 : 40, settings.shadows ? 12 : 2]} />
    <meshPhysicalMaterial color={color} roughness={0.22} metalness={0.1} clearcoat={settings.shadows ? 1 : 0} clearcoatRoughness={0.2} normalMap={normal} normalScale={new THREE.Vector2(0.22,0.22)} onBeforeCompile={shader => {
      shader.uniforms['waterTime'] = time;
      shader.vertexShader = 'uniform float waterTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += 0.008 * sin(position.x*7.0+waterTime*1.7)*cos(position.y*6.0-waterTime);');
    }} />
  </mesh>;
}

/** A single lightweight particle draw for each zone, with no React updates per frame. */
export function AmbientMotes({ zone }: { zone: string }) {
  const { settings } = useGraphics();
  const points = useRef<THREE.Points>(null), material = useRef<THREE.PointsMaterial>(null);
  const color = useMemo(() => tokenColor("gold"), []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(); g.setAttribute("position",new THREE.BufferAttribute(new Float32Array(settings.particles*3),3));return g;
  }, [settings.particles]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({clock,scene}) => {
    if(!points.current || !material.current) return;
    const night=!!scene.userData["night"],t=clock.elapsedTime;
    points.current.visible=night;
    if(!night)return;
    const p=geo.getAttribute("position");
    for(let i=0;i<settings.particles;i++) {
      const a=i*2.39996, r=2+(i%11)*0.8;
      p.setXYZ(i,(zone==="lake"?9:0)+Math.cos(a+t*0.07)*r,0.3+(i%7)*0.12+Math.sin(t+i)*0.12,Math.sin(a+t*0.05)*r);
    }
    p.needsUpdate=true; material.current.opacity=0.55+Math.sin(t*1.5)*0.2;
  });
  return <points ref={points} geometry={geo}><pointsMaterial ref={material} color={color} size={0.035} transparent depthWrite={false} toneMapped={false} /></points>;
}