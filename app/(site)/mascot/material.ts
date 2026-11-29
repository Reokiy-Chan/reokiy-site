import * as THREE from 'three'

// lilToon-like ShaderMaterial for the Airi mascot. Ported from docs/avatar-spike/three/outfits.html (the fidelity reference):
// toon shadow step + 2nd shadow, PCSS blocker search on the key light, matcap, rim, normal maps (screen-space tangents),
// matte hair, inverted-hull outline. Addition over the spike: skinning + morph targets (three's own shader chunks).

export type TexEntry = { tex: string; scale: [number, number]; offset: [number, number] }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MatProps = Record<string, any>
export type MatEntry = {
  name: string
  shader: string
  origShader?: string
  renderQueue?: number
  queue?: number
  keywords?: string[]
  renderers?: string[]
  props: MatProps
}
export type MatsJson = MatEntry[]

/** Shared by every material, so a theme switch retints her in one go. Defaults are the neutral spike look (lab). */
export type EnvUniforms = { envRim: { value: THREE.Vector4 }; envShade: { value: THREE.Vector3 } }
export type LightRig = { dir: THREE.Vector3; ambient: THREE.Color; shadow: THREE.DirectionalLight; ambientLight: THREE.AmbientLight; env: EnvUniforms }

const srgb = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace)

// The page is her world: key light tinted by the page, cast shadows pulled toward wine, a fresnel rim of page glow.
const PAGE_LIGHT = {
  dark: { key: srgb(0.97, 0.87, 0.92), ambient: 0, rim: srgb(0.94, 0.63, 0.72), rimA: 0.42, shade: [0.34, 0.2, 0.3] },
  light: { key: srgb(1, 0.95, 0.97), ambient: 0, rim: srgb(1, 0.9, 0.94), rimA: 0.3, shade: [0.5, 0.36, 0.43] },
} as const

export function setPageLight(rig: LightRig, theme: 'dark' | 'light'): void {
  const t = PAGE_LIGHT[theme]
  rig.shadow.color.copy(t.key)
  rig.ambientLight.intensity = t.ambient
  rig.env.envRim.value.set(t.rim.r, t.rim.g, t.rim.b, t.rimA)
  rig.env.envShade.value.fromArray(t.shade)
}

export type LilOptions = {
  /** renderer.capabilities.maxTextures; layers are dropped when a material would exceed it. */
  maxTextures?: number
  /** shared LoadingManager so the caller can await every texture. */
  manager?: THREE.LoadingManager
  /** debug: output the PCSS shadow term only. */
  debugShadow?: boolean
  /** spike: flatter "sticker" shading (hard toon steps, crisp cast shadows, less gloss). */
  sticker?: boolean
}

// Same direction as the Unity spike (x mirrored for glTF); ambient flat 0.55 sRGB. Shadow frustum covers the whole body.
export function createLightRig(scene: THREE.Scene, opts: { hairCam?: boolean } = {}): LightRig {
  const dir = new THREE.Vector3(0.4, -0.72, -0.5).normalize()
  const ty = opts.hairCam ? 1.1 : 0.65
  const ext = opts.hairCam ? 0.6 : 0.85
  const key = new THREE.DirectionalLight(0xffffff, 1)
  key.position.set(0, ty, 0).addScaledVector(dir, -5)
  key.target.position.set(0, ty, 0)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 3.5, far: 6.5 })
  key.shadow.bias = -0.0005
  key.shadow.normalBias = 0.006
  key.shadow.radius = 3
  const ambient = new THREE.Color().setRGB(0.55, 0.55, 0.58, THREE.SRGBColorSpace)
  const ambientLight = new THREE.AmbientLight(ambient, 1)
  scene.add(key, key.target, ambientLight)
  const env: EnvUniforms = { envRim: { value: new THREE.Vector4(0, 0, 0, 0) }, envShade: { value: new THREE.Vector3(0.4, 0.33, 0.4) } }
  return { dir, ambient, shadow: key, ambientLight, env }
}

