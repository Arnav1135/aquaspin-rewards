import { useRef, useState, useCallback, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text, useCursor, PerspectiveCamera } from '@react-three/drei';
import { RigidBody, CuboidCollider, CylinderCollider, InstancedRigidBodies, RapierRigidBody } from '@react-three/rapier';
import { AquaSpinEngine } from '../../engine/3d';
import { GameFrame } from './GameFrame';
import { audio } from '@/lib/audioEngine';
import { gsap } from 'gsap';

const TABLE_W = 10;
const TABLE_H = 18;
const PUCK_R = 0.5;
const PADDLE_R = 0.8;
const GOAL_W = 3.5;

// --- GLOBAL CACHED GEOMETRIES AND MATERIALS ---
const tablePlaneGeo = new THREE.PlaneGeometry(TABLE_W, TABLE_H);
const tableSurfaceMat = new THREE.MeshPhysicalMaterial({
  color: "#051224", metalness: 0.7, roughness: 0.1, emissive: "#020a14", 
  emissiveIntensity: 0.5, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 2.0
});

const centerLineGeo = new THREE.PlaneGeometry(TABLE_W, 0.05);
const centerLineMat = new THREE.MeshBasicMaterial({ color: "#00ffcc", transparent: true, opacity: 0.4 });

const centerRingGeo = new THREE.RingGeometry(1.5, 1.55, 64);

const wallHGeo = new THREE.BoxGeometry(0.5, 0.6, TABLE_H);
const wallHMat = new THREE.MeshStandardMaterial({ color: "#00aaff", emissive: "#004488", emissiveIntensity: 2, metalness: 0.8, roughness: 0.2 });

const wallWGeo = new THREE.BoxGeometry((TABLE_W - GOAL_W) / 2, 0.6, 0.5);
const wallWTopMat = new THREE.MeshStandardMaterial({ color: "#ff0055", emissive: "#880022", emissiveIntensity: 2, metalness: 0.8, roughness: 0.2 });
const wallWBotMat = new THREE.MeshStandardMaterial({ color: "#00ffcc", emissive: "#008866", emissiveIntensity: 2, metalness: 0.8, roughness: 0.2 });

const paddleBaseGeo = new THREE.CylinderGeometry(PADDLE_R, PADDLE_R * 1.1, 0.6, 64);
const paddleTopGeo = new THREE.SphereGeometry(PADDLE_R * 0.6, 32, 32);
const paddleTopMat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", metalness: 0.95, roughness: 0.05, clearcoat: 1.0, envMapIntensity: 3.0 });

const paddleBaseMatPlayer = new THREE.MeshPhysicalMaterial({ color: "#00ffcc", emissive: "#00ffcc", emissiveIntensity: 0.8, metalness: 0.9, roughness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.1, envMapIntensity: 2.5 });
const paddleBaseMatAI = new THREE.MeshPhysicalMaterial({ color: "#ff0055", emissive: "#ff0055", emissiveIntensity: 0.8, metalness: 0.9, roughness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.1, envMapIntensity: 2.5 });
const paddleMats: Record<string, THREE.MeshPhysicalMaterial> = {
  "#00ffcc": paddleBaseMatPlayer,
  "#ff0055": paddleBaseMatAI
};

const puckGeo = new THREE.CylinderGeometry(PUCK_R, PUCK_R, 0.2, 64);
const puckMat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 2.5, metalness: 0.8, roughness: 0.05, clearcoat: 1.0, transmission: 0.8, thickness: 0.5, ior: 1.5 });

const pointerPlaneGeo = new THREE.PlaneGeometry(TABLE_W, TABLE_H/2);
const tableBaseMat = new THREE.MeshStandardMaterial({ color: "#0a0a0f", metalness: 0.9, roughness: 0.1 });
// ----------------------------------------------

