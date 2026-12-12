import React, { useState, useEffect, useRef } from 'react';
import { ResponsiveCanvas as Canvas } from '@/components/ui/ResponsiveCanvas';;
import { Physics, RigidBody } from '@react-three/rapier';
import { Card as CardType, PokerEngine } from '@/lib/pokerEngine';
import { Button } from '@/components/ui/Button';
import { EnvironmentManager, QualityManager, VFXManager, PostFXManager } from '@/engine/aaa';
import { OrbitControls, Text } from '@react-three/drei';
import { audio } from '@/lib/audioEngine';

function CardMesh({ card, position, rotation }: { card: CardType, position: [number, number, number], rotation: [number, number, number] }) {
  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const symbol = card.suit === 'hearts' ? '♥' : card.suit === 'diamonds' ? '♦' : card.suit === 'clubs' ? '♣' : '♠';
  
  return (
    <RigidBody position={position} rotation={rotation} colliders="cuboid" type="dynamic" mass={0.1}>
      <group>
        {/* Card Body */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.5, 2.1, 0.02]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        
        {/* Card Front Details */}
        <group position={[0, 0, 0.015]}>
          <Text position={[-0.5, 0.7, 0]} fontSize={0.3} color={isRed ? '#ef4444' : '#111827'} anchorX="center" anchorY="middle">
            {card.rank}
          </Text>
          <Text position={[-0.5, 0.4, 0]} fontSize={0.2} color={isRed ? '#ef4444' : '#111827'} anchorX="center" anchorY="middle">
            {symbol}
          </Text>
          <Text position={[0, 0, 0]} fontSize={0.8} color={isRed ? '#ef4444' : '#111827'} anchorX="center" anchorY="middle">
            {symbol}
          </Text>
        </group>

        {/* Card Back Details */}
        <group position={[0, 0, -0.015]} rotation={[0, Math.PI, 0]}>
           <mesh>
             <planeGeometry args={[1.4, 2.0]} />
             <meshStandardMaterial color="#1e3a8a" roughness={0.8} />
           </mesh>
        </group>
      </group>
    </RigidBody>
  );
}

export function Poker3DGame({ onClose }: { onClose: () => void }) {
  const deckRef = useRef<CardType[]>([]);
  const [communityCards, setCommunityCards] = useState<CardType[]>([]);
  const [playerHand, setPlayerHand] = useState<CardType[]>([]);
  const [phase, setPhase] = useState<'PREFLOP' | 'FLOP' | 'TURN' | 'RIVER' | 'SHOWDOWN'>('PREFLOP');
  
  const startGame = () => {
    const newDeck = PokerEngine.shuffle(PokerEngine.createDeck());
    const card1 = newDeck.pop()!;
    const card2 = newDeck.pop()!;
    deckRef.current = newDeck;
    setPlayerHand([card1, card2]);
    audio.play('cards', 'shuffle');
    setCommunityCards([]);
    setPhase('PREFLOP');
  };

  const dealNext = () => {
    if (phase === 'PREFLOP') {
      const c1 = deckRef.current.pop()!;
      const c2 = deckRef.current.pop()!;
      const c3 = deckRef.current.pop()!;
      setCommunityCards([c1, c2, c3]);
      setPhase('FLOP');
      audio.play('cards', 'deal');
    } else if (phase === 'FLOP') {
      const c = deckRef.current.pop()!;
      setCommunityCards(prev => [...prev, c]);
      setPhase('TURN');
      audio.play('cards', 'deal');
    } else if (phase === 'TURN') {
      const c = deckRef.current.pop()!;
      setCommunityCards(prev => [...prev, c]);
      setPhase('RIVER');
      audio.play('cards', 'deal');
    } else if (phase === 'RIVER') {
      setPhase('SHOWDOWN');
      audio.play('cards', 'flip');
    }
  };

  useEffect(() => {
    startGame();
  }, []);

  const handResult = phase === 'SHOWDOWN' ? PokerEngine.evaluateHand([...playerHand, ...communityCards]) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-950/90 backdrop-blur-md">
      <div className="relative w-full max-w-6xl h-[90vh] flex flex-col gap-0 overflow-hidden shadow-2xl border border-navy-600 bg-navy-900 rounded-2xl">
        <div className="absolute top-4 left-4 z-50 flex items-center gap-2"><span className="text-lg font-black text-white tracking-widest uppercase">3D Texas Hold'em</span><span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">v2.5 AAA</span></div>
        <div className="absolute top-4 right-4 z-50">
          <Button variant="ghost" onClick={onClose} className="text-slate-400 hover:text-white bg-black/20">Close</Button>
        </div>

        <div className="absolute inset-0 z-0">
          <Canvas camera={{ position: [0, 8, 8], fov: 45 }}>
            <QualityManager>
              <EnvironmentManager initialTheme="CASINO">
                <VFXManager>
                  <PostFXManager />
                  <Physics>
                    {/* Poker Table */}
                    <pointLight position={[0, 5.5, 0]} intensity={2.8} color="#fef08a" distance={18} decay={2} />
                    <RigidBody type="fixed" colliders="hull" friction={1}>
                      <mesh position={[0, -0.5, 0]} receiveShadow>
                        <cylinderGeometry args={[5, 5, 1, 64]} />
                        <meshStandardMaterial color="#064e3b" roughness={0.85} />
                      </mesh>
                      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                        <ringGeometry args={[4.5, 5.2, 64]} />
                        <meshPhysicalMaterial color="#451a03" roughness={0.18} metalness={0.15} clearcoat={0.95} clearcoatRoughness={0.08} />
                      </mesh>
                      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                        <ringGeometry args={[4.45, 4.52, 64]} />
                        <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.15} emissive="#78350f" emissiveIntensity={0.3} />
                      </mesh>
                    </RigidBody>

                    {/* Render Community Cards */}
                    {communityCards.map((c, i) => (
                      <CardMesh 
                        key={c.rank+c.suit} 
                        card={c} 
                        position={[-3 + i * 1.6, 2 + i * 0.5, -1]} 
                        rotation={[-Math.PI / 2, 0, 0]} 
                      />
                    ))}

                    {/* Render Player Hand */}
                    {playerHand.map((c, i) => (
                      <CardMesh 
                        key={c.rank+c.suit} 
                        card={c} 
                        position={[-1 + i * 2, 3, 3]} 
                        rotation={[-Math.PI / 2.5, 0, 0]} 
                      />
                    ))}

                  </Physics>
                </VFXManager>
              </EnvironmentManager>
            </QualityManager>
            <OrbitControls enablePan={false} enableZoom={true} minPolarAngle={0} maxPolarAngle={Math.PI / 2.5} />
          </Canvas>
        </div>

        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-4">
          {handResult && (
            <div className="bg-emerald-500/20 border border-emerald-500 text-emerald-300 font-bold px-8 py-3 rounded-xl backdrop-blur-md text-2xl shadow-[0_0_20px_rgba(16,185,129,0.3)]">
              {handResult.name}
            </div>
          )}
          
          <div className="flex gap-4">
            {phase !== 'SHOWDOWN' && (
              <Button variant="neon" size="lg" className="px-12 font-bold" onClick={dealNext}>
                {phase === 'PREFLOP' ? 'DEAL FLOP' : phase === 'FLOP' ? 'DEAL TURN' : 'DEAL RIVER'}
              </Button>
            )}
            {phase === 'SHOWDOWN' && (
              <Button variant="ghost" size="lg" className="bg-white/10 text-white px-12" onClick={startGame}>
                PLAY AGAIN
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
