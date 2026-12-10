import {
  AC_COLOR_PRESETS,
  DEFAULT_LOGO_TRANSFORM,
  DEFAULT_STICKER_STYLE,
  DEFAULT_STICKER_TRANSFORM,
  LogoTransform,
  normalizeHexColor,
  StickerStyle,
  VinylFinish,
} from '../simulation/acKinematics';

export type StickerMode = 'default' | 'custom' | 'hidden';

export interface PersistedCustomization {
  stickerMode: StickerMode;
  customStickerDataUrl: string | null;
  customStickerName: string | null;
  stickerTransform: LogoTransform;
  stickerStyle: StickerStyle;
  customLogoDataUrl: string | null;
  customLogoName: string | null;
  logoTransform: LogoTransform;
  acColor: string;
}

const STORAGE_KEY = 'daikin_stylish_studio_customization_v1';

const VALID_FINISHES = new Set<VinylFinish>(['mat', 'satijn', 'glans']);
const VALID_MODES = new Set<StickerMode>(['default', 'custom', 'hidden']);

function sanitizeTransform(raw: unknown, fallback: LogoTransform): LogoTransform {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Record<string, unknown>;
  const xPct = typeof obj.xPct === 'number' && Number.isFinite(obj.xPct) ? obj.xPct : fallback.xPct;
  const yPct = typeof obj.yPct === 'number' && Number.isFinite(obj.yPct) ? obj.yPct : fallback.yPct;
  const scale = typeof obj.scale === 'number' && Number.isFinite(obj.scale) ? obj.scale : fallback.scale;
  return {
    xPct: Math.max(0, Math.min(100, xPct)),
    yPct: Math.max(0, Math.min(100, yPct)),
    scale: Math.max(0.4, Math.min(2.5, scale)),
  };
}

function sanitizeStickerStyle(raw: unknown): StickerStyle {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STICKER_STYLE };
  const obj = raw as Record<string, unknown>;
  const cornerRadiusPct =
    typeof obj.cornerRadiusPct === 'number' && Number.isFinite(obj.cornerRadiusPct)
      ? Math.max(0, Math.min(50, obj.cornerRadiusPct))
      : DEFAULT_STICKER_STYLE.cornerRadiusPct;
  const borderWidthPct =
    typeof obj.borderWidthPct === 'number' && Number.isFinite(obj.borderWidthPct)
      ? Math.max(0, Math.min(100, obj.borderWidthPct))
      : DEFAULT_STICKER_STYLE.borderWidthPct;
  const borderColor =
    typeof obj.borderColor === 'string'
      ? normalizeHexColor(obj.borderColor, DEFAULT_STICKER_STYLE.borderColor)
      : DEFAULT_STICKER_STYLE.borderColor;
  const finish =
    typeof obj.finish === 'string' && VALID_FINISHES.has(obj.finish as VinylFinish)
      ? (obj.finish as VinylFinish)
      : DEFAULT_STICKER_STYLE.finish;
  return { cornerRadiusPct, borderWidthPct, borderColor, finish };
}

export function createDefaultCustomization(): PersistedCustomization {
  return {
    stickerMode: 'default',
    customStickerDataUrl: null,
    customStickerName: null,
    stickerTransform: { ...DEFAULT_STICKER_TRANSFORM },
    stickerStyle: { ...DEFAULT_STICKER_STYLE },
    customLogoDataUrl: null,
    customLogoName: null,
    logoTransform: { ...DEFAULT_LOGO_TRANSFORM },
    acColor: AC_COLOR_PRESETS[0].hex,
  };
}

export function parsePersistedCustomization(rawJson: string | null): PersistedCustomization {
  const defaults = createDefaultCustomization();
  if (!rawJson) return defaults;
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const customStickerDataUrl =
      typeof parsed.customStickerDataUrl === 'string' &&
      parsed.customStickerDataUrl.startsWith('data:image/')
        ? parsed.customStickerDataUrl
        : null;
    const customStickerName =
      typeof parsed.customStickerName === 'string' && parsed.customStickerName.trim().length > 0
        ? parsed.customStickerName.trim()
        : null;

    let stickerMode: StickerMode =
      typeof parsed.stickerMode === 'string' && VALID_MODES.has(parsed.stickerMode as StickerMode)
        ? (parsed.stickerMode as StickerMode)
        : customStickerDataUrl
          ? 'custom'
          : 'default';

    // Never stay in 'custom' mode without an actual image payload
    if (stickerMode === 'custom' && !customStickerDataUrl) {
      stickerMode = 'default';
    }

    const customLogoDataUrl =
      typeof parsed.customLogoDataUrl === 'string' &&
      parsed.customLogoDataUrl.startsWith('data:image/')
        ? parsed.customLogoDataUrl
        : null;
    const customLogoName =
      typeof parsed.customLogoName === 'string' && parsed.customLogoName.trim().length > 0
        ? parsed.customLogoName.trim()
        : null;

    const acColor =
      typeof parsed.acColor === 'string'
        ? normalizeHexColor(parsed.acColor, defaults.acColor)
        : defaults.acColor;

    return {
      stickerMode,
      customStickerDataUrl,
      customStickerName,
      stickerTransform: sanitizeTransform(parsed.stickerTransform, DEFAULT_STICKER_TRANSFORM),
      stickerStyle: sanitizeStickerStyle(parsed.stickerStyle),
      customLogoDataUrl,
      customLogoName,
      logoTransform: sanitizeTransform(parsed.logoTransform, DEFAULT_LOGO_TRANSFORM),
      acColor,
    };
  } catch {
    return defaults;
  }
}

export function loadPersistedCustomization(): PersistedCustomization {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultCustomization();
    }
    return parsePersistedCustomization(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return createDefaultCustomization();
  }
}

export function savePersistedCustomization(state: PersistedCustomization): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gracefully ignore private-mode or quota errors without breaking the 3D scene
  }
}
