// AO, bloom, AgX tone mapping, grade, vignette, SMAA (prototype, ported).
import * as THREE from 'three'
import { EffectComposer, RenderPass, EffectPass, SMAAEffect, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, HueSaturationEffect, BrightnessContrastEffect } from 'postprocessing'
import { N8AOPostPass } from 'n8ao'
import type { Tier } from './QualityTier'

export function buildPostFX(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, tier: Tier, w: number, h: number) {
  const composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType })
  composer.addPass(new RenderPass(scene, camera))
  let ao: InstanceType<typeof N8AOPostPass> | null = null
  if (tier.ao !== 'off') {
    ao = new N8AOPostPass(scene, camera, w, h)
    Object.assign(ao.configuration, { aoRadius: 2.0, distanceFalloff: 1.0, intensity: 2.2, halfRes: tier.ao === 'half', gammaCorrection: false, aoSamples: tier.ao === 'half' ? 8 : 16, denoiseSamples: 4 })
    composer.addPass(ao)
  }
  const fx: ConstructorParameters<typeof EffectPass>[1][] = [new SMAAEffect()]
  if (tier.bloom) fx.push(new BloomEffect({ intensity: 0.35, luminanceThreshold: 0.92, luminanceSmoothing: 0.2, mipmapBlur: true }))
  fx.push(new ToneMappingEffect({ mode: ToneMappingMode.AGX }), new HueSaturationEffect({ saturation: 0.32 }), new BrightnessContrastEffect({ brightness: 0.02, contrast: 0.12 }), new VignetteEffect({ offset: 0.32, darkness: 0.42 }))
  composer.addPass(new EffectPass(camera, ...fx))
  // gotcha (014): EffectComposer.setSize defaults updateStyle to true and writes an inline CSS size on the canvas
  composer.setSize(w, h, false)
  return { composer, ao }
}