function AirHockeyTable() {
  return (
    <group position={[0, -0.2, 0]}>
      {/* Base */}
      <RoundedBox args={[TABLE_W + 1, 0.4, TABLE_H + 1]} radius={0.2} smoothness={4} position={[0, -0.2, 0]} material={tableBaseMat} />
      
      {/* Surface */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} geometry={tablePlaneGeo} material={tableSurfaceMat} />

      {/* Center Line and Circle */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} geometry={centerLineGeo} material={centerLineMat} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} geometry={centerRingGeo} material={centerLineMat} />

      {/* Physics Walls */}
      {/* Left */}
      <RigidBody type="fixed" restitution={0.8} friction={0}>
        <mesh position={[-TABLE_W / 2 - 0.25, 0.3, 0]} receiveShadow castShadow geometry={wallHGeo} material={wallHMat} />
      </RigidBody>
      {/* Right */}
      <RigidBody type="fixed" restitution={0.8} friction={0}>
        <mesh position={[TABLE_W / 2 + 0.25, 0.3, 0]} receiveShadow castShadow geometry={wallHGeo} material={wallHMat} />
      </RigidBody>
      {/* Top Left */}
      <RigidBody type="fixed" restitution={0.8} friction={0}>
        <mesh position={[-(TABLE_W + GOAL_W) / 4, 0.3, -TABLE_H / 2 - 0.25]} receiveShadow castShadow geometry={wallWGeo} material={wallWTopMat} />
      </RigidBody>
      {/* Top Right */}
      <RigidBody type="fixed" restitution={0.8} friction={0}>
        <mesh position={[(TABLE_W + GOAL_W) / 4, 0.3, -TABLE_H / 2 - 0.25]} receiveShadow castShadow geometry={wallWGeo} material={wallWTopMat} />
      </RigidBody>
      {/* Bottom Left */}
      <RigidBody type="fixed" restitution={0.8} friction={0}>
        <mesh position={[-(TABLE_W + GOAL_W) / 4, 0.3, TABLE_H / 2 + 0.25]} receiveShadow castShadow geometry={wallWGeo} material={wallWBotMat} />
      </RigidBody>
      {/* Bottom Right */}
      <RigidBody type="fixed" restitution={0.8} friction={0}>
        <mesh position={[(TABLE_W + GOAL_W) / 4, 0.3, TABLE_H / 2 + 0.25]} receiveShadow castShadow geometry={wallWGeo} material={wallWBotMat} />
      </RigidBody>

      {/* Neon Goal-Zone Floor Strips */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, -TABLE_H / 2 + 0.15]}>
        <planeGeometry args={[GOAL_W, 0.18]} />
        <meshStandardMaterial color="#ff0055" emissive="#ff0055" emissiveIntensity={2.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, TABLE_H / 2 - 0.15]}>
        <planeGeometry args={[GOAL_W, 0.18]} />
        <meshStandardMaterial color="#00ffcc" emissive="#00ffcc" emissiveIntensity={2.8} />
      </mesh>
    </group>
  );
}

function Paddle({ position, color, isPlayer, rigidBodyRef }: { position: [number, number, number], color: string, isPlayer: boolean, rigidBodyRef?: React.MutableRefObject<RapierRigidBody | null> }) {
  const mat = paddleMats[color] || paddleMats["#00ffcc"];
  return (
    <RigidBody 
      ref={rigidBodyRef} 
      type={isPlayer ? "kinematicPosition" : "kinematicPosition"} 
      position={position} 
      restitution={0.5} 
      friction={0}
      lockRotations
    >
      <group>
        <mesh position={[0, 0.3, 0]} castShadow geometry={paddleBaseGeo} material={mat} />
        <mesh position={[0, 0.65, 0]} castShadow geometry={paddleTopGeo} material={paddleTopMat} />
        <pointLight position={[0, 0.9, 0]} color={color} intensity={1.8} distance={4.5} decay={2} />
      </group>
    </RigidBody>
  );
}

function Puck({ onGoal }: { onGoal: (isPlayer: boolean) => void }) {
  const puckRef = useRef<RapierRigidBody>(null);

  useFrame(() => {
    if (!puckRef.current) return;
    const pos = puckRef.current.translation();
    
    // Check Goal
    if (Math.abs(pos.z) > TABLE_H / 2 + 0.2 && Math.abs(pos.x) < GOAL_W / 2) {
      onGoal(pos.z < 0); // If negative Z, player scored against AI
      
      // Reset puck
      puckRef.current.setTranslation({ x: 0, y: 0.2, z: 0 }, true);
      puckRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
      puckRef.current.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }

    // Keep puck on table
    if (pos.y > 0.5) {
      puckRef.current.setTranslation({ x: pos.x, y: 0.2, z: pos.z }, true);
      const vel = puckRef.current.linvel();
      puckRef.current.setLinvel({ x: vel.x, y: -2, z: vel.z }, true);
    }
  });

  return (
    <RigidBody 
      ref={puckRef} 
      position={[0, 0.2, 0]} 
      restitution={0.95} 
      friction={0.01} 
      linearDamping={0.2}
      mass={0.5}
      lockRotations
      userData={{ isPuck: true }}
      onCollisionEnter={() => {
        audio.playClick(900, 0.04, 'triangle');
      }}
    >
      <mesh name="airhockey-puck" castShadow receiveShadow position={[0, 0.1, 0]} geometry={puckGeo} material={puckMat}>
        <pointLight color="#ffffff" intensity={3} distance={5} decay={2} />
      </mesh>
    </RigidBody>
  );
}

