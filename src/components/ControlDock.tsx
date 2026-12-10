import { Dispatch, SetStateAction, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Fan,
  ImagePlus,
  Power,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Tag,
  Video,
  Wind,
  X,
} from 'lucide-react';
import {
  AC_COLOR_PRESETS,
  AirflowMode,
  CameraPreset,
  DEFAULT_LOGO_TRANSFORM,
  DEFAULT_STICKER_STYLE,
  DEFAULT_STICKER_TRANSFORM,
  LogoTransform,
  StickerStyle,
  VINYL_STROKE_PRESETS,
  VinylFinish,
  WindIntensity,
} from '../simulation/acKinematics';
import { StickerMode } from '../utils/stickerPersistence';

export interface ControlDockProps {
  isOpen: boolean;
  openPercent: number;
  intensity: WindIntensity;
  airflowMode: AirflowMode;
  cameraPreset: CameraPreset;
  dockCollapsed: boolean;
  stickerMode: StickerMode;
  stickerName: string | null;
  stickerTransform: LogoTransform;
  stickerStyle: StickerStyle;
  logoName: string | null;
  logoTransform: LogoTransform;
  acColor: string;
  onToggleOpen: () => void;
  onOpenPercentChange: (pct: number) => void;
  onIntensityChange: (intensity: WindIntensity) => void;
  onAirflowModeChange: (mode: AirflowMode) => void;
  onCameraPresetChange: (preset: CameraPreset) => void;
  onStickerFileSelect: (file: File | null) => void;
  onRestoreDefaultSticker: () => void;
  onStickerTransformChange: Dispatch<SetStateAction<LogoTransform>>;
  onStickerStyleChange: Dispatch<SetStateAction<StickerStyle>>;
  onLogoFileSelect: (file: File | null) => void;
  onLogoTransformChange: Dispatch<SetStateAction<LogoTransform>>;
  onAcColorChange: (hex: string) => void;
  onToggleDockCollapsed: () => void;
}

const INTENSITY_OPTIONS: { value: WindIntensity; label: string }[] = [
  { value: 'laag', label: 'Laag' },
  { value: 'normaal', label: 'Normaal' },
  { value: 'turbo', label: 'Turbo' },
];

const AIRFLOW_OPTIONS: { value: AirflowMode; label: string }[] = [
  { value: 'omlaag', label: 'Omlaag' },
  { value: 'recht', label: 'Recht' },
  { value: 'swing', label: 'Swing' },
];

const CAMERA_OPTIONS: { value: CameraPreset; label: string }[] = [
  { value: 'cinema', label: 'Cinema' },
  { value: 'idle', label: 'Idle' },
  { value: 'hero', label: '3/4' },
  { value: 'side', label: 'Zijkant' },
  { value: 'front', label: 'Voor' },
  { value: 'closeup', label: 'Klep' },
];

const VINYL_FINISH_OPTIONS: { value: VinylFinish; label: string }[] = [
  { value: 'mat', label: 'Mat' },
  { value: 'satijn', label: 'Satijn' },
  { value: 'glans', label: 'Glans' },
];

