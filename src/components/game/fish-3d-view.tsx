import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Fish3D } from "./fish-3d";

function Spin({ id }: { id: string }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, d) => { if (g.current) g.current.rotation.y += Math.min(d, 0.05) * 0.9; });
  return <group ref={g}><Fish3D id={id} swim={0.7} /></group>;
}

/** Turntable view of the species' 3D model for result cards. */
export function Fish3DView({ id }: { id: string }) {
  return (
    <div className="h-full w-full" aria-hidden="true" data-testid="fish-3d-view">
      <Canvas dpr={[1, 2]} camera={{ position: [0, 0.25, 1.35], fov: 40 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.9} />
        <directionalLight position={[1.5, 2, 2]} intensity={1.6} />
        <Spin id={id} />
      </Canvas>
    </div>
  );
}
