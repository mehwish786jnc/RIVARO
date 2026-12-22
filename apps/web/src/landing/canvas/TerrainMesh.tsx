import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { terrainVertex, terrainFragment } from './shaders';

/**
 * Dark displaced topology plane framing the scene — layered sine ridges with a
 * blue height rim. Tune the ridge math in `shaders.ts` (terrainVertex.ridge).
 */
export function TerrainMesh() {
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#071120') },
      uGlow: { value: new THREE.Color('#2c7dff') },
    }),
    [],
  );

  useFrame((_, dt) => {
    uniforms.uTime.value += dt;
  });

  return (
    <mesh rotation={[-Math.PI / 2.15, 0, 0]} position={[0, -2.4, -2]}>
      <planeGeometry args={[30, 30, 160, 160]} />
      <shaderMaterial
        vertexShader={terrainVertex}
        fragmentShader={terrainFragment}
        uniforms={uniforms}
        transparent
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
