import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitImpl } from "three-stdlib";
import * as THREE from "three";
import { CHARACTER_FEEL, damping } from "@/lib/character-motion";
import { unoccludedCameraDistance, type CameraBounds } from "@/lib/camera-occlusion";

export function CharacterCamera({ target, catchLength, enabled, fishing, lakeView = false, sceneRevision, impact, encounter }: {
  target: React.RefObject<THREE.Vector3>; enabled: boolean; fishing: boolean; sceneRevision: unknown;
  catchLength?: React.RefObject<number>; encounter?: {x:number;y:number;z:number}|null; lakeView?: boolean; impact?: {at:number;damage?:number};
}) {
  const orbit = useRef<OrbitImpl>(null);
  const camera = useThree(s => s.camera);
  const scene = useThree(s => s.scene);
  const ready = useRef(false);
  const lastCatchLength = useRef(0);
  const inEncounter = useRef(false);
  const scanPending = useRef(true);
  const obstacles = useRef<{ box: THREE.Box3; bounds: CameraBounds }[]>([]);
  const desired = useRef(new THREE.Vector3());
  const delta = useRef(new THREE.Vector3());
  const idealCamera = useRef(new THREE.Vector3());
  const direction = useRef(new THREE.Vector3());
  const correction = useRef(new THREE.Vector3());

  useEffect(() => { ready.current = false; }, [fishing]);
  useEffect(() => {
    scanPending.current = true;
    obstacles.current = [];
    return () => { obstacles.current = []; };
  }, [scene, sceneRevision]);

  useFrame((_, dt) => {
    const controls = orbit.current;
    if (!controls) return;

    // OrbitControls must see the uncorrected camera from the previous frame;
    // otherwise collision avoidance would accidentally become a permanent zoom.
    camera.position.sub(correction.current);
    correction.current.set(0, 0, 0);

    const fighting = !!encounter;
    if (fighting !== inEncounter.current) { ready.current = false; inEncounter.current = fighting; }
    const length = catchLength?.current ?? 0;
    if (Math.abs(length - lastCatchLength.current) > 0.01) {
      ready.current = false;
      lastCatchLength.current = length;
    }
    controls.maxDistance = Math.max(fighting ? 14 : lakeView ? 11 : 8, length * 2.5);
    controls.minDistance = fighting ? 7 : length > 2 ? length * 1.7 : 1;
    controls.maxPolarAngle = fighting ? 1.05 : 1.4;

    if (scanPending.current) {
      scene.updateMatrixWorld(true);
      scene.traverse(object => {
        if (object.name !== "city-building") return;
        const box = new THREE.Box3().setFromObject(object);
        if (box.isEmpty()) return;
        obstacles.current.push({ box, bounds: { min: box.min, max: box.max } });
      });
      scanPending.current = false;
    }

    desired.current.copy(target.current);
    desired.current.y += CHARACTER_FEEL.cameraTarget;
    if (encounter) {
      desired.current.x += (encounter.x - target.current.x) * 0.35;
      desired.current.z += (encounter.z - target.current.z) * 0.35;
      desired.current.y = Math.max(target.current.y, encounter.y) + 0.9;
    }
    if (length > 2) desired.current.y += length * 0.14;
    if (!ready.current) {
      controls.target.copy(desired.current);
      camera.position.copy(desired.current).add(fighting
        ? new THREE.Vector3(0, 5.2, -7.2) : fishing
        ? new THREE.Vector3(lakeView ? -3.7 : -2.7, lakeView ? 3.5 : 2.05, lakeView ? -4.8 : -3.3)
        : lakeView ? new THREE.Vector3(-2.5, 3.6, -5.5) : new THREE.Vector3(0, CHARACTER_FEEL.cameraHeight, -CHARACTER_FEEL.cameraDistance));
      if (encounter) {
        const dx=target.current.x-encounter.x,dz=target.current.z-encounter.z,span=Math.hypot(dx,dz);
        camera.position.copy(desired.current).add(new THREE.Vector3(span>0.2?dx/span*7.2:0,5.2,span>0.2?dz/span*7.2:7.2));
      }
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

    idealCamera.current.copy(camera.position);
    const currentDistance = idealCamera.current.distanceTo(controls.target);
    const visibleDistance = unoccludedCameraDistance(
      controls.target,
      idealCamera.current,
      obstacles.current.map(item => item.bounds),
    );
    if (visibleDistance < currentDistance - 0.001) {
      direction.current.copy(idealCamera.current).sub(controls.target).normalize();
      camera.position.copy(controls.target).addScaledVector(direction.current, visibleDistance);
      correction.current.copy(camera.position).sub(idealCamera.current);
      camera.lookAt(controls.target);
    }
    if(impact?.damage && impact.damage>70){
      const age=(performance.now()-impact.at)/1000;
      if(age>=0&&age<0.2){const offset=Math.sin(age*100)*0.018*(1-age/0.2);camera.position.x+=offset;correction.current.x+=offset;}
    }
  }, -1);

  return <OrbitControls ref={orbit} makeDefault enabled={enabled} enablePan={false}
    enableDamping dampingFactor={0.12} rotateSpeed={0.65} zoomSpeed={0.7}
    minPolarAngle={0.35} maxPolarAngle={1.4} minDistance={1} maxDistance={8}
    touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE }} />;
}
