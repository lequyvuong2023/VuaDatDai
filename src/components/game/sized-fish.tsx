import { useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Fish3D } from "./fish-3d";
import { fishModelScale } from "@/lib/fishing/size";

/** Normalize the authored nose-to-tail X span without changing the species proportions. */
export function SizedFish({ id, sizeCm, swim = 1 }: { id: string; sizeCm: number; swim?: number }) {
  const model = useRef<THREE.Group>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const root = model.current;
    if (!root) return;
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert(), bounds = new THREE.Box3();
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.computeBoundingBox();
      const box = object.geometry.boundingBox;
      if (!box) return;
      const relative = new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld);
      bounds.union(box.clone().applyMatrix4(relative));
    });
    setScale(fishModelScale(sizeCm, bounds.max.x - bounds.min.x));
  }, [id, sizeCm]);
  return <group scale={scale} userData={{ fishSizeCm: sizeCm }}><group ref={model}><Fish3D id={id} swim={swim} /></group></group>;
}