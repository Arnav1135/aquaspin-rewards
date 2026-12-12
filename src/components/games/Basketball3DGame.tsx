import { useAIGameEngine } from '@/hooks/useAIGameEngine';
import { useState, useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Text, RoundedBox } from '@react-three/drei';
import { RigidBody, RapierRigidBody, CuboidCollider, CylinderCollider, useRevoluteJoint } from '@react-three/rapier';
import { AquaSpinEngine } from '../../engine/3d';
import { GameFrame } from './GameFrame';
import { audio } from '@/lib/audioEngine';
import { gsap } from 'gsap';


const GEO_BACKBOARD = new THREE.BoxGeometry(4, 3, 0.2);
const MAT_BACKBOARD = new THREE.MeshStandardMaterial({ color: "#ffffff", metalness: 0.8, roughness: 0.1, transparent: true, opacity: 0.85 });

const GEO_BACKBOARD_BORDER = new THREE.BoxGeometry(4.2, 3.2, 0.1);
const MAT_BACKBOARD_BORDER = new THREE.MeshStandardMaterial({ color: "#222222", metalness: 0.9, roughness: 0.2 });

const GEO_RIM_BASE = new THREE.BoxGeometry(0.3, 0.2, 0.6);
const MAT_RIM_BASE = new THREE.MeshStandardMaterial({ color: "#ff4400", metalness: 0.6, roughness: 0.2 });

const GEO_RIM = new THREE.TorusGeometry(0.7, 0.05, 16, 32);
const MAT_RIM = new THREE.MeshStandardMaterial({ color: "#ff4400", metalness: 0.5, roughness: 0.2 });

const GEO_BALL = new THREE.SphereGeometry(0.4, 32, 32);
const MAT_BALL = new THREE.MeshStandardMaterial({ color: "#cc5500", metalness: 0.1, roughness: 0.8 });

const GEO_FLOOR = new THREE.PlaneGeometry(20, 20);
const MAT_FLOOR = new THREE.MeshStandardMaterial({ color: "#aa6633", metalness: 0.1, roughness: 0.4 });


function Hoop({ isScored }: { isScored: boolean }) {
  const netRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (!netRef.current) return;
    if (isScored) {
      // Swish ripple effect
      netRef.current.scale.x = 1.0 + Math.sin(Date.now() * 0.02) * 0.25;
      netRef.current.scale.z = 1.0 + Math.cos(Date.now() * 0.02) * 0.25;
      netRef.current.scale.y = 1.0 - Math.abs(Math.sin(Date.now() * 0.02)) * 0.2;
    } else {
      // Smoothly return to rest position
      netRef.current.scale.lerp(new THREE.Vector3(1, 1, 1), delta * 8);
    }
  });

  return (
    <group position={[0, 3.5, -4.5]}>
      {/* Backboard */}
      <RigidBody type="fixed" restitution={0.6} friction={0.5}>
        <mesh position={[0, 1, -0.3]} castShadow receiveShadow>
          <boxGeometry args={[4, 3, 0.2]} />
          <meshStandardMaterial color="#ffffff" metalness={0.8} roughness={0.1} transparent opacity={0.85} />
        </mesh>
        {/* Backboard border */}
        <mesh position={[0, 1, -0.2]}>
          <boxGeometry args={[4.2, 3.2, 0.1]} />
          <meshStandardMaterial color="#222222" metalness={0.9} roughness={0.2} />
        </mesh>
      </RigidBody>

      {/* Rim Base */}
      <RigidBody type="fixed" restitution={0.1} friction={0.5}>
        <mesh position={[0, 0, 0]} castShadow>
          <boxGeometry args={[0.3, 0.2, 0.6]} />
          <meshStandardMaterial color="#ff4400" metalness={0.6} roughness={0.2} />
        </mesh>
      </RigidBody>

      {/* Rim */}
      <RigidBody type="fixed" restitution={0.4} colliders="trimesh">
        <mesh position={[0, 0, 0.7]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.7, 0.05, 16, 32]} />
          <meshStandardMaterial color="#ff4400" metalness={0.5} roughness={0.2} />
        </mesh>
      </RigidBody>

      {/* AAA Swish Net */}
      <mesh ref={netRef} position={[0, -0.5, 0.7]} castShadow>
        <cylinderGeometry args={[0.65, 0.45, 1.0, 16, 4, true]} />
        <meshStandardMaterial 
          color="#ffffff" 
          wireframe={true} 
          roughness={0.7} 
          metalness={0.1} 
          side={THREE.DoubleSide} 
        />
      </mesh>
    </group>
  );
}

