import * as THREE from 'three';
import {
  computeColorLuminance,
  computeStickerDimensions,
  computeVinylStickerGeometryLayout,
  normalizeHexColor,
  StickerBounds,
  StickerStyle,
} from '../simulation/acKinematics';

export interface StickerTextureResult {
  texture: THREE.CanvasTexture;
  bounds: StickerBounds;
}

export interface VinylStickerTextureSet {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bounds: StickerBounds;
  dispose: () => void;
}

/** Deterministic micro-grain canvas tile for authentic cast-vinyl laminate texture */
let cachedBumpGrainCanvas: HTMLCanvasElement | null = null;
let cachedRoughGrainCanvas: HTMLCanvasElement | null = null;

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getVinylGrainCanvases(): {
  bumpTile: HTMLCanvasElement;
  roughTile: HTMLCanvasElement;
} {
  if (cachedBumpGrainCanvas && cachedRoughGrainCanvas) {
    return { bumpTile: cachedBumpGrainCanvas, roughTile: cachedRoughGrainCanvas };
  }

  const size = 64;
  const bumpTile = document.createElement('canvas');
  bumpTile.width = size;
  bumpTile.height = size;
  const bCtx = bumpTile.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  const roughTile = document.createElement('canvas');
  roughTile.width = size;
  roughTile.height = size;
  const rCtx = roughTile.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const rand = createSeededRandom(4919);
  for (let i = 0; i < size * size; i++) {
    const n = rand() - 0.5;
    const bVal = Math.max(0, Math.min(255, Math.round(218 + n * 10)));
    const rVal = Math.max(0, Math.min(255, Math.round(168 + n * 14)));
    const p = i * 4;
    bImg.data[p] = bVal;
    bImg.data[p + 1] = bVal;
    bImg.data[p + 2] = bVal;
    bImg.data[p + 3] = 255;

    rImg.data[p] = rVal;
    rImg.data[p + 1] = rVal;
    rImg.data[p + 2] = rVal;
    rImg.data[p + 3] = 255;
  }

  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  cachedBumpGrainCanvas = bumpTile;
  cachedRoughGrainCanvas = roughTile;
  return { bumpTile, roughTile };
}

/**
 * Calibrates bright border colors slightly below digital 100% white so the diffuse vinyl
 * blends physically into the studio lighting while real 3D clearcoat highlights still gleam white.
 */
