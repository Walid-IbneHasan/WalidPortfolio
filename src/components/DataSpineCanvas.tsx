"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";

const CHAPTERS = 10;
const LENGTH = 128;

function seededUnit(index: number, salt: number) {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function Frame({ z, emphasized }: { z: number; emphasized: boolean }) {
  const color = emphasized ? "#6fe7e1" : "#28363a";
  const opacity = emphasized ? 0.7 : 0.23;
  return (
    <group position={[0, 0, z]}>
      <mesh position={[-5.7, 1.1, 0]}>
        <boxGeometry args={[0.045, 7.2, 0.045]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} />
      </mesh>
      <mesh position={[5.7, 1.1, 0]}>
        <boxGeometry args={[0.045, 7.2, 0.045]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} />
      </mesh>
      <mesh position={[0, 4.7, 0]}>
        <boxGeometry args={[11.45, 0.045, 0.045]} />
        <meshBasicMaterial color={color} transparent opacity={opacity} />
      </mesh>
      <mesh position={[0, -2.5, 0]}>
        <boxGeometry args={[11.45, 0.035, 0.035]} />
        <meshBasicMaterial color={color} transparent opacity={opacity * 0.7} />
      </mesh>
    </group>
  );
}

function ParticleField() {
  const points = useMemo(() => {
    const values = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i += 1) {
      values[i * 3] = (seededUnit(i, 1) - 0.5) * 15;
      values[i * 3 + 1] = seededUnit(i, 2) * 9 - 3;
      values[i * 3 + 2] = -seededUnit(i, 3) * LENGTH;
    }
    return values;
  }, []);

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#6fe7e1" size={0.018} transparent opacity={0.42} sizeAttenuation />
    </points>
  );
}

function Spine({ progress, active }: { progress: number; active: number }) {
  const group = useRef<THREE.Group>(null);
  const frames = useMemo(() => Array.from({ length: 42 }, (_, i) => -i * 3.1), []);
  const traces = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const x = -4.6 + i * 1.5;
        return Array.from({ length: 22 }, (_, p) => {
          const z = -p * 6;
          return new THREE.Vector3(x + Math.sin(p * 0.7 + i) * 0.24, -1.95 + (i % 3) * 0.08, z);
        });
      }),
    [],
  );

  useFrame(({ camera, clock }) => {
    const targetZ = 7.5 - progress * 115;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.055);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, Math.sin(progress * Math.PI * 5) * 0.34, 0.04);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.8 + Math.sin(progress * Math.PI * 3) * 0.12, 0.04);
    camera.lookAt(camera.position.x * 0.15, 0.72, camera.position.z - 12);
    if (group.current) group.current.position.x = Math.sin(clock.elapsedTime * 0.12) * 0.035;
  });

  return (
    <group ref={group}>
      {frames.map((z, index) => (
        <Frame key={z} z={z} emphasized={index % 5 === active % 5} />
      ))}

      {traces.map((points, index) => (
        <Line
          key={index}
          points={points}
          color={index % 3 === 0 ? "#e7a65d" : "#66d8d6"}
          lineWidth={index % 3 === 0 ? 0.7 : 0.45}
          transparent
          opacity={index % 3 === 0 ? 0.42 : 0.28}
        />
      ))}

      {Array.from({ length: CHAPTERS }, (_, index) => {
        const z = -5 - index * 12.3;
        const side = index % 2 === 0 ? -1 : 1;
        const activePortal = index === active;
        return (
          <group key={z} position={[side * 5.35, 0.85, z]} rotation={[0, side * -0.08, 0]}>
            <mesh>
              <planeGeometry args={[0.08, activePortal ? 5.8 : 4.4]} />
              <meshBasicMaterial
                color={activePortal ? "#e7a65d" : "#4a7779"}
                transparent
                opacity={activePortal ? 0.85 : 0.22}
              />
            </mesh>
            <mesh position={[side * -0.06, 0, -0.02]}>
              <planeGeometry args={[0.7, activePortal ? 5.8 : 4.4]} />
              <meshBasicMaterial
                color={activePortal ? "#e7a65d" : "#66d8d6"}
                transparent
                opacity={activePortal ? 0.055 : 0.016}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          </group>
        );
      })}

      <mesh position={[0, -2.62, -LENGTH / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[15, LENGTH]} />
        <meshStandardMaterial color="#06090a" roughness={0.2} metalness={0.65} />
      </mesh>
      <mesh position={[0, 4.78, -LENGTH / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[15, LENGTH]} />
        <meshBasicMaterial color="#080b0d" transparent opacity={0.9} />
      </mesh>
      <ParticleField />
    </group>
  );
}

export function DataSpineCanvas({ progress, active }: { progress: number; active: number }) {
  return (
    <div className="spine-canvas" aria-hidden="true">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.8, 7.5], fov: 55, near: 0.1, far: 190 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <fog attach="fog" args={["#050708", 11, 38]} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[3, 5, 5]} intensity={0.35} color="#9cf8f3" />
        <Spine progress={progress} active={active} />
      </Canvas>
    </div>
  );
}
