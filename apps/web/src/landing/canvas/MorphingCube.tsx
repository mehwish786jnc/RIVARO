import { useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { cubeVertex, cubeFragment } from './shaders';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

const CUBE_SIZE = 1.8;
const PER_AXIS = 6; // 6³ = 216 voxels

interface Voxel {
  base: THREE.Vector3;
  dir: THREE.Vector3;
  rot: THREE.Vector3;
  rand: number;
}

/**
 * The knowledge artifact: a glowing Fresnel cube (Stage 1) that fractures into
 * tumbling voxel blocks which scatter and recede (Stage 2 → 3).
 *
 * Tuning:
 *  - voxel dissolve timing: the `t`/`recede` remaps in useFrame below.
 *  - scatter distance: the `spread` multipliers.
 *  - cube fade: `smoothstep(0.3, 0.46, p)`.
 */
export function MorphingCube({ progress }: { progress: MutableRefObject<number> }) {
  const groupRef = useRef<THREE.Group>(null);
  const edgeMat = useRef<THREE.LineBasicMaterial>(null);
  const inst = useRef<THREE.InstancedMesh>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uColorCore: { value: new THREE.Color('#0a3a7a') },
      uColorRim: { value: new THREE.Color('#9ed0ff') },
    }),
    [],
  );

  const edgesGeometry = useMemo(
    () => new THREE.EdgesGeometry(new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE)),
    [],
  );

  const voxels = useMemo<Voxel[]>(() => {
    const arr: Voxel[] = [];
    const step = 1 / PER_AXIS;
    for (let x = 0; x < PER_AXIS; x += 1) {
      for (let y = 0; y < PER_AXIS; y += 1) {
        for (let z = 0; z < PER_AXIS; z += 1) {
          const base = new THREE.Vector3(
            (x + 0.5) * step - 0.5,
            (y + 0.5) * step - 0.5,
            (z + 0.5) * step - 0.5,
          );
          const dir = base
            .clone()
            .normalize()
            .add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 0.6,
                (Math.random() - 0.5) * 0.6,
                (Math.random() - 0.5) * 0.6,
              ),
            )
            .normalize();
          arr.push({
            base,
            dir,
            rot: new THREE.Vector3(Math.random(), Math.random(), Math.random()),
            rand: Math.random(),
          });
        }
      }
    }
    return arr;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((_, dt) => {
    const p = progress.current;

    uniforms.uTime.value += dt;
    uniforms.uOpacity.value = 1 - smoothstep(0.3, 0.46, p);

    if (groupRef.current) {
      groupRef.current.rotation.y += dt * 0.2;
      groupRef.current.rotation.x = p * 0.9;
      groupRef.current.rotation.z = p * 0.4;
    }
    if (edgeMat.current) {
      edgeMat.current.opacity = (1 - smoothstep(0.28, 0.44, p)) * 0.6;
    }

    // Voxel dissolve: appears ~0.33, fully scattered by ~0.72, recedes after.
    const t = clamp((p - 0.33) / (0.72 - 0.33), 0, 1);
    const recede = clamp((p - 0.72) / 0.2, 0, 1);
    const spread = t * 2.6 + recede * 4.2;

    if (inst.current) {
      inst.current.visible = t > 0.001;
      const voxScale = (CUBE_SIZE / PER_AXIS) * 0.9;
      for (let i = 0; i < voxels.length; i += 1) {
        const v = voxels[i]!;
        const pos = v.base
          .clone()
          .multiplyScalar(CUBE_SIZE)
          .add(v.dir.clone().multiplyScalar(spread));
        dummy.position.copy(pos);
        const r = t * 6 * v.rand;
        dummy.rotation.set(v.rot.x * r, v.rot.y * r, v.rot.z * r);
        dummy.scale.setScalar(Math.max(0.001, voxScale * (1 - recede * 0.85)));
        dummy.updateMatrix();
        inst.current.setMatrixAt(i, dummy.matrix);
      }
      inst.current.instanceMatrix.needsUpdate = true;
      const im = inst.current.material as THREE.MeshStandardMaterial;
      im.opacity = 0.9 * t * (1 - recede);
    }
  });

  return (
    <group>
      <group ref={groupRef}>
        <mesh>
          <boxGeometry args={[CUBE_SIZE, CUBE_SIZE, CUBE_SIZE]} />
          <shaderMaterial
            vertexShader={cubeVertex}
            fragmentShader={cubeFragment}
            uniforms={uniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <lineSegments geometry={edgesGeometry}>
          <lineBasicMaterial ref={edgeMat} color="#56a8ff" transparent opacity={0.6} />
        </lineSegments>
      </group>

      <instancedMesh
        ref={inst}
        args={[
          undefined as unknown as THREE.BufferGeometry,
          undefined as unknown as THREE.Material,
          voxels.length,
        ]}
        visible={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#1b4b8a"
          emissive="#2c7dff"
          emissiveIntensity={0.5}
          metalness={0.2}
          roughness={0.5}
          transparent
          opacity={0}
        />
      </instancedMesh>
    </group>
  );
}