function calibrateVinylBorderHex(rawHex: string): string {
  const hex = normalizeHexColor(rawHex, '#f2f4f8');
  const lum = computeColorLuminance(hex);
  const factor = lum > 0.78 ? 0.9 : lum > 0.55 ? 0.94 : 1.0;
  const r = Math.min(255, Math.round(parseInt(hex.slice(1, 3), 16) * factor));
  const g = Math.min(255, Math.round(parseInt(hex.slice(3, 5), 16) * factor));
  const b = Math.min(255, Math.round(parseInt(hex.slice(5, 7), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/**
 * Decodes an uploaded image File into an HTMLImageElement.
 */
export async function loadStickerImage(file: File): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Afbeelding kon niet worden geladen.'));
      el.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Decodes a persisted image data URL (PNG/WebP/SVG/JPEG) into an HTMLImageElement.
 */
export async function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Afbeelding kon niet worden geladen.'));
    el.src = dataUrl;
  });
}

/**
 * Converts an uploaded image File into a crisp, alpha-preserving PNG/WebP data URL
 * bounded to 1024px so it persists reliably in localStorage across page reloads.
 */
export async function encodeImageFileToDataUrl(file: File, maxDim = 1024): Promise<string> {
  const img = await loadStickerImage(file);
  const natW = img.naturalWidth || img.width || 512;
  const natH = img.naturalHeight || img.height || 512;

  let w = natW;
  let h = natH;
  if (Math.max(w, h) > maxDim) {
    if (w >= h) {
      w = maxDim;
      h = Math.max(64, Math.round((maxDim * natH) / natW));
    } else {
      h = maxDim;
      w = Math.max(64, Math.round((maxDim * natW) / natH));
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  // Prefer lossless/high-quality WebP with alpha when supported, fallback to PNG
  const webp = canvas.toDataURL('image/webp', 0.92);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/png');
}

/**
 * Generates a sleek, high-craft default architectural showroom vinyl badge canvas
 * so the AC always showcases a realistic glossy vinyl sticker right on initial load
 * until the user replaces it with their own sticker image.
 */
export function createDefaultVinylStickerCanvas(): HTMLCanvasElement {
  const w = 960;
  const h = 540;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich obsidian-navy architectural metallic gradient base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#182131');
  bg.addColorStop(0.55, '#101622');
  bg.addColorStop(1, '#0a0e17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle precision inset framing rule
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(42, 42, w - 84, h - 84, 34);
  ctx.stroke();

  // Warm orange thermal accent bar echoing the Coanda airflow signature
  const barGrad = ctx.createLinearGradient(88, 0, 240, 0);
  barGrad.addColorStop(0, '#f97316');
  barGrad.addColorStop(1, '#fdba74');
  ctx.fillStyle = barGrad;
  ctx.beginPath();
  ctx.roundRect(88, 102, 144, 18, 9);
  ctx.fill();

  // Primary bold typography
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 108px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('STYLISH', 86, 254);

  // Secondary orange architectural sub-label
  ctx.fillStyle = '#fb923c';
  ctx.font = '700 54px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('PRO EDITION', 88, 336);

  // Fine technical footer spec line
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 28px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('COANDA CLIMATE  ·  A+++  INVERTER', 88, 424);

  // Precision circular badge emblem on the right
  const cx = 784;
  const cy = 200;
  const r = 64;
  ctx.strokeStyle = barGrad;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp checkmark inside the badge ring
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy + 2);
  ctx.lineTo(cx - 6, cy + 22);
  ctx.lineTo(cx + 30, cy - 18);
  ctx.stroke();

  return canvas;
}

/**
 * Synthesizes a 3-map physically-based high-DPI vinyl sticker set (colorMap + bumpMap + roughnessMap):
 * - Color map: tight physical ambient-occlusion contact shadow, customizable die-cut vinyl border/stroke,
 *   razor-sharp rounded corners, physically calibrated printed-ink albedo (ZERO fake 2D painted glare).
 * - Bump map: raised perimeter die-cut vinyl bevel ramp so 3D studio lights glint along the physical film edge,
 *   paired with subtle cast-vinyl micro-grain across the laminate face.
 * - Roughness map: smooth calibrated laminate face with slightly matte micro-cut vinyl perimeter.
 */
export function createRealisticVinylStickerTextures(
  source: HTMLImageElement | HTMLCanvasElement,
  style: StickerStyle,
  maxAnisotropy: number,
): VinylStickerTextureSet {
  const natW =
    source instanceof HTMLImageElement
      ? source.naturalWidth || source.width || 512
      : source.width || 512;
  const natH =
    source instanceof HTMLImageElement
      ? source.naturalHeight || source.height || 512
      : source.height || 512;
  const bounds = computeStickerDimensions(natW, natH, 0.56, 0.34);

  const maxCanvasDim = 1024;
  let cw: number;
  let ch: number;
  if (natW >= natH) {
    cw = maxCanvasDim;
    ch = Math.max(256, Math.round((maxCanvasDim * natH) / natW));
  } else {
    ch = maxCanvasDim;
    cw = Math.max(256, Math.round((maxCanvasDim * natW) / natH));
  }

  const layout = computeVinylStickerGeometryLayout(cw, ch, style);
  const { drawX, drawY, drawW, drawH, outerRadius, strokePx, innerX, innerY, innerW, innerH, innerRadius, pad } =
    layout;

  // =========================================================================
  // 1. COLOR MAP (sRGB) — Tight 0.12mm Contact Seam + Die-cut Vinyl + Artwork
  // =========================================================================
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = cw;
  colorCanvas.height = ch;
  const ctx = colorCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, cw, ch);

  // Layer A: Razor-tight ambient-occlusion micro-shadow directly under the 0.12mm cast vinyl edge
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = Math.max(2, Math.round(pad * 0.32));
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, Math.round(pad * 0.12));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.95)';
  ctx.beginPath();
  ctx.roundRect(drawX, drawY, drawW, drawH, outerRadius);
  ctx.fill();
  ctx.restore();

  // Layer B: Hairline direct contact crease along the bottom edge of the die-cut vinyl
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.44)';
  ctx.shadowBlur = Math.max(1, Math.round(pad * 0.12));
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, Math.round(pad * 0.06));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.95)';
  ctx.beginPath();
  ctx.roundRect(drawX, drawY, drawW, drawH, outerRadius);
  ctx.fill();
  ctx.restore();

  // Punch out the interior shadow cleanly so borderless transparent PNGs don't show dark backing
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.roundRect(drawX, drawY, drawW, drawH, outerRadius);
  ctx.fill();
  ctx.restore();

  // Layer C: Solid die-cut vinyl carrier + customizable stroke border (when strokePx > 0)
  if (strokePx > 0) {
    const calibratedBorder = calibrateVinylBorderHex(style.borderColor);
    ctx.save();
    ctx.fillStyle = calibratedBorder;
    ctx.beginPath();
    ctx.roundRect(drawX, drawY, drawW, drawH, outerRadius);
    ctx.fill();
    ctx.restore();
  }

  // Layer D: Clipped high-resolution artwork inside the inner print region
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(innerX, innerY, innerW, innerH, innerRadius);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, innerX, innerY, innerW, innerH);

  // Physically calibrate ink albedo (~93% max reflectance) so digital #FFF doesn't self-glow
  // and real 3D clearcoat studio reflections read brighter than the printed ink
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = 'rgb(238, 240, 244)';
  ctx.fillRect(innerX, innerY, innerW, innerH);
  ctx.restore();

  // Layer E: Subtle physical vinyl film bevel highlight (top-left) & micro-shadow (bottom-right)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(drawX, drawY, drawW, drawH, outerRadius);
  ctx.clip();

  const edgeWidth = Math.max(2, Math.round(Math.min(drawW, drawH) * 0.0045));
  const rimGrad = ctx.createLinearGradient(drawX, drawY, drawX + drawW * 0.35, drawY + drawH);
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  rimGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.0)');
  rimGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.0)');
  rimGrad.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = edgeWidth * 2;
  ctx.beginPath();
  ctx.roundRect(drawX, drawY, drawW, drawH, outerRadius);
  ctx.stroke();
  ctx.restore();

  // =========================================================================
  // 2. BUMP MAP (Linear) — Raised Die-Cut Vinyl Perimeter Bevel + Cast Grain
  // =========================================================================
  const { bumpTile, roughTile } = getVinylGrainCanvases();

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = cw;
  bumpCanvas.height = ch;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#000000';
  bCtx.fillRect(0, 0, cw, ch);

  // Crisp stepped bevel ramp around the outer die-cut silhouette so 3D key/rim lights
  // catch an authentic specular glint along the physical 0.12mm vinyl film edge
  const bevelPx = Math.max(4, Math.round(Math.min(drawW, drawH) * 0.0095));
  const bevelSteps = 5;
  for (let s = 0; s < bevelSteps; s++) {
    const t = (s + 1) / bevelSteps;
    const inset = (s / bevelSteps) * bevelPx;
    const hVal = Math.round(28 + t * 206); // 28 -> 234 crisp raised die-cut shoulder
    bCtx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
    bCtx.beginPath();
    bCtx.roundRect(
      drawX + inset,
      drawY + inset,
      Math.max(4, drawW - inset * 2),
      Math.max(4, drawH - inset * 2),
      Math.max(0, outerRadius - inset),
    );
    bCtx.fill();
  }

  // Fine cast-vinyl micro-grain across the raised plateau
  bCtx.save();
  bCtx.beginPath();
  bCtx.roundRect(
    drawX + bevelPx,
    drawY + bevelPx,
    Math.max(4, drawW - bevelPx * 2),
    Math.max(4, drawH - bevelPx * 2),
    Math.max(0, outerRadius - bevelPx),
  );
  bCtx.clip();
  const bumpPattern = bCtx.createPattern(bumpTile, 'repeat');
  if (bumpPattern) {
    bCtx.fillStyle = bumpPattern;
    bCtx.fillRect(drawX, drawY, drawW, drawH);
  }
  bCtx.restore();

  // Ultra-subtle printed-ink edge micro-step where artwork meets die-cut border
  if (strokePx > 2) {
    bCtx.save();
    bCtx.strokeStyle = 'rgba(232, 232, 232, 0.5)';
    bCtx.lineWidth = Math.max(1.5, Math.round(Math.min(drawW, drawH) * 0.002));
    bCtx.beginPath();
    bCtx.roundRect(innerX, innerY, innerW, innerH, innerRadius);
    bCtx.stroke();
    bCtx.restore();
  }

  // =========================================================================
  // 3. ROUGHNESS MAP (Linear) — Smooth Laminate Face + Matte Cut Edge
  // =========================================================================
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = cw;
  roughCanvas.height = ch;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#ffffff';
  rCtx.fillRect(0, 0, cw, ch);

  // Slightly rougher micro-cut outer edge
  rCtx.fillStyle = 'rgb(220, 220, 220)';
  rCtx.beginPath();
  rCtx.roundRect(drawX, drawY, drawW, drawH, outerRadius);
  rCtx.fill();

  // Smooth calibrated vinyl laminate face with fine organic micro-variation
  const edgeBand = Math.max(3, Math.round(bevelPx * 0.75));
  rCtx.save();
  rCtx.beginPath();
  rCtx.roundRect(
    drawX + edgeBand,
    drawY + edgeBand,
    Math.max(4, drawW - edgeBand * 2),
    Math.max(4, drawH - edgeBand * 2),
    Math.max(0, outerRadius - edgeBand),
  );
  rCtx.clip();
  const roughPattern = rCtx.createPattern(roughTile, 'repeat');
  if (roughPattern) {
    rCtx.fillStyle = roughPattern;
    rCtx.fillRect(drawX, drawY, drawW, drawH);
  } else {
    rCtx.fillStyle = 'rgb(168, 168, 168)';
    rCtx.fillRect(drawX, drawY, drawW, drawH);
  }
  rCtx.restore();

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;
  colorMap.generateMipmaps = true;
  colorMap.minFilter = THREE.LinearMipmapLinearFilter;
  colorMap.magFilter = THREE.LinearFilter;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = Math.min(8, maxAnisotropy);
  bumpMap.generateMipmaps = true;
  bumpMap.minFilter = THREE.LinearMipmapLinearFilter;
  bumpMap.magFilter = THREE.LinearFilter;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = Math.min(8, maxAnisotropy);
  roughnessMap.generateMipmaps = true;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.needsUpdate = true;

  return {
    colorMap,
    bumpMap,
    roughnessMap,
    bounds,
    dispose: () => {
      colorMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Renders a decoded logo image (from file or persisted data URL) cleanly at high DPI with
 * full transparency preserved and zero added border/frame for the matte-black/white front panel.
 */
function buildLogoTextureFromImage(
  img: HTMLImageElement,
  maxAnisotropy: number,
): StickerTextureResult {
  const natW = img.naturalWidth || img.width || 512;
  const natH = img.naturalHeight || img.height || 160;
  const bounds = computeStickerDimensions(natW, natH, 0.48, 0.18);

  const maxCanvasDim = 1024;
  let cw: number;
  let ch: number;
  if (natW >= natH) {
    cw = maxCanvasDim;
    ch = Math.max(64, Math.round((maxCanvasDim * natH) / natW));
  } else {
    ch = maxCanvasDim;
    cw = Math.max(64, Math.round((maxCanvasDim * natW) / natH));
  }

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, cw, ch);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, cw, ch);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  return { texture, bounds };
}

export async function createLogoTextureFromDataUrl(
  dataUrl: string,
  maxAnisotropy: number,
): Promise<StickerTextureResult> {
  const img = await loadImageFromDataUrl(dataUrl);
  return buildLogoTextureFromImage(img, maxAnisotropy);
}

export async function createLogoTexture(
  file: File,
  maxAnisotropy: number,
): Promise<StickerTextureResult> {
  const img = await loadStickerImage(file);
  return buildLogoTextureFromImage(img, maxAnisotropy);
}
