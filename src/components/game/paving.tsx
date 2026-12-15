import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

/** One repeatable masonry texture, no mesh per paving stone. */
export function usePavingTexture() {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#c5b89f'; ctx.fillRect(0, 0, 256, 256);
    const tones = ['#e1d5bc', '#e8ddc6', '#d9cdb6', '#e3d8c3'];
    for (let row = 0; row < 8; row++) for (let col = -1; col < 5; col++) {
      const x = col * 64 + (row % 2) * 32;
      ctx.fillStyle = tones[(row * 3 + col + 9) % 4] ?? tones[0]!;
      ctx.fillRect(x + 1, row * 32 + 1, 62, 30);
      ctx.fillStyle = '#f3ebd9'; ctx.fillRect(x + 2, row * 32 + 2, 60, 1);
    }
    const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.anisotropy = 4; return t;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  return map;
}