export type WindIntensity = 'laag' | 'normaal' | 'turbo';
export type AirflowMode = 'omlaag' | 'recht' | 'swing';
export type CameraPreset = 'idle' | 'cinema' | 'hero' | 'side' | 'front' | 'closeup';

export interface AcControlTarget {
  isOpen: boolean;
  /** Manual override 0..1 when dragging slider, otherwise derived from isOpen */
  targetOpenAmount: number;
  intensity: WindIntensity;
  airflowMode: AirflowMode;
}

export interface AcSimState {
  openAmount: number;
  windStrength: number;
  louverPitchRad: number;
  fanAngleRad: number;
  swingPhase: number;
  elapsed: number;
}

export interface PanelPose {
  /** Subtle upward/outward tilt of front panel around top horizontal rail */
  frontCoverTiltRad: number;
  /** Forward glide (+Z) of front panel */
  frontCoverOffsetZ: number;
  /** Upward lift (+Y) of front panel exposing lower Coanda mouth */
  frontCoverOffsetY: number;
  /** Exact physical angle (rad) of the bottom Coanda louver flap (0 = flush sealed) */
  louverAngleRad: number;
  /** Secondary inner deflector vane angle */
  innerDeflectorRad: number;
  /** Concealed motorized rail angle */
  hingeArmAngleRad: number;
  /** Subtle diffused warm tint inside the dark discharge nozzle */
  interiorGlow: number;
}

