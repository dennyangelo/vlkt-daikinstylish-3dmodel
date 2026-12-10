import * as THREE from 'three';
import { computeStickerDimensions, StickerBounds } from '../simulation/acKinematics';

export interface StickerTextureResult {
  texture: THREE.CanvasTexture;
  bounds: StickerBounds;
}

/**
 * Renders any uploaded image file onto a high-DPI canvas with smooth rounded corners
 * ("geronden hoeken") and subtle satin vinyl edge finish for crisp 3D placement above the Daikin logo.
 */
export async function createRoundedStickerTexture(
  file: File,
  maxAnisotropy: number,
): Promise<StickerTextureResult> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Afbeelding kon niet worden geladen.'));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth || img.width || 512;
    const natH = img.naturalHeight || img.height || 512;
    const bounds = computeStickerDimensions(natW, natH, 0.56, 0.34);

    // High-DPI canvas matching the image aspect ratio cleanly (no distortion)
    const maxCanvasDim = 1024;
    let cw: number;
    let ch: number;
    if (natW >= natH) {
      cw = maxCanvasDim;
      ch = Math.max(128, Math.round((maxCanvasDim * natH) / natW));
    } else {
      ch = maxCanvasDim;
      cw = Math.max(128, Math.round((maxCanvasDim * natW) / natH));
    }

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, cw, ch);

    // Smooth anti-aliased rounded corners (18% of shortest edge for unmistakable sleek sticker look)
    const pad = Math.max(6, Math.round(Math.min(cw, ch) * 0.015));
    const drawW = cw - pad * 2;
    const drawH = ch - pad * 2;
    const cornerRadius = Math.round(Math.min(drawW, drawH) * 0.18);

    // Soft subtle sticker contact edge shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = Math.max(4, pad * 0.9);
    ctx.shadowOffsetY = Math.max(1, Math.round(pad * 0.25));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.01)';
    ctx.beginPath();
    ctx.roundRect(pad, pad, drawW, drawH, cornerRadius);
    ctx.fill();
    ctx.restore();

    // Clip to rounded rectangle and draw crisp full-resolution uploaded graphic
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad, pad, drawW, drawH, cornerRadius);
    ctx.clip();

    // Subtle crisp white/light-neutral backing for transparent PNGs or clean full-bleed photos
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, pad, pad, drawW, drawH);

    // Delicate top-edge vinyl highlight & hairline rim for tactile physical realism
    const sheenGrad = ctx.createLinearGradient(pad, pad, pad, pad + drawH * 0.35);
    sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
    sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(pad, pad, drawW, drawH * 0.35);
    ctx.restore();

    // Subtle rounded hairline border so dark stickers still read with clean rounded corners on matte black
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = Math.max(2, Math.round(Math.min(cw, ch) * 0.008));
    ctx.beginPath();
    ctx.roundRect(pad, pad, drawW, drawH, cornerRadius);
    ctx.stroke();
    ctx.restore();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAnisotropy;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;

    return { texture, bounds };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Loads any uploaded logo image (PNG/SVG/JPG/WebP) cleanly at high DPI with full transparency
 * preserved and zero added border/frame so it prints seamlessly onto the matte-black front panel.
 */
export async function createLogoTexture(
  file: File,
  maxAnisotropy: number,
): Promise<StickerTextureResult> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Logo-afbeelding kon niet worden geladen.'));
      el.src = objectUrl;
    });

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
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