export function ControlDock({
  isOpen,
  openPercent,
  intensity,
  airflowMode,
  cameraPreset,
  dockCollapsed,
  stickerMode,
  stickerName,
  stickerTransform,
  stickerStyle,
  logoName,
  logoTransform,
  acColor,
  onToggleOpen,
  onOpenPercentChange,
  onIntensityChange,
  onAirflowModeChange,
  onCameraPresetChange,
  onStickerFileSelect,
  onRestoreDefaultSticker,
  onStickerTransformChange,
  onStickerStyleChange,
  onLogoFileSelect,
  onLogoTransformChange,
  onAcColorChange,
  onToggleDockCollapsed,
}: ControlDockProps) {
  const stickerInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [activePopover, setActivePopover] = useState<'none' | 'position' | 'color'>('none');
  const [positionTab, setPositionTab] = useState<'logo' | 'sticker'>('sticker');
  const positionPanelOpen = activePopover === 'position';
  const colorPanelOpen = activePopover === 'color';

  const handleStickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file) {
      onStickerFileSelect(file);
      setPositionTab('sticker');
      setActivePopover('position');
    }
    e.target.value = '';
  };

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (file) {
      onLogoFileSelect(file);
    }
    e.target.value = '';
  };

  const isDefaultLogoPos =
    logoTransform.xPct === DEFAULT_LOGO_TRANSFORM.xPct &&
    logoTransform.yPct === DEFAULT_LOGO_TRANSFORM.yPct &&
    logoTransform.scale === DEFAULT_LOGO_TRANSFORM.scale;

  const isDefaultStickerPos =
    stickerTransform.xPct === DEFAULT_STICKER_TRANSFORM.xPct &&
    stickerTransform.yPct === DEFAULT_STICKER_TRANSFORM.yPct &&
    stickerTransform.scale === DEFAULT_STICKER_TRANSFORM.scale;

  const isDefaultStickerStyle =
    stickerStyle.cornerRadiusPct === DEFAULT_STICKER_STYLE.cornerRadiusPct &&
    stickerStyle.borderWidthPct === DEFAULT_STICKER_STYLE.borderWidthPct &&
    stickerStyle.borderColor.toLowerCase() === DEFAULT_STICKER_STYLE.borderColor.toLowerCase() &&
    stickerStyle.finish === DEFAULT_STICKER_STYLE.finish;

  const activeTransform = positionTab === 'logo' ? logoTransform : stickerTransform;
  const activeIsDefault =
    positionTab === 'logo' ? isDefaultLogoPos : isDefaultStickerPos && isDefaultStickerStyle;
  const setActiveTransform =
    positionTab === 'logo' ? onLogoTransformChange : onStickerTransformChange;

  const resetActiveSection = () => {
    if (positionTab === 'logo') {
      onLogoTransformChange({ ...DEFAULT_LOGO_TRANSFORM });
    } else {
      onStickerTransformChange({ ...DEFAULT_STICKER_TRANSFORM });
      onStickerStyleChange({ ...DEFAULT_STICKER_STYLE });
    }
  };

  const handleStrokeColorSelect = (hex: string) => {
    onStickerStyleChange((prev) => ({
      ...prev,
      borderColor: hex,
      borderWidthPct: prev.borderWidthPct === 0 ? 14 : prev.borderWidthPct,
    }));
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center px-3 pb-4 sm:px-5 sm:pb-5"
      data-dock-collapsed={dockCollapsed ? 'true' : 'false'}
    >
      {/* Collapsible Color Picker Popover (Matzwart, Wit, Zilver, Grafiet + custom color) */}
      {!dockCollapsed && colorPanelOpen && (
        <div
          id="ac-color-picker-popover"
          role="dialog"
          aria-label="Airco kleur kiezen"
          className="pointer-events-auto mb-2 w-[min(410px,94vw)] rounded-2xl border border-white/12 bg-[#12161F]/98 p-3.5 shadow-[0_18px_48px_rgba(0,0,0,0.58)]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F1F4F9]">Airco kleur</span>
            <button
              type="button"
              onClick={() => setActivePopover('none')}
              aria-label="Sluit kleurkeuze paneel"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#9AA3B5] hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {AC_COLOR_PRESETS.map((preset) => {
              const active = acColor.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onAcColorChange(preset.hex)}
                  aria-pressed={active}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'border-[#F97316] bg-[#F97316]/16 text-[#FDBA74]'
                      : 'border-white/10 bg-[#1A1F2B] text-[#DCE2EE] hover:bg-[#232A39]'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                    style={{ backgroundColor: preset.hex }}
                    aria-hidden="true"
                  />
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#1A1F2B] px-2.5 py-2">
            <label htmlFor="ac-custom-color-input" className="text-xs font-medium text-[#C8D0DF]">
              Eigen kleur kiezen
            </label>
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular text-[11px] uppercase text-[#9AA3B5]">
                {acColor}
              </span>
              <input
                id="ac-custom-color-input"
                type="color"
                value={acColor}
                onChange={(e) => onAcColorChange(e.target.value)}
                aria-label="Kies eigen kleur voor de airco"
                className="h-7 w-10 cursor-pointer rounded border border-white/20 bg-transparent p-0.5"
              />
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Logo & Vinyl Sticker Studio Popover (solid surface, zero backdrop-filter over WebGL) */}
      {!dockCollapsed && positionPanelOpen && (
        <div
          id="ac-logo-position-popover"
          role="dialog"
          aria-label="Logo en sticker aanpassen"
          className="pointer-events-auto mb-2 w-[min(410px,94vw)] rounded-2xl border border-white/12 bg-[#12161F]/98 p-3.5 shadow-[0_18px_48px_rgba(0,0,0,0.58)]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Kies onderdeel om aan te passen"
              className="flex items-center gap-0.5 rounded-lg bg-[#1A1F2B] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={positionTab === 'logo'}
                onClick={() => setPositionTab('logo')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  positionTab === 'logo'
                    ? 'bg-[#2A3142] text-white shadow-xs'
                    : 'text-[#9AA3B5] hover:text-white'
                }`}
              >
                Logo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={positionTab === 'sticker'}
                onClick={() => setPositionTab('sticker')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  positionTab === 'sticker'
                    ? 'bg-[#2A3142] text-white shadow-xs'
                    : 'text-[#9AA3B5] hover:text-white'
                }`}
              >
                Sticker (Vinyl)
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {!activeIsDefault && (
                <button
                  type="button"
                  onClick={resetActiveSection}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#1A1F2B] px-2 py-1 text-[11px] font-medium text-[#D5DCE8] hover:bg-[#252C3C]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActivePopover('none')}
                aria-label="Sluit positie paneel"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#9AA3B5] hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {positionTab === 'sticker' && (
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#1A1F2B] px-2.5 py-1.5 text-[11px] text-[#9AA3B5]">
              <span className="truncate">
                {stickerMode === 'custom' && stickerName
                  ? `Opgeslagen: ${stickerName}`
                  : stickerMode === 'hidden'
                    ? 'Sticker verborgen'
                    : 'Standaard vinyl sticker actief'}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                {stickerMode === 'hidden' && (
                  <button
                    type="button"
                    onClick={onRestoreDefaultSticker}
                    className="font-semibold text-[#D5DCE8] hover:text-white"
                  >
                    Toon standaard
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => stickerInputRef.current?.click()}
                  className="font-semibold text-[#FB923C] hover:text-[#FDBA74]"
                >
                  {stickerMode === 'custom' ? 'Wijzigen' : 'Eigen sticker'}
                </button>
              </div>
            </div>
          )}

          {/* Position & Size Grid */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#9AA3B5]">
                <label htmlFor="ac-logo-x-slider">Horizontaal</label>
                <span className="font-mono-tabular text-[#F1F4F9]">
                  {Math.round(activeTransform.xPct)}%
                </span>
              </div>
              <input
                id="ac-logo-x-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={activeTransform.xPct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setActiveTransform((prev) => ({ ...prev, xPct: val }));
                }}
                className="ac-slider w-full"
                aria-label={
                  positionTab === 'logo'
                    ? 'Logo horizontale positie'
                    : 'Sticker horizontale positie'
                }
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#9AA3B5]">
                <label htmlFor="ac-logo-y-slider">Verticaal</label>
                <span className="font-mono-tabular text-[#F1F4F9]">
                  {Math.round(activeTransform.yPct)}%
                </span>
              </div>
              <input
                id="ac-logo-y-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={activeTransform.yPct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setActiveTransform((prev) => ({ ...prev, yPct: val }));
                }}
                className="ac-slider w-full"
                aria-label={
                  positionTab === 'logo'
                    ? 'Logo verticale positie'
                    : 'Sticker verticale positie'
                }
              />
            </div>

            <div
              className={`flex flex-col gap-1 ${positionTab === 'logo' ? 'col-span-2' : ''}`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#9AA3B5]">
                <label htmlFor="ac-logo-scale-slider">Grootte</label>
                <span className="font-mono-tabular text-[#F1F4F9]">
                  {Math.round(activeTransform.scale * 100)}%
                </span>
              </div>
              <input
                id="ac-logo-scale-slider"
                type="range"
                min={40}
                max={250}
                step={5}
                value={Math.round(activeTransform.scale * 100)}
                onChange={(e) => {
                  const val = Number(e.target.value) / 100;
                  setActiveTransform((prev) => ({ ...prev, scale: val }));
                }}
                className="ac-slider w-full"
                aria-label={positionTab === 'logo' ? 'Logo grootte' : 'Sticker grootte'}
              />
            </div>

            {positionTab === 'sticker' && (
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#9AA3B5]">
                  <label htmlFor="ac-sticker-radius-slider">Ronde hoeken</label>
                  <span className="font-mono-tabular text-[#F1F4F9]">
                    {Math.round(stickerStyle.cornerRadiusPct)}%
                  </span>
                </div>
                <input
                  id="ac-sticker-radius-slider"
                  type="range"
                  min={0}
                  max={50}
                  step={1}
                  value={Math.round(stickerStyle.cornerRadiusPct)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onStickerStyleChange((prev) => ({
                      ...prev,
                      cornerRadiusPct: val,
                    }));
                  }}
                  className="ac-slider w-full"
                  aria-label="Sticker ronde hoeken"
                />
              </div>
            )}
          </div>

          {/* Vinyl Border / Stroke & Laminate Finish Controls */}
          {positionTab === 'sticker' && (
            <div className="mt-3 space-y-2.5 border-t border-white/10 pt-2.5">
              {/* Die-cut Border / Stroke Thickness + Color */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-[#9AA3B5]">
                  <label htmlFor="ac-sticker-border-slider">Rand (stroke)</label>
                  <span className="font-mono-tabular text-[#F1F4F9]">
                    {stickerStyle.borderWidthPct <= 0
                      ? 'Uit'
                      : `${Math.round(stickerStyle.borderWidthPct)}%`}
                  </span>
                </div>
                <input
                  id="ac-sticker-border-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={2}
                  value={Math.round(stickerStyle.borderWidthPct)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    onStickerStyleChange((prev) => ({
                      ...prev,
                      borderWidthPct: val,
                    }));
                  }}
                  className="ac-slider w-full"
                  aria-label="Sticker randdikte"
                />

                <div className="mt-0.5 flex items-center gap-1.5">
                  {VINYL_STROKE_PRESETS.map((preset) => {
                    const active =
                      stickerStyle.borderWidthPct > 0 &&
                      stickerStyle.borderColor.toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleStrokeColorSelect(preset.hex)}
                        aria-pressed={active}
                        aria-label={`Randkleur ${preset.label}`}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[#F97316] bg-[#F97316]/16 text-[#FDBA74]'
                            : 'border-white/10 bg-[#1A1F2B] text-[#DCE2EE] hover:bg-[#232A39]'
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border border-white/25"
                          style={{ backgroundColor: preset.hex }}
                          aria-hidden="true"
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                  <input
                    id="ac-sticker-stroke-color-input"
                    type="color"
                    value={stickerStyle.borderColor}
                    onChange={(e) => handleStrokeColorSelect(e.target.value)}
                    aria-label="Eigen randkleur kiezen"
                    title="Eigen randkleur kiezen"
                    className="h-7 w-9 shrink-0 cursor-pointer rounded-lg border border-white/15 bg-[#1A1F2B] p-0.5"
                  />
                </div>
              </div>

              {/* Vinyl Laminate Surface Finish */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#9AA3B5]">Vinyl laag</span>
                <div
                  role="group"
                  aria-label="Vinyl afwerking"
                  className="flex items-center gap-0.5 rounded-lg bg-[#1A1F2B] p-0.5"
                >
                  {VINYL_FINISH_OPTIONS.map((opt) => {
                    const active = stickerStyle.finish === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          onStickerStyleChange((prev) => ({ ...prev, finish: opt.value }))
                        }
                        aria-pressed={active}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? 'bg-[#EA580C] text-white shadow-xs'
                            : 'text-[#B2BACB] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Collapse / Expand toggle tab for spotless Clean shot studio framing */}
      <button
        type="button"
        onClick={onToggleDockCollapsed}
        aria-expanded={!dockCollapsed}
        aria-controls="ac-control-dock-panel"
        className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-sm transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316] whitespace-nowrap shrink-0 ${
          dockCollapsed
            ? 'fixed bottom-4 right-5 border-white/12 bg-[#12161F]/80 text-[#C9D1E0] opacity-70 hover:bg-[#191F2C] hover:text-white hover:opacity-100'
            : 'mb-1.5 border-white/12 bg-[#12161F]/95 text-[#DDE3EE] hover:bg-[#1A202D]'
        }`}
      >
        {dockCollapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5 text-[#9AA3B5]" aria-hidden="true" />
            <span>Toon bediening</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5 text-[#9AA3B5]" aria-hidden="true" />
            <span>Clean shot</span>
          </>
        )}
      </button>

      {/* Unified Collapsible Bottom Control Dock (solid dark-studio surface — zero backdrop-filter over WebGL) */}
      <div
        id="ac-control-dock-panel"
        className={`pointer-events-auto w-fit max-w-[min(1340px,96vw)] rounded-2xl border border-white/10 bg-[#11151E]/96 px-3 py-2.5 shadow-[0_18px_48px_rgba(0,0,0,0.55)] transition-all duration-200 ease-out sm:px-3.5 sm:py-3 ${
          dockCollapsed
            ? 'pointer-events-none translate-y-[120%] opacity-0'
            : 'translate-y-0 opacity-100'
        }`}
        aria-hidden={dockCollapsed}
      >
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 xl:flex-nowrap xl:gap-x-3">
          {/* 1. Primary Action: Open / Close Bottom Coanda Flap */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleOpen}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F97316] whitespace-nowrap shrink-0 sm:h-10 sm:px-3.5 sm:text-sm ${
                isOpen
                  ? 'border border-white/14 bg-[#202635] text-white hover:bg-[#2B3347]'
                  : 'bg-[#EA580C] text-white hover:bg-[#F97316]'
              }`}
            >
              <Power className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span>{isOpen ? 'Klep sluiten' : 'Klep openen'}</span>
            </button>

            {/* Manual Flap Opening Slider */}
            <div className="flex flex-col gap-0.5 min-w-[92px] sm:min-w-[100px]">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#9AA3B5]">
                <label htmlFor="ac-open-slider">Opening</label>
                <span className="font-mono-tabular text-[#F1F4F9]">{openPercent}%</span>
              </div>
              <input
                id="ac-open-slider"
                type="range"
                min={0}
                max={100}
                step={1}
                value={openPercent}
                onChange={(e) => onOpenPercentChange(Number(e.target.value))}
                className="ac-slider w-22 sm:w-24"
                aria-label="Klep-opening percentage"
              />
            </div>
          </div>

          <div className="hidden h-7 w-px bg-white/10 xl:block shrink-0" aria-hidden="true" />

          {/* 2. Wind Intensity Segmented Control */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9AA3B5] whitespace-nowrap shrink-0">
              <Wind className="h-3.5 w-3.5 text-[#F97316]" aria-hidden="true" />
              <span className="hidden 2xl:inline">Wind</span>
            </span>
            <div
              role="group"
              aria-label="Windsnelheid"
              className="flex items-center gap-0.5 rounded-lg bg-[#1A1F2B] p-0.5"
            >
              {INTENSITY_OPTIONS.map((opt) => {
                const active = intensity === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onIntensityChange(opt.value)}
                    aria-pressed={active}
                    className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F97316] whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#EA580C] text-white shadow-xs'
                        : 'text-[#B2BACB] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Airflow Direction / Swing Segmented Control */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9AA3B5] whitespace-nowrap shrink-0">
              {airflowMode === 'swing' ? (
                <RotateCw className="h-3.5 w-3.5 text-[#9AA3B5]" aria-hidden="true" />
              ) : (
                <Fan className="h-3.5 w-3.5 text-[#9AA3B5]" aria-hidden="true" />
              )}
              <span className="hidden 2xl:inline">Richting</span>
            </span>
            <div
              role="group"
              aria-label="Luchtstroomrichting"
              className="flex items-center gap-0.5 rounded-lg bg-[#1A1F2B] p-0.5"
            >
              {AIRFLOW_OPTIONS.map((opt) => {
                const active = airflowMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onAirflowModeChange(opt.value)}
                    aria-pressed={active}
                    className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F97316] whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#2A3244] text-white shadow-xs'
                        : 'text-[#B2BACB] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hidden h-7 w-px bg-white/10 xl:block shrink-0" aria-hidden="true" />

          {/* 4. Camera View Presets */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#9AA3B5] whitespace-nowrap shrink-0">
              <Video className="h-3.5 w-3.5 text-[#9AA3B5]" aria-hidden="true" />
            </span>
            <div
              role="group"
              aria-label="Camerastandpunt"
              className="flex items-center gap-0.5 rounded-lg bg-[#1A1F2B] p-0.5"
            >
              {CAMERA_OPTIONS.map((opt) => {
                const active = cameraPreset === opt.value;
                const isCinema = opt.value === 'cinema';
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onCameraPresetChange(opt.value)}
                    aria-pressed={active}
                    className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F97316] whitespace-nowrap shrink-0 ${
                      active
                        ? isCinema
                          ? 'bg-[#EA580C] text-white shadow-xs'
                          : 'bg-[#2A3244] text-white shadow-xs'
                        : 'text-[#B2BACB] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="hidden h-7 w-px bg-white/10 xl:block shrink-0" aria-hidden="true" />

          {/* 5. AC Finish Color Picker (Matzwart, Wit, Zilver, Grafiet, or any custom color) */}
          <button
            type="button"
            onClick={() => setActivePopover((prev) => (prev === 'color' ? 'none' : 'color'))}
            aria-expanded={colorPanelOpen}
            aria-controls="ac-color-picker-popover"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F97316] whitespace-nowrap shrink-0 ${
              colorPanelOpen
                ? 'border-[#F97316]/60 bg-[#F97316]/16 text-[#FDBA74]'
                : 'border-white/12 bg-[#1A1F2B] text-[#DCE2EE] hover:bg-[#242B3B]'
            }`}
            title="Airco kleur kiezen (wit, matzwart of eigen kleur)"
          >
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30"
              style={{ backgroundColor: acColor }}
              aria-hidden="true"
            />
            <span>Kleur</span>
          </button>

          {/* 6. Custom Daikin Logo File Import + Position Controls */}
          <div className="flex items-center gap-1 shrink-0">
            <input
              ref={logoInputRef}
              id="ac-logo-file-input"
              type="file"
              accept="image/*"
              onChange={handleLogoChange}
              className="sr-only"
              aria-label="Eigen logo importeren"
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F97316] whitespace-nowrap shrink-0 ${
                logoName
                  ? 'border-[#F97316]/50 bg-[#F97316]/16 text-[#FDBA74] hover:bg-[#F97316]/24'
                  : 'border-white/12 bg-[#1A1F2B] text-[#DCE2EE] hover:bg-[#242B3B]'
              }`}
              title={logoName ? `Eigen logo: ${logoName}` : 'Eigen Daikin-logo importeren'}
            >
              <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="max-w-[74px] truncate">{logoName ? logoName : 'Logo'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePopover((prev) => (prev === 'position' ? 'none' : 'position'));
              }}
              aria-expanded={positionPanelOpen}
              aria-controls="ac-logo-position-popover"
              aria-label="Logo en sticker positie aanpassen"
              title="Logo & vinyl sticker aanpassen"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F97316] shrink-0 ${
                positionPanelOpen || !isDefaultLogoPos || !isDefaultStickerPos || !isDefaultStickerStyle
                  ? 'border-[#F97316]/55 bg-[#F97316]/16 text-[#FDBA74]'
                  : 'border-white/12 bg-[#1A1F2B] text-[#A8B1C4] hover:bg-[#242B3B] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            {logoName && (
              <button
                type="button"
                onClick={() => onLogoFileSelect(null)}
                aria-label="Herstel standaard Daikin logo"
                title="Herstel standaard Daikin logo"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#1A1F2B] text-[#A8B1C4] transition-colors hover:bg-[#242B3B] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F97316] shrink-0"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* 7. Custom Glossy Vinyl Sticker File Upload (persisted automatically as default) */}
          <div className="flex items-center gap-1 shrink-0">
            <input
              ref={stickerInputRef}
              id="ac-sticker-file-input"
              type="file"
              accept="image/*"
              onChange={handleStickerChange}
              className="sr-only"
              aria-label="Sticker afbeelding kiezen"
            />
            <button
              type="button"
              onClick={() => stickerInputRef.current?.click()}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F97316] whitespace-nowrap shrink-0 ${
                stickerMode !== 'hidden'
                  ? 'border-[#F97316]/50 bg-[#F97316]/16 text-[#FDBA74] hover:bg-[#F97316]/24'
                  : 'border-white/12 bg-[#1A1F2B] text-[#DCE2EE] hover:bg-[#242B3B]'
              }`}
              title={
                stickerMode === 'custom' && stickerName
                  ? `Opgeslagen sticker: ${stickerName} (klik om te wijzigen)`
                  : 'Eigen sticker kiezen (wordt automatisch als standaard opgeslagen)'
              }
            >
              <ImagePlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="max-w-[78px] truncate">
                {stickerMode === 'custom' && stickerName ? stickerName : 'Sticker'}
              </span>
            </button>
            {stickerMode !== 'hidden' && (
              <button
                type="button"
                onClick={() => onStickerFileSelect(null)}
                aria-label="Verwijder sticker"
                title="Sticker verbergen"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#1A1F2B] text-[#A8B1C4] transition-colors hover:bg-[#242B3B] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#F97316] shrink-0"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
