import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WorldZone } from '@/lib/world';

/** Non-interactive, merged scenery outside all walkable bounds. */
export function WorldBackdrop({ zone, depth }: { zone: WorldZone; depth: number }) {
  const layers = useMemo(() => [0, 1, 2].map(layer => {
    const pieces: THREE.BufferGeometry[] = [];
    const radius = 40 + layer * 20;
    const center = zone === 'home' ? depth / 2 : 0;
    const length = zone === 'home' ? Math.max(1, depth / 55) : 1;
    for (let n = 0; n < 26; n++) {
      const a = n / 26 * Math.PI * 2;
      const height = 8 + layer * 5 + Math.sin(n * 2.7) * 3;
      const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
      g.applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(Math.cos(a) * radius, height * 0.24 - 5, center + Math.sin(a) * radius * length),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, n * 0.7, 0)),
        new THREE.Vector3(12 + layer * 3, height, (12 + layer * 3) * length),
      ));
      pieces.push(g);
    }
    const geometry = mergeGeometries(pieces)!; pieces.forEach(g => g.dispose());
    const color = new THREE.Color(['#89aea0', '#a3bbc0', '#bfccd7'][layer] ?? '#bfccd7');
    return { geometry, material: new THREE.MeshBasicMaterial({ color, fog: false }), color };
  }), [zone, depth]);
  useEffect(() => () => layers.forEach(l => { l.geometry.dispose(); l.material.dispose(); }), [layers]);
  useFrame(({ scene }) => {
    for (const layer of layers) {
      layer.material.color.copy(layer.color);
      const daylight=typeof scene.userData['daylight']==='number'?scene.userData['daylight']:1;
      layer.material.color.multiplyScalar(0.22+daylight*0.78);
    }
  });
  return <group name="distant-landscape" raycast={() => null}>
    {layers.map((layer, i) => <mesh key={i} geometry={layer.geometry} material={layer.material} raycast={() => null} />)}
  </group>;
}