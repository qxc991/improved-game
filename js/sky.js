// Sky, sun, moon, clouds, weather blending and real 3D rain.
import * as THREE from 'three';

const C = (hex) => new THREE.Color(hex);
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Time-of-day palette keyframes. Every colour is interpolated at runtime, in linear space.
const KEY_DEFS = [
  { h: 0.0, nightness: 1, top: '#07142b', horizon: '#1d2c50', bottom: '#0b1730', sunColor: '#b4ccff', sunI: 0.0, hemiSky: '#4e67a1', hemiGround: '#262a42', hemiI: 0.66, fogColor: '#1c2b49', fogD: 0.0044, exposure: 1.06, stars: 1.0, moon: 1.0, cloudColor: '#3a4b72', cloudEmissive: '#131f37', cloudEm: 0.16, seaShallow: '#2f597c', seaDeep: '#0e2b4d', seaFoam: '#9bbbd8', seaGlow: '#bdd2f4' },
  { h: 4.8, nightness: 0.85, top: '#283a65', horizon: '#a07e9f', bottom: '#3a3f64', sunColor: '#ffc09d', sunI: 0.0, hemiSky: '#6674a5', hemiGround: '#38364f', hemiI: 0.72, fogColor: '#5d5c81', fogD: 0.0048, exposure: 1.05, stars: 0.5, moon: 0.6, cloudColor: '#6a608b', cloudEmissive: '#3c315b', cloudEm: 0.25, seaShallow: '#5a6e99', seaDeep: '#26335c', seaFoam: '#d0bed0', seaGlow: '#d8aea6' },
  { h: 6.15, nightness: 0.22, top: '#4e69a5', horizon: '#ffb39d', bottom: '#f1bfb2', sunColor: '#ffbb8b', sunI: 1.35, hemiSky: '#9da5d5', hemiGround: '#75606d', hemiI: 0.94, fogColor: '#e8bbb2', fogD: 0.0049, exposure: 1.04, stars: 0.08, moon: 0.15, cloudColor: '#ffd3c6', cloudEmissive: '#ffb292', cloudEm: 0.39, seaShallow: '#8bb7cd', seaDeep: '#3e5e8d', seaFoam: '#fff1e8', seaGlow: '#ffd3a5' },
  { h: 7.8, nightness: 0.02, top: '#5ba6e7', horizon: '#ffe0c7', bottom: '#ffeedc', sunColor: '#ffe3b1', sunI: 2.25, hemiSky: '#bedcff', hemiGround: '#9fad92', hemiI: 1.02, fogColor: '#f5e1d0', fogD: 0.0033, exposure: 1.0, stars: 0, moon: 0, cloudColor: '#fff4e5', cloudEmissive: '#ffd9b6', cloudEm: 0.23, seaShallow: '#84cbdc', seaDeep: '#3e81ad', seaFoam: '#fff9ef', seaGlow: '#ffe4b0' },
  { h: 10.5, nightness: 0, top: '#4b9be8', horizon: '#c5eaff', bottom: '#e5f4ff', sunColor: '#fff4d8', sunI: 2.75, hemiSky: '#bee4ff', hemiGround: '#a3bc94', hemiI: 1.13, fogColor: '#d8effb', fogD: 0.0025, exposure: 1.0, stars: 0, moon: 0, cloudColor: '#fffaef', cloudEmissive: '#ffe8ca', cloudEm: 0.2, seaShallow: '#7bcedc', seaDeep: '#2f79a9', seaFoam: '#fffdf7', seaGlow: '#fff0c0' },
  { h: 14.5, nightness: 0, top: '#509fe8', horizon: '#d5efff', bottom: '#f2f6f3', sunColor: '#fff1d0', sunI: 2.62, hemiSky: '#bfe2ff', hemiGround: '#a5ba92', hemiI: 1.1, fogColor: '#e1edf5', fogD: 0.0028, exposure: 1.0, stars: 0, moon: 0, cloudColor: '#fff9ee', cloudEmissive: '#ffe4c4', cloudEm: 0.22, seaShallow: '#7bcadb', seaDeep: '#317aab', seaFoam: '#fffcf5', seaGlow: '#ffedbc' },
  { h: 16.2, nightness: 0.02, top: '#5b9edf', horizon: '#ffdaab', bottom: '#ffe8c7', sunColor: '#ffc88a', sunI: 2.32, hemiSky: '#cfd8f3', hemiGround: '#baa285', hemiI: 1.01, fogColor: '#f5ddc2', fogD: 0.0032, exposure: 1.0, stars: 0, moon: 0.1, cloudColor: '#fff0dd', cloudEmissive: '#ffceae', cloudEm: 0.3, seaShallow: '#84c9d2', seaDeep: '#376f9f', seaFoam: '#fff5e6', seaGlow: '#ffd49b' },
  { h: 18.0, nightness: 0.3, top: '#5b5a9d', horizon: '#ff9a77', bottom: '#ffc791', sunColor: '#ff8c57', sunI: 1.95, hemiSky: '#b69cca', hemiGround: '#8c6568', hemiI: 0.86, fogColor: '#e69b8d', fogD: 0.0041, exposure: 1.03, stars: 0.1, moon: 0.25, cloudColor: '#ffd0b3', cloudEmissive: '#ff876b', cloudEm: 0.48, seaShallow: '#ae91a8', seaDeep: '#4c4c88', seaFoam: '#ffe7d6', seaGlow: '#ffa573' },
  { h: 19.2, nightness: 0.68, top: '#28376b', horizon: '#cc7c8d', bottom: '#513f63', sunColor: '#ffad85', sunI: 0.25, hemiSky: '#5e6ba7', hemiGround: '#3d334e', hemiI: 0.72, fogColor: '#5c4e78', fogD: 0.0045, exposure: 1.02, stars: 0.55, moon: 0.7, cloudColor: '#775f86', cloudEmissive: '#693f5e', cloudEm: 0.3, seaShallow: '#606894', seaDeep: '#252c58', seaFoam: '#dcb0bc', seaGlow: '#d59da4' },
  { h: 21.0, nightness: 1, top: '#0a1833', horizon: '#24345e', bottom: '#0d1a34', sunColor: '#b4ccff', sunI: 0.0, hemiSky: '#526ba6', hemiGround: '#272c45', hemiI: 0.68, fogColor: '#1f2e4d', fogD: 0.0043, exposure: 1.06, stars: 1.0, moon: 1.0, cloudColor: '#3d4e76', cloudEmissive: '#14213b', cloudEm: 0.17, seaShallow: '#315b80', seaDeep: '#102c4f', seaFoam: '#9bbbd8', seaGlow: '#bdd2f4' },
  { h: 24.0, nightness: 1, top: '#07142b', horizon: '#1d2c50', bottom: '#0b1730', sunColor: '#b4ccff', sunI: 0.0, hemiSky: '#4e67a1', hemiGround: '#262a42', hemiI: 0.66, fogColor: '#1c2b49', fogD: 0.0044, exposure: 1.06, stars: 1.0, moon: 1.0, cloudColor: '#3a4b72', cloudEmissive: '#131f37', cloudEm: 0.16, seaShallow: '#2f597c', seaDeep: '#0e2b4d', seaFoam: '#9bbbd8', seaGlow: '#bdd2f4' },
];
const COLOR_FIELDS = ['top', 'horizon', 'bottom', 'sunColor', 'hemiSky', 'hemiGround', 'fogColor', 'cloudColor', 'cloudEmissive', 'seaShallow', 'seaDeep', 'seaFoam', 'seaGlow'];
const SCALAR_FIELDS = ['sunI', 'hemiI', 'fogD', 'exposure', 'stars', 'moon', 'cloudEm', 'nightness'];
const KEYS = KEY_DEFS.map((k) => { const o = { h: k.h }; for (const f of COLOR_FIELDS) o[f] = C(k[f]); for (const f of SCALAR_FIELDS) o[f] = k[f]; return o; });

function sampleTime(hours) {
  const h = ((hours % 24) + 24) % 24;
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = THREE.MathUtils.clamp((h - a.h) / (b.h - a.h), 0, 1);
  const e = t * t * (3 - 2 * t);
  const out = {};
  for (const f of COLOR_FIELDS) { out[f] = a[f].clone().lerp(b[f], e); }
  for (const f of SCALAR_FIELDS) out[f] = THREE.MathUtils.lerp(a[f], b[f], e);
  return out;
}

function sunDirection(hours) {
  const dayT = (hours - 6) / 12;
  if (dayT > -0.25 && dayT < 1.25) {
    const a = dayT * Math.PI;
    const v = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.82, 0.34 + Math.sin(a) * 0.16);
    return v.normalize();
  }
  const a = (dayT - Math.floor(dayT / 2) * 2) * Math.PI;
  const v = new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.82 - 0.28, 0.34);
  return v.normalize();
}
// The moon and the painted sun live in the northern sky ahead of the camera; the
// directional light still comes from the sunny side so facades stay warm and readable.
const MOON_DIR = new THREE.Vector3(0.24, 0.19, -0.95).normalize();

function sunVisualDirection(hours) {
  const dayT = (hours - 6) / 12;
  const a = dayT * Math.PI;
  const altitude = 0.045 + 0.385 * Math.max(0, Math.sin(a));
  const v = new THREE.Vector3(Math.cos(a) * 0.92, altitude, -0.56 - 0.22 * Math.max(0, Math.sin(a)));
  return v.normalize();
}

function buildSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      uTop: { value: C('#4b9be8') }, uHorizon: { value: C('#c5eaff') }, uBottom: { value: C('#e5f4ff') },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: C('#fff4d8') }, uSunStrength: { value: 1 },
      uMoonDir: { value: MOON_DIR.clone() }, uMoonAmount: { value: 0 }, uStars: { value: 0 },
      uCloudColor: { value: C('#fffaef') }, uCloudAmount: { value: 0.22 }, uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      precision highp float;
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunStrength;
      uniform vec3 uMoonDir; uniform float uMoonAmount; uniform float uStars; uniform vec3 uCloudColor; uniform float uCloudAmount; uniform float uTime;
      varying vec3 vDir;
      float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = hash21(i); float b = hash21(i + vec2(1.0, 0.0)); float c = hash21(i + vec2(0.0, 1.0)); float d = hash21(i + vec2(1.0, 1.0)); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0; float a = 0.5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        float up = smoothstep(-0.03, 0.8, y);
        vec3 col = mix(uHorizon, uTop, pow(up, 0.72));
        col = mix(col, uBottom, smoothstep(0.0, -0.32, y));
        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        float sunUp = smoothstep(-0.035, 0.04, uSunDir.y);
        float disc = smoothstep(0.99955, 0.99984, sd);
        float halo = pow(sd, 24.0) * 0.24 + pow(sd, 190.0) * 0.58;
        col += uSunColor * (disc * 2.0 + halo) * sunUp * uSunStrength;
        // warm rim near the horizon where the sun sets
        col += uSunColor * pow(sd, 5.0) * (1.0 - smoothstep(0.0, 0.42, y)) * 0.16 * sunUp * uSunStrength;
        // high wispy sky clouds
        vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(clamp(y, -1.0, 1.0)) / 3.14159265 + 0.5);
        vec2 cuv = vec2(uv.x * 7.0 + uTime * 0.006, uv.y * 10.0);
        float cl = fbm(cuv);
        float band = smoothstep(0.52, 0.76, cl + (1.0 - smoothstep(0.05, 0.55, y)) * 0.12) * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.4, 0.92, y) * 0.8);
        col = mix(col, uCloudColor, band * uCloudAmount);
        // stars
        vec2 suv = uv * vec2(230.0, 125.0);
        vec2 cell = floor(suv); vec2 f = fract(suv) - 0.5; float rnd = hash21(cell);
        float star = smoothstep(0.088, 0.0, length(f - (vec2(hash21(cell + 7.3), hash21(cell + 19.2)) - 0.5) * 0.72)) * step(0.972, rnd);
        float twinkle = 0.65 + 0.35 * sin(uTime * 1.6 + rnd * 70.0);
        float seam = smoothstep(0.0, 0.035, uv.x) * smoothstep(1.0, 0.965, uv.x);
        col += vec3(0.86, 0.92, 1.0) * star * twinkle * uStars * smoothstep(0.02, 0.2, y) * seam;
        // a soft crescent moon
        float md = dot(d, normalize(uMoonDir));
        float moonDisc = smoothstep(0.99922, 0.99958, md);
        vec3 offDir = normalize(uMoonDir + vec3(0.012, -0.009, 0.0));
        float cut = smoothstep(0.99928, 0.9996, dot(d, offDir));
        col = mix(col, vec3(1.0, 0.94, 0.78), moonDisc * (1.0 - cut * 0.78) * uMoonAmount);
        col += vec3(0.72, 0.82, 1.0) * pow(max(md, 0.0), 70.0) * 0.3 * uMoonAmount * uMoonAmount;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export class SkySystem {
  constructor(scene, renderer, camera, world, opts = {}) {
    this.scene = scene; this.renderer = renderer; this.camera = camera; this.world = world;
    this.lowPower = !!opts.lowPower;
    this.mix = { clear: 1, cloudy: 0, rain: 0 };
    this.target = { clear: 1, cloudy: 0, rain: 0 };
    this.targetWeather = 'clear';
    this.elapsed = 0;
    this.env = null;
    this.lastHours = 10;

    // --- dome ---
    this.skyMat = buildSkyMaterial();
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(350, 48, 28), this.skyMat);
    this.dome.frustumCulled = false; this.dome.renderOrder = -100; this.dome.name = 'sky-dome';
    scene.add(this.dome);

    // --- lights ---
    this.hemi = new THREE.HemisphereLight(C('#bce2ff'), C('#a4bc94'), 1.08);
    scene.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(C('#fff4d8'), 2.6);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(this.lowPower ? 1024 : 2048, this.lowPower ? 1024 : 2048);
    const sc = this.sunLight.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 170;
    this.sunLight.shadow.bias = -0.0006; this.sunLight.shadow.normalBias = 0.045; this.sunLight.shadow.radius = 2.2;
    this.sunLight.target.position.set(0, 0, 0);
    scene.add(this.sunLight, this.sunLight.target);

    // --- ambient grain / fog ---
    scene.fog = new THREE.FogExp2(C('#d8effb'), 0.0025);

    // --- 3D cloud clusters ---
    this.cloudRoot = new THREE.Group(); this.cloudRoot.name = '3d-clouds'; scene.add(this.cloudRoot);
    this.fairCloudMat = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 1, metalness: 0, transparent: true, opacity: 0.82, depthWrite: false, emissive: '#ffe8ca', emissiveIntensity: 0.2, fog: false });
    this.stormCloudMat = new THREE.MeshStandardMaterial({ color: '#7e8a9f', roughness: 1, metalness: 0, transparent: true, opacity: 0, depthWrite: false, emissive: '#1c2940', emissiveIntensity: 0.18, fog: false });
    this.clouds = [];
    const prng = (() => { let s = 987654321; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
    const puffGeo = new THREE.IcosahedronGeometry(1, 2);
    const addCloud = (kind, x, y, z, scale, speed) => {
      const g = new THREE.Group(); g.position.set(x, y, z); this.cloudRoot.add(g);
      const n = 6 + Math.floor(prng() * 3);
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1) - 0.5) * 2;
        const m = new THREE.Mesh(puffGeo, kind === 'fair' ? this.fairCloudMat : this.stormCloudMat);
        m.position.set(u * scale * 1.3 + (prng() - 0.5) * scale * 0.7, (prng() - 0.35) * scale * 0.35, (prng() - 0.5) * scale * 0.7);
        const rad = scale * (0.5 + (1 - Math.abs(u)) * 0.45 + prng() * 0.18);
        m.scale.set(rad * (1.25 + prng() * 0.5), rad * (0.6 + prng() * 0.2), rad * (0.85 + prng() * 0.3));
        m.rotation.set(prng() * 2, prng() * 2, prng() * 2); m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; g.add(m);
      }
      this.clouds.push({ node: g, kind, speed, baseX: x, span: 190 });
    };
    // fair-weather clouds: soft & spaced out
    for (const [x, y, z, s, sp] of [[-62, 33, -34, 7.0, 0.55], [-30, 41, -58, 8.5, 0.38], [4, 32, -24, 6.2, 0.72], [30, 38, -48, 9.0, 0.42], [62, 34, -28, 7.0, 0.6], [84, 43, -60, 8.0, 0.33], [-84, 45, -52, 8.5, 0.36], [-8, 48, -72, 10.0, 0.3], [48, 46, -62, 8.0, 0.34], [-45, 30, -18, 5.2, 0.48]]) addCloud('fair', x, y, z, s, sp);
    // heavier rain clouds: lower, larger, slower
    for (const [x, y, z, s, sp] of [[-55, 26, -38, 11.0, 0.32], [-18, 30, -48, 13.0, 0.25], [18, 27, -36, 10.0, 0.36], [48, 31, -52, 12.0, 0.27], [78, 29, -40, 11.0, 0.3], [-82, 30, -58, 12.0, 0.26], [0, 36, -70, 14.0, 0.22], [36, 25, -22, 8.8, 0.28]]) addCloud('storm', x, y, z, s, sp);

    // --- 3D rain ---
    this.rainGroup = new THREE.Group(); this.rainGroup.name = '3d-rain'; scene.add(this.rainGroup);
    const N = this.lowPower ? 300 : 640;
    this.rainCount = N;
    // A slightly tapered prism reads as a splash of light against the dark cloud; these are actual 3D meshes.
    const dropGeo = new THREE.CylinderGeometry(0.011, 0.034, 0.84, 4, 1, true);
    this.rainMat = new THREE.MeshBasicMaterial({ color: '#d7ecff', transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.rain = new THREE.InstancedMesh(dropGeo, this.rainMat, N); this.rain.frustumCulled = false; this.rain.renderOrder = 8; this.rain.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rainGroup.add(this.rain);
    this.drops = [];
    const drand = (() => { let s = 135792468; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
    for (let i = 0; i < N; i++) this.drops.push({ x: (drand() - 0.5) * 42, z: (drand() - 0.5) * 40, phase: drand(), speed: 16 + drand() * 11, s: 0.6 + drand() * 0.8, len: 0.6 + drand() * 0.75 });
    // splash rings on the ground (thin 3D rings)
    const SN = this.lowPower ? 36 : 64;
    this.splashCount = SN;
    const ringGeo = new THREE.RingGeometry(0.055, 0.085, 16); ringGeo.rotateX(-Math.PI / 2);
    this.splashMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    this.splash = new THREE.InstancedMesh(ringGeo, this.splashMat, SN); this.splash.frustumCulled = false; this.splash.renderOrder = 7; this.splash.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.splashGroup = new THREE.Group(); this.splashGroup.add(this.splash); scene.add(this.splashGroup);
    this.splashes = [];
    for (let i = 0; i < SN; i++) this.splashes.push({ x: (drand() - 0.5) * 26, z: (drand() - 0.5) * 24, phase: drand(), speed: 1.3 + drand() * 1.7, s: 0.7 + drand() * 0.9 });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._col = new THREE.Color();
    this.setWeather('clear', true);
  }

  setWeather(type, instant = false) {
    if (!['clear', 'cloudy', 'rain'].includes(type)) type = 'clear';
    this.targetWeather = type;
    this.target = { clear: type === 'clear' ? 1 : 0, cloudy: type === 'cloudy' ? 1 : 0, rain: type === 'rain' ? 1 : 0 };
    if (instant) { this.mix = { ...this.target }; }
  }
  getMix() { return { ...this.mix }; }
  getRainAmount() { return this.mix.rain; }
  /** for test/preview: jump to a weather mix */
  setInstant(type) { this.setWeather(type, true); }

  _computeEnv(hours) {
    const base = sampleTime(hours);
    const { clear, cloudy, rain } = this.mix;
    const cf = THREE.MathUtils.clamp(cloudy * 0.72 + rain * 0.97, 0, 1);
    const grayTop = C('#7f90ab').multiplyScalar(0.16 + (1 - base.nightness) * 0.84);
    const grayHorizon = C('#b0b8c7').multiplyScalar(0.24 + (1 - base.nightness) * 0.76);
    const e = { ...base };
    e.top = base.top.clone().lerp(grayTop, cf * 0.76);
    e.horizon = base.horizon.clone().lerp(grayHorizon, cf * 0.74);
    e.bottom = base.bottom.clone().lerp(grayHorizon, cf * 0.62);
    e.cloudColor = base.cloudColor.clone().lerp(C('#8493a8').multiplyScalar(0.25 + (1 - base.nightness) * 0.75), cf * 0.7);
    e.cloudEmissive = base.cloudEmissive.clone().lerp(C('#202b3d'), cf * 0.65);
    e.cloudEm = base.cloudEm * (1 - cf * 0.35);
    e.sunI = base.sunI * (1 - cf * 0.56);
    e.hemiI = base.hemiI * (1 - cf * 0.05);
    e.stars = base.stars * (1 - cf * 0.96);
    e.moon = base.moon * (1 - cf * 0.9);
    e.fogColor = base.fogColor.clone().lerp(C('#8f9cb1').multiplyScalar(0.22 + (1 - base.nightness) * 0.78), cf * 0.72);
    e.fogD = base.fogD + cf * 0.0032 + rain * 0.0011;
    e.exposure = base.exposure - cf * 0.008 + 0.035;
    e.cloudFactor = cf;
    e.rainAmount = rain;
    e.cloudyAmount = cloudy;
    e.skyCloudAmount = 0.2 + clear * 0.03 + cloudy * 0.44 + rain * 0.62;
    e.nightness = base.nightness;
    e.lampOn = THREE.MathUtils.clamp(base.nightness * 1.08 + cf * 0.24 + rain * 0.16, 0, 1);
    // ocean colours settle into grey-blue in bad weather
    const seaGray = C('#6e8499').multiplyScalar(0.22 + (1 - base.nightness) * 0.78);
    for (const key of ['seaShallow', 'seaDeep', 'seaFoam', 'seaGlow']) {
      e[key] = base[key].clone().lerp(seaGray, cf * (key === 'seaFoam' ? 0.42 : 0.55));
    }
    e.rainColor = base.cloudColor.clone().lerp(C('#d8ecff'), 0.75);
    e.rainColor.lerp(C('#ffd6c8'), (base.nightness > 0.15 && base.nightness < 0.6) ? 0.35 : 0.05);
    return e;
  }

  update(dt, elapsed, hours, focus) {
    this.elapsed = elapsed; this.lastHours = hours;
    // smooth weather transitions over roughly 7 seconds
    const k = 1 - Math.exp(-dt / 5.2);
    for (const w of ['clear', 'cloudy', 'rain']) this.mix[w] += (this.target[w] - this.mix[w]) * k;
    const sum = this.mix.clear + this.mix.cloudy + this.mix.rain || 1; this.mix.clear /= sum; this.mix.cloudy /= sum; this.mix.rain /= sum;
    const env = this._computeEnv(hours); this.env = env;
    const sunDir = sunDirection(hours);
    const visualSun = sunVisualDirection(hours);
    env.sunDir = sunDir.clone(); const sunY = sunDir.y;
    const fx = focus?.x ?? 0, fy = focus?.y ?? 0, fz = focus?.z ?? 0;

    // ----- sky dome -----
    this.dome.position.copy(this.camera.position);
    const u = this.skyMat.uniforms;
    u.uTop.value.copy(env.top); u.uHorizon.value.copy(env.horizon); u.uBottom.value.copy(env.bottom);
    u.uSunDir.value.copy(visualSun); u.uSunColor.value.copy(env.sunColor); u.uSunStrength.value = THREE.MathUtils.clamp((env.sunI / 2.6) * 1.25, 0.0, 1.15);
    u.uMoonDir.value.copy(MOON_DIR); u.uMoonAmount.value = env.moon; u.uStars.value = env.stars;
    u.uCloudColor.value.copy(env.cloudColor).lerp(env.horizon, 0.22); u.uCloudAmount.value = env.skyCloudAmount; u.uTime.value = elapsed;

    // ----- lights & fog -----
    this.hemi.color.copy(env.hemiSky); this.hemi.groundColor.copy(env.hemiGround); this.hemi.intensity = env.hemiI;
    const dayLight = smooth(-0.03, 0.13, sunY);
    const weatherLight = 1 - env.cloudFactor * 0.5;
    this.sunLight.target.position.set(fx, 0, fz);
    if (dayLight > 0.02) {
      this.sunLight.color.copy(env.sunColor);
      this.sunLight.intensity = env.sunI * smooth(-0.01, 0.14, sunY) * weatherLight;
      this.sunLight.position.set(fx + sunDir.x * 74, Math.max(6, sunY * 74) + 12, fz + sunDir.z * 74);
    } else {
      this.sunLight.color.set('#a8c4ff');
      this.sunLight.intensity = (0.42 + env.moon * 0.1) * weatherLight;
      this.sunLight.position.set(fx + MOON_DIR.x * 72, 42, fz + MOON_DIR.z * 72);
    }
    this.renderer.toneMappingExposure = env.exposure;
    this.scene.fog.color.copy(env.fogColor); this.scene.fog.density = env.fogD;

    // ----- clouds -----
    this.fairCloudMat.color.copy(env.cloudColor); this.fairCloudMat.emissive.copy(env.cloudEmissive); this.fairCloudMat.emissiveIntensity = env.cloudEm; this.fairCloudMat.opacity = Math.max(0, 0.82 * (1 - this.mix.rain * 0.94) * (1 - this.mix.cloudy * 0.38) * (0.05 + 0.95 * (1 - env.nightness)));
    this.stormCloudMat.color.copy(C('#8390a5').multiplyScalar(0.22 + (1 - env.nightness) * 0.78));
    this.stormCloudMat.emissive.copy(env.cloudEmissive); this.stormCloudMat.emissiveIntensity = env.cloudEm; this.stormCloudMat.opacity = Math.min(1, env.cloudFactor * 1.08);
    const fairVisible = this.fairCloudMat.opacity > 0.035; const stormVisible = this.stormCloudMat.opacity > 0.035;
    for (const c of this.clouds) {
      const vis = c.kind === 'fair' ? fairVisible : stormVisible; c.node.visible = vis; if (!vis) continue;
      c.node.position.x += c.speed * dt; if (c.node.position.x > 95) c.node.position.x = -95;
    }

    // ----- world & ocean -----
    if (this.world) {
      const su = this.world.seaUniforms;
      if (su) { su.uShallow.value.copy(env.seaShallow); su.uDeep.value.copy(env.seaDeep); su.uFoam.value.copy(env.seaFoam); su.uGlow.value.copy(env.seaGlow); su.uNight.value = env.nightness; su.uRain.value = env.rainAmount; }
    }

    // ----- rain -----
    const activeDrops = Math.min(this.rainCount, Math.ceil(this.rainCount * Math.min(1, env.rainAmount * 1.13)));
    this.rain.visible = activeDrops > 0; this.rain.count = activeDrops;
    if (activeDrops > 0) {
      this.rainMat.color.copy(env.rainColor); this.rainMat.opacity = 0.44 + 0.18 * env.rainAmount;
      this._e.set(0.08, 0, -0.17); this._q.setFromEuler(this._e);
      for (let i = 0; i < activeDrops; i++) {
        const d = this.drops[i];
        let cyc = (d.phase * 26 - elapsed * d.speed) % 26; if (cyc < 0) cyc += 26;
        const yy = cyc + 0.2;
        this._p.set(fx + d.x - yy * 0.17, yy, fz + d.z - yy * 0.05);
        this._s.set(d.s, d.s * d.len, d.s);
        this._m.compose(this._p, this._q, this._s); this.rain.setMatrixAt(i, this._m);
      }
      this.rain.instanceMatrix.needsUpdate = true;
    }
    const activeSplash = Math.min(this.splashCount, Math.floor(this.splashCount * Math.min(1, env.rainAmount * 1.2)));
    this.splash.visible = activeSplash > 0; this.splash.count = activeSplash;
    if (activeSplash > 0) {
      for (let i = 0; i < activeSplash; i++) {
        const s = this.splashes[i]; let life = (elapsed * s.speed * 0.55 + s.phase) % 1;
        const wx = fx + s.x, wz = fz + s.z; const gy = this.world?.groundHeightAt ? this.world.groundHeightAt(wx, wz) : 0.05;
        this._p.set(wx, gy + 0.035, wz);
        const sc = (0.34 + life * 3.1) * s.s; this._s.set(sc, 1, sc); this._q.identity();
        this._m.compose(this._p, this._q, this._s); this.splash.setMatrixAt(i, this._m);
        const fade = Math.sin(life * Math.PI) * (1 - life * 0.35); this._col.setRGB(fade * 0.85, fade * 0.94, fade); this.splash.setColorAt(i, this._col);
      }
      this.splash.instanceMatrix.needsUpdate = true; if (this.splash.instanceColor) this.splash.instanceColor.needsUpdate = true;
    }
    return env;
  }
}

export { MOON_DIR };
