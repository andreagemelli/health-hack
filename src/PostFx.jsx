// Cinematic finish for the world canvas: HDR bloom on lamps, portals and the sun, then a soft vignette.
// Uses three's bundled passes, no extra dependency.
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const VignetteShader = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float d = distance(vUv, vec2(0.5));
      gl_FragColor = vec4(c.rgb * mix(1.0, 0.62, smoothstep(0.38, 0.85, d)), c.a);
    }`,
};

export function PostFx() {
  const { gl, scene, camera, size } = useThree();
  const [composer, bloom] = useMemo(() => {
    // Half-float keeps values above 1 so only genuinely bright things bloom; 4 samples keeps MSAA edges.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    const b = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.55, 0.9);
    c.addPass(b);
    c.addPass(new ShaderPass(VignetteShader));
    c.addPass(new OutputPass());
    return [c, b];
  }, [gl, scene, camera]);
  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
  }, [composer, gl, size]);
  useEffect(() => () => composer.dispose(), [composer]);
  const perf = useRef({ t: 0, n: 0, warm: false });
  // Priority 1 takes over the frame: react-three-fiber skips its own render.
  useFrame((_, dt) => {
    const p = perf.current;
    if (dt > 0.25) { p.t = 0; p.n = 0; } // tab was hidden or a load hitch: not a fair sample
    else { p.t += dt; p.n += 1; }
    if (p.t >= 3) {
      // First window is asset loading. After that, a machine that cannot hold 30 fps loses bloom for good.
      if (p.warm && p.n / p.t < 30) bloom.enabled = false;
      p.warm = true; p.t = 0; p.n = 0;
    }
    composer.render();
  }, 1);
  return null;
}
