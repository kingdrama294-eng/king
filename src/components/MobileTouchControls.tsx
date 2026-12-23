import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Car,
  ChevronDown,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  Hand,
  LogOut,
  Maximize2,
  Minimize2,
  Orbit,
  RotateCcw,
  Settings,
  Shield,
  Smartphone,
  Sparkles,
  Swords,
  Video,
  Volume2,
  Wind,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AbilityId, PlayerTelemetry } from '../game/types';

interface MobileTouchControlsProps {
  telemetry: PlayerTelemetry;
  isFullscreen: boolean;
  fullscreenSupported: boolean;
  modalOpen: boolean;
  onToggleFullscreen: () => void;
  onToggleTouchControlsVisible: () => void;
  onOpenSettings: () => void;
  onResetPlayer: () => void;
  onSelectAbility: (id: AbilityId) => void;
  onToggleFlight: () => void;
  onMoveStick: (x: number, y: number, edgeSprint: boolean) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onJumpChange: (pressed: boolean) => void;
  onDescendChange: (pressed: boolean) => void;
  onSprintToggle: (pressed: boolean) => void;
  onAttackDown: () => void;
  onAttackUp: () => void;
  onMelee: () => void;
  onGuard: () => void;
  onInteract: () => void;
  onInteractHoldChange?: (pressed: boolean) => void;
  onSpecial: () => void;
  onFlashTravel: () => void;
  onDriveInput: (patch: {
    throttle?: number;
    steer?: number;
    boost?: boolean;
    handbrake?: boolean;
  }) => void;
  onHonkHorn: () => void;
  onToggleRideCamera: () => void;
}

const JOYSTICK_RADIUS = 52;
const JOYSTICK_DEADZONE = 0.14;
const STICK_SPRINT_THRESHOLD = 0.88;

interface FloatingStickState {
  pointerId: number;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
  normX: number;
  normY: number;
  edgeSprint: boolean;
}

function getAbilityIcon(id: AbilityId, sizeClass = 'h-4 w-4') {
  switch (id) {
    case 'flight':
      return <Wind className={sizeClass} />;
    case 'telekinesis':
      return <Orbit className={sizeClass} />;
    case 'lightning':
      return <Zap className={sizeClass} />;
    case 'fire':
      return <Flame className={sizeClass} />;
  }
}

