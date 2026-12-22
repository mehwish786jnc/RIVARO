import { useMemo, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ribbonVertex, ribbonFragment } from './shaders';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Luminous particle ribbon sweeping diagonally across the frame into a
 * high-confidence core beam (Stage 2 → 3). Points are static along a
 * Catmull-Rom spline; a travelling glow band (shader) gives the sense of flow.
 *
 * Tuning:
 *  - ribbon curve control points: `CONTROL_POINTS` below.
 *  - reveal timing: the `uReveal` remap in useFrame.
 *  - density / size: `COUNT` and `uSize`.
 */
const CONTROL_POINTS = [
  new THREE.Vector3(-6.5, -1.6, -3),
  new THREE.Vector3(-2.2, 0.5, -1),
  new THREE.Vector3(1.2, -0.6, 1.2),
  new THREE.Vector3(3.8, 1.2, 0.2),
  new THREE.Vector3(6.8, 0.1, -2),
];
const COUNT = 900;

export function ParticleRibbon({ progress }: { progress: MutableRefObject<number> }) {
  const { positions, along, rand } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(CONTROL_POINTS);
    const pos = new Float32Array(COUNT * 3);
    const al = new Float32Array(COUNT);
    const rnd = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i += 1) {
      const t = i / (COUNT - 1);
      const p = curve.getPoint(t);
      // scatter around the curve to give the ribbon volume
      pos[i * 3] = p.x + (Math.random() - 0.5) * 0.4;
      pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * 0.4;
      pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.4;
      al[i] = t;
      rnd[i] = Math.random();
    }
    return { positions: pos, along: al, rand: rnd };
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uSize: { value: 2.0 },
      uColor: { value: new THREE.Color('#2c7dff') },
      uColorHot: { value: new THREE.Color('#9ed0ff') },
    }),
    [],
  );

  useFrame((_, dt) => {
    uniforms.uTime.value += dt;
    uniforms.uReveal.value = clamp((progress.current - 0.4) / 0.5, 0, 1.1);
  });

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aAlong" args={[along, 1]} />
        <bufferAttribute attach="attributes-aRand" args={[rand, 1]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={ribbonVertex}
        fragmentShader={ribbonFragment}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
