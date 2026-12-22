import { useEffect, useRef, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { TerrainMesh } from './TerrainMesh';
import { MorphingCube } from './MorphingCube';
import { ParticleRibbon } from './ParticleRibbon';

interface Pointer {
  x: number;
  y: number;
}

/**
 * Camera rig: pushes forward through the stages and applies damped pointer
 * parallax (disabled on touch). Tune camera travel via `targetZ`.
 */
function Rig({
  progress,
  pointer,
}: {
  progress: MutableRefObject<number>;
  pointer: MutableRefObject<Pointer>;
}) {
  const { camera } = useThree();
  useFrame(() => {
    const p = progress.current;
    const targetZ = 6.2 - p * 3.0;
    camera.position.z += (targetZ - camera.position.z) * 0.06;
    camera.position.x += (pointer.current.x * 0.8 - camera.position.x) * 0.05;
    camera.position.y += (-pointer.current.y * 0.5 + p * 0.4 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);
  });
  return null;
}

/**
 * Fixed, full-viewport WebGL scene. dpr capped at [1, 2]; bloom gives the soft
 * glow around the core. Tune bloom with `intensity` / `luminanceThreshold`.
 */
export function SceneCanvas({ progress }: { progress: MutableRefObject<number> }) {
  const pointer = useRef<Pointer>({ x: 0, y: 0 });

  useEffect(() => {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <div className="fixed inset-0 z-0">
      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: [0, 0, 6.2], fov: 50 }}
      >
        <color attach="background" args={['#04070f']} />
        <fog attach="fog" args={['#04070f', 6, 22]} />
        <ambientLight intensity={0.3} />
        <directionalLight position={[4, 6, 5]} intensity={0.85} color="#9ed0ff" />
        <pointLight position={[0, 0, 3]} intensity={1.2} color="#2c7dff" distance={14} />

        <TerrainMesh />
        <MorphingCube progress={progress} />
        <ParticleRibbon progress={progress} />
        <Rig progress={progress} pointer={pointer} />

        <EffectComposer>
          <Bloom
            intensity={0.35}
            luminanceThreshold={0.6}
            luminanceSmoothing={0.2}
            mipmapBlur
          />
          <Vignette offset={0.3} darkness={1.0} eskil={false} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
