import { useCallback, useEffect, useMemo, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { AcViewport } from './scene/AcViewport';
import { encodeImageFileToDataUrl } from './scene/stickerTexture';
import {
  AC_COLOR_PRESETS,
  AirflowMode,
  CameraPreset,
  CinematicShotId,
  LogoTransform,
  StickerStyle,
  WindIntensity,
} from './simulation/acKinematics';
import {
  loadPersistedCustomization,
  savePersistedCustomization,
  StickerMode,
} from './utils/stickerPersistence';

export default function App() {
  const [initialCustom] = useState(() => loadPersistedCustomization());

  const [targetOpenPercent, setTargetOpenPercent] = useState<number>(100);
  const [liveOpenPercent, setLiveOpenPercent] = useState<number>(12);
  const [intensity, setIntensity] = useState<WindIntensity>('normaal');
  const [airflowMode, setAirflowMode] = useState<AirflowMode>('omlaag');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('cinema');
  const [cinemaShot, setCinemaShot] = useState<CinematicShotId | null>('hero-left');
  const [cameraPresetSeq, setCameraPresetSeq] = useState<number>(0);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  // Sticker & Logo customization — starts with glossy default vinyl sticker (or user's saved own sticker!)
  const [stickerMode, setStickerMode] = useState<StickerMode>(initialCustom.stickerMode);
  const [stickerDataUrl, setStickerDataUrl] = useState<string | null>(
    initialCustom.customStickerDataUrl,
  );
  const [stickerName, setStickerName] = useState<string | null>(initialCustom.customStickerName);
  const [stickerStatus, setStickerStatus] = useState<'none' | 'loaded' | 'error'>(
    initialCustom.stickerMode === 'hidden' ? 'none' : 'loaded',
  );
  const [stickerTransform, setStickerTransform] = useState<LogoTransform>(
    initialCustom.stickerTransform,
  );
  const [stickerStyle, setStickerStyle] = useState<StickerStyle>(initialCustom.stickerStyle);

  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(initialCustom.customLogoDataUrl);
  const [logoName, setLogoName] = useState<string | null>(initialCustom.customLogoName);
  const [logoStatus, setLogoStatus] = useState<'default' | 'loaded' | 'error'>(
    initialCustom.customLogoDataUrl ? 'loaded' : 'default',
  );
  const [logoTransform, setLogoTransform] = useState<LogoTransform>(initialCustom.logoTransform);
  const [acColor, setAcColor] = useState<string>(initialCustom.acColor);

  const isOpen = targetOpenPercent > 5;

  // Automatically persist the user's own sticker, logo, vinyl style, placement & AC color as their permanent default
  useEffect(() => {
    savePersistedCustomization({
      stickerMode,
      customStickerDataUrl: stickerDataUrl,
      customStickerName: stickerName,
      stickerTransform,
      stickerStyle,
      customLogoDataUrl: logoDataUrl,
      customLogoName: logoName,
      logoTransform,
      acColor,
    });
  }, [
    stickerMode,
    stickerDataUrl,
    stickerName,
    stickerTransform,
    stickerStyle,
    logoDataUrl,
    logoName,
    logoTransform,
    acColor,
  ]);

  const handleToggleOpen = useCallback(() => {
    setTargetOpenPercent((prev) => (prev > 5 ? 0 : 100));
  }, []);

  const handleOpenPercentChange = useCallback((pct: number) => {
    setTargetOpenPercent(Math.max(0, Math.min(100, pct)));
  }, []);

  const handleCameraPresetChange = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraPresetSeq((seq) => seq + 1);
  }, []);

  const handleUserOrbitStart = useCallback(() => {
    setCameraPreset((prev) => (prev === 'idle' || prev === 'cinema' ? 'hero' : prev));
  }, []);

  const handleStickerFileSelect = useCallback((file: File | null) => {
    if (!file) {
      setStickerMode('hidden');
      setStickerStatus('none');
      return;
    }

    encodeImageFileToDataUrl(file)
      .then((dataUrl) => {
        setStickerDataUrl(dataUrl);
        setStickerName(file.name);
        setStickerMode('custom');
        setStickerStatus('loaded');
      })
      .catch(() => {
        setStickerStatus('error');
      });
  }, []);

  const handleRestoreDefaultSticker = useCallback(() => {
    setStickerDataUrl(null);
    setStickerName(null);
    setStickerMode('default');
    setStickerStatus('loaded');
  }, []);

  const handleLogoFileSelect = useCallback((file: File | null) => {
    if (!file) {
      setLogoDataUrl(null);
      setLogoName(null);
      setLogoStatus('default');
      return;
    }

    encodeImageFileToDataUrl(file)
      .then((dataUrl) => {
        setLogoDataUrl(dataUrl);
        setLogoName(file.name);
        setLogoStatus('loaded');
      })
      .catch(() => {
        setLogoStatus('error');
      });
  }, []);

  // Keyboard shortcuts: Space = open/close flap, H = toggle Clean shot UI, C = Cinema, 0 = Idle, 1-4 = camera views
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleOpen();
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'c' || e.key === 'C') {
        handleCameraPresetChange('cinema');
      } else if (e.key === '0') {
        handleCameraPresetChange('idle');
      } else if (e.key === '1') {
        handleCameraPresetChange('hero');
      } else if (e.key === '2') {
        handleCameraPresetChange('side');
      } else if (e.key === '3') {
        handleCameraPresetChange('front');
      } else if (e.key === '4') {
        handleCameraPresetChange('closeup');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCameraPresetChange, handleToggleOpen]);

  const controlTarget = useMemo(
    () => ({
      isOpen,
      targetOpenAmount: targetOpenPercent / 100,
      intensity,
      airflowMode,
    }),
    [isOpen, targetOpenPercent, intensity, airflowMode],
  );

  const acStateLabel =
    liveOpenPercent >= 50 ? 'open' : liveOpenPercent <= 5 ? 'closed' : 'transitioning';

  const activeColorLabel =
    AC_COLOR_PRESETS.find((p) => p.hex.toLowerCase() === acColor.toLowerCase())?.label ??
    acColor.toUpperCase();

  return (
    <main
      className="relative h-screen w-screen overflow-hidden bg-[#07090D]"
      data-ac-state={acStateLabel}
      data-open-percent={liveOpenPercent}
      data-wind-intensity={intensity}
      data-airflow-mode={airflowMode}
      data-camera-preset={cameraPreset}
      data-cinema-shot={cinemaShot ?? 'none'}
      data-sticker-mode={stickerMode}
      data-sticker-status={stickerStatus}
      data-sticker-finish={stickerStyle.finish}
      data-sticker-radius={Math.round(stickerStyle.cornerRadiusPct)}
      data-sticker-border={Math.round(stickerStyle.borderWidthPct)}
      data-sticker-border-color={stickerStyle.borderColor}
      data-logo-status={logoStatus}
      data-logo-x={Math.round(logoTransform.xPct)}
      data-logo-y={Math.round(logoTransform.yPct)}
      data-ac-color={acColor}
      data-clean-shot={dockCollapsed ? 'true' : 'false'}
    >
      {/* Full-viewport 3D Three.js Scene */}
      <AcViewport
        controlTarget={controlTarget}
        cameraPreset={cameraPreset}
        cameraPresetSeq={cameraPresetSeq}
        stickerMode={stickerMode}
        stickerDataUrl={stickerDataUrl}
        stickerTransform={stickerTransform}
        stickerStyle={stickerStyle}
        logoDataUrl={logoDataUrl}
        logoTransform={logoTransform}
        acColor={acColor}
        onLiveOpenChange={setLiveOpenPercent}
        onStickerStatusChange={setStickerStatus}
        onLogoStatusChange={setLogoStatus}
        onCinemaShotChange={setCinemaShot}
        onUserOrbitStart={handleUserOrbitStart}
      />

      {/* Minimal Top-Left Architectural Title Lockup (hidden in Clean shot mode) */}
      <header
        aria-hidden={dockCollapsed}
        className={`pointer-events-none fixed left-5 top-5 z-10 transition-opacity duration-200 sm:left-7 sm:top-6 ${
          dockCollapsed ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <h1 className="text-lg font-bold tracking-tight text-[#F4F6FA] sm:text-xl">
          Daikin Stylish
        </h1>
        <div className="mt-0.5 flex items-center gap-2 text-xs font-medium text-[#9BA3B4]">
          <span>{activeColorLabel}</span>
          <span aria-hidden="true">·</span>
          <span>Oranje luchtstroom</span>
        </div>
        {(stickerStatus === 'error' || logoStatus === 'error') && (
          <p className="mt-1.5 text-xs font-medium text-[#F87171]">
            Afbeelding kon niet worden geladen. Kies een PNG, SVG, JPG of WebP bestand.
          </p>
        )}
      </header>

      {/* Collapsible Bottom-Center Control Dock */}
      <ControlDock
        isOpen={isOpen}
        openPercent={targetOpenPercent}
        intensity={intensity}
        airflowMode={airflowMode}
        cameraPreset={cameraPreset}
        dockCollapsed={dockCollapsed}
        stickerMode={stickerMode}
        stickerName={stickerName}
        stickerTransform={stickerTransform}
        stickerStyle={stickerStyle}
        logoName={logoName}
        logoTransform={logoTransform}
        acColor={acColor}
        onToggleOpen={handleToggleOpen}
        onOpenPercentChange={handleOpenPercentChange}
        onIntensityChange={setIntensity}
        onAirflowModeChange={setAirflowMode}
        onCameraPresetChange={handleCameraPresetChange}
        onStickerFileSelect={handleStickerFileSelect}
        onRestoreDefaultSticker={handleRestoreDefaultSticker}
        onStickerTransformChange={setStickerTransform}
        onStickerStyleChange={setStickerStyle}
        onLogoFileSelect={handleLogoFileSelect}
        onLogoTransformChange={setLogoTransform}
        onAcColorChange={setAcColor}
        onToggleDockCollapsed={() => setDockCollapsed((prev) => !prev)}
      />
    </main>
  );
}
