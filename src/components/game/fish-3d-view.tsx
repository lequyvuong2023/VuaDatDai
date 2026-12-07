import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Fish3D } from "./fish-3d";
import { Environment, Lightformer } from "@react-three/drei";
import { useGraphics } from "@/hooks/use-graphics";
import { SceneQuality } from "./scene-quality";

function Spin({ id }: { id: string }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, d) => { if (g.current) g.current.rotation.y += Math.min(d, 0.05) * 0.9; });
  return <group ref={g}><Fish3D id={id} swim={0.7} /></group>;
}

/** Turntable view of the species' 3D model for result cards. */
export function Fish3DView({ id }: { id: string }) {
  const { settings } = useGraphics();
  return (
    <div className="h-full w-full" aria-hidden="true" data-testid="fish-3d-view">
      <Canvas dpr={settings.dpr} camera={{ position: [0, 0.25, 1.35], fov: 40 }} gl={{ alpha: true, antialias: true }}>
        <SceneQuality />
        <Environment resolution={settings.environment}><Lightformer intensity={1.5} position={[0,2,2]} scale={[4,4,1]} /></Environment>
        <ambientLight intensity={0.9} />
        <directionalLight position={[1.5, 2, 2]} intensity={1.6} />
        <Spin id={id} />
      </Canvas>
    </div>
  );
}