function Basketball({ shooting, power, onResult, isScored }: { shooting: boolean, power: number, onResult: (res: boolean) => void, isScored: boolean }) {
  const ballRef = useRef<RapierRigidBody>(null);
  const startPos = new THREE.Vector3(0, 1, 3);
  
  // Track if we scored
  const scoreRef = useRef(false);
  const doneRef = useRef(false);

  useFrame(() => {
    if (!ballRef.current) return;
    
    const pos = ballRef.current.translation();
    
    // Check if it goes through hoop (roughly y < 3.5 and inside rim x,z)
    if (!scoreRef.current && pos.y < 3.4 && pos.y > 2.5 && pos.z < -3.5 && pos.z > -4.5 && Math.abs(pos.x) < 0.6) {
      scoreRef.current = true;
      if (!doneRef.current) {
        doneRef.current = true;
        onResult(true);
      }
    }
    
    // Check if missed and hit ground
    if (pos.y < 0.2 && !doneRef.current && shooting) {
      doneRef.current = true;
      onResult(scoreRef.current);
    }
  });

  // When shooting state changes from false to true, apply impulse
  useEffect(() => {
    if (shooting && ballRef.current) {
      // power is 0 to 1, map to impulse
      const impulseY = 8 + (power * 6);
      const impulseZ = -8 - (power * 4);
      ballRef.current.applyImpulse({ x: 0, y: impulseY, z: impulseZ }, true);
      ballRef.current.applyTorqueImpulse({ x: -2, y: 0, z: 0 }, true); // Backspin
    }
  }, [shooting, power]);

  return (
    <RigidBody 
      ref={ballRef} 
      position={startPos} 
      colliders="ball" 
      restitution={0.8} 
      friction={0.8} 
      mass={0.6}
      type={shooting ? "dynamic" : "kinematicPosition"}
    >
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[0.4, 32, 32]} />
        <meshPhysicalMaterial color="#d95b16" metalness={0.08} roughness={0.55} clearcoat={0.35} clearcoatRoughness={0.3} />
      </mesh>
    </RigidBody>
  );
}

export function Basketball3DGame({ onClose }: { onClose: () => void }) {
  useAIGameEngine('basketball3d', '3D Basketball', 'arcade', '3d-threejs');
  const [power, setPower] = useState(0.5);
  const [shooting, setShooting] = useState(false);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState<'score' | 'miss' | null>(null);
  const [shotKey, setShotKey] = useState(0);
  const [cameraMode, setCameraMode] = useState<'default' | 'cinematic' | 'impact'>('default');

  const takeShot = () => {
    if (shooting) return;
    setResult(null);
    setShooting(true);
    audio.playClick(320, 0.15, 'sine');
  };

  const handleResult = useCallback((scored: boolean) => {
    if (scored) {
      setScore(s => s + 1);
      setCameraMode('impact');
      audio.playChime(1500, 0.6, 0.4);
      setTimeout(() => setCameraMode('default'), 500);
    } else {
      audio.playNoiseBurst(0.18, 400);
    }
    setResult(scored ? 'score' : 'miss');
    
    // Auto reset after 2 seconds
    setTimeout(() => {
      setShooting(false);
      setResult(null);
      setShotKey(k => k + 1);
    }, 2000);
  }, []);

  return (
    <GameFrame 
      title="3D Basketball Arcade" 
      onClose={onClose} 
      score={score} 
      onRestart={() => { setScore(0); setShooting(false); setResult(null); setShotKey(k => k + 1); }}
    >
      <AquaSpinEngine 
        enablePhysics 
        quality="high" 
        bloomIntensity={1.2} 
        cameraMode={cameraMode}
        environmentPreset="studio"
      >
        
        {/* Polished Hardwood Court Floor + Markings */}
        <RigidBody type="fixed" friction={1} restitution={0.5}>
          <mesh rotation={[-Math.PI/2, 0, 0]} receiveShadow position={[0, 0, 0]}>
            <planeGeometry args={[20, 20]} />
            <meshPhysicalMaterial color="#9c5c2e" metalness={0.05} roughness={0.22} clearcoat={0.9} clearcoatRoughness={0.12} />
          </mesh>
        </RigidBody>
        {/* Key & 3-Point Arc Markings */}
        <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, 0.01, -4.5]}>
          <ringGeometry args={[5.4, 5.52, 64, 1, 0, Math.PI]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.65} />
        </mesh>
        <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, 0.01, -2.5]}>
          <planeGeometry args={[3.6, 0.08]} />
          <meshBasicMaterial color="#fef08a" transparent opacity={0.6} />
        </mesh>
        {/* LED Backboard Rim Accent */}
        <pointLight position={[0, 4.5, -3.5]} intensity={1.8} color="#ff8800" distance={10} />

        <Hoop isScored={result === 'score'} />
        
        <Basketball 
          key={`ball-${shotKey}`}
          shooting={shooting} 
          power={power} 
          onResult={handleResult} 
          isScored={result === 'score'} 
        />
        
      </AquaSpinEngine>
      
      {/* HUD */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-[min(92%,460px)] rounded-2xl border border-white/15 bg-black/35 p-4 backdrop-blur-xl">
        <div className="mb-2 flex justify-between items-center text-xs font-bold text-white/80">
          <div className="flex items-center gap-2">
            <span>SHOT POWER</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-orange-500/20 text-orange-400 border border-orange-500/30">v2.5 AAA</span>
          </div>
          <span>{Math.round(power * 100)}%</span>
        </div>
        <input 
          type="range" 
          min="0" max="1" step="0.01" 
          value={power} 
          onChange={e => setPower(Number(e.target.value))} 
          disabled={shooting}
          className="w-full accent-orange-500" 
        />
        <button 
          onClick={takeShot} 
          disabled={shooting} 
          className="mt-3 w-full rounded-xl bg-gradient-to-r from-orange-500 to-amber-600 px-5 py-3 font-black text-white shadow-lg transition-transform hover:scale-[1.02] disabled:opacity-50"
        >
          {shooting ? 'IN AIR...' : 'SHOOT'}
        </button>
        {result && (
          <div className="mt-3 text-center text-lg font-black text-white/90">
            {result === 'score' ? '🏀 SWISH!' : '❌ MISS'}
          </div>
        )}
      </div>
    </GameFrame>
  );
}