export interface DischargeAperture {
  /** Exact 3D launch origin centered inside the physical gap above the opened Coanda flap */
  originY: number;
  originZ: number;
  /** Exact unit launch direction parallel to the opened Coanda louver surface */
  dirY: number;
  dirZ: number;
  /** Physical opening fraction 0..1 governing jet thickness and reach */
  apertureFactor: number;
  /** Tip position of the opened Coanda flap (for clearance validation) */
  flapTipY: number;
  flapTipZ: number;
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface StickerBounds {
  width: number;
  height: number;
}

export interface LogoTransform {
  /** Horizontal placement percentage along the front panel (0 = left edge, 100 = right edge) */
  xPct: number;
  /** Vertical placement percentage along the front panel (0 = bottom edge, 100 = top edge) */
  yPct: number;
  /** Scale multiplier (0.4 .. 2.5) */
  scale: number;
}

export interface DecalPlacement {
  x: number;
  y: number;
  z: number;
  rotY: number;
  width: number;
  height: number;
}

export const DEFAULT_LOGO_TRANSFORM: LogoTransform = {
  xPct: 4.5,
  yPct: 2.5,
  scale: 1.0,
};

export const DEFAULT_STICKER_TRANSFORM: LogoTransform = {
  xPct: 4.5,
  yPct: 21,
  scale: 1.0,
};

export type VinylFinish = 'mat' | 'satijn' | 'glans';

export interface StickerStyle {
  /** Corner roundness as percentage of shortest sticker side (0 = sharp, 50 = pill/circle) */
  cornerRadiusPct: number;
  /** Outer die-cut stroke/border thickness (0 = borderless, 100 = thick die-cut vinyl border) */
  borderWidthPct: number;
  /** Hex color for the vinyl stroke/border */
  borderColor: string;
  /** Physical vinyl laminate finish affecting 3D studio clearcoat & specular rolloff */
  finish: VinylFinish;
}

export const DEFAULT_STICKER_STYLE: StickerStyle = {
  cornerRadiusPct: 16,
  borderWidthPct: 14,
  borderColor: '#f2f4f8',
  finish: 'glans',
};

export interface VinylStrokePreset {
  id: string;
  label: string;
  hex: string;
}

export const VINYL_STROKE_PRESETS: VinylStrokePreset[] = [
  { id: 'wit', label: 'Wit', hex: '#f2f4f8' },
  { id: 'zwart', label: 'Zwart', hex: '#10131a' },
  { id: 'oranje', label: 'Oranje', hex: '#f97316' },
  { id: 'zilver', label: 'Zilver', hex: '#b8c0cc' },
];

export interface VinylPbrSpec {
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  envMapIntensity: number;
  specularIntensity: number;
  bumpScale: number;
  sheen: number;
}

export interface VinylStickerLayout {
  pad: number;
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  outerRadius: number;
  strokePx: number;
  innerX: number;
  innerY: number;
  innerW: number;
  innerH: number;
  innerRadius: number;
}

export interface AcColorPreset {
  id: string;
  label: string;
  hex: string;
}

export const AC_COLOR_PRESETS: AcColorPreset[] = [
  { id: 'matzwart', label: 'Matzwart', hex: '#101217' },
  { id: 'wit', label: 'Wit', hex: '#f0f0ee' },
  { id: 'zilver', label: 'Zilver', hex: '#b6bcc6' },
  { id: 'grafiet', label: 'Grafiet', hex: '#282c34' },
];

export interface AcFinishPalette {
  shellHex: string;
  chassisHex: string;
  sheenHex: string;
  grooveHex: string;
  isLight: boolean;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  envMapIntensity: number;
  specularIntensity: number;
}

export interface StudioLightingRig {
  exposure: number;
  hemiIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  keyIntensity: number;
  keyColorHex: string;
  keyPos: [number, number, number];
  rimIntensity: number;
  rimColorHex: string;
  kickerIntensity: number;
  kickerColorHex: string;
  underFillIntensity: number;
  underFillColorHex: string;
  softboxIntensity: number;
  /** Localized studio key softbox spotlight creating natural spatial falloff across light/white panels */
  studioSpotIntensity: number;
  studioSpotPos: [number, number, number];
  /** Scales warm orange bounce light so white louvers get a realistic amber kiss without blowing out */
  warmGlowScale: number;
}

export function normalizeHexColor(raw: string, fallback = '#101217'): string {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((c) => c + c)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  return fallback;
}

export function computeColorLuminance(hexRaw: string): number {
  const hex = normalizeHexColor(hexRaw);
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function scaleHexBrightness(hex: string, factor: number, add = 0): string {
  const n = normalizeHexColor(hex);
  const r = clamp(Math.round(parseInt(n.slice(1, 3), 16) * factor + add), 0, 255);
  const g = clamp(Math.round(parseInt(n.slice(3, 5), 16) * factor + add), 0, 255);
  const b = clamp(Math.round(parseInt(n.slice(5, 7), 16) * factor + add), 0, 255);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function lerpHexColor(hexA: string, hexB: string, tRaw: number): string {
  const t = clamp(tRaw, 0, 1);
  const a = normalizeHexColor(hexA);
  const b = normalizeHexColor(hexB);
  const ar = parseInt(a.slice(1, 3), 16);
  const ag = parseInt(a.slice(3, 5), 16);
  const ab = parseInt(a.slice(5, 7), 16);
  const br = parseInt(b.slice(1, 3), 16);
  const bg = parseInt(b.slice(3, 5), 16);
  const bb = parseInt(b.slice(5, 7), 16);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

/**
 * Computes physically accurate PBR finish parameters for any chosen AC color:
 * - Matte Black: velvety anodized/bead-blasted dark shell catching crisp silver studio rim highlights
 * - Pure White: physically grounded PBR matte-satin ABS albedo (~0.84x reflectance) with zero metalness
 *   and satin micro-clearcoat so lit curves gleam bright white while shaded faces show sculptural form
 * - Silver / Custom: balanced satin architectural finish
 */
export function computeAcFinishPalette(hexRaw: string): AcFinishPalette {
  const inputHex = normalizeHexColor(hexRaw);
  const lum = computeColorLuminance(inputHex);
  const isLight = lum > 0.56;
  const isVeryLight = lum > 0.8;
  const isDeepDark = lum < 0.14;

  // Real physical white ABS has ~65% linear reflectance so specular highlights stay brighter than diffuse
  const shellHex = isVeryLight ? scaleHexBrightness(inputHex, 0.8) : inputHex;

  const chassisHex = isVeryLight
    ? scaleHexBrightness(inputHex, 0.64)
    : isLight
      ? scaleHexBrightness(inputHex, 0.8)
      : isDeepDark
        ? '#090b0f'
        : scaleHexBrightness(inputHex, 0.72);
  const sheenHex = isVeryLight
    ? '#f7f9fc'
    : isLight
      ? scaleHexBrightness(inputHex, 1.02, 4)
      : isDeepDark
        ? '#2c3340'
        : scaleHexBrightness(inputHex, 1.35, 16);
  // Crisp recessed ambient-occlusion groove depth so the brow hairline reads realistically on White too
  const grooveHex = isVeryLight ? '#1c2029' : isLight ? '#343a45' : '#020305';

  return {
    shellHex,
    chassisHex,
    sheenHex,
    grooveHex,
    isLight,
    metalness: isVeryLight ? 0.0 : isLight ? 0.12 : isDeepDark ? 0.08 : 0.05,
    roughness: isVeryLight ? 0.38 : isLight ? 0.34 : isDeepDark ? 0.44 : 0.45,
    clearcoat: isVeryLight ? 0.3 : isLight ? 0.12 : isDeepDark ? 0.02 : 0.06,
    clearcoatRoughness: isVeryLight ? 0.22 : isLight ? 0.38 : 0.56,
    sheen: isVeryLight ? 0.03 : isLight ? 0.12 : isDeepDark ? 0.16 : 0.2,
    envMapIntensity: isVeryLight ? 0.2 : isLight ? 0.42 : isDeepDark ? 0.42 : 0.44,
    specularIntensity: isVeryLight ? 0.56 : isLight ? 0.58 : isDeepDark ? 0.68 : 0.56,
  };
}

/**
 * Calibrates the studio lighting rig smoothly to the luminance of the chosen AC finish:
 * - Dark finishes (Matzwart/Grafiet) get high-contrast cool-silver rim lighting so edges pop off the black wall.
 * - Light finishes (Wit/Zilver) replace flat uniform directional flood with a sculpted grazing studio softbox
 *   spotlight so the white ABS front panel exhibits rich photographic light-to-shadow gradient modeling.
 */
export function computeStudioLightingForColor(hexRaw: string): StudioLightingRig {
  const lum = computeColorLuminance(hexRaw);
  const t = smoothstep(0.18, 0.76, lum);
  const mix = (a: number, b: number) => a + (b - a) * t;

  return {
    exposure: mix(1.08, 0.98),
    hemiIntensity: mix(0.38, 0.18),
    hemiSkyHex: lerpHexColor('#9fb4d8', '#eaf0f8', t),
    hemiGroundHex: lerpHexColor('#1a1518', '#151a24', t),
    keyIntensity: mix(2.2, 0.36),
    keyColorHex: lerpHexColor('#f6f8ff', '#fdfbf7', t),
    keyPos: [mix(2.4, 3.2), mix(5.2, 6.2), mix(3.2, 1.1)],
    rimIntensity: mix(2.55, 0.32),
    rimColorHex: lerpHexColor('#cbe0ff', '#d0dff5', t),
    kickerIntensity: mix(1.75, 0.2),
    kickerColorHex: lerpHexColor('#e2ecff', '#f5f8fc', t),
    underFillIntensity: mix(0.42, 0.01),
    underFillColorHex: lerpHexColor('#ffe7d6', '#ffe9d6', t),
    softboxIntensity: mix(2.1, 0.38),
    studioSpotIntensity: mix(0.0, 6.6),
    studioSpotPos: [-2.65, 2.55, 2.35],
    warmGlowScale: mix(1.0, 0.36),
  };
}

export const INTENSITY_MULTIPLIER: Record<WindIntensity, number> = {
  laag: 0.58,
  normaal: 1.0,
  turbo: 1.5,
};

/**
 * Exact Daikin Stylish FTXA-BB physical dimensions (798 x 295 x 189 mm at 1 unit = 25 cm)
 * Shared as single source of truth between 3D AC geometry and airflow physics.
 */
export const AC_DIMS = {
  width: 3.2,
  height: 1.18,
  depth: 0.74,
  browRatio: 0.165,
  frontPanelThickness: 0.046,
  outletWidth: 2.52,
  // Exact bottom Coanda louver hinge coordinates in AC local space
  louverHingeY: -0.556,
  louverHingeZ: 0.162,
  louverChord: 0.162,
} as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent exponential damping */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * Math.max(0, dt)));
}

/**
 * Realistic motorized stepper actuation: caps maximum travel speed (units/sec)
 * while easing gently into the target stop so neither opening/closing nor
 * louver rotation ever jerks or snaps.
 */
export function stepMotorizedValue(
  current: number,
  target: number,
  maxSpeedPerSec: number,
  softnessLambda: number,
  dt: number,
): number {
  const safeDt = Math.max(0, dt);
  const diff = target - current;
  if (Math.abs(diff) < 1e-5) return target;
  const dampedStep = diff * (1 - Math.exp(-softnessLambda * safeDt));
  const maxStep = maxSpeedPerSec * safeDt;
  const next = current + clamp(dampedStep, -maxStep, maxStep);
  if (Math.abs(target - next) < 1e-4) return target;
  return next;
}

/**
 * Computes the desired fully-open Coanda louver angle (radians) based on airflow mode.
 * 0.34 rad (~19 deg) = gentle horizontal breeze ("Recht")
 * 0.94 rad (~54 deg) = warm downward Coanda sweep ("Omlaag")
 */
export function computeTargetLouverPitch(
  airflowMode: AirflowMode,
  swingPhase: number,
): number {
  if (airflowMode === 'recht') {
    return 0.34;
  }
  if (airflowMode === 'omlaag') {
    return 0.94;
  }
  // Smooth continuous Coanda sweep between horizontal (0.34 rad) and downward (0.98 rad)
  const wave = 0.5 + 0.5 * Math.sin(swingPhase);
  return 0.34 + wave * 0.64;
}

/**
 * Computes the authentic physical pose of the Daikin Stylish (FTXA-BB):
 * During normal operation the main front panel remains completely fixed & flush,
 * and ONLY the bottom motorized Coanda louver flap (+ inner deflector) opens and pivots.
 */
export function computePanelPose(
  openAmountRaw: number,
  louverPitchRad: number,
  windStrengthRaw: number,
): PanelPose {
  const open = clamp(openAmountRaw, 0, 1);
  const wind = clamp(windStrengthRaw, 0, 2);

  const flapCurve = smoothstep(0.0, 1.0, open);

  // Authentic Daikin Stylish: front panel stays 100% closed & flush during operation
  const frontCoverTiltRad = 0;
  const frontCoverOffsetZ = 0;
  const frontCoverOffsetY = 0;

  // Bottom Coanda louver flap physically pivots from 0 (flush sealed) to the exact selected airflow pitch
  const targetOpenFlapAngle = clamp(louverPitchRad, 0.3, 1.05);
  const louverAngleRad = targetOpenFlapAngle * flapCurve;
  const innerDeflectorRad = louverAngleRad * 0.82;

  const hingeArmAngleRad = 0;
  const interiorGlow = smoothstep(0.08, 0.72, open) * clamp(0.22 + wind * 0.18, 0, 0.5);

  return {
    frontCoverTiltRad,
    frontCoverOffsetZ,
    frontCoverOffsetY,
    louverAngleRad,
    innerDeflectorRad,
    hingeArmAngleRad,
    interiorGlow,
  };
}

/**
 * Computes the exact physical discharge mouth aperture and aerodynamic launch vector
 * directly from the real-time position of the Coanda louver flap, guaranteeing the wind
 * physically hugs and follows the opened flap at every single opening percentage (0%..100%).
 */
export function computeDischargeAperture(
  pose: PanelPose,
  openAmountRaw: number,
): DischargeAperture {
  const open = clamp(openAmountRaw, 0, 1);
  const theta = pose.louverAngleRad;

  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  // Exact world-local tip of the opened Coanda flap
  const flapTipY = AC_DIMS.louverHingeY - AC_DIMS.louverChord * sinT;
  const flapTipZ = AC_DIMS.louverHingeZ + AC_DIMS.louverChord * cosT;

  // Air emerges right along the upper/inner Coanda surface of the flap, offset cleanly into the open gap
  // above the flap blade (along flap upward normal: (cosT, sinT)) so it NEVER clips the flap or front cover.
  const apertureFactor = smoothstep(0.04, 1.0, open);
  const normalClearance = 0.016 + 0.036 * apertureFactor;
  const alongChord = AC_DIMS.louverChord * 0.78;

  const originY = AC_DIMS.louverHingeY - alongChord * sinT + normalClearance * cosT;
  const originZ = AC_DIMS.louverHingeZ + alongChord * cosT + normalClearance * sinT;

  // Launch direction is strictly parallel to the Coanda flap surface: (0, -sinT, +cosT)
  const dirY = -sinT;
  const dirZ = cosT;

  return {
    originY,
    originZ,
    dirY,
    dirZ,
    apertureFactor,
    flapTipY,
    flapTipZ,
  };
}

/** Cross-flow fan drum angular velocity (rad/s) */
export function computeFanAngularVelocity(
  openAmount: number,
  intensity: WindIntensity,
): number {
  const openGate = smoothstep(0.06, 0.45, openAmount);
  return openGate * 13.0 * INTENSITY_MULTIPLIER[intensity];
}

/**
 * Generates physically-coupled 3D airflow trajectory points launched directly out of the
 * opened Coanda discharge slit tangent to the actual flap angle, then curving gracefully
 * with gentle warm-air buoyancy and serene wind-gust undulation.
 */
export function computeWindCurvePoints(
  streamIndex: number,
  totalStreams: number,
  openAmountRaw: number,
  louverPitchRad: number,
  windStrengthRaw: number,
  timeSec: number,
): Vec3Tuple[] {
  const open = clamp(openAmountRaw, 0, 1);
  const strength = clamp(windStrengthRaw, 0.1, 2.0);

  const pose = computePanelPose(open, louverPitchRad, strength);
  const aperture = computeDischargeAperture(pose, open);

  const u = totalStreams <= 1 ? 0 : (streamIndex / (totalStreams - 1)) * 2 - 1; // -1 .. +1
  const halfSpan = AC_DIMS.outletWidth * 0.44;
  const startX = u * halfSpan;

  // Slight vertical staggering within the physical open gap (tightly squeezed when partially open!)
  const layerSlot = ((streamIndex % 3) - 1) * (0.012 * aperture.apertureFactor);
  const startY = aperture.originY + layerSlot * Math.cos(pose.louverAngleRad);
  const startZ = aperture.originZ + layerSlot * Math.sin(pose.louverAngleRad);

  // Reach scales smoothly with both physical aperture opening AND fan speed
  const reach = (1.55 + strength * 0.82) * (0.14 + 0.86 * Math.pow(aperture.apertureFactor, 0.82));

  // Calm lateral jet expansion as the air leaves the nozzle and mixes into room air
  const spreadX = u * (0.32 + 0.22 * strength) * (0.35 + 0.65 * aperture.apertureFactor);

  const phaseSeed = streamIndex * 1.29;
  const waveSpeed = 0.95 + strength * 0.48;
  // Undulation starts at ZERO right inside the nozzle so the jet hugs the flap cleanly,
  // then blooms into calm graceful gusts farther out in the room
  const waveAmpY = (0.095 + 0.028 * strength) * aperture.apertureFactor;
  const waveAmpX = (0.075 + 0.022 * strength) * aperture.apertureFactor;

  const points: Vec3Tuple[] = [];
  const controlCount = 10;

  for (let i = 0; i < controlCount; i++) {
    const t = i / (controlCount - 1); // 0 .. 1 along stream
    const dist = t * reach;

    // For t < 0.22, the air jet travels strictly tangent to the opened Coanda flap!
    // Beyond t > 0.22, gentle room-air expansion, subtle warm buoyancy lift, and serene gust waves emerge.
    const freeAirBlend = smoothstep(0.16, 0.78, t);

    // Base Coanda jet vector strictly following the physical flap angle
    const baseY = startY + aperture.dirY * dist;
    const baseZ = startZ + aperture.dirZ * dist;

    // Gentle warm-air buoyancy curve & subtle forward glide as velocity dissipates in the room
    const warmBuoyancyY = Math.pow(t, 2.25) * (0.38 * aperture.apertureFactor);
    const forwardGlideZ = Math.pow(t, 1.8) * (0.24 * Math.abs(aperture.dirY) * reach);

    const gustWaveY =
      Math.sin(t * Math.PI * 1.65 - timeSec * waveSpeed + phaseSeed) * waveAmpY * freeAirBlend;
    const gustWaveX =
      Math.cos(t * Math.PI * 1.35 - timeSec * (waveSpeed * 0.8) + phaseSeed * 0.8) *
      waveAmpX *
      freeAirBlend;

    const x = startX + spreadX * Math.pow(t, 1.2) + gustWaveX;
    const y = baseY + warmBuoyancyY + gustWaveY;
    const z = baseZ + forwardGlideZ;

    points.push({ x, y, z });
  }

  return points;
}

/**
 * Fits an uploaded sticker image proportionally inside the dedicated zone above the Daikin logo.
 */
export function computeStickerDimensions(
  imageWidth: number,
  imageHeight: number,
  maxWidth = 0.56,
  maxHeight = 0.36,
): StickerBounds {
  if (!Number.isFinite(imageWidth) || !Number.isFinite(imageHeight) || imageWidth <= 0 || imageHeight <= 0) {
    return { width: maxWidth * 0.8, height: maxHeight * 0.8 };
  }
  const aspect = imageWidth / imageHeight;
  const maxAspect = maxWidth / maxHeight;
  if (aspect >= maxAspect) {
    return { width: maxWidth, height: maxWidth / aspect };
  }
  return { width: maxHeight * aspect, height: maxHeight };
}

/**
 * Computes exact flush 3D coordinates and tangent angle on the curved matte-black front panel
 * for the Daikin or user-imported logo at any user-selected (xPct, yPct, scale).
 */
export function computeFrontPanelDecalPlacement(
  baseBounds: StickerBounds,
  transform: LogoTransform,
  panelWidth: number,
  panelHeight: number,
  surfaceBaseZ: number,
  wrapDepth = 0.032,
): DecalPlacement {
  const safeScale = clamp(transform.scale, 0.4, 2.5);
  const width = clamp(baseBounds.width * safeScale, 0.08, panelWidth - 0.24);
  const height = clamp(baseBounds.height * safeScale, 0.04, panelHeight - 0.14);

  const marginX = 0.018 + width / 2;
  const marginY = 0.032 + height / 2;
  const minX = -panelWidth / 2 + marginX;
  const maxX = panelWidth / 2 - marginX;
  const minY = -panelHeight + marginY;
  const maxY = -marginY;

  const tx = clamp(transform.xPct, 0, 100) / 100;
  const ty = clamp(transform.yPct, 0, 100) / 100;

  const x = minX + tx * Math.max(0, maxX - minX);
  const y = minY + ty * Math.max(0, maxY - minY);

  const halfW = panelWidth / 2;
  const nx = Math.min(1, Math.abs(x) / halfW);
  const wrapZ = Math.pow(nx, 3.2) * wrapDepth;
  // Local derivative of z(x) = -(|x|/halfW)^3.2 * wrapDepth gives exact surface tangent angle
  const dzdx = x === 0 ? 0 : -Math.sign(x) * (3.2 * Math.pow(nx, 2.2) * wrapDepth) / halfW;
  const rotY = -Math.atan(dzdx);

  return {
    x,
    y,
    z: surfaceBaseZ - wrapZ,
    rotY,
    width,
    height,
  };
}

/**
 * Computes physically grounded PBR material parameters for cast/laminated 3M-style vinyl stickers
 * so they react organically to the studio lights on both dark Matte Black and light White AC shells.
 */
export function computeVinylStickerPbr(
  finish: VinylFinish,
  isLightShell: boolean,
): VinylPbrSpec {
  if (finish === 'mat') {
    return {
      roughness: 0.62,
      clearcoat: 0.08,
      clearcoatRoughness: 0.58,
      envMapIntensity: isLightShell ? 0.14 : 0.22,
      specularIntensity: 0.36,
      bumpScale: 0.0032,
      sheen: 0.0,
    };
  }
  if (finish === 'glans') {
    return {
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: isLightShell ? 0.44 : 0.72,
      specularIntensity: 0.96,
      bumpScale: 0.0048,
      sheen: 0.0,
    };
  }
  // Default 'satijn': authentic high-end satin cast architectural vinyl
  return {
    roughness: 0.34,
    clearcoat: 0.58,
    clearcoatRoughness: 0.16,
    envMapIntensity: isLightShell ? 0.28 : 0.44,
    specularIntensity: 0.72,
    bumpScale: 0.0042,
    sheen: 0.0,
  };
}

/**
 * Computes exact pixel geometry (tight margin for 0.12mm vinyl contact micro-shadow,
 * outer rounded corner radius, die-cut border width, and inset graphic clip rect).
 */
export function computeVinylStickerGeometryLayout(
  canvasW: number,
  canvasH: number,
  style: StickerStyle,
): VinylStickerLayout {
  const safeW = Math.max(64, Math.round(canvasW));
  const safeH = Math.max(64, Math.round(canvasH));
  const minSide = Math.min(safeW, safeH);

  // Tight transparent margin for razor-close 0.12mm vinyl contact micro-shadow (no floating halo)
  const pad = Math.max(10, Math.round(minSide * 0.022));
  const drawW = Math.max(16, safeW - pad * 2);
  const drawH = Math.max(16, safeH - pad * 2);
  const drawMin = Math.min(drawW, drawH);

  const radiusFrac = clamp(style.cornerRadiusPct, 0, 50) / 100;
  const outerRadius = Math.round(drawMin * radiusFrac);

  const borderFrac = clamp(style.borderWidthPct, 0, 100) / 100;
  // Max die-cut vinyl border up to 11% of shortest side so artwork always remains prominent
  const strokePx = borderFrac <= 0.001 ? 0 : Math.max(2, Math.round(drawMin * 0.11 * borderFrac));

  const innerX = pad + strokePx;
  const innerY = pad + strokePx;
  const innerW = Math.max(8, drawW - strokePx * 2);
  const innerH = Math.max(8, drawH - strokePx * 2);
  const innerRadius = Math.max(0, outerRadius - strokePx);

  return {
    pad,
    drawX: pad,
    drawY: pad,
    drawW,
    drawH,
    outerRadius,
    strokePx,
    innerX,
    innerY,
    innerW,
    innerH,
    innerRadius,
  };
}

export interface IdleCameraPose {
  position: Vec3Tuple;
  target: Vec3Tuple;
}

export type CinematicShotId =
  | 'hero-left'
  | 'shoulder-glide'
  | 'front-sweep'
  | 'upper-right-arc';

export interface CinematicFrame {
  shotIndex: 0 | 1 | 2 | 3;
  shotId: CinematicShotId;
  /** Progress 0..1 within the current smooth phase */
  shotProgress: number;
  position: Vec3Tuple;
  target: Vec3Tuple;
  /** Cinema lens vertical field of view in degrees */
  fov: number;
  /** Ultra-subtle stabilized gimbal roll angle in radians */
  rollRad: number;
  /** Always 0 for seamless cut-free landing-page continuity */
  cutFadeBlack: number;
}

export const CINEMA_LOOP_DURATION_SEC = 36;

interface CinemaKeyframe {
  pos: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
  rollRad: number;
}

/** Catmull-Rom spline interpolation for a single scalar across 4 control values (centripetal-like calm easing) */
function catmullRomScalar(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * Pure continuous, glacially slow 36-second landing-page hero camera glide (ZERO hard cuts, ZERO black flashes):
 * Smoothly orbits through 4 refined architectural angles via a closed periodic Catmull-Rom spline so it loops
 * imperceptibly forever on a hero landing page:
 *  0. Hero low-left 3/4 (iconic Daikin Stylish showcase framing curved corner, Daikin logo & orange airflow)
 *  1. Intimate low-left oblique glide closer to the rounded shoulder, logo/sticker & Coanda airflow arc
 *  2. Serene wide low-front architectural glide showcasing the full monolithic unit & warm thermal curtain
 *  3. Graceful upper-right 3/4 return sweep highlighting the top fillet & brow hairline back into Hero 3/4
 */
export function computeCinematicSequenceFrame(
  elapsedSec: number,
  focusWorld: Vec3Tuple,
  hasSticker: boolean,
): CinematicFrame {
  const safeT =
    ((elapsedSec % CINEMA_LOOP_DURATION_SEC) + CINEMA_LOOP_DURATION_SEC) % CINEMA_LOOP_DURATION_SEC;
  const normalized = safeT / CINEMA_LOOP_DURATION_SEC; // 0 .. 1

  const fx = clamp(focusWorld.x * 0.22, -0.35, 0.25);
  const fy = clamp(focusWorld.y * 0.22, -0.08, 0.22);
  const closeZoom = hasSticker ? 0.96 : 1.0;

  const keyframes: CinemaKeyframe[] = [
    // 0: Iconic low-left architectural hero 3/4 (starts right on the money shot!)
    {
      pos: { x: -2.55, y: -0.22, z: 3.92 },
      target: { x: -0.24 + fx * 0.3, y: 0.24 + fy * 0.2, z: 0.22 },
      fov: 32.5,
      rollRad: -0.005,
    },
    // 1: Slow intimate oblique glide showcasing the curved left shoulder, Daikin emblem & sweeping orange Coanda arc
    {
      pos: { x: -3.1 * closeZoom, y: -0.34, z: 2.95 * closeZoom },
      target: { x: -0.38 + fx * 0.55, y: 0.18 + fy * 0.35, z: 0.34 },
      fov: 31.0,
      rollRad: -0.007,
    },
    // 2: Calm wide front-low elevation revealing full monolithic silhouette & cascading orange airflow
    {
      pos: { x: 0.25, y: -0.22, z: 4.55 },
      target: { x: 0.0, y: 0.2, z: 0.24 },
      fov: 32.8,
      rollRad: 0.003,
    },
    // 3: Elevated graceful right 3/4 sweep highlighting the sculpted brow hairline & soft studio light rolloff
    {
      pos: { x: 2.55, y: 0.34, z: 3.98 },
      target: { x: 0.14, y: 0.3, z: 0.18 },
      fov: 31.6,
      rollRad: 0.006,
    },
  ];

  const count = keyframes.length;
  const scaled = normalized * count;
  const segIdx = Math.floor(scaled) % count;
  const u = scaled - Math.floor(scaled);

  const k0 = keyframes[(segIdx - 1 + count) % count];
  const k1 = keyframes[segIdx];
  const k2 = keyframes[(segIdx + 1) % count];
  const k3 = keyframes[(segIdx + 2) % count];

  // Ultra-subtle organic stabilized gimbal drift so motion feels alive and silky
  const breathX = Math.sin(normalized * Math.PI * 4) * 0.014;
  const breathY = Math.cos(normalized * Math.PI * 2) * 0.012;

  const position: Vec3Tuple = {
    x: catmullRomScalar(k0.pos.x, k1.pos.x, k2.pos.x, k3.pos.x, u) + breathX,
    y: catmullRomScalar(k0.pos.y, k1.pos.y, k2.pos.y, k3.pos.y, u) + breathY,
    z: Math.max(2.35, catmullRomScalar(k0.pos.z, k1.pos.z, k2.pos.z, k3.pos.z, u)),
  };

  const target: Vec3Tuple = {
    x: catmullRomScalar(k0.target.x, k1.target.x, k2.target.x, k3.target.x, u),
    y: catmullRomScalar(k0.target.y, k1.target.y, k2.target.y, k3.target.y, u),
    z: catmullRomScalar(k0.target.z, k1.target.z, k2.target.z, k3.target.z, u),
  };

  const fov = clamp(catmullRomScalar(k0.fov, k1.fov, k2.fov, k3.fov, u), 29.5, 34.5);
  const rollRad = clamp(catmullRomScalar(k0.rollRad, k1.rollRad, k2.rollRad, k3.rollRad, u), -0.012, 0.012);

  const shotIds: CinematicShotId[] = [
    'hero-left',
    'shoulder-glide',
    'front-sweep',
    'upper-right-arc',
  ];

  return {
    shotIndex: segIdx as 0 | 1 | 2 | 3,
    shotId: shotIds[segIdx],
    shotProgress: u,
    position,
    target,
    fov,
    rollRad,
    cutFadeBlack: 0,
  };
}

/**
 * Computes a cinematic, low-angle commercial dolly/crane showcase orbit from left to right
 * centered on the Daikin logo / sticker focal zone:
 * - Looks subtly UP at the wall-mounted Daikin Stylish (real architectural mounting perspective!)
 * - Tighter intimate hero push-in on the left logo/sticker side, gliding smoothly right with a
 *   subtle reveal pullback so the monolithic silhouette and luminous orange airflow feel epic.
 */
export function computeIdleShowcaseCamera(
  elapsedSec: number,
  focusWorld: Vec3Tuple,
  hasSticker: boolean,
): IdleCameraPose {
  // Calm ~18-second full left -> right -> left cinema jib pendulum
  const cycleSpeed = 0.35;
  const sweep = -Math.cos(elapsedSec * cycleSpeed); // -1 (hero low-left) -> +1 (hero low-right)
  const rightProgress = (sweep + 1) * 0.5; // 0 on left, 1 on right

  // Anchor target smoothly on the logo/sticker focal zone while keeping 100% of the AC silhouette framed
  const baseBlend = hasSticker ? 0.36 : 0.4;
  const blendToCenter = baseBlend + rightProgress * 0.2;
  const targetX = focusWorld.x * (1 - blendToCenter) + 0.0 * blendToCenter;
  const targetY = focusWorld.y * 0.58 + 0.18 * 0.42;
  const targetZ = focusWorld.z * 0.72 + 0.12;

  // Dynamic cinema dolly radius: dramatic low-left hero push-in with full-unit framing, graceful pullback rightward
  const leftRadius = hasSticker ? 3.95 : 4.05;
  const rightRadius = hasSticker ? 4.4 : 4.55;
  const radius = leftRadius + (rightRadius - leftRadius) * rightProgress;

  // Sweeping horizontal arc (-35 deg low-left hero to +31 deg low-right hero)
  const yawRad = -0.61 + rightProgress * 1.15;

  // Authentic low-angle architectural hero elevation (looking gently UP at the wall-mounted AC + glowing Coanda wind)
  const lowAngleDrop = -0.5 + rightProgress * 0.16 + Math.sin(rightProgress * Math.PI) * 0.08;
  const elevationY = targetY + lowAngleDrop;

  return {
    position: {
      x: targetX + Math.sin(yawRad) * radius,
      y: elevationY,
      z: targetZ + Math.cos(yawRad) * radius,
    },
    target: {
      x: targetX,
      y: targetY,
      z: targetZ,
    },
  };
}

export function createInitialSimState(startOpen = 0.08): AcSimState {
  return {
    openAmount: clamp(startOpen, 0, 1),
    windStrength: 0.1,
    louverPitchRad: 0.86,
    fanAngleRad: 0,
    swingPhase: 0,
    elapsed: 0,
  };
}

/**
 * Pure simulation step updating cover opening, louver angle, wind intensity, and fan drum rotation.
 */
export function stepAcSimulation(
  state: AcSimState,
  target: AcControlTarget,
  rawDt: number,
): AcSimState {
  const dt = clamp(rawDt, 0, 0.2);
  const desiredOpen = clamp(target.targetOpenAmount, 0, 1);

  // Calm motorized front-cover & Coanda-flap actuation (~3.1s open, ~3.9s close)
  const isClosing = desiredOpen < state.openAmount;
  const coverMaxSpeed = isClosing ? 0.27 : 0.35;
  const coverSoftness = isClosing ? 2.1 : 2.5;
  const nextOpen = stepMotorizedValue(state.openAmount, desiredOpen, coverMaxSpeed, coverSoftness, dt);

  // Real-world calm auto-swing cycle (~16.5s full up-and-down sweep)
  const swingSpeed = target.airflowMode === 'swing' && nextOpen > 0.2 ? 0.38 : 0;
  const nextSwingPhase = state.swingPhase + swingSpeed * dt;

  const targetPitch = computeTargetLouverPitch(target.airflowMode, nextSwingPhase);
  const nextLouverPitch = stepMotorizedValue(state.louverPitchRad, targetPitch, 0.42, 2.2, dt);

  // Wind strength scales with physical opening aperture and spins down gently as the flap closes
  const targetWind =
    smoothstep(0.1, 0.8, nextOpen) * INTENSITY_MULTIPLIER[target.intensity];
  const windLambda = targetWind < state.windStrength ? 2.2 : 2.8;
  const nextWindStrength = damp(state.windStrength, targetWind, windLambda, dt);

  const fanVel = computeFanAngularVelocity(nextOpen, target.intensity);
  const nextFanAngle = (state.fanAngleRad + fanVel * dt) % (Math.PI * 2);

  return {
    openAmount: nextOpen,
    windStrength: nextWindStrength,
    louverPitchRad: nextLouverPitch,
    fanAngleRad: nextFanAngle,
    swingPhase: nextSwingPhase,
    elapsed: state.elapsed + dt,
  };
}
