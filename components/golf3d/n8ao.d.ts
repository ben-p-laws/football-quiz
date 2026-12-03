// n8ao 2.1.0 ships no types. Only what PostFX.ts uses.
declare module 'n8ao' {
  import type { Pass } from 'postprocessing'
  import type { Scene, Camera } from 'three'
  export class N8AOPostPass extends Pass {
    constructor(scene: Scene, camera: Camera, width?: number, height?: number)
    configuration: Record<string, unknown>
  }
}
