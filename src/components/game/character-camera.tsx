import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitImpl } from "three-stdlib";
import * as THREE from "three";
import { CHARACTER_FEEL, damping } from "@/lib/character-motion";

export function CharacterCamera({ target, catchLength, enabled, fishing, lakeView = false, sceneRevision }: {
  target: React.RefObject<THREE.Vector3>; enabled: boolean; fishing: boolean; sceneRevision: unknown;
  catchLength?: React.RefObject<number>; lakeView?: boolean;
}) {
  const orbit = useRef<OrbitImpl>(null);
  const camera = useThree(s => s.camera);
  const scene = useThree(s => s.scene);
  const ready = useRef(false);
  const lastCatchLength = useRef(0);
  const scanPending = useRef(true);
  const obstacles = useRef<{ box: THREE.Box3; materials: { material: THREE.Material; opacity: number; transparent: boolean; depthWrite: boolean }[] }[]>([]);
  const ray = useRef(new THREE.Ray());
  const hit = useRef(new THREE.Vector3());
  const desired = useRef(new THREE.Vector3());
  const delta = useRef(new THREE.Vector3());
  useEffect(() => { ready.current = false; }, [fishing]);
  useEffect(() => {
    scanPending.current = true;
    return () => {
      for (const item of obstacles.current) for (const m of item.materials) Object.assign(m.material, { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite });
      obstacles.current = [];
    };
  }, [scene, sceneRevision]);
  useFrame((_, dt) => {
    const controls = orbit.current;
    if (!controls) return;
    const length = catchLength?.current ?? 0;
    if (Math.abs(length - lastCatchLength.current) > 0.01) {
      ready.current = false;
      lastCatchLength.current = length;
    }
    // Widen the camera, never shrink the catch, and only follow the local player's fish.
    controls.maxDistance = Math.max(lakeView ? 11 : 8, length * 2.5);
    controls.minDistance = length > 2 ? length * 1.7 : 1;
    if (scanPending.current) {
      scene.updateMatrixWorld(true);
      scene.traverse(object => {
        if (object.name !== "city-building") return;
        const materials = new Set<THREE.Material>();
        object.traverse(child => { if (child instanceof THREE.Mesh) for (const m of Array.isArray(child.material) ? child.material : [child.material]) materials.add(m); });
        obstacles.current.push({ box: new THREE.Box3().setFromObject(object), materials: [...materials].map(material => ({ material, opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite })) });
      });
      scanPending.current = false;
    }
    desired.current.copy(target.current);
    desired.current.y += CHARACTER_FEEL.cameraTarget;
    if (length > 2) desired.current.y += length * 0.14;
    if (!ready.current) {
      controls.target.copy(desired.current);
      camera.position.copy(desired.current).add(fishing
        ? new THREE.Vector3(lakeView ? -3.7 : -2.7, lakeView ? 3.5 : 2.05, lakeView ? -4.8 : -3.3)
        : lakeView ? new THREE.Vector3(-2.5, 3.6, -5.5) : new THREE.Vector3(0, CHARACTER_FEEL.cameraHeight, -CHARACTER_FEEL.cameraDistance));
      if (length > 2) {
        const offset = camera.position.clone().sub(desired.current).normalize().multiplyScalar(Math.max(4.7, length * 1.8));
        camera.position.copy(desired.current).add(offset);
      }
      camera.lookAt(desired.current);
      ready.current = true;
    } else {
      delta.current.copy(desired.current).sub(controls.target).multiplyScalar(damping(CHARACTER_FEEL.cameraFollowRate, dt));
      controls.target.add(delta.current);
      camera.position.add(delta.current);
    }
    controls.update();
    ray.current.set(camera.position, delta.current.copy(desired.current).sub(camera.position).normalize());
    const distance = camera.position.distanceTo(desired.current);
    for (const item of obstacles.current) {
      const intersection = ray.current.intersectBox(item.box, hit.current);
      const obstructing = item.box.containsPoint(desired.current) || (intersection !== null && camera.position.distanceTo(intersection) < distance);
      for (const m of item.materials) {
        m.material.opacity = obstructing ? 0.15 : m.opacity;
        const transparent = obstructing || m.transparent;
        if (m.material.transparent !== transparent) { m.material.transparent = transparent; m.material.needsUpdate = true; }
        m.material.depthWrite = obstructing ? false : m.depthWrite;
      }
    }
  }, -1);
  return <OrbitControls ref={orbit} makeDefault enabled={enabled} enablePan={false}
    enableDamping dampingFactor={0.12} rotateSpeed={0.65} zoomSpeed={0.7}
    minPolarAngle={0.35} maxPolarAngle={1.4} minDistance={1} maxDistance={8}
    touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE }} />;
}