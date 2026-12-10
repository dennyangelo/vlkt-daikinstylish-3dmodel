import * as THREE from 'three';
import {
  AC_DIMS,
  clamp,
  computeDischargeAperture,
  computePanelPose,
  computeWindCurvePoints,
  smoothstep,
} from '../simulation/acKinematics';

export interface WindSystemHandle {
  group: THREE.Group;
  setWarmLightScale: (scale: number) => void;
  update: (
    openAmount: number,
    louverPitchRad: number,
    windStrength: number,
    elapsedSec: number,
    dt: number,
  ) => void;
  dispose: () => void;
}

/**
 * Physically-Coupled Volumetric CFD Orange Airflow System:
 * 1) Seamless 3D Volumetric Thermal Vapor Curtain — spans the exact discharge mouth, hugs the
 *    opened Coanda flap tangent, and scrolls smooth 3-octave FBM warm-air gusts (ZERO tape edges!).
 * 2) 11 Sculpted Tapered Glass-Silk Aerodynamic Streamlines — physically born inside the open
 *    Coanda aperture, dynamically scaling thickness/reach with the real flap opening (0..100%).
 */
const STREAMLINE_COUNT = 11;
const LENGTH_SEGMENTS = 72;
const CROSS_VERTS = 5;
const PLUME_WIDTH_SEGS = 28;
const PLUME_LEN_SEGS = 44;

// Pre-allocated scratch helpers (zero per-frame allocations)
const _p0 = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _side = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _upAlt = new THREE.Vector3(1, 0, 0);
const _normal = new THREE.Vector3();
const _rotSide = new THREE.Vector3();
const _rotNorm = new THREE.Vector3();

interface FlowStreamline {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  controlPoints: THREE.Vector3[];
  curve: THREE.CatmullRomCurve3;
  baseWidth: number;
  camberDepth: number;
  rollBase: number;
  twistRate: number;
}

const STREAMLINE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vNormalView = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

// Refined aerodynamic streamline shader with organic FBM softness (never looks like stiff plastic tape)
const STREAMLINE_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uSpeed;
  uniform float uPhase;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.123);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    // Calm rolling airflow pulses flowing seamlessly from the opened Coanda flap
    float flow = vUv.x * 1.45 - uTime * (0.48 + uSpeed * 0.34) + uPhase;
    float gustA = 0.5 + 0.5 * sin(flow * 6.2831853);
    float gustB = vnoise(vec2(vUv.x * 4.0 - uTime * (0.75 + uSpeed * 0.45) + uPhase, vUv.y * 2.2));
    float gust = smoothstep(0.1, 0.92, gustA * 0.62 + gustB * 0.38);

    // Subtle curved Fresnel sheen for silky 3D depth
    float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
    float sheen = pow(1.0 - ndotv, 1.8);

    vec3 deepOrange  = vec3(0.95, 0.30, 0.02);
    vec3 brightAmber = vec3(1.00, 0.50, 0.08);
    vec3 warmGold    = vec3(1.00, 0.78, 0.34);

    vec3 col = mix(deepOrange, brightAmber, smoothstep(0.04, 0.52, vUv.x));
    col = mix(col, warmGold, gust * 0.42 + sheen * 0.32);

    // Ultra-soft Gaussian cross-section feathering so streamlines melt seamlessly into the plume
    float crossBell = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265);
    crossBell = pow(crossBell, 2.3);

    // Seamless emergence right inside the open discharge mouth & long airy fade-out
    float entryFade = smoothstep(0.0, 0.16, vUv.x);
    float tailFade = pow(1.0 - smoothstep(0.26, 1.0, vUv.x), 1.55);

    float alpha = crossBell * entryFade * tailFade * mix(0.22, 1.0, gust) * uOpacity;
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col * clamp(alpha, 0.0, 0.55), clamp(alpha, 0.0, 0.55));
  }
`;

// Volumetric Thermal Air-Curtain Plume Shader (seamless continuous warm airflow body emerging from nozzle)
const VOLUMETRIC_PLUME_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VOLUMETRIC_PLUME_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSpeed;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.123);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.05 + vec2(9.1, 4.7);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    // vUv.x = along airflow (0 = outlet mouth, 1 = far room), vUv.y = across AC width (0..1)
    float flowX = vUv.x * 2.2 - uTime * (0.55 + uSpeed * 0.4);
    float n1 = fbm(vec2(flowX, vUv.y * 3.4));
    float n2 = fbm(vec2(flowX * 1.35 + 2.1, vUv.y * 4.8 + n1 * 0.72));
    float gustWave = 0.5 + 0.5 * sin(vUv.x * 7.5 - uTime * (1.8 + uSpeed * 1.1) + n1 * 2.6);
    float vapor = smoothstep(0.16, 0.86, n1 * 0.45 + n2 * 0.35 + gustWave * 0.2);

    // Soft smooth side walls (zero hard rectangular edges!)
    float widthMask = pow(sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265), 0.78);
    float entryMask = smoothstep(0.0, 0.12, vUv.x);
    float exitMask = pow(1.0 - smoothstep(0.18, 0.96, vUv.x), 1.5);

    vec3 warmCore = vec3(0.96, 0.34, 0.03);
    vec3 softAmber = vec3(1.00, 0.62, 0.20);
    vec3 col = mix(warmCore, softAmber, smoothstep(0.06, 0.78, vUv.x) * 0.6 + n2 * 0.4);

    float alpha = widthMask * entryMask * exitMask * (0.3 + 0.7 * vapor) * uOpacity;
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col * clamp(alpha, 0.0, 0.36), clamp(alpha, 0.0, 0.36));
  }
`;

function createCamberedStreamlineGeo(): THREE.BufferGeometry {
  const vertexCount = (LENGTH_SEGMENTS + 1) * CROSS_VERTS;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  for (let s = 0; s <= LENGTH_SEGMENTS; s++) {
    const u = s / LENGTH_SEGMENTS;
    for (let c = 0; c < CROSS_VERTS; c++) {
      const v = c / (CROSS_VERTS - 1);
      const vi = s * CROSS_VERTS + c;
      uvs[vi * 2 + 0] = u;
      uvs[vi * 2 + 1] = v;
    }

    if (s < LENGTH_SEGMENTS) {
      for (let c = 0; c < CROSS_VERTS - 1; c++) {
        const a = s * CROSS_VERTS + c;
        const b = a + 1;
        const d = (s + 1) * CROSS_VERTS + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createPlumeSheetGeo(): THREE.BufferGeometry {
  const cols = PLUME_WIDTH_SEGS + 1;
  const rows = PLUME_LEN_SEGS + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const u = r / PLUME_LEN_SEGS;
    for (let c = 0; c < cols; c++) {
      const v = c / PLUME_WIDTH_SEGS;
      const vi = r * cols + c;
      uvs[vi * 2 + 0] = u;
      uvs[vi * 2 + 1] = v;
    }
    if (r < PLUME_LEN_SEGS) {
      for (let c = 0; c < PLUME_WIDTH_SEGS; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function createOrangeWindSystem(): WindSystemHandle {
  const group = new THREE.Group();
  group.name = 'OrangeWindSystem';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Seamless Volumetric Warm-Air Plume Curtain (2 slightly offset depth sheets for rich 3D volume)
  const plumeSheets: { geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial; layerShift: number }[] = [];
  for (let layer = 0; layer < 2; layer++) {
    const geo = createPlumeSheetGeo();
    geometries.push(geo);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uSpeed: { value: 1 },
      },
      vertexShader: VOLUMETRIC_PLUME_VERTEX_SHADER,
      fragmentShader: VOLUMETRIC_PLUME_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    materials.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4 + layer;
    group.add(mesh);

    plumeSheets.push({ geo, mat, layerShift: layer === 0 ? 0.0 : 0.04 });
  }

  const centerControlPts = Array.from({ length: 10 }, () => new THREE.Vector3());
  const centerCurve = new THREE.CatmullRomCurve3(centerControlPts, false, 'centripetal', 0.5);

  // 2. 11 Physically-Coupled Sculpted Aerodynamic Streamlines
  const streamlines: FlowStreamline[] = [];
  for (let i = 0; i < STREAMLINE_COUNT; i++) {
    const geo = createCamberedStreamlineGeo();
    geometries.push(geo);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uSpeed: { value: 1 },
        uPhase: { value: i * 0.47 },
      },
      vertexShader: STREAMLINE_VERTEX_SHADER,
      fragmentShader: STREAMLINE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    materials.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    group.add(mesh);

    const controlPoints = Array.from({ length: 10 }, () => new THREE.Vector3());
    const curve = new THREE.CatmullRomCurve3(controlPoints, false, 'centripetal', 0.5);

    const u = (i / (STREAMLINE_COUNT - 1)) * 2 - 1;
    streamlines.push({
      mesh,
      geometry: geo,
      material: mat,
      controlPoints,
      curve,
      baseWidth: 0.074 + (i % 3) * 0.02,
      camberDepth: 0.018,
      rollBase: u * 0.34 + (i % 2 === 0 ? 0.18 : -0.18),
      twistRate: (i % 2 === 0 ? 1 : -1) * 0.46,
    });
  }

  // Real warm orange airflow bounce light illuminating the underside Coanda flap & dark architectural wall
  const warmGlowLight = new THREE.PointLight(0xff6b1c, 0, 5.2, 1.8);
  group.add(warmGlowLight);
  let warmLightScale = 1.0;
  const setWarmLightScale = (scale: number) => {
    warmLightScale = clamp(scale, 0.15, 1.5);
  };

  const updateStreamlineGeometry = (sl: FlowStreamline, apertureScale: number) => {
    const posAttr = sl.geometry.attributes.position as THREE.BufferAttribute;
    const normAttr = sl.geometry.attributes.normal as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const normArr = normAttr.array as Float32Array;

    const scaleByOpening = 0.42 + 0.58 * apertureScale;

    for (let s = 0; s <= LENGTH_SEGMENTS; s++) {
      const t = s / LENGTH_SEGMENTS;
      sl.curve.getPoint(t, _p0);
      sl.curve.getTangent(t, _tangent).normalize();

      const refUp = Math.abs(_tangent.y) > 0.92 ? _upAlt : _up;
      _side.crossVectors(_tangent, refUp).normalize();
      _normal.crossVectors(_side, _tangent).normalize();

      const angle = sl.rollBase + t * sl.twistRate;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      _rotSide
        .set(
          _side.x * cosA + _normal.x * sinA,
          _side.y * cosA + _normal.y * sinA,
          _side.z * cosA + _normal.z * sinA,
        )
        .normalize();

      _rotNorm
        .set(
          -_side.x * sinA + _normal.x * cosA,
          -_side.y * sinA + _normal.y * cosA,
          -_side.z * sinA + _normal.z * cosA,
        )
        .normalize();

      // Starts tightly squeezed at the physical nozzle slit, expands gently into the room, tapers smoothly at tip
      const taper =
        Math.pow(smoothstep(0.0, 0.24, t), 0.7) *
        Math.pow(1.0 - smoothstep(0.45, 1.0, t), 0.78);
      const halfW = sl.baseWidth * scaleByOpening * (0.24 + 1.15 * taper);
      const camber = sl.camberDepth * scaleByOpening * (0.35 + 0.9 * taper);

      for (let c = 0; c < CROSS_VERTS; c++) {
        const vNorm = (c / (CROSS_VERTS - 1)) * 2 - 1;
        const arch = (1 - vNorm * vNorm) * camber;

        const vi = (s * CROSS_VERTS + c) * 3;
        posArr[vi + 0] = _p0.x + _rotSide.x * (vNorm * halfW) + _rotNorm.x * arch;
        posArr[vi + 1] = _p0.y + _rotSide.y * (vNorm * halfW) + _rotNorm.y * arch;
        posArr[vi + 2] = _p0.z + _rotSide.z * (vNorm * halfW) + _rotNorm.z * arch;

        const slopeTilt = vNorm * 0.42;
        const nx = _rotNorm.x + _rotSide.x * slopeTilt;
        const ny = _rotNorm.y + _rotSide.y * slopeTilt;
        const nz = _rotNorm.z + _rotSide.z * slopeTilt;
        const invLen = 1 / Math.hypot(nx, ny, nz);
        normArr[vi + 0] = nx * invLen;
        normArr[vi + 1] = ny * invLen;
        normArr[vi + 2] = nz * invLen;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
  };

  const updatePlumeSheet = (
    geo: THREE.BufferGeometry,
    layerShift: number,
    apertureScale: number,
    flapAngleRad: number,
    windStrength: number,
    elapsedSec: number,
  ) => {
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const cols = PLUME_WIDTH_SEGS + 1;
    const baseHalfW = AC_DIMS.outletWidth * 0.47;
    const expandExtra = (0.36 + 0.2 * windStrength) * apertureScale;

    const normY = Math.cos(flapAngleRad);
    const normZ = Math.sin(flapAngleRad);

    for (let r = 0; r <= PLUME_LEN_SEGS; r++) {
      const t = r / PLUME_LEN_SEGS;
      centerCurve.getPoint(t, _p0);

      const halfW = baseHalfW + expandExtra * Math.pow(t, 1.15);
      // Slight thickness separation between the 2 volumetric sheets as the jet expands
      const layerOffset = layerShift * apertureScale * (0.25 + t * 2.4);
      const waveAmp = 0.055 * apertureScale * smoothstep(0.18, 0.85, t);

      for (let c = 0; c < cols; c++) {
        const vNorm = (c / PLUME_WIDTH_SEGS) * 2 - 1; // -1 .. +1 across width
        const x = vNorm * halfW;
        const ripple =
          Math.sin(t * 5.0 + vNorm * 2.8 - elapsedSec * (1.2 + windStrength * 0.5)) * waveAmp;
        // Subtle arch across width so the thermal plume wraps dimensionally in 3D
        const crossArch = (1 - vNorm * vNorm) * 0.06 * t;

        const vi = (r * cols + c) * 3;
        arr[vi + 0] = x;
        arr[vi + 1] = _p0.y + (layerOffset + ripple + crossArch) * normY;
        arr[vi + 2] = _p0.z + (layerOffset + ripple + crossArch) * normZ;
      }
    }
    posAttr.needsUpdate = true;
  };

  const update = (
    openAmount: number,
    louverPitchRad: number,
    windStrength: number,
    elapsedSec: number,
    _dt: number,
  ) => {
    const pose = computePanelPose(openAmount, louverPitchRad, windStrength);
    const aperture = computeDischargeAperture(pose, openAmount);

    const visibility = aperture.apertureFactor * clamp(windStrength / 0.52, 0, 1.3);
    const isVisible = visibility > 0.008;
    group.visible = isVisible;

    warmGlowLight.position.set(
      0,
      aperture.originY + aperture.dirY * 0.42,
      aperture.originZ + aperture.dirZ * 0.42,
    );
    warmGlowLight.intensity = aperture.apertureFactor * (1.35 + windStrength * 1.45) * warmLightScale;

    if (!isVisible) return;

    const effectiveSpeed = 0.45 + windStrength * 0.52;

    // 1. Update central trajectory & volumetric thermal vapor sheets
    const centerPts = computeWindCurvePoints(
      Math.floor(STREAMLINE_COUNT / 2),
      STREAMLINE_COUNT,
      openAmount,
      louverPitchRad,
      windStrength,
      elapsedSec,
    );
    for (let k = 0; k < centerPts.length; k++) {
      centerControlPts[k].set(0, centerPts[k].y, centerPts[k].z);
    }

    const plumeOpacity = clamp(visibility * 0.42, 0, 0.44);
    for (const sheet of plumeSheets) {
      updatePlumeSheet(
        sheet.geo,
        sheet.layerShift,
        aperture.apertureFactor,
        pose.louverAngleRad,
        windStrength,
        elapsedSec,
      );
      sheet.mat.uniforms.uTime.value = elapsedSec;
      sheet.mat.uniforms.uOpacity.value = plumeOpacity;
      sheet.mat.uniforms.uSpeed.value = effectiveSpeed;
    }

    // 2. Update physically-coupled aerodynamic streamlines
    const streamlineOpacity = clamp(visibility * 0.56, 0, 0.62);
    for (let i = 0; i < STREAMLINE_COUNT; i++) {
      const sl = streamlines[i];
      const pts = computeWindCurvePoints(
        i,
        STREAMLINE_COUNT,
        openAmount,
        louverPitchRad,
        windStrength,
        elapsedSec,
      );
      for (let k = 0; k < pts.length; k++) {
        sl.controlPoints[k].set(pts[k].x, pts[k].y, pts[k].z);
      }

      updateStreamlineGeometry(sl, aperture.apertureFactor);

      sl.material.uniforms.uTime.value = elapsedSec;
      sl.material.uniforms.uOpacity.value = streamlineOpacity;
      sl.material.uniforms.uSpeed.value = effectiveSpeed;
    }
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return { group, setWarmLightScale, update, dispose };
}
