// Terrain: one PBR material, surfaces resolved per pixel from the same hole maths (prototype, ported).
import * as THREE from 'three'
import type { Course } from './course'
import type { Tier } from './QualityTier'

export function loadTex(url: string, srgb: boolean, aniso: number) {
  return new THREE.TextureLoader().loadAsync(url).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t })
}

export async function buildTerrain(c: Course, tier: Tier) {
  const [tCol, tNor, tRou, sCol, sNor] = await Promise.all([
    loadTex('/golf3d/turf/color.jpg', true, tier.aniso), loadTex('/golf3d/turf/normal.jpg', false, tier.aniso), loadTex('/golf3d/turf/rough.jpg', false, tier.aniso),
    loadTex('/golf3d/sand/Diffuse.jpg', true, tier.aniso), loadTex('/golf3d/sand/nor_gl.jpg', false, tier.aniso)])
  const W = 520, L = c.D + 420, segX = Math.round(300 * tier.seg), segZ = Math.round(segX * L / W)
  const geo = new THREE.PlaneGeometry(W, L, segX, segZ); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -L / 2 + 120)
  const tp = geo.attributes.position, uv = geo.attributes.uv
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), z = tp.getZ(i); tp.setY(i, c.heightAt(x, z)); uv.setXY(i, x / 2.2, z / 2.2) }
  geo.computeVertexNormals()
  const mat = new THREE.MeshStandardMaterial({ map: tCol, normalMap: tNor, roughnessMap: tRou, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9) })
  const far = new THREE.Vector4(1e4, 1e4, 1, 1)
  const bk = (i: number) => c.bunkers[i] ? new THREE.Vector4(c.bunkers[i].x, c.bunkers[i].z, c.bunkers[i].rx, c.bunkers[i].rz) : far
  const U = {
    uBend: { value: c.BEND }, uD: { value: c.D }, uGreen: { value: new THREE.Vector3(c.G.x, c.G.z, c.G.r) }, uSand: { value: sCol }, uSandN: { value: sNor },
    uB0: { value: bk(0) }, uB1: { value: bk(1) },
    uBr: { value: new THREE.Vector2(c.bunkers[0]?.rot ?? 0, c.bunkers[1]?.rot ?? 0) },
    uBl: { value: new THREE.Vector2(c.bunkers[0]?.lock ? 1 : 0, c.bunkers[1]?.lock ? 1 : 0) },
  }
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix*vec4(transformed,1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vW; uniform float uBend,uD; uniform vec3 uGreen; uniform sampler2D uSand,uSandN; uniform vec4 uB0,uB1; uniform vec2 uBr,uBl;
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float cx(float z){return uBend*sin(3.14159265*clamp(-z/uD,0.,1.));}
float fw(float z){return 16.+3.*sin(-z*.045)+2.*sin(-z*.013+1.3);}
float blobd(vec2 p, vec4 b, float r, float w, float lk){ vec2 d=p-b.xy; float c=cos(r), s=sin(r); vec2 q=vec2((d.x*c-d.y*s)/b.z,(d.x*s+d.y*c)/b.w); float a=atan(q.y,q.x);
  float wl = mix(1., cos(a)*cos(a), lk);
  return (length(q)-1.-w*wl*(sin(a*3.+b.x)*.5+sin(a*5.+b.y)*.3))*min(b.z,b.w);}
`).replace('#include <map_fragment>', `
  vec2 p = vW.xz; float along=-p.y; float dx=p.x-cx(p.y);
  float edgeN = (vn(p*0.35)-.5)*1.2;
  vec2 gq=p-uGreen.xy; float dGreen = length(gq)-uGreen.z*(1.+.12*sin(atan(gq.y,gq.x)*3.)) + edgeN*.3;
  float dFw = (along<12.||along>uD+2.) ? 99. : abs(dx)-fw(p.y)+edgeN;
  float dTee = (along>-6.&&along<6.) ? max(abs(dx)-5., abs(along)-6.) : 99.;
  float dSand = min(blobd(p,uB0,uBr.x,.18,uBl.x), blobd(p,uB1,uBr.y,.18,uBl.y)) + edgeN*.15;
  vec3 t1 = texture2D(map, vMapUv).rgb, t2 = texture2D(map, vMapUv*.27+.31).rgb;
  vec3 turf = mix(t1,t2,.45);
  float macro = vn(p*.02)*.6+vn(p*.07)*.4;
  vec3 rough = turf*vec3(.80,.95,.52)*mix(.78,1.05,macro);
  vec3 cut1  = turf*vec3(.86,1.08,.62)*mix(.88,1.04,macro);
  float stripe = sign(sin(dx*3.14159/4.5));
  vec3 fair  = turf*vec3(.88,1.22,.58)*(1.+.11*stripe)*mix(.94,1.04,macro);
  float gs = sign(sin((p.x+p.y)*3.14159/2.2)*sin((p.x-p.y)*3.14159/2.2));
  vec3 grn   = mix(texture2D(map, vMapUv*3.).rgb, turf, .3)*vec3(.82,1.30,.55)*(1.+.06*gs);
  vec3 tee   = turf*vec3(.88,1.22,.58)*(1.+.05*sign(sin(along*3.14159/1.5)));
  vec3 sand  = texture2D(uSand, p*.18).rgb*vec3(1.10,1.04,.92);
  vec3 col = mix(rough, cut1, smoothstep(3.5,2.5,dFw));
  col = mix(col, fair, smoothstep(.25,-.25,dFw));
  col = mix(col, cut1*1.04, smoothstep(2.2,1.6,dGreen));
  col = mix(col, grn, smoothstep(.15,-.15,dGreen));
  col = mix(col, tee, smoothstep(.8,-.8,dTee));
  float sandM = smoothstep(.12,-.12,dSand);
  col = mix(col, sand, sandM);
  diffuseColor = vec4(col, opacity);
  float mowRough = mix(1., .82, smoothstep(.25,-.25,min(dFw,min(dGreen,dTee))));
`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor*mowRough, .95, sandM);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(mix(normal, normalize(mix(nonPerturbedNormal, normal, .35)), smoothstep(.15,-.15,dGreen)));`)
  }
  const terrain = new THREE.Mesh(geo, mat); terrain.receiveShadow = true
  const farGround = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 8, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4f5d2c', roughness: 1 }))
  farGround.position.set(0, -3, -c.D / 2)
  return { terrain, farGround }
}
