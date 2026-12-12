import React from 'react';
import { EffectComposer, Bloom, Vignette, SMAA } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useQuality } from './QualityManager';

export const PostFXManager: React.FC = () => {
  const { tier, settings } = useQuality();

  if (!settings.postProcessing) return null;

  // Adaptive bloom settings to prevent over-blooming particles while making HDR highlights pop
  const bloomIntensity = tier === 'ULTRA' ? 1.1 : (tier === 'HIGH' ? 0.85 : 0.55);
  const bloomThreshold = tier === 'ULTRA' ? 0.9 : (tier === 'HIGH' ? 0.82 : 0.85);

  return (
    <EffectComposer multisampling={0}>
      {settings.antialiasing ? <SMAA /> : <></>}
      
      <Vignette eskil={false} offset={0.12} darkness={0.68} blendFunction={BlendFunction.NORMAL} />
      
      <Bloom 
        luminanceThreshold={bloomThreshold} 
        luminanceSmoothing={0.9} 
        intensity={bloomIntensity} 
        mipmapBlur={true}
      />
    </EffectComposer>
  );
};