import { useAIGameEngine } from '@/hooks/useAIGameEngine';

function AIPaddleController({ aiRef }: { aiRef: React.MutableRefObject<RapierRigidBody | null> }) {
  useFrame((state) => {
    if (aiRef.current) {
      const puckObj = state.scene.getObjectByName('airhockey-puck');
      const targetX = puckObj
        ? THREE.MathUtils.clamp(puckObj.position.x, -TABLE_W / 2 + PADDLE_R, TABLE_W / 2 - PADDLE_R)
        : Math.sin(state.clock.getElapsedTime() * 1.6) * 2.2;
      const currentPos = aiRef.current.translation();
      const newX = THREE.MathUtils.lerp(currentPos.x, targetX, 0.12);
      aiRef.current.setNextKinematicTranslation({ x: newX, y: 0, z: -TABLE_H / 3 });
    }
  });
  return null;
}

export function AirHockey3DGame({ onClose }: { onClose: () => void }) {
  useAIGameEngine('airhockey3d', 'Air Hockey 3D', 'arcade', '3d-threejs');

  const [score, setScore] = useState([0, 0]);
  const [cameraMode, setCameraMode] = useState<'default' | 'cinematic' | 'impact'>('default');
  const [key, setKey] = useState(0);

  const playerRef = useRef<RapierRigidBody>(null);
  const aiRef = useRef<RapierRigidBody>(null);
  
  const handleScore = useCallback((isPlayer: boolean) => {
    setScore(s => isPlayer ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]);
    setCameraMode('impact');
    if (isPlayer) {
      audio.playChime(1400, 0.6, 0.4);
    } else {
      audio.playNoiseBurst(0.2, 500);
    }
    setTimeout(() => setCameraMode('default'), 400);
  }, []);

  const handlePointerMove = (e: any) => {
    if (!playerRef.current) return;
    const x = THREE.MathUtils.clamp(e.point.x, -TABLE_W/2 + PADDLE_R, TABLE_W/2 - PADDLE_R);
    const z = THREE.MathUtils.clamp(e.point.z, 0, TABLE_H/2 - PADDLE_R);
    playerRef.current.setNextKinematicTranslation({ x, y: 0, z });
  };

  return (
    <GameFrame 
      title="3D Neon Air Hockey [v2.5 AAA]" 
      onClose={onClose} 
      score={`${score[0]} - ${score[1]}`} 
      onRestart={() => { setScore([0,0]); setKey(k => k + 1); }}
    >
      <AquaSpinEngine 
        key={key} 
        enablePhysics 
        quality="high" 
        cameraMode={cameraMode} 
        bloomIntensity={1.5} 
        environmentPreset="night"
        physicsGravity={[0, -30, 0]}
      >
        
        {/* Invisible plane to catch pointer events for player movement */}
        <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, 0.5, TABLE_H/4]} onPointerMove={handlePointerMove} visible={false} geometry={pointerPlaneGeo} />

        <AirHockeyTable />
        
        <Puck onGoal={handleScore} />
        
        <Paddle isPlayer={true} rigidBodyRef={playerRef} position={[0, 0, TABLE_H/3]} color="#00ffcc" />
        <Paddle isPlayer={false} rigidBodyRef={aiRef} position={[0, 0, -TABLE_H/3]} color="#ff0055" />
        <AIPaddleController aiRef={aiRef} />
        
        {/* Cinematic overhead camera for Air Hockey */}
        <PerspectiveCamera makeDefault position={[0, 15, 12]} fov={45} rotation={[-0.9, 0, 0]} />

      </AquaSpinEngine>
    </GameFrame>
  );
}
