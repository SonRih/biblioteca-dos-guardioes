import {
  BackSide,
  Color,
  DoubleSide,
  type IUniform,
  MeshBasicMaterial,
  MeshStandardMaterial,
  ShaderChunk,
} from 'three';

/** O cinza em que a peça tingível foi modelada: a cor escolhida entra no lugar dele. */
export const NEUTRAL = '#ededed';

export interface Finish {
  color: string;
  glass?: boolean;
  skin?: boolean;
  hair?: boolean;
  /** Pintura do rosto: cor cheia, sem sombra nem trama. */
  flat?: boolean;
  /** Lâmpada: brilho extra, que o palco pisca. */
  lamp?: boolean;
}

// A rampa: luz e sombra com borda marcada, no lugar do degradê contínuo que dá cara de massinha.
const LIGHT = ShaderChunk.lights_physical_pars_fragment.replace(
  'vec3 irradiance = dotNL * directLight.color;',
  `float ramp = mix(smoothstep(0.04, 0.22, dotNL) * 0.80 + dotNL * 0.26, dotNL, vMetal);
   vec3 irradiance = ramp * directLight.color;`,
);
const WEAVE = `
float thread(vec2 p) {
  vec2 q = p * 420.0;
  float a = sin(q.x) * 0.5 + 0.5, b = sin(q.y) * 0.5 + 0.5;
  return mix(a, b, step(0.5, fract((floor(q.x / 6.2832) + floor(q.y / 6.2832)) * 0.5)));
}
float grain(float p) { return fract(sin(floor(p) * 12.9898) * 43758.5453); }`;

/** O material das peças (ADR-118): cor, acabamento e sombra de contato vêm em cada ponto da malha. */
export function pieceMaterial({ color, glass, skin, hair, flat, lamp }: Finish) {
  const material = new MeshStandardMaterial({
    side: DoubleSide,
    transparent: glass ?? false,
    opacity: glass ? 0.28 : 1,
    depthWrite: !glass,
  });
  const tint: IUniform<Color> = { value: new Color(color) };
  const glow: IUniform<number> = { value: 1 };
  const flag = (on: boolean | undefined) => ({ value: on ? 1 : 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTint: tint,
      uGlow: glow,
      uSkin: flag(skin),
      uHair: flag(hair),
      uFlat: flag(flat),
      uLamp: flag(lamp),
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSkin;
        attribute vec4 tone; attribute vec4 finish;
        varying vec4 vTone; varying vec4 vFinish; varying vec3 vRest;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        // Rosto: a luz lê uma forma lisa, e não cada relevo; a sombra não suja a face.
        vec3 here = (bindMatrix * vec4(position, 1.0)).xyz;
        if (uSkin > 0.5 && here.y > 2.40) {
          vec3 smooth_ = normalize((here - vec3(0.0, 2.72, -0.10)) * vec3(1.0, 0.55, 1.0));
          objectNormal = normalize(mix(objectNormal, smooth_, 0.80));
        }`,
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvTone = tone; vFinish = finish; vRest = (bindMatrix * vec4(position, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uTint; uniform float uGlow, uSkin, uHair, uFlat, uLamp;
        varying vec4 vTone; varying vec4 vFinish; varying vec3 vRest; float vMetal = 0.0;${WEAVE}`,
      )
      .replace('#include <lights_physical_pars_fragment>', LIGHT)
      .replace(
        '#include <color_fragment>',
        `vec3 paint = vTone.rgb * vTone.rgb * 1.6;
        paint = mix(paint, paint / 0.8469 * uTint, vTone.a);
        vMetal = vFinish.y;
        // Tecido: a trama aparece de perto e some de longe, sem textura para baixar.
        float cloth = smoothstep(0.55, 0.7, vFinish.x) * (1.0 - vFinish.y) * (1.0 - uSkin) * (1.0 - uHair) * (1.0 - uFlat);
        vec3 far = fwidth(vRest) * 420.0;
        vec2 at = vRest.xy + vRest.z * vec2(1.0, 0.0);
        float blot = sin(at.x * 9.0 + sin(at.y * 13.0)) * sin(at.y * 11.0 + sin(at.x * 7.0));
        paint *= 1.0 + cloth * (blot * 0.04 - (1.0 - thread(at)) * 0.10 * (1.0 - smoothstep(0.8, 2.6, max(far.x, far.y))));
        diffuseColor.rgb = paint;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance += paint * vFinish.z * 8.0 * uGlow + paint * uFlat * 0.35 + paint * uLamp * uGlow * 1.6;',
      )
      .replace(
        '#include <aomap_fragment>',
        `float corner = vFinish.w;
        reflectedLight.indirectDiffuse *= corner * mix(vec3(1.0), vec3(1.16, 0.94, 0.90), uSkin);
        reflectedLight.indirectSpecular *= corner;
        reflectedLight.directDiffuse *= mix(vec3(0.55, 0.44, 0.58), vec3(1.0), smoothstep(0.30, 0.84, corner));
        {
          vec3 eye = normalize(vViewPosition);
          float edge = pow(1.0 - saturate(dot(normal, eye)), 3.0);
          vec3 warm = normalize((viewMatrix * vec4(0.45, 0.8, -0.5, 0.0)).xyz);
          vec3 cold = normalize((viewMatrix * vec4(-0.9, 0.25, -0.4, 0.0)).xyz);
          totalEmissiveRadiance += edge * (1.0 - uFlat) * (paint * 0.9 + 0.07)
            * (smoothstep(-0.1, 0.7, dot(normal, warm)) * vec3(1.0, 0.82, 0.58) * 1.15
             + smoothstep(0.1, 0.8, dot(normal, cold)) * vec3(0.45, 0.62, 1.0) * 0.9);
          // Cabelo: a faixa de brilho em volta da cabeça, quebrada em fios.
          vec3 low = normalize((viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz);
          vec3 strand = normalize(low - normal * dot(low, normal));
          vec3 half_ = normalize(eye + normalize((viewMatrix * vec4(-0.3, 0.9, 0.5, 0.0)).xyz));
          float t = dot(strand, half_) + (grain(atan(vRest.x, vRest.z) * 46.0) - 0.5) * 0.10;
          float band = smoothstep(0.955, 0.995, sqrt(max(1.0 - t * t, 0.0)));
          totalEmissiveRadiance += uHair * band * corner * (paint * 1.5 + 0.045);
        }`,
      );
  };
  material.customProgramCacheKey = () => 'peca';
  return { material, tint, glow };
}

/** O contorno: a mesma malha, um pouco maior e do avesso, na cor da peça bem escura. */
export function lineMaterial(tint: IUniform<Color>) {
  const material = new MeshBasicMaterial({ side: BackSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTint = tint;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 tone; varying vec4 vTone;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vTone = tone;
        mvPosition.xyz += normalize(transformedNormal) * 0.00078 * -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTint; varying vec4 vTone;')
      .replace(
        '#include <color_fragment>',
        `vec3 paint = vTone.rgb * vTone.rgb * 1.6;
        paint = mix(paint, paint / 0.8469 * uTint, vTone.a);
        diffuseColor.rgb = paint * vec3(0.17, 0.11, 0.14);`,
      );
  };
  material.customProgramCacheKey = () => 'contorno';
  return material;
}
