import * as THREE from 'three';

export interface ProceduralTextureSet {
  matteNoiseBump: THREE.CanvasTexture;
  matteRoughnessMap: THREE.CanvasTexture;
  shellAoMap: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
  daikinLogoMap: THREE.CanvasTexture;
  daikinLogoDarkMap: THREE.CanvasTexture;
  wallPlasterBump: THREE.CanvasTexture;
  wallStudioColorMap: THREE.CanvasTexture;
  wallContactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

/** Deterministic pseudo-random generator for crisp repeatable micro-textures */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * High-resolution fine matte powder-coated micro-grain bump texture
 * matching the velvety matte charcoal finish of the Daikin Stylish unit.
 */
function createMatteNoiseBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  const rand = mulberry32(4219);

  for (let i = 0; i < imgData.data.length; i += 4) {
    const v = Math.floor(118 + rand() * 20);
    imgData.data[i] = v;
    imgData.data[i + 1] = v;
    imgData.data[i + 2] = v;
    imgData.data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 4);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Subtle organic roughness variation across the matte-black polymer shell
 * so studio specular light rolls across the bevels realistically.
 */
function createMatteRoughnessTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#B8B8B8';
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(7331);
  // Broad soft satin variance + micro speckle
  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 40 + rand() * 90;
    const shade = Math.floor(168 + rand() * 28);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${shade},${shade},${shade},0.16)`);
    grad.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Directional fine brushed-aluminum texture for evaporator fins and mechanical hinge linkages.
 */
function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(1309);
  for (let y = 0; y < size; y++) {
    const v = Math.floor(110 + rand() * 36);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 4);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Ultra-crisp 2048x440 brushed-platinum Daikin geometric emblem + wide-tracked wordmark decal
 * engineered to glint authentically on Matte Black and read sharply on White/Silver shells.
 */
function createDaikinLogoTexture(
  maxAnisotropy: number,
  variant: 'light' | 'dark' = 'light',
): THREE.CanvasTexture {
  const width = 2048;
  const height = 440;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  const gx = 28;
  const gy = 68;
  const gs = 304;

  // Iconic Daikin geometric triangular prism — upper facet (cool azure-platinum)
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + gs * 0.98, gy);
  ctx.lineTo(gx + gs * 0.44, gy + gs * 0.55);
  ctx.closePath();
  if (variant === 'light') {
    const upperGrad = ctx.createLinearGradient(gx, gy, gx + gs, gy + gs * 0.55);
    upperGrad.addColorStop(0, '#6BC4F0');
    upperGrad.addColorStop(0.55, '#9BD7F5');
    upperGrad.addColorStop(1, '#58B4E3');
    ctx.fillStyle = upperGrad;
  } else {
    ctx.fillStyle = '#006EB8';
  }
  ctx.fill();

  // Lower prism facet (bright brushed satin-chrome)
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + gs * 0.44, gy + gs * 0.55);
  ctx.lineTo(gx, gy + gs);
  ctx.closePath();
  if (variant === 'light') {
    const lowerGrad = ctx.createLinearGradient(gx, gy, gx + gs * 0.45, gy + gs);
    lowerGrad.addColorStop(0, '#F5F8FC');
    lowerGrad.addColorStop(0.5, '#C8D3E0');
    lowerGrad.addColorStop(1, '#E6EDF6');
    ctx.fillStyle = lowerGrad;
  } else {
    ctx.fillStyle = '#1B9CE0';
  }
  ctx.fill();

  // Crisp metallic brushed-chrome DAIKIN wordmark with clean architectural letter-spacing
  const textX = gx + gs + 68;
  const textY = height * 0.555;
  ctx.font = '800 306px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textBaseline = 'middle';

  if (variant === 'light') {
    const metalGrad = ctx.createLinearGradient(0, gy, 0, gy + gs);
    metalGrad.addColorStop(0, '#F8FAFD');
    metalGrad.addColorStop(0.42, '#DCE3EC');
    metalGrad.addColorStop(0.58, '#BAC4D2');
    metalGrad.addColorStop(1, '#EEF3F9');
    ctx.fillStyle = metalGrad;
  } else {
    ctx.fillStyle = '#1F2633';
  }

  // Draw individual glyphs with crisp wide commercial tracking so it looks bespoke, never cramped
  const letters = ['D', 'A', 'I', 'K', 'I', 'N'];
  const tracking = 26;
  let cursorX = textX;
  for (const ch of letters) {
    ctx.fillText(ch, cursorX, textY);
    cursorX += ctx.measureText(ch).width + tracking;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Subtle architectural Venetian/matte plaster bump map for the gallery studio wall.
 */
function createWallPlasterBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(9001);
  for (let i = 0; i < 85; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 68;
    const shade = Math.floor(118 + rand() * 20);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${shade},${shade},${shade},0.18)`);
    grad.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const imgData = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const delta = Math.floor((rand() - 0.5) * 10);
    const v = Math.max(0, Math.min(255, imgData.data[i] + delta));
    imgData.data[i] = v;
    imgData.data[i + 1] = v;
    imgData.data[i + 2] = v;
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 4);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Soft studio gallery cyclorama lighting gradient for the architectural backdrop wall,
 * creating photorealistic depth behind the matte-black unit and silky orange wind.
 */
function createWallStudioColorTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Deep obsidian dark-studio architectural backdrop with moody commercial spotlight pool
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, '#0D1017');
  baseGrad.addColorStop(0.5, '#090B10');
  baseGrad.addColorStop(1, '#050609');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural gallery key-light halo behind the Daikin Stylish so matte-black silhouette breathes
  const spot = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    24,
    width * 0.5,
    height * 0.46,
    width * 0.42,
  );
  spot.addColorStop(0, 'rgba(48, 58, 76, 0.58)');
  spot.addColorStop(0.45, 'rgba(24, 30, 42, 0.28)');
  spot.addColorStop(1, 'rgba(4, 5, 8, 0.55)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Deep pitch-black architectural ambient-occlusion + directional key-light drop shadow
 * anchoring the wall-mounted Daikin Stylish against the dark obsidian studio wall.
 */
function createWallContactShadowTexture(): THREE.CanvasTexture {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  const layers = [
    { x: 142, y: 128, w: 716, h: 256, blur: 48, alpha: 0.55 },
    { x: 162, y: 124, w: 696, h: 244, blur: 24, alpha: 0.72 },
    { x: 176, y: 122, w: 672, h: 234, blur: 10, alpha: 0.92 },
  ];

  for (const layer of layers) {
    ctx.save();
    ctx.filter = `blur(${layer.blur}px)`;
    ctx.fillStyle = `rgba(0, 0, 0, ${layer.alpha})`;
    ctx.beginPath();
    ctx.roundRect(layer.x, layer.y, layer.w, layer.h, 36);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  const maskGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.22,
    width * 0.5,
    height * 0.5,
    width * 0.48,
  );
  maskGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
  maskGrad.addColorStop(0.72, 'rgba(0, 0, 0, 0.94)');
  maskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Soft studio ambient-occlusion map aligned with the monolithic Daikin shell UV layout:
 * - Canvas Y=0 corresponds to UV v=1 (topY), Canvas Y=height corresponds to UV v=0 (frontBottomY)
 * - Adds realistic subtle recessed contact shadow along the horizontal brow hairline groove,
 *   the downward-facing bottom fillet lip, and the rear wrap-around side flanges.
 */
function createShellAoTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 512;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Crisp bright base with very subtle architectural vertical falloff (top brighter, lower edge gently shaded)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, '#FAFAFA');
  baseGrad.addColorStop(0.55, '#F5F5F5');
  baseGrad.addColorStop(0.92, '#E4E4E4');
  baseGrad.addColorStop(1, '#A8A8A8');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle horizontal contact AO hugging the iconic Daikin brow groove (v ~= 0.83 -> y ~= 0.17 * height)
  const seamCanvasY = height * 0.172;
  const grooveAo = ctx.createLinearGradient(0, seamCanvasY - 22, 0, seamCanvasY + 26);
  grooveAo.addColorStop(0, 'rgba(130, 130, 130, 0)');
  grooveAo.addColorStop(0.42, 'rgba(95, 95, 95, 0.24)');
  grooveAo.addColorStop(0.5, 'rgba(55, 55, 55, 0.56)');
  grooveAo.addColorStop(0.58, 'rgba(95, 95, 95, 0.22)');
  grooveAo.addColorStop(1, 'rgba(130, 130, 130, 0)');
  ctx.fillStyle = grooveAo;
  ctx.fillRect(0, seamCanvasY - 22, width, 48);

  // Gentle rear wrap flange occlusion where the shell meets the recessed perimeter shadow channel
  const leftFlange = ctx.createLinearGradient(0, 0, width * 0.14, 0);
  leftFlange.addColorStop(0, 'rgba(90, 90, 90, 0.42)');
  leftFlange.addColorStop(0.45, 'rgba(120, 120, 120, 0.16)');
  leftFlange.addColorStop(1, 'rgba(150, 150, 150, 0)');
  ctx.fillStyle = leftFlange;
  ctx.fillRect(0, 0, width * 0.14, height);

  const rightFlange = ctx.createLinearGradient(width, 0, width * 0.86, 0);
  rightFlange.addColorStop(0, 'rgba(85, 85, 85, 0.46)');
  rightFlange.addColorStop(0.45, 'rgba(115, 115, 115, 0.18)');
  rightFlange.addColorStop(1, 'rgba(150, 150, 150, 0)');
  ctx.fillStyle = rightFlange;
  ctx.fillRect(width * 0.86, 0, width * 0.14, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.channel = 0;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
  const matteNoiseBump = createMatteNoiseBumpTexture(maxAniso);
  const matteRoughnessMap = createMatteRoughnessTexture(maxAniso);
  const shellAoMap = createShellAoTexture(maxAniso);
  const brushedMetalBump = createBrushedMetalTexture(maxAniso);
  const daikinLogoMap = createDaikinLogoTexture(maxAniso, 'light');
  const daikinLogoDarkMap = createDaikinLogoTexture(maxAniso, 'dark');
  const wallPlasterBump = createWallPlasterBumpTexture(maxAniso);
  const wallStudioColorMap = createWallStudioColorTexture();
  const wallContactShadowMap = createWallContactShadowTexture();

  return {
    matteNoiseBump,
    matteRoughnessMap,
    shellAoMap,
    brushedMetalBump,
    daikinLogoMap,
    daikinLogoDarkMap,
    wallPlasterBump,
    wallStudioColorMap,
    wallContactShadowMap,
    dispose: () => {
      matteNoiseBump.dispose();
      matteRoughnessMap.dispose();
      shellAoMap.dispose();
      brushedMetalBump.dispose();
      daikinLogoMap.dispose();
      daikinLogoDarkMap.dispose();
      wallPlasterBump.dispose();
      wallStudioColorMap.dispose();
      wallContactShadowMap.dispose();
    },
  };
}