export function MobileTouchControls({
  telemetry,
  isFullscreen,
  fullscreenSupported,
  modalOpen,
  onToggleFullscreen,
  onToggleTouchControlsVisible,
  onOpenSettings,
  onResetPlayer,
  onSelectAbility,
  onToggleFlight,
  onMoveStick,
  onLookDelta,
  onJumpChange,
  onDescendChange,
  onSprintToggle,
  onAttackDown,
  onAttackUp,
  onMelee,
  onGuard,
  onInteract,
  onInteractHoldChange,
  onSpecial,
  onFlashTravel,
  onDriveInput,
  onHonkHorn,
  onToggleRideCamera,
}: MobileTouchControlsProps) {
  const [stick, setStick] = useState<FloatingStickState | null>(null);
  const [sprintLatched, setSprintLatched] = useState(false);
  const [attackHeld, setAttackHeld] = useState(false);
  const [jumpHeld, setJumpHeld] = useState(false);
  const [descendHeld, setDescendHeld] = useState(false);
  const [driveButtons, setDriveButtons] = useState({
    left: false,
    right: false,
    gas: false,
    brake: false,
    boost: false,
  });
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false,
  );
  const [portraitDismissed, setPortraitDismissed] = useState(false);

  const stickRef = useRef<FloatingStickState | null>(null);
  const lookDragRef = useRef<{
    pointerId: number;
    lastX: number;
    lastY: number;
  } | null>(null);
  const attackPointerIdRef = useRef<number | null>(null);
  const jumpPointerIdRef = useRef<number | null>(null);
  const descendPointerIdRef = useRef<number | null>(null);
  const drivePointerMapRef = useRef<
    Map<number, 'left' | 'right' | 'gas' | 'brake' | 'boost'>
  >(new Map());
  const tiltSteerRef = useRef(0);

  const isDriving = telemetry.movementState === 'Driving';
  const isRidingTransit = telemetry.movementState === 'Riding Transit';
  const isFlying = telemetry.isFlying;
  const controlsVisible =
    telemetry.mobile.settings.touchControlsVisible &&
    !telemetry.mission.cutsceneActive &&
    !telemetry.mission.missionComplete &&
    telemetry.mission.mode !== 'title' &&
    telemetry.mission.mode !== 'story_transition';
  const tiltToSteer = telemetry.mobile.settings.tiltToSteer;

  const resetAllTouchInputs = useCallback(() => {
    onInteractHoldChange?.(false);
    stickRef.current = null;
    setStick(null);
    lookDragRef.current = null;
    attackPointerIdRef.current = null;
    jumpPointerIdRef.current = null;
    descendPointerIdRef.current = null;
    drivePointerMapRef.current.clear();
    tiltSteerRef.current = 0;

    setAttackHeld(false);
    setJumpHeld(false);
    setDescendHeld(false);
    setDriveButtons({
      left: false,
      right: false,
      gas: false,
      brake: false,
      boost: false,
    });

    onMoveStick(0, 0, false);
    onJumpChange(false);
    onDescendChange(false);
    onAttackUp();
    onDriveInput({ throttle: 0, steer: 0, boost: false, handbrake: false });
  }, [onAttackUp, onDescendChange, onDriveInput, onJumpChange, onMoveStick]);

  // Track portrait vs landscape
  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (!portrait) {
        setPortraitDismissed(false);
      }
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Reset held inputs when modals open, window loses focus, or touch controls hide
  useEffect(() => {
    if (modalOpen || !controlsVisible) {
      resetAllTouchInputs();
    }
  }, [controlsVisible, modalOpen, resetAllTouchInputs]);

  useEffect(() => {
    const onWindowBlur = () => resetAllTouchInputs();
    const onVisibility = () => {
      if (document.hidden) resetAllTouchInputs();
    };
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [resetAllTouchInputs]);

  // Sync driving buttons + optional tilt steering
  const syncDriveState = useCallback(
    (nextBtns: typeof driveButtons, tiltValue = tiltSteerRef.current) => {
      const btnSteer = (nextBtns.left ? 1 : 0) - (nextBtns.right ? 1 : 0);
      const combinedSteer = Math.max(-1, Math.min(1, btnSteer + tiltValue));
      const throttle = (nextBtns.gas ? 1 : 0) - (nextBtns.brake ? 1 : 0);
      onDriveInput({
        throttle,
        steer: combinedSteer,
        boost: nextBtns.boost,
        handbrake: false,
      });
    },
    [onDriveInput],
  );

  // Optional DeviceOrientation tilt-to-steer when driving
  useEffect(() => {
    if (!isDriving || !tiltToSteer || modalOpen || !controlsVisible) {
      tiltSteerRef.current = 0;
      return;
    }

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const angle =
        window.screen?.orientation?.angle ??
        (typeof (window as Window & { orientation?: number }).orientation === 'number'
          ? (window as Window & { orientation?: number }).orientation ?? 0
          : 0);

      let rawTiltDeg = 0;
      if (angle === 90) {
        rawTiltDeg = event.beta ?? 0;
      } else if (angle === -90 || angle === 270) {
        rawTiltDeg = -(event.beta ?? 0);
      } else {
        rawTiltDeg = event.gamma ?? 0;
      }

      // Negate so tilting left steers left (+1), tilting right steers right (-1)
      const normalized = Math.max(-1, Math.min(1, -rawTiltDeg / 26));
      const deadzoned = Math.abs(normalized) < 0.1 ? 0 : normalized;
      tiltSteerRef.current = deadzoned;
      syncDriveState(driveButtons, deadzoned);
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      tiltSteerRef.current = 0;
    };
  }, [controlsVisible, driveButtons, isDriving, modalOpen, syncDriveState, tiltToSteer]);

  // Left-half Floating Joystick handlers
  const handleLeftZonePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (modalOpen || !controlsVisible || isDriving || isRidingTransit) return;
    if (stickRef.current !== null) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }

    const nextStick: FloatingStickState = {
      pointerId: e.pointerId,
      originX: e.clientX,
      originY: e.clientY,
      knobX: 0,
      knobY: 0,
      normX: 0,
      normY: 0,
      edgeSprint: false,
    };
    stickRef.current = nextStick;
    setStick(nextStick);
    onMoveStick(0, 0, false);
  };

  const handleLeftZonePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = stickRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    e.stopPropagation();

    const dx = e.clientX - active.originX;
    const dy = e.clientY - active.originY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, JOYSTICK_RADIUS);
    const scale = dist > 0.001 ? clampedDist / dist : 0;
    const knobX = dx * scale;
    const knobY = dy * scale;

    const rawRatio = clampedDist / JOYSTICK_RADIUS;
    let mag = 0;
    if (rawRatio > JOYSTICK_DEADZONE) {
      mag = (rawRatio - JOYSTICK_DEADZONE) / (1 - JOYSTICK_DEADZONE);
    }
    const unitX = dist > 0.001 ? dx / dist : 0;
    const unitY = dist > 0.001 ? -dy / dist : 0;
    const normX = unitX * mag;
    const normY = unitY * mag;
    const edgeSprint = rawRatio >= STICK_SPRINT_THRESHOLD;

    const updated: FloatingStickState = {
      ...active,
      knobX,
      knobY,
      normX,
      normY,
      edgeSprint,
    };
    stickRef.current = updated;
    setStick(updated);
    onMoveStick(normX, normY, edgeSprint);
  };

  const handleLeftZonePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = stickRef.current;
    if (!active || active.pointerId !== e.pointerId) return;
    e.stopPropagation();
    stickRef.current = null;
    setStick(null);
    onMoveStick(0, 0, false);
  };

  // Right-half Camera Drag Look handlers
  const handleRightZonePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (modalOpen || !controlsVisible) return;
    if (lookDragRef.current !== null) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    lookDragRef.current = {
      pointerId: e.pointerId,
      lastX: e.clientX,
      lastY: e.clientY,
    };
  };

  const handleRightZonePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = lookDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
      onLookDelta(dx, dy);
    }
  };

  const handleRightZonePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = lookDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    lookDragRef.current = null;
  };

  // Holdable Drive Buttons
  const setDriveButton = (
    key: 'left' | 'right' | 'gas' | 'brake' | 'boost',
    pressed: boolean,
  ) => {
    setDriveButtons((prev) => {
      if (prev[key] === pressed) return prev;
      const next = { ...prev, [key]: pressed };
      syncDriveState(next);
      return next;
    });
  };

  const handleDriveButtonDown =
    (key: 'left' | 'right' | 'gas' | 'brake' | 'boost') =>
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      drivePointerMapRef.current.set(e.pointerId, key);
      setDriveButton(key, true);
    };

  const handleDriveButtonUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const key = drivePointerMapRef.current.get(e.pointerId);
    if (!key) return;
    drivePointerMapRef.current.delete(e.pointerId);
    let stillHeld = false;
    for (const val of drivePointerMapRef.current.values()) {
      if (val === key) {
        stillHeld = true;
        break;
      }
    }
    if (!stillHeld) {
      setDriveButton(key, false);
    }
  };

  // Context labels for Attack, Interact, Special
  const attackMeta = (() => {
    if (telemetry.telekinesisTarget?.isHeld) {
      return {
        label: 'Throw',
        ring: 'border-sky-400/75 bg-sky-500/25 text-sky-100',
        icon: <Orbit className="h-6 w-6" />,
      };
    }
    switch (telemetry.selectedAbility) {
      case 'fire':
        return {
          label: 'Fire',
          ring: 'border-orange-400/75 bg-orange-500/25 text-orange-100',
          icon: <Flame className="h-6 w-6" />,
        };
      case 'lightning':
        return {
          label: 'Zap',
          ring: 'border-sky-400/75 bg-sky-500/25 text-sky-100',
          icon: <Zap className="h-6 w-6" />,
        };
      case 'flight':
        return isFlying
          ? {
              label: 'Flash',
              ring: 'border-amber-400/75 bg-amber-500/25 text-amber-100',
              icon: <Sparkles className="h-6 w-6" />,
            }
          : {
              label: 'Strike',
              ring: 'border-amber-400/65 bg-slate-900/70 text-amber-100',
              icon: <Swords className="h-6 w-6" />,
            };
      case 'telekinesis':
      default:
        return {
          label: 'Strike',
          ring: 'border-cyan-400/65 bg-slate-900/70 text-cyan-100',
          icon: <Swords className="h-6 w-6" />,
        };
    }
  })();

  const interactContextLabel = (() => {
    if (telemetry.mission.interactionPrompt?.includes('keycard')) return 'Take';
    if (telemetry.mission.interactionPrompt?.includes('tear open')) return 'Tear';
    if (telemetry.mission.interactionPrompt?.includes('knock out')) return 'KO';
    if (isDriving || isRidingTransit) return 'Exit';
    if (telemetry.telekinesisTarget?.isHeld) return 'Drop';
    if (telemetry.transit.drivingPrompt) return 'Drive';
    if (telemetry.transit.boardingPrompt) return 'Board';
    if (telemetry.homes.activePrompt || telemetry.world.activePrompt) return 'Use';
    if (telemetry.telekinesisTarget) return 'Lift';
    return 'Use';
  })();

  const hasUrgentInteract = Boolean(
    telemetry.mission.interactionPrompt ||
      telemetry.transit.drivingPrompt ||
      telemetry.transit.boardingPrompt ||
      telemetry.homes.activePrompt ||
      telemetry.world.activePrompt ||
      telemetry.telekinesisTarget,
  );

  const showSpecialButton =
    isFlying ||
    telemetry.selectedAbility === 'fire' ||
    telemetry.selectedAbility === 'telekinesis';

  const specialLabel = isFlying
    ? 'Flash'
    : telemetry.selectedAbility === 'fire'
      ? 'Nova'
      : 'Pulse';

  return (
    <>
      {/* Always-accessible Corner Quick Controls Bar (hidden when touch controls are hidden) */}
      {controlsVisible && !modalOpen && (
        <div
          className="safe-area-hud pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-center"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="pointer-events-auto flex items-center gap-1 rounded-lg border border-white/15 bg-slate-950/75 px-1.5 py-1 shadow-lg">
            <button
              type="button"
              onClick={(e) => {
                onToggleTouchControlsVisible();
                e.currentTarget.blur();
              }}
              aria-label={controlsVisible ? 'Hide touch controls (H)' : 'Show touch controls (H)'}
              title={controlsVisible ? 'Hide Touch Controls (H)' : 'Show Touch Controls (H)'}
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] font-semibold transition-colors ${
                controlsVisible
                  ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                  : 'border-amber-400/45 bg-amber-500/20 text-amber-200'
              }`}
            >
              {controlsVisible ? (
                <Eye className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <EyeOff className="h-3.5 w-3.5 shrink-0" />
              )}
              <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
            </button>

            {fullscreenSupported && (
              <button
                type="button"
                onClick={(e) => {
                  onToggleFullscreen();
                  e.currentTarget.blur();
                }}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900/80 px-1.5 py-1 text-[10px] font-semibold text-slate-200 transition-colors active:bg-slate-800"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 text-sky-300" />
                )}
                <span className="hidden sm:inline">
                  {isFullscreen ? 'Exit FS' : 'Full'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                onOpenSettings();
                e.currentTarget.blur();
              }}
              aria-label="Open settings and controls"
              title="Controls & Settings"
              className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900/80 px-1.5 py-1 text-[10px] font-semibold text-slate-200 transition-colors active:bg-slate-800"
            >
              <Settings className="h-3.5 w-3.5 text-sky-300" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                onResetPlayer();
                e.currentTarget.blur();
              }}
              aria-label="Respawn player"
              title="Respawn"
              className="inline-flex items-center gap-1 rounded border border-white/15 bg-slate-900/80 px-1.5 py-1 text-[10px] font-semibold text-slate-200 transition-colors active:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-300" />
            </button>
          </div>
        </div>
      )}

      {/* Portrait Mode Friendly Suggestion Overlay */}
      {isPortrait && !portraitDismissed && !modalOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-5 backdrop-blur-sm"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="max-w-xs rounded-2xl border border-sky-400/35 bg-slate-900/95 p-5 text-center text-slate-100 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 text-sky-300">
              <Smartphone className="h-6 w-6 -rotate-90" />
            </div>
            <h2 className="font-display mt-3 text-base font-bold tracking-wide text-white">
              Rotate your phone
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              PHONIX plays best in landscape orientation with dual-thumb joystick,
              camera look, and action buttons.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {fullscreenSupported && !isFullscreen && (
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white transition-colors active:bg-sky-500"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Go Fullscreen</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPortraitDismissed(true)}
                className="rounded-lg border border-white/15 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 transition-colors active:bg-slate-700"
              >
                Continue in Portrait
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Multi-Touch Gameplay Layer */}
      {controlsVisible && !modalOpen && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {/* Left-Half Floating Virtual Joystick Touch Surface (On Foot / Flying) */}
          {!isDriving && !isRidingTransit && (
            <div
              onPointerDown={handleLeftZonePointerDown}
              onPointerMove={handleLeftZonePointerMove}
              onPointerUp={handleLeftZonePointerEnd}
              onPointerCancel={handleLeftZonePointerEnd}
              onLostPointerCapture={handleLeftZonePointerEnd}
              aria-label="Movement joystick zone"
              className="pointer-events-auto absolute top-24 bottom-20 left-0 w-1/2 touch-none"
            />
          )}

          {/* Right-Half Camera Drag Surface (All modes except modals) */}
          <div
            onPointerDown={handleRightZonePointerDown}
            onPointerMove={handleRightZonePointerMove}
            onPointerUp={handleRightZonePointerEnd}
            onPointerCancel={handleRightZonePointerEnd}
            onLostPointerCapture={handleRightZonePointerEnd}
            aria-label="Camera look drag zone"
            className="pointer-events-auto absolute top-24 right-0 bottom-0 w-1/2 touch-none"
          />

          {/* Floating Virtual Joystick Visual */}
          {!isDriving && !isRidingTransit && (
            <>
              {stick ? (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none fixed -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-colors ${
                    stick.edgeSprint || sprintLatched
                      ? 'border-amber-400/80 bg-amber-500/12'
                      : 'border-white/30 bg-slate-950/35'
                  }`}
                  style={{
                    left: stick.originX,
                    top: stick.originY,
                    width: JOYSTICK_RADIUS * 2,
                    height: JOYSTICK_RADIUS * 2,
                  }}
                >
                  <div
                    className={`absolute top-1/2 left-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border shadow-lg ${
                      stick.edgeSprint || sprintLatched
                        ? 'border-amber-200 bg-amber-400/75'
                        : 'border-white/70 bg-white/55'
                    }`}
                    style={{
                      transform: `translate(calc(-50% + ${stick.knobX}px), calc(-50% + ${stick.knobY}px))`,
                    }}
                  />
                </div>
              ) : (
                <div
                  aria-hidden="true"
                  className="safe-area-hud pointer-events-none fixed bottom-0 left-0 flex items-end"
                >
                  <div className="mb-14 ml-3 flex h-20 w-20 flex-col items-center justify-center rounded-full border border-white/15 bg-slate-950/28 text-center backdrop-blur-xs sm:mb-16 sm:ml-5 sm:h-24 sm:w-24">
                    <div className="h-7 w-7 rounded-full border border-white/25 bg-white/15" />
                    <span className="mt-1 text-[9px] font-medium tracking-wide text-slate-300/75">
                      MOVE
                    </span>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ON-FOOT / FLYING ACTION BUTTON ARC (Bottom-Right) */}
          {!isDriving && !isRidingTransit && (
            <div
              className="safe-area-hud pointer-events-none fixed right-0 bottom-0 z-20 flex items-end justify-end"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="relative h-[206px] w-[224px] sm:h-[224px] sm:w-[244px]">
                {/* Primary Attack / Cast Button (Bottom-Right Anchor) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore
                    }
                    attackPointerIdRef.current = e.pointerId;
                    setAttackHeld(true);
                    onAttackDown();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (attackPointerIdRef.current === e.pointerId) {
                      attackPointerIdRef.current = null;
                      setAttackHeld(false);
                      onAttackUp();
                    }
                  }}
                  onPointerCancel={(e) => {
                    e.stopPropagation();
                    if (attackPointerIdRef.current === e.pointerId) {
                      attackPointerIdRef.current = null;
                      setAttackHeld(false);
                      onAttackUp();
                    }
                  }}
                  aria-label={attackMeta.label}
                  className={`pointer-events-auto absolute right-1 bottom-12 flex h-[66px] w-[66px] flex-col items-center justify-center rounded-full border-2 shadow-xl backdrop-blur-sm transition-transform sm:h-[72px] sm:w-[72px] ${
                    attackMeta.ring
                  } ${attackHeld ? 'scale-92 brightness-125' : ''}`}
                >
                  {attackMeta.icon}
                  <span className="mt-0.5 text-[10px] font-bold tracking-tight uppercase">
                    {attackMeta.label}
                  </span>
                </button>

                {/* Jump / Ascend (Above Attack along thumb arc) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore
                    }
                    jumpPointerIdRef.current = e.pointerId;
                    setJumpHeld(true);
                    onJumpChange(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (jumpPointerIdRef.current === e.pointerId) {
                      jumpPointerIdRef.current = null;
                      setJumpHeld(false);
                      onJumpChange(false);
                    }
                  }}
                  onPointerCancel={(e) => {
                    e.stopPropagation();
                    if (jumpPointerIdRef.current === e.pointerId) {
                      jumpPointerIdRef.current = null;
                      setJumpHeld(false);
                      onJumpChange(false);
                    }
                  }}
                  aria-label={isFlying ? 'Ascend' : 'Jump'}
                  className={`pointer-events-auto absolute right-2 bottom-[126px] flex h-[54px] w-[54px] flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform sm:bottom-[136px] sm:h-[58px] sm:w-[58px] ${
                    jumpHeld
                      ? 'scale-92 border-sky-300 bg-sky-500/45 text-white'
                      : 'border-white/25 bg-slate-950/85 text-slate-100'
                  }`}
                >
                  <ArrowUp className="h-5 w-5" />
                  <span className="text-[9px] font-semibold uppercase">
                    {isFlying ? 'Ascend' : 'Jump'}
                  </span>
                </button>

                {/* Melee Strike (Left of Attack along arc) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onMelee();
                  }}
                  aria-label="Melee Strike"
                  className="pointer-events-auto absolute right-[78px] bottom-[54px] flex h-[52px] w-[52px] flex-col items-center justify-center overflow-hidden rounded-full border border-white/25 bg-slate-950/60 text-slate-100 backdrop-blur-sm transition-transform active:scale-92 sm:right-[84px] sm:bottom-[58px]"
                >
                  {telemetry.combat.meleeCooldownRatio > 0 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 origin-bottom bg-amber-400/25"
                      style={{
                        transform: `scaleY(${telemetry.combat.meleeCooldownRatio})`,
                      }}
                    />
                  )}
                  <Swords className="relative h-4 w-4 text-amber-300" />
                  <span className="relative mt-0.5 text-[9px] font-semibold uppercase">
                    Melee
                  </span>
                </button>

                {/* Guard (Upper-Left of arc) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onGuard();
                  }}
                  aria-label="Kinetic Guard"
                  className={`pointer-events-auto absolute right-[68px] bottom-[114px] flex h-[50px] w-[50px] flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform active:scale-92 sm:right-[74px] sm:bottom-[122px] ${
                    telemetry.combat.isGuarding
                      ? 'border-sky-300 bg-sky-500/40 text-white'
                      : 'border-white/25 bg-slate-950/60 text-slate-100'
                  }`}
                >
                  <Shield className="h-4 w-4 text-sky-300" />
                  <span className="mt-0.5 text-[9px] font-semibold uppercase">
                    Guard
                  </span>
                </button>

                {/* Contextual Interact (Top-Left of arc — supports tap & 1s hold for non-lethal KO) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onInteractHoldChange?.(true);
                    onInteract();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    onInteractHoldChange?.(false);
                  }}
                  onPointerCancel={(e) => {
                    e.stopPropagation();
                    onInteractHoldChange?.(false);
                  }}
                  aria-label={`Interact: ${interactContextLabel}`}
                  className={`pointer-events-auto absolute right-[128px] bottom-[96px] flex h-[50px] w-[50px] flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform active:scale-92 sm:right-[138px] sm:bottom-[104px] ${
                    hasUrgentInteract
                      ? 'border-cyan-300 bg-cyan-500/35 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                      : 'border-white/25 bg-slate-950/60 text-slate-200'
                  }`}
                >
                  <Hand className="h-4 w-4" />
                  <span className="mt-0.5 text-[9px] font-bold uppercase">
                    {interactContextLabel}
                  </span>
                </button>

                {/* Crouch / Descend (Lower-Left of Attack) */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      // Ignore
                    }
                    descendPointerIdRef.current = e.pointerId;
                    setDescendHeld(true);
                    onDescendChange(true);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (descendPointerIdRef.current === e.pointerId) {
                      descendPointerIdRef.current = null;
                      setDescendHeld(false);
                      onDescendChange(false);
                    }
                  }}
                  onPointerCancel={(e) => {
                    e.stopPropagation();
                    if (descendPointerIdRef.current === e.pointerId) {
                      descendPointerIdRef.current = null;
                      setDescendHeld(false);
                      onDescendChange(false);
                    }
                  }}
                  aria-label={isFlying ? 'Descend' : 'Crouch'}
                  className={`pointer-events-auto absolute right-[134px] bottom-[38px] flex h-[46px] w-[46px] flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform sm:right-[146px] ${
                    descendHeld
                      ? 'scale-92 border-amber-300 bg-amber-500/35 text-white'
                      : 'border-white/20 bg-slate-950/55 text-slate-200'
                  }`}
                >
                  <ChevronDown className="h-4 w-4" />
                  <span className="text-[8px] font-semibold uppercase">
                    {isFlying ? 'Down' : 'Crouch'}
                  </span>
                </button>

                {/* Sprint Toggle */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const next = !sprintLatched;
                    setSprintLatched(next);
                    onSprintToggle(next);
                  }}
                  aria-pressed={sprintLatched}
                  aria-label="Toggle Sprint"
                  className={`pointer-events-auto absolute right-[188px] bottom-[56px] flex h-[44px] w-[44px] flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform active:scale-92 sm:right-[200px] ${
                    sprintLatched
                      ? 'border-amber-300 bg-amber-500/35 text-amber-100'
                      : 'border-white/20 bg-slate-950/55 text-slate-300'
                  }`}
                >
                  <Wind className="h-3.5 w-3.5" />
                  <span className="mt-0.5 text-[8px] font-semibold uppercase">
                    Sprint
                  </span>
                </button>

                {/* Contextual Flight / Nova / Pulse Button */}
                {showSpecialButton && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (isFlying) {
                        onFlashTravel();
                      } else {
                        onSpecial();
                      }
                    }}
                    aria-label={specialLabel}
                    className="pointer-events-auto absolute right-[60px] bottom-[170px] flex h-[44px] px-2.5 items-center gap-1 rounded-full border border-sky-400/50 bg-slate-950/68 text-[10px] font-bold text-sky-200 shadow-lg backdrop-blur-sm transition-transform active:scale-92 sm:bottom-[180px]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    <span className="uppercase">{specialLabel}</span>
                  </button>
                )}

                {/* Dedicated Fly / Land Button */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onToggleFlight();
                  }}
                  aria-label={isFlying ? 'Land from Flight' : 'Take Off'}
                  className={`pointer-events-auto absolute right-1.5 bottom-[188px] flex h-[40px] items-center gap-1 rounded-full border px-2.5 text-[10px] font-bold shadow-lg backdrop-blur-sm transition-transform active:scale-92 sm:bottom-[198px] ${
                    isFlying
                      ? 'border-amber-400/80 bg-amber-500/35 text-amber-100'
                      : 'border-white/25 bg-slate-950/65 text-sky-200'
                  }`}
                >
                  <Wind className="h-3.5 w-3.5" />
                  <span className="uppercase">{isFlying ? 'Land' : 'Fly'}</span>
                </button>
              </div>
            </div>
          )}

          {/* DRIVING CONTROLS OVERLAY */}
          {isDriving && (
            <>
              {/* Left Steering Buttons + Tilt Indicator */}
              <div
                className="safe-area-hud pointer-events-none fixed bottom-12 left-0 z-20 flex flex-col gap-2"
                onPointerDown={(e) => e.stopPropagation()}
              >
                {tiltToSteer && (
                  <div className="ml-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-sky-400/45 bg-slate-950/75 px-2.5 py-1 text-[10px] font-semibold text-sky-200 backdrop-blur-sm">
                    <Compass className="h-3.5 w-3.5 text-sky-300" />
                    <span>Tilt Steer Active</span>
                  </div>
                )}
                <div className="ml-2 flex items-center gap-2.5 sm:ml-4">
                  <button
                    type="button"
                    onPointerDown={handleDriveButtonDown('left')}
                    onPointerUp={handleDriveButtonUp}
                    onPointerCancel={handleDriveButtonUp}
                    onLostPointerCapture={handleDriveButtonUp}
                    aria-label="Steer Left"
                    className={`pointer-events-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 backdrop-blur-sm transition-transform sm:h-[72px] sm:w-[72px] ${
                      driveButtons.left
                        ? 'scale-94 border-sky-300 bg-sky-500/40 text-white'
                        : 'border-white/25 bg-slate-950/60 text-slate-100'
                    }`}
                  >
                    <ArrowLeft className="h-7 w-7" />
                  </button>
                  <button
                    type="button"
                    onPointerDown={handleDriveButtonDown('right')}
                    onPointerUp={handleDriveButtonUp}
                    onPointerCancel={handleDriveButtonUp}
                    onLostPointerCapture={handleDriveButtonUp}
                    aria-label="Steer Right"
                    className={`pointer-events-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 backdrop-blur-sm transition-transform sm:h-[72px] sm:w-[72px] ${
                      driveButtons.right
                        ? 'scale-94 border-sky-300 bg-sky-500/40 text-white'
                        : 'border-white/25 bg-slate-950/60 text-slate-100'
                    }`}
                  >
                    <ArrowRight className="h-7 w-7" />
                  </button>
                </div>
              </div>

              {/* Right Driving Pedals + Horn / Camera / Exit */}
              <div
                className="safe-area-hud pointer-events-none fixed right-0 bottom-12 z-20 flex flex-col items-end gap-2.5"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <div className="mr-2 flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onHonkHorn();
                    }}
                    aria-label="Car Horn"
                    className="pointer-events-auto flex h-11 items-center gap-1 rounded-full border border-white/25 bg-slate-950/65 px-3 text-[11px] font-semibold text-amber-200 backdrop-blur-sm active:scale-95"
                  >
                    <Volume2 className="h-4 w-4" />
                    <span>Horn</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggleRideCamera();
                    }}
                    aria-label="Toggle Vehicle Camera"
                    className="pointer-events-auto flex h-11 items-center gap-1 rounded-full border border-white/25 bg-slate-950/65 px-3 text-[11px] font-semibold text-sky-200 backdrop-blur-sm active:scale-95"
                  >
                    <Video className="h-4 w-4" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onInteract();
                    }}
                    aria-label="Exit Vehicle"
                    className="pointer-events-auto flex h-11 items-center gap-1 rounded-full border border-rose-400/50 bg-rose-500/25 px-3 text-[11px] font-bold text-rose-100 backdrop-blur-sm active:scale-95"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Exit</span>
                  </button>
                </div>

                <div className="mr-2 flex items-end gap-2.5 sm:mr-4">
                  <button
                    type="button"
                    onPointerDown={handleDriveButtonDown('boost')}
                    onPointerUp={handleDriveButtonUp}
                    onPointerCancel={handleDriveButtonUp}
                    onLostPointerCapture={handleDriveButtonUp}
                    aria-label="Turbo Boost"
                    className={`pointer-events-auto flex h-13 w-13 flex-col items-center justify-center rounded-full border backdrop-blur-sm transition-transform ${
                      driveButtons.boost
                        ? 'scale-94 border-amber-300 bg-amber-500/45 text-white'
                        : 'border-white/25 bg-slate-950/60 text-amber-200'
                    }`}
                  >
                    <Zap className="h-4 w-4" />
                    <span className="text-[9px] font-bold uppercase">Boost</span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={handleDriveButtonDown('brake')}
                    onPointerUp={handleDriveButtonUp}
                    onPointerCancel={handleDriveButtonUp}
                    onLostPointerCapture={handleDriveButtonUp}
                    aria-label="Brake or Reverse"
                    className={`pointer-events-auto flex h-16 w-16 flex-col items-center justify-center rounded-2xl border-2 backdrop-blur-sm transition-transform sm:h-[70px] sm:w-[70px] ${
                      driveButtons.brake
                        ? 'scale-94 border-rose-300 bg-rose-500/45 text-white'
                        : 'border-rose-400/45 bg-slate-950/65 text-rose-200'
                    }`}
                  >
                    <ArrowDown className="h-6 w-6" />
                    <span className="text-[9px] font-bold uppercase">Brake</span>
                  </button>

                  <button
                    type="button"
                    onPointerDown={handleDriveButtonDown('gas')}
                    onPointerUp={handleDriveButtonUp}
                    onPointerCancel={handleDriveButtonUp}
                    onLostPointerCapture={handleDriveButtonUp}
                    aria-label="Accelerate Gas"
                    className={`pointer-events-auto flex h-[74px] w-[70px] flex-col items-center justify-center rounded-2xl border-2 backdrop-blur-sm transition-transform sm:h-[82px] sm:w-[76px] ${
                      driveButtons.gas
                        ? 'scale-94 border-emerald-300 bg-emerald-500/45 text-white'
                        : 'border-emerald-400/55 bg-slate-950/65 text-emerald-200'
                    }`}
                  >
                    <Car className="h-6 w-6" />
                    <span className="mt-0.5 text-[10px] font-bold uppercase">Gas</span>
                  </button>
                </div>
              </div>
            </>
          )}

          {/* TRANSIT PASSENGER CONTROLS (Bus / Train / Jet / Helicopter) */}
          {isRidingTransit && (
            <div
              className="safe-area-hud pointer-events-none fixed right-0 bottom-14 z-20 flex items-center gap-2 pr-3"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleRideCamera();
                }}
                aria-label="Toggle Transit View"
                className="pointer-events-auto flex h-12 items-center gap-1.5 rounded-full border border-sky-400/45 bg-slate-950/75 px-3.5 text-xs font-semibold text-sky-200 backdrop-blur-sm active:scale-95"
              >
                <Video className="h-4 w-4" />
                <span>Camera View</span>
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onInteract();
                }}
                aria-label="Exit Transit"
                className="pointer-events-auto flex h-12 items-center gap-1.5 rounded-full border border-rose-400/55 bg-rose-500/30 px-4 text-xs font-bold text-rose-100 backdrop-blur-sm active:scale-95"
              >
                <LogOut className="h-4 w-4" />
                <span>Exit Ride</span>
              </button>
            </div>
          )}

          {/* TAPPABLE BOTTOM ABILITY BAR */}
          {!isDriving && !isRidingTransit && (
            <div
              className="safe-area-hud pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center pb-1"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="pointer-events-auto grid grid-cols-4 gap-1 rounded-xl border border-white/15 bg-slate-950/75 p-1 shadow-xl backdrop-blur-sm">
                {telemetry.abilities.map((ability) => {
                  const cdFraction =
                    ability.cooldown > 0
                      ? Math.min(1, ability.cooldownRemaining / ability.cooldown)
                      : 0;
                  const isLocked = Boolean(ability.isLocked);
                  return (
                    <button
                      key={ability.id}
                      type="button"
                      disabled={isLocked}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (isLocked) return;
                        if (ability.id === 'flight' && ability.isSelected) {
                          onToggleFlight();
                        } else {
                          onSelectAbility(ability.id);
                        }
                      }}
                      className={`relative flex min-w-[68px] items-center gap-1.5 overflow-hidden rounded-lg border px-2 py-1.5 text-left transition-colors sm:min-w-[92px] ${
                        isLocked
                          ? 'cursor-not-allowed border-white/5 bg-slate-950/60 text-slate-500 opacity-50'
                          : ability.isSelected
                            ? 'border-sky-400 bg-sky-500/22 text-white active:scale-96'
                            : 'border-white/10 bg-slate-900/75 text-slate-300 active:scale-96'
                      }`}
                    >
                      {cdFraction > 0 && !isLocked && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 origin-bottom bg-sky-400/25"
                          style={{ transform: `scaleY(${cdFraction})` }}
                        />
                      )}
                      <span
                        className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded border ${
                          isLocked
                            ? 'border-white/10 bg-slate-950 text-slate-600'
                            : ability.isActive
                              ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                              : ability.isSelected
                                ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                                : 'border-white/10 bg-slate-950 text-slate-400'
                        }`}
                      >
                        {getAbilityIcon(ability.id, 'h-3.5 w-3.5')}
                      </span>
                      <div className="relative min-w-0 leading-tight">
                        <div className="truncate text-[10px] font-bold">
                          {ability.id === 'telekinesis' ? 'Telek' : ability.name}
                        </div>
                        <div className="truncate font-mono-tabular text-[9px] text-sky-300/90">
                          {isLocked
                            ? 'Locked'
                            : ability.isActive
                              ? 'Active'
                              : ability.energyLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