const VERT = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>
uniform float outlineWidth;
uniform sampler2D tOutlineMask;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
void main(){
  vUv = uv;
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformedNormal = normalMatrix * objectNormal;
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #ifdef OUTLINE
    float m = textureLod(tOutlineMask, uv, 0.0).r;
    transformed += normalize(objectNormal) * outlineWidth * m;
  #endif
  #include <skinning_vertex>
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  vN = transformedNormal; vV = -mvPosition.xyz;
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
}`

const FRAG = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
uniform sampler2D tMain, tShadowStrength, tShadowBorder, tRimColor, tOutline, tEmission, tBump, tBump2;
#ifndef NO_MATCAP
uniform sampler2D tMatCap;
#endif
#ifndef NO_L2
uniform sampler2D tMain2, tMask2;
#endif
#ifndef NO_L3
uniform sampler2D tMain3, tMask3;
#endif
uniform vec4 mainST, main2ST, main3ST, bumpST, bump2ST, color, color2, color3, shadowColor, shadow2Color, rimColor, matCapColor, emissionColor, outlineColor;
uniform float useShadow, shadowStrength, shadowBorder, shadowBlur, shadow2Border, shadow2Blur, useShadowMask;
uniform float useRim, rimBorder, rimBlur, rimFresnel, useMatCap, matCapBlend, matCapMain, useEmission, useMain2, useMain3;
uniform float lightMin, lightMax, cutoff, transparentMode;
uniform float useBump, bumpScale, useBump2, bump2Scale, useSpec, smoothness, metallic, specStrength;
uniform float shBias, penK, searchR;
uniform vec4 envRim; uniform vec3 envShade;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;

float toon(float v, float border, float blur){ return clamp((v - border) / max(blur, 0.001) + 0.5, 0.0, 1.0); }
float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float hash12(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

const vec2 PD[16] = vec2[16](
  vec2(-0.94201624, -0.39906216), vec2(0.94558609, -0.76890725), vec2(-0.094184101, -0.92938870), vec2(0.34495938, 0.29387760),
  vec2(-0.91588581, 0.45771432), vec2(-0.81544232, -0.87912464), vec2(-0.38277543, 0.27676845), vec2(0.97484398, 0.75648379),
  vec2(0.44323325, -0.97511554), vec2(0.53742981, -0.47373420), vec2(-0.26496911, -0.41893023), vec2(0.79197514, 0.19090188),
  vec2(-0.24188840, 0.99706507), vec2(-0.81409955, 0.91437590), vec2(0.19984126, 0.78641367), vec2(0.14383161, -0.14100790));

// PCSS: blocker search, penumbra from the blocker distance, then a rotated Poisson PCF (the soft hair shadow on face and neck).
float pcss(sampler2D map, vec4 coord){
  vec3 sc = coord.xyz / coord.w;
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  float rcv = sc.z - shBias;
  float ang = hash12(gl_FragCoord.xy) * 6.2831853;
  mat2 R = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
  float blk = 0.0, n = 0.0;
  for (int i = 0; i < 16; i++) {
    float d = unpackRGBAToDepth(textureLod(map, sc.xy + R * PD[i] * searchR, 0.0));
    if (d < rcv) { blk += d; n += 1.0; }
  }
  if (n < 0.5) return 1.0;
  float pen = clamp((rcv - blk / n) * penK, 0.0006, 0.02);
  float lit = 0.0;
  for (int i = 0; i < 16; i++) {
    lit += step(rcv, unpackRGBAToDepth(textureLod(map, sc.xy + R * PD[i] * pen, 0.0)));
    lit += step(rcv, unpackRGBAToDepth(textureLod(map, sc.xy - R * PD[i].yx * pen * 0.6, 0.0)));
  }
  return lit / 32.0;
}

vec3 decodeN(vec4 t, float s){
  vec2 xy = (t.r > 0.75 ? vec2(t.a, t.g) : vec2(t.r, t.g)) * 2.0 - 1.0; // DXT5nm keeps x in alpha; R is ~1 but lossy WebP pulls it down to ~0.8 (spike had PNG, threshold 0.98)
  xy *= s;
  return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
}

void main(){
  vec3 N = normalize(vN); vec3 V = normalize(vV);
  #ifndef OUTLINE
    if (!gl_FrontFacing) N = -N;
  #endif
  vec2 uvM = vUv * mainST.xy + mainST.zw;
  vec4 mainC = texture2D(tMain, uvM);
  vec3 albedo = mainC.rgb * color.rgb;
  float alpha = mainC.a * color.a;
  #ifndef NO_L2
  if (useMain2 > 0.5) { vec4 t = texture2D(tMain2, vUv * main2ST.xy + main2ST.zw); float a = t.a * color2.a * texture2D(tMask2, vUv).r; albedo = mix(albedo, t.rgb * color2.rgb, a); }
  #endif
  #ifndef NO_L3
  if (useMain3 > 0.5) { vec4 t = texture2D(tMain3, vUv * main3ST.xy + main3ST.zw); float a = t.a * color3.a * texture2D(tMask3, vUv).r; albedo = mix(albedo, t.rgb * color3.rgb, a); }
  #endif
  #ifdef CUTOUT
    if (alpha < cutoff) discard;
  #endif
  #ifdef SKIN
    albedo = mix(albedo, vec3(luma(albedo)), 0.12); // pale, slightly desaturated skin
  #endif

  // tangent frame from screen-space derivatives (the GLB has no tangents): normal maps and the hair strand direction
  vec3 P = -vV;
  vec3 dp1 = dFdx(P), dp2 = dFdy(P); vec2 du1 = dFdx(vUv), du2 = dFdy(vUv);
  vec3 dp2p = cross(dp2, N), dp1p = cross(N, dp1);
  vec3 T = dp2p * du1.x + dp1p * du2.x; vec3 B = dp2p * du1.y + dp1p * du2.y;
  float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  T *= im; B *= im;
  vec3 Nbase = N;
  #ifndef OUTLINE
  if (useBump > 0.5) { vec3 ts = decodeN(texture2D(tBump, vUv * bumpST.xy + bumpST.zw), bumpScale); N = normalize(T * ts.x - B * ts.y + N * ts.z); }
  if (useBump2 > 0.5) { vec3 ts = decodeN(texture2D(tBump2, vUv * bump2ST.xy + bump2ST.zw), bump2Scale); N = normalize(T * ts.x - B * ts.y + N * ts.z); }
  #endif

  vec3 L = normalize(directionalLights[0].direction);
  // PCSS4lilToon treats a light with intensity <= 0.01 as the avatar's own key light and multiplies it by 100 => colour 1.0 here.
  vec3 lightCol = clamp(directionalLights[0].color + ambientLightColor, vec3(lightMin), vec3(lightMax));
  float shadow = 1.0;
  #if NUM_DIR_LIGHT_SHADOWS > 0
    shadow = pcss(directionalShadowMap[0], vDirectionalShadowCoord[0]);
  #endif
  #if defined(STICKER) && !defined(SKIN)
    shadow = smoothstep(0.45, 0.55, shadow); // crisp cast-shadow shapes, like a printed sticker; skin keeps the soft PCSS (her signature)
  #endif

  vec3 col = albedo;
  #ifdef OUTLINE
    col = outlineColor.rgb * texture2D(tOutline, uvM).rgb * lightCol;
    #ifdef HAIR
      col = vec3(0.035, 0.004, 0.004) * texture2D(tOutline, uvM).rgb * lightCol; // linear: reads dark red-brown after sRGB
    #endif
  #else
  if (useShadow > 0.5) {
    float lns = dot(N, L) * 0.5 + 0.5;
    #ifdef HAIR
      lns = min(lns, smoothstep(0.3, 0.7, shadow)); // shadowed strand drops fully to the toon shadow colour
    #endif
    if (useShadowMask > 0.5) lns *= texture2D(tShadowBorder, vUv).r;
    float s1 = toon(lns, shadowBorder, shadowBlur);
    #if defined(STICKER) && !defined(SKIN)
      s1 = toon(lns, shadowBorder, 0.015);
    #endif
    float sStr = shadowStrength;
    vec3 sc1 = shadowColor.rgb;
    #ifdef HAIR
      sStr = 0.85; sc1 = vec3(0.26, 0.15, 0.17); albedo *= 1.35; // toon step into a darker red-brown (reference), instead of the material grey 0.38
    #endif
    float str = sStr * texture2D(tShadowStrength, vUv).r;
    vec3 indirect = albedo * sc1;
    if (shadow2Color.a > 0.0) {
      float s2 = toon(lns, shadow2Border, shadow2Blur);
      indirect = mix(albedo * shadow2Color.rgb * 1.0, indirect, s2);
    }
    vec3 shaded = mix(indirect, albedo, s1);
    col = mix(albedo, shaded, str);
  }
  col *= lightCol;
  // soft cast shadow (hair on face and neck, cloth on skin): its own warm-grey tint, because skin shadow colours are almost white
  #ifdef HAIR
    col = mix(col, col * vec3(0.30, 0.16, 0.18), (1.0 - smoothstep(0.3, 0.7, shadow))); // crisp dark bands cast by horns and upper strands
    {
      // matte satin: only a broad, soft lift of the base colour (no specular streak)
      vec3 H = normalize(L + V);
      col += albedo * lightCol * 0.22 * pow(max(dot(N, H), 0.0), 3.0) * max(dot(N, L), 0.0) * shadow;
    }
  #else
    col = mix(col, col * envShade, (1.0 - shadow));
  #endif

  float lum = luma(albedo);
  #ifndef NO_MATCAP
  if (useMatCap > 0.5) {
    vec2 muv = vec2(N.x * 0.5 + 0.5, 1.0 - (N.y * 0.5 + 0.5));
    vec3 mc = texture2D(tMatCap, muv).rgb * matCapColor.rgb;
    mc = mix(mc, mc * albedo, matCapMain);
    col += mc * matCapBlend * matCapColor.a * lightCol * shadow * (1.0 - 0.55 * smoothstep(0.4, 1.0, lum));
  }
  #endif
  #ifdef SKIN
    col *= 0.9;
  #endif
  #ifdef HAIR
  if (false) {
  #else
  if (useSpec > 0.5) {
  #endif
    vec3 H = normalize(L + V);
    float nl = max(dot(N, L), 0.0);
    float ex = mix(6.0, 600.0, smoothness * smoothness);
    float sp = pow(max(dot(N, H), 0.0), ex) * (ex + 8.0) / 60.0 * nl * shadow;
    sp = min(sp, 1.5);
    #ifdef SKIN
    sp *= 0.3;
    #endif
    col += sp * specStrength * mix(vec3(1.0), albedo * 3.0, metallic) * lightCol * (0.25 + 0.75 * smoothness);
  }
  if (useRim > 0.5) {
    float rim = pow(clamp(1.0 - dot(N, V), 0.0, 1.0), rimFresnel);
    rim = toon(rim, rimBorder, rimBlur);
    vec3 rc = min(rimColor.rgb, vec3(1.0)) * texture2D(tRimColor, vUv).rgb;
    rim *= clamp(lum * 4.0 + 0.12, 0.12, 1.0); // dark cloth gets little rim
    #ifdef SKIN
      rim *= 0.35;
    #endif
    col = mix(col, col + rc * lightCol, rim * min(rimColor.a, 0.6));
  }
  {
    // page glow wrapping the silhouette: strongest on the side away from the key light, so she sits in the page instead of on it
    float er = smoothstep(0.45, 0.9, pow(1.0 - max(dot(Nbase, V), 0.0), 2.0));
    #ifdef STICKER
      er = smoothstep(0.55, 0.6, er) * 1.4; // one flat band of page colour at the edge
    #endif
    col += envRim.rgb * envRim.a * er * (1.0 - 0.6 * max(dot(Nbase, L), 0.0));
  }
  if (useEmission > 0.5) col += texture2D(tEmission, vUv).rgb * emissionColor.rgb * emissionColor.a;
  // soft knee instead of a hard clip: keeps white stockings from blowing out
  vec3 over = max(col - 0.8, 0.0);
  col = min(col, vec3(0.8)) + over / (1.0 + over * 4.0) * 0.5;
  #endif
  #ifdef DBGSHADOW
  col = vec3(shadow);
  #endif
  #ifdef FORCE_OPAQUE
  alpha = 1.0;
  #endif
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`

