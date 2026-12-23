import * as THREE from 'three';

export interface StylizedToonMaterialOptions {
  color: number;
  emissive?: number;
  emissiveIntensity?: number;
  rimColor?: number;
  rimStrength?: number;
  sssColor?: number;
  sssStrength?: number;
  glossStrength?: number;
  glossPower?: number;
  glossColor?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
}

export interface StylizedToonUniforms {
  uRimColor: { value: THREE.Color };
  uRimStrength: { value: number };
  uSssColor: { value: THREE.Color };
  uSssStrength: { value: number };
  uGlossStrength: { value: number };
  uGlossPower: { value: number };
  uGlossColor: { value: THREE.Color };
}

/**
 * Shared soft-stepped 4-tone DataTexture gradient map for stylized characters.
 * Smooth plateaued bands give vibrant Fortnite-style painted cel transitions
 * with clean light wrap and zero harsh stepping.
 */
export function createStylizedToonGradientMap(): THREE.DataTexture {
  const values = new Uint8Array([
    92, 98, 108, 128,
    152, 158, 166, 182,
    204, 210, 216, 228,
    244, 249, 253, 255,
  ]);
  const tex = new THREE.DataTexture(values, values.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a Three.js MeshToonMaterial enhanced with subtle Fresnel rim lighting,
 * warm subsurface-style shadow wrap, and a clean painted stylized glossy highlight.
 */
export function createStylizedToonMaterial(
  gradientMap: THREE.DataTexture,
  options: StylizedToonMaterialOptions,
): THREE.MeshToonMaterial {
  const mat = new THREE.MeshToonMaterial({
    color: options.color,
    gradientMap,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    side: options.side ?? THREE.FrontSide,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
  });

  const uniforms: StylizedToonUniforms = {
    uRimColor: { value: new THREE.Color(options.rimColor ?? 0xd8eeff) },
    uRimStrength: { value: options.rimStrength ?? 0.28 },
    uSssColor: { value: new THREE.Color(options.sssColor ?? 0xff7b54) },
    uSssStrength: { value: options.sssStrength ?? 0.0 },
    uGlossStrength: { value: options.glossStrength ?? 0.08 },
    uGlossPower: { value: options.glossPower ?? 18.0 },
    uGlossColor: { value: new THREE.Color(options.glossColor ?? 0xffffff) },
  };

  mat.userData.stylizedUniforms = uniforms;
  mat.customProgramCacheKey = () => 'phonix_stylized_toon_v2';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.uniforms.uSssColor = uniforms.uSssColor;
    shader.uniforms.uSssStrength = uniforms.uSssStrength;
    shader.uniforms.uGlossStrength = uniforms.uGlossStrength;
    shader.uniforms.uGlossPower = uniforms.uGlossPower;
    shader.uniforms.uGlossColor = uniforms.uGlossColor;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform vec3 uSssColor;
uniform float uSssStrength;
uniform float uGlossStrength;
uniform float uGlossPower;
uniform vec3 uGlossColor;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec3 stylNormal = normalize( normal );
vec3 stylView = normalize( vViewPosition );
vec3 stylKeyDir = normalize( vec3( 0.42, 0.78, 0.46 ) );
vec3 stylHalf = normalize( stylKeyDir + stylView );
float stylFresnel = pow( clamp( 1.0 - max( dot( stylNormal, stylView ), 0.0 ), 0.0, 1.0 ), 2.6 );
float stylTerminator = clamp( 1.0 - abs( dot( stylNormal, vec3( 0.2, 0.85, 0.45 ) ) ) * 2.2, 0.0, 1.0 );
float stylSpecRaw = pow( max( dot( stylNormal, stylHalf ), 0.0 ), uGlossPower );
float stylSpecBand = smoothstep( 0.16, 0.55, stylSpecRaw ) * uGlossStrength;
outgoingLight += uRimColor * ( stylFresnel * uRimStrength );
outgoingLight += diffuseColor.rgb * uSssColor * ( stylTerminator * uSssStrength );
outgoingLight += mix( diffuseColor.rgb, uGlossColor, 0.65 ) * stylSpecBand;
#include <opaque_fragment>`,
      );
  };

  return mat;
}

export function createOutlineMaterial(color = 0x0d1119): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
}

/**
 * Adds a thin inverted-hull outline sibling mesh cleanly onto a parent mesh.
 * Marked with `userData.isOutline = true` so Character Quality toggles can enable/disable in O(1).
 */
export function attachOutlineMesh(
  targetMesh: THREE.Mesh,
  outlineMat: THREE.MeshBasicMaterial,
  thicknessScale = 1.035,
  scaleVec?: [number, number, number],
): THREE.Mesh {
  const outline = new THREE.Mesh(targetMesh.geometry, outlineMat);
  outline.userData.isOutline = true;
  if (scaleVec) {
    outline.scale.set(scaleVec[0], scaleVec[1], scaleVec[2]);
  } else {
    outline.scale.setScalar(thicknessScale);
  }
  outline.castShadow = false;
  outline.receiveShadow = false;
  targetMesh.add(outline);
  return outline;
}
