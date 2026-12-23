import { ControlModePreference, MobileControlSettings } from '../types';

const MOBILE_SETTINGS_KEY = 'phonix_mobile_controls_v1';

export const DEFAULT_MOBILE_SETTINGS: MobileControlSettings = {
  modePreference: 'auto',
  cameraSensitivity: 1.0,
  invertCameraY: false,
  hapticsEnabled: true,
  tiltToSteer: false,
  touchControlsVisible: true,
};

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const hasTouchApi =
    'ontouchstart' in window || (navigator?.maxTouchPoints ?? 0) > 0;
  const coarsePointer =
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.matchMedia?.('(any-pointer: coarse)').matches ||
    false;
  const smallMobileViewport =
    Math.min(window.innerWidth, window.innerHeight) <= 680;
  return Boolean(hasTouchApi || coarsePointer || smallMobileViewport);
}

export function resolveMobileControlsActive(
  pref: ControlModePreference,
  detectedTouch: boolean,
): boolean {
  if (pref === 'mobile') return true;
  if (pref === 'desktop') return false;
  return detectedTouch;
}

export function loadSavedMobileSettings(): MobileControlSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_MOBILE_SETTINGS };
    }
    const raw = window.localStorage.getItem(MOBILE_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_MOBILE_SETTINGS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const modePref: ControlModePreference =
      parsed.modePreference === 'auto' ||
      parsed.modePreference === 'mobile' ||
      parsed.modePreference === 'desktop'
        ? parsed.modePreference
        : DEFAULT_MOBILE_SETTINGS.modePreference;
    const sens =
      typeof parsed.cameraSensitivity === 'number' &&
      Number.isFinite(parsed.cameraSensitivity)
        ? Math.max(0.4, Math.min(2.5, parsed.cameraSensitivity))
        : DEFAULT_MOBILE_SETTINGS.cameraSensitivity;
    return {
      modePreference: modePref,
      cameraSensitivity: sens,
      invertCameraY:
        typeof parsed.invertCameraY === 'boolean'
          ? parsed.invertCameraY
          : DEFAULT_MOBILE_SETTINGS.invertCameraY,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : DEFAULT_MOBILE_SETTINGS.hapticsEnabled,
      tiltToSteer:
        typeof parsed.tiltToSteer === 'boolean'
          ? parsed.tiltToSteer
          : DEFAULT_MOBILE_SETTINGS.tiltToSteer,
      touchControlsVisible:
        typeof parsed.touchControlsVisible === 'boolean'
          ? parsed.touchControlsVisible
          : DEFAULT_MOBILE_SETTINGS.touchControlsVisible,
    };
  } catch {
    return { ...DEFAULT_MOBILE_SETTINGS };
  }
}

export function saveMobileSettings(settings: MobileControlSettings): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MOBILE_SETTINGS_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage errors
  }
}

export function triggerHaptic(
  pattern: number | number[],
  enabled: boolean,
): void {
  if (!enabled || typeof navigator === 'undefined') return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Ignore vibration denial on unsupported browsers
  }
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

export async function toggleFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  try {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else {
        await doc.webkitExitFullscreen?.();
      }
      return false;
    }
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' }).catch(() => el.requestFullscreen());
      return true;
    }
    if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // Ignore fullscreen rejections (e.g., iOS Safari or iframe permissions)
  }
  return isFullscreenActive();
}