type Vec4 = THREE.Vector4
const HAIR_RE = /crimson_galaxy/
const DRAGON_RE = /Dragon/

export function applyLilMaterials(root: THREE.Object3D, mats: MatsJson, base: string, rig: LightRig, opts: LilOptions = {}): void {
  const maxTextures = opts.maxTextures ?? 16
  const byName = new Map(mats.map((m) => [m.name, m]))
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.needsUpdate = true
  // ImageBitmaps decode off the main thread; an <img> decodes on upload, which froze the first frame for ~1 s.
  // No flip / no premultiply = the same pixels the <img> path gave with flipY false.
  const texLoader = new THREE.ImageBitmapLoader(opts.manager).setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none' })
  const texCache = new Map<string, THREE.Texture>()
  const baseUrl = base.replace(/\/$/, '')

  function tex(entry: TexEntry | undefined, srgb: boolean): THREE.Texture {
    if (!entry || !entry.tex) return white
    const k = entry.tex + srgb
    let t = texCache.get(k)
    if (!t) {
      const nt = (t = new THREE.Texture())
      texLoader.load(`${baseUrl}/${entry.tex}`, (bmp) => { nt.image = bmp; nt.needsUpdate = true })
      t.flipY = false
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.anisotropy = 8
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
      texCache.set(k, t)
    }
    return t
  }
  const col = (a?: number[], d: number[] = [1, 1, 1, 1]): Vec4 => {
    a = a || d
    const c = new THREE.Color().setRGB(a[0], a[1], a[2], THREE.SRGBColorSpace)
    return new THREE.Vector4(c.r, c.g, c.b, a[3] ?? 1)
  }
  const st = (e?: TexEntry): Vec4 => (e && e.tex ? new THREE.Vector4(e.scale[0], e.scale[1], e.offset[0], 1 - e.scale[1] - e.offset[1]) : new THREE.Vector4(1, 1, 0, 0))

  function makeMaterial(name: string, outline: boolean, nodeId: string): { mat: THREE.ShaderMaterial; depth?: THREE.MeshDepthMaterial } {
    const m = byName.get(name)
    const P: MatProps = m ? { ...m.props } : {}
    const sh = m ? m.origShader || m.shader : ''
    const defines: Record<string, string> = {}
    if (outline) defines.OUTLINE = ''
    if (sh.includes('Cutout') || (P._Cutoff > 0.4 && !sh.includes('Transparent') && sh.includes('lilToonMulti'))) defines.CUTOUT = ''
    const hair = HAIR_RE.test(name)
    const dragon = DRAGON_RE.test(name)
    if (hair) defines.HAIR = ''
    if (/Body/.test(name)) defines.SKIN = ''
    if (opts.debugShadow) defines.DBGSHADOW = ''
    if (opts.sticker) defines.STICKER = ''
    // lilToon "Transparent" with ZWrite on and a 0/255 alpha texture (Santa boots) is really a cutout: blending it unsorted gives faceted patches.
    const zCutout = /Boots1$/.test(nodeId) && sh.includes('Transparent') && !sh.includes('TwoPass') && (P._ZWrite ?? 0) > 0.5
    if (zCutout) {
      defines.CUTOUT = ''
      P._Cutoff = 0.5
    }
    // Santa Stocking1 uses a shared UV3 atlas whose alpha is 0 outside the boots' UVs; in VRChat it reads solid.
    const forceOpaque = /Stocking1$/.test(nodeId)
    if (forceOpaque) defines.FORCE_OPAQUE = ''
    const transparent = sh.includes('Transparent') && !zCutout && !forceOpaque

    // fragment samplers: 8 fixed + matcap 1 + 2nd layer 2 + 3rd layer 2 + shadow map 1. Over budget: drop 3rd layer, 2nd layer, matcap.
    let units = 14
    const dropped: string[] = []
    const order: [string, string, number][] = [['NO_L3', '3rd layer', 2], ['NO_L2', '2nd layer', 2], ['NO_MATCAP', 'matcap', 1]]
    for (const [def, label, n] of order) {
      if (units <= maxTextures) break
      defines[def] = ''
      units -= n
      dropped.push(label)
    }
    if (dropped.length) console.warn(`[mascot] ${name}: over maxTextures ${maxTextures}, dropped ${dropped.join(', ')}`)

    const sp2 = col(P._Shadow2ndColor)
    const u = THREE.UniformsUtils.merge([
      THREE.UniformsLib.lights,
      {
        tMain: { value: tex(P._MainTex, true) }, tShadowStrength: { value: tex(P._ShadowStrengthMask, false) },
        tShadowBorder: { value: tex(P._ShadowBorderMask, false) }, tMatCap: { value: tex(P._MatCapTex, true) },
        tRimColor: { value: tex(P._RimColorTex, true) }, tOutline: { value: tex(P._OutlineTex, true) },
        tOutlineMask: { value: tex(P._OutlineWidthMask, false) }, tEmission: { value: tex(P._EmissionMap, true) },
        tMain2: { value: tex(P._Main2ndTex, true) }, tMask2: { value: tex(P._Main2ndBlendMask, false) },
        tMain3: { value: tex(P._Main3rdTex, true) }, tMask3: { value: tex(P._Main3rdBlendMask, false) },
        mainST: { value: st(P._MainTex) }, main2ST: { value: st(P._Main2ndTex) }, main3ST: { value: st(P._Main3rdTex) },
        color: { value: col(P._Color) }, color2: { value: col(P._Color2nd) }, color3: { value: col(P._Color3rd) },
        shadowColor: { value: col(P._ShadowColor) },
        shadow2Color: { value: new THREE.Vector4(sp2.x, sp2.y, sp2.z, (P._Shadow2ndColor || [0, 0, 0, 0])[3]) },
        rimColor: { value: col(P._RimColor) }, matCapColor: { value: col(P._MatCapColor) }, emissionColor: { value: col(P._EmissionColor, [0, 0, 0, 1]) },
        outlineColor: { value: dragon ? col([0.48, 0.43, 0.52, 1]) : col(P._OutlineColor) },
        useShadow: { value: P._UseShadow ?? 0 }, shadowStrength: { value: P._ShadowStrength ?? 1 }, shadowBorder: { value: P._ShadowBorder ?? 0.5 }, shadowBlur: { value: P._ShadowBlur ?? 0.1 },
        shadow2Border: { value: P._Shadow2ndBorder ?? 0.5 }, shadow2Blur: { value: P._Shadow2ndBlur ?? 0.3 }, useShadowMask: { value: P._ShadowBorderMask ? 1 : 0 },
        useRim: { value: P._UseRim ?? 0 }, rimBorder: { value: P._RimBorder ?? 0.5 }, rimBlur: { value: P._RimBlur ?? 0.1 }, rimFresnel: { value: P._RimFresnelPower ?? 3 },
        useMatCap: { value: P._UseMatCap ?? 0 }, matCapBlend: { value: P._MatCapBlend ?? 1 }, matCapMain: { value: P._MatCapMainStrength ?? 0 },
        useEmission: { value: P._UseEmission ?? 0 }, useMain2: { value: P._UseMain2ndTex ?? 0 }, useMain3: { value: P._UseMain3rdTex ?? 0 },
        lightMin: { value: P._LightMinLimit ?? 0.05 }, lightMax: { value: P._LightMaxLimit ?? 1 }, cutoff: { value: P._Cutoff ?? 0.5 }, transparentMode: { value: transparent ? 1 : 0 },
        outlineWidth: { value: (hair ? 0.08 : dragon ? 0.05 : (P._OutlineWidth ?? 0)) * 0.01 },
        tBump: { value: tex(P._BumpMap, false) }, tBump2: { value: tex(P._Bump2ndMap, false) }, bumpST: { value: st(P._BumpMap) }, bump2ST: { value: st(P._Bump2ndMap) },
        useBump: { value: P._UseBumpMap && P._BumpMap ? 1 : 0 }, bumpScale: { value: (P._BumpScale ?? 1) * 0.6 }, useBump2: { value: P._UseBump2ndMap && P._Bump2ndMap ? 1 : 0 }, bump2Scale: { value: P._Bump2ndScale ?? 1 },
        useSpec: { value: (P._UseReflection ?? 0) && (P._ApplySpecular ?? 1) ? 1 : 0 }, smoothness: { value: P._Smoothness ?? 0.5 }, metallic: { value: P._Metallic ?? 0 },
        specStrength: { value: dragon ? 0 : 0.1 }, shBias: { value: hair || dragon ? 0.0003 : 0.0005 }, penK: { value: hair || dragon ? 1.5 : 8 }, searchR: { value: hair || dragon ? 0.008 : 0.02 },
      },
    ])
    Object.assign(u, rig.env) // after merge (merge clones): the same objects in every material
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, lights: true, defines, transparent })
    const cull: number = P._Cull ?? 2
    mat.side = outline ? THREE.BackSide : cull === 0 ? THREE.DoubleSide : cull === 1 ? THREE.BackSide : THREE.FrontSide
    if (forceOpaque) {
      mat.polygonOffset = true // stocking wins against leftover Body-all triangles
      mat.polygonOffsetFactor = -6
      mat.polygonOffsetUnits = -6
    }
    mat.shadowSide = THREE.DoubleSide // thin single-sided strand cards otherwise cast nothing
    mat.depthWrite = !transparent
    if (transparent) mat.alphaToCoverage = false
    let depth: THREE.MeshDepthMaterial | undefined
    if (defines.CUTOUT !== undefined && P._MainTex && P._MainTex.tex && !outline) {
      depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex(P._MainTex, true), alphaTest: P._Cutoff ?? 0.5, side: THREE.DoubleSide })
    }
    return { mat, depth }
  }

  const ownerId = (o: THREE.Object3D | null): string => {
    for (; o; o = o.parent) if (o.userData.id) return o.userData.id as string
    return ''
  }
  // GLB materials carry only extras.name (GLTFLoader: userData.name), which keys into mats.json
  const matName = (m: THREE.Material): string => (m.userData?.name as string | undefined) || m.name

  const meshes: THREE.Mesh[] = []
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh)
  })
  rig.shadow.castShadow = true

  for (const o of meshes) {
    const old = Array.isArray(o.material) ? o.material[0] : o.material
    const name = matName(old)
    const id = ownerId(o)
    const { mat, depth } = makeMaterial(name, false, id)
    o.material = mat
    o.castShadow = true
    o.receiveShadow = true
    o.frustumCulled = false // skinned bounds are bind-pose; the mascot is always on screen
    if (depth) o.customDepthMaterial = depth

    const entry = byName.get(name)
    const sh = entry ? entry.origShader || entry.shader : ''
    const w = HAIR_RE.test(name) ? 0.08 : entry?.props._OutlineWidth || 0
    if ((sh.includes('Outline') || HAIR_RE.test(name)) && w > 0) {
      // inverted hull; for skinned meshes a second SkinnedMesh sharing the skeleton and the same morph influences
      const omat = makeMaterial(name, true, id).mat
      const sk = o as THREE.SkinnedMesh
      let ol: THREE.Mesh
      if (sk.isSkinnedMesh) {
        const s = new THREE.SkinnedMesh(o.geometry, omat)
        s.bind(sk.skeleton, sk.bindMatrix)
        ol = s
      } else ol = new THREE.Mesh(o.geometry, omat)
      if (o.morphTargetInfluences) {
        ol.morphTargetInfluences = o.morphTargetInfluences
        ol.morphTargetDictionary = o.morphTargetDictionary
      }
      ol.castShadow = false
      ol.receiveShadow = false
      ol.frustumCulled = false
      ol.name = `${o.name}:outline`
      o.add(ol) // child of the body mesh: inherits visibility; identical transform
    }
  }
}
