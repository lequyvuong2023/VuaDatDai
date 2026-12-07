import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { useGraphics } from "@/hooks/use-graphics";

/** Bound HDR highlights before the bloom blur; no remote textures or shared render targets. */
const safeHDR = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
  fragmentShader: "uniform sampler2D tDiffuse; varying vec2 vUv; float safe(float v){return (v>=0.0 && v<=60000.0)?min(v,16.0):0.0;} void main(){vec4 c=texture2D(tDiffuse,vUv);gl_FragColor=vec4(safe(c.r),safe(c.g),safe(c.b),clamp(c.a,0.0,1.0));}",
};
export function SceneQuality({ bloom = false }: { bloom?: boolean }) {
  const { gl, scene, camera, size, invalidate } = useThree();
  const { quality, settings } = useGraphics();
  const enabled = bloom && settings.bloom;
  const pipeline = useMemo(() => {
    if (!enabled) return null;
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: true });
    const composer = new EffectComposer(gl, target);
    const render = new RenderPass(scene, camera);
    const guard = new ShaderPass(safeHDR);
    const glow = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.35, 1.1);
    const output = new OutputPass();
    composer.addPass(render); composer.addPass(guard); composer.addPass(glow); composer.addPass(output);
    return { composer, render, guard, glow, output };
  }, [gl, scene, camera, enabled]);
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.08;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.type = THREE.PCFShadowMap;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, quality, invalidate]);
  useEffect(() => {
    pipeline?.composer.setPixelRatio(gl.getPixelRatio());
    pipeline?.composer.setSize(size.width, size.height);
    invalidate();
  }, [pipeline, gl, size.width, size.height, quality, invalidate]);
  useEffect(() => () => {
    pipeline?.composer.dispose(); pipeline?.guard.dispose(); pipeline?.glow.dispose(); pipeline?.output.dispose();
    gl.autoClear = true;
  }, [pipeline, gl]);
  useFrame((_, delta) => {
    if (pipeline) pipeline.composer.render(Math.min(delta, 0.05));
    else { gl.setRenderTarget(null); gl.autoClear = true; gl.render(scene, camera); }
    if (import.meta.env.DEV) {
      scene.userData["graphics"] = { quality, dpr: gl.getPixelRatio(), calls: gl.info.render.calls, triangles: gl.info.render.triangles, bloom: enabled };
    }
  }, 1);
  return null;
}