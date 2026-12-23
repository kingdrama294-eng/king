import { useRef, useSyncExternalStore } from 'react';
import { GameMode, PlayerTelemetry } from './types';

/**
 * Coarse, rarely-changing structural flags needed by the root App shell.
 * High-frequency simulation fields (position, yaw, speed, FPS, stamina, energy,
 * live transit vehicles, chunk counts, timers) are intentionally excluded so
 * player movement never rerenders App.tsx or unrelated overlays/modals.
 */
export interface AppShellSnapshot {
  mode: GameMode;
  isTitleScreen: boolean;
  isStoryTransition: boolean;
  gameOver: boolean;
  missionComplete: boolean;
  toBeContinued: boolean;
  hasBossChoice: boolean;
  hasDialogue: boolean;
  hasNewsBroadcast: boolean;
  hasActiveShopModal: boolean;
  isMobileMode: boolean;
}

export interface TelemetryPerfStats {
  publishedCount: number;
  throttledCount: number;
  subscriberNotifyCount: number;
  shellNotifyCount: number;
}

function extractShellSnapshot(t: PlayerTelemetry): AppShellSnapshot {
  return {
    mode: t.mission.mode,
    isTitleScreen: t.mission.mode === 'title',
    isStoryTransition: t.mission.mode === 'story_transition',
    gameOver: t.mission.gameOver,
    missionComplete: t.mission.missionComplete,
    toBeContinued: Boolean(t.mission.toBeContinued),
    hasBossChoice: Boolean(t.mission.bossChoice),
    hasDialogue: Boolean(t.mission.activeDialogue),
    hasNewsBroadcast: Boolean(t.mission.newsBroadcast),
    hasActiveShopModal: Boolean(t.shops.activeShopModalId),
    isMobileMode: t.mobile.isMobileMode,
  };
}

function shellSnapshotsEqual(a: AppShellSnapshot, b: AppShellSnapshot): boolean {
  return (
    a.mode === b.mode &&
    a.isTitleScreen === b.isTitleScreen &&
    a.isStoryTransition === b.isStoryTransition &&
    a.gameOver === b.gameOver &&
    a.missionComplete === b.missionComplete &&
    a.toBeContinued === b.toBeContinued &&
    a.hasBossChoice === b.hasBossChoice &&
    a.hasDialogue === b.hasDialogue &&
    a.hasNewsBroadcast === b.hasNewsBroadcast &&
    a.hasActiveShopModal === b.hasActiveShopModal &&
    a.isMobileMode === b.isMobileMode
  );
}

/**
 * Returns true when an incoming telemetry update represents an urgent gameplay
 * transition or player-initiated setting change that must bypass throttling.
 */
function isUrgentTelemetryChange(prev: PlayerTelemetry, next: PlayerTelemetry): boolean {
  return (
    prev.mission.mode !== next.mission.mode ||
    prev.mission.gameOver !== next.mission.gameOver ||
    prev.mission.missionComplete !== next.mission.missionComplete ||
    prev.mission.toBeContinued !== next.mission.toBeContinued ||
    prev.mission.bossChoice !== next.mission.bossChoice ||
    prev.mission.activeDialogue?.id !== next.mission.activeDialogue?.id ||
    prev.mission.newsBroadcast?.headline !== next.mission.newsBroadcast?.headline ||
    prev.mission.interactionPrompt !== next.mission.interactionPrompt ||
    prev.mission.rebirthNotice !== next.mission.rebirthNotice ||
    prev.mission.statusBanner !== next.mission.statusBanner ||
    prev.shops.activeShopModalId !== next.shops.activeShopModalId ||
    prev.selectedAbility !== next.selectedAbility ||
    prev.pointerLocked !== next.pointerLocked ||
    prev.permanentEnergy !== next.permanentEnergy ||
    prev.perf.qualityPreference !== next.perf.qualityPreference ||
    prev.perf.resolvedQuality !== next.perf.resolvedQuality ||
    prev.perf.shadowsOverride !== next.perf.shadowsOverride ||
    prev.perf.shadowsEnabled !== next.perf.shadowsEnabled ||
    prev.perf.adaptiveResolutionEnabled !== next.perf.adaptiveResolutionEnabled ||
    prev.perf.characterQuality !== next.perf.characterQuality ||
    prev.combat.soundMuted !== next.combat.soundMuted ||
    prev.combat.invincible !== next.combat.invincible ||
    prev.combat.mouseSensitivity !== next.combat.mouseSensitivity ||
    prev.combat.audioVolumes !== next.combat.audioVolumes ||
    prev.cameraComfort !== next.cameraComfort ||
    prev.playerCustomization !== next.playerCustomization ||
    prev.world.activePrompt?.id !== next.world.activePrompt?.id ||
    prev.world.recentBanner !== next.world.recentBanner ||
    prev.world.nightModeOverride !== next.world.nightModeOverride ||
    prev.destruction.weatherOverride !== next.destruction.weatherOverride ||
    prev.destruction.destructionLevel !== next.destruction.destructionLevel ||
    prev.mobile.isMobileMode !== next.mobile.isMobileMode ||
    prev.mobile.settings !== next.mobile.settings
  );
}

const MIN_CONTINUOUS_INTERVAL_MS = 95; // ~10.5 Hz ceiling for continuous HUD ticks

export class TelemetryStore {
  private snapshot: PlayerTelemetry;
  private shellSnapshot: AppShellSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly shellListeners = new Set<() => void>();
  private lastNotifyTimeMs = 0;
  private pendingTimer: number | null = null;
  private pendingTelemetry: PlayerTelemetry | null = null;
  private readonly stats: TelemetryPerfStats = {
    publishedCount: 0,
    throttledCount: 0,
    subscriberNotifyCount: 0,
    shellNotifyCount: 0,
  };

  constructor(initial: PlayerTelemetry) {
    this.snapshot = initial;
    this.shellSnapshot = extractShellSnapshot(initial);
  }

  public getSnapshot = (): PlayerTelemetry => this.snapshot;

  public getShellSnapshot = (): AppShellSnapshot => this.shellSnapshot;

  public getStats = (): Readonly<TelemetryPerfStats> => this.stats;

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public subscribeShell = (listener: () => void): (() => void) => {
    this.shellListeners.add(listener);
    return () => {
      this.shellListeners.delete(listener);
    };
  };

  public publish = (next: PlayerTelemetry, forceImmediate = false): void => {
    this.stats.publishedCount++;
    const urgent = forceImmediate || isUrgentTelemetryChange(this.snapshot, next);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();

    if (urgent || now - this.lastNotifyTimeMs >= MIN_CONTINUOUS_INTERVAL_MS) {
      if (this.pendingTimer !== null) {
        window.clearTimeout(this.pendingTimer);
        this.pendingTimer = null;
      }
      this.pendingTelemetry = null;
      this.commit(next, now);
      return;
    }

    // Coalesce rapid non-urgent simulation publishes onto a trailing edge
    this.stats.throttledCount++;
    this.pendingTelemetry = next;
    if (this.pendingTimer === null && typeof window !== 'undefined') {
      const waitMs = Math.max(12, MIN_CONTINUOUS_INTERVAL_MS - (now - this.lastNotifyTimeMs));
      this.pendingTimer = window.setTimeout(() => {
        this.pendingTimer = null;
        if (this.pendingTelemetry) {
          const latest = this.pendingTelemetry;
          this.pendingTelemetry = null;
          this.commit(
            latest,
            typeof performance !== 'undefined' ? performance.now() : Date.now(),
          );
        }
      }, waitMs);
    }
  };

  private commit(next: PlayerTelemetry, nowMs: number): void {
    this.snapshot = next;
    this.lastNotifyTimeMs = nowMs;

    this.stats.subscriberNotifyCount++;
    this.listeners.forEach((fn) => fn());

    const nextShell = extractShellSnapshot(next);
    if (!shellSnapshotsEqual(this.shellSnapshot, nextShell)) {
      this.shellSnapshot = nextShell;
      this.stats.shellNotifyCount++;
      this.shellListeners.forEach((fn) => fn());
    }
  }

  public dispose(): void {
    if (this.pendingTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.pendingTelemetry = null;
    this.listeners.clear();
    this.shellListeners.clear();
  }
}

export function useAppShellState(store: TelemetryStore): AppShellSnapshot {
  return useSyncExternalStore(
    store.subscribeShell,
    store.getShellSnapshot,
    store.getShellSnapshot,
  );
}

export function useTelemetry(store: TelemetryStore): PlayerTelemetry {
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
}

/**
 * Subscribes to a derived slice of telemetry and only triggers a React rerender
 * when the selected value changes according to equalityFn (default Object.is).
 */
export function useTelemetrySelector<T>(
  store: TelemetryStore,
  selector: (telemetry: PlayerTelemetry) => T,
  equalityFn: (a: T, b: T) => boolean = Object.is,
): T {
  const selectorRef = useRef(selector);
  const equalityRef = useRef(equalityFn);
  selectorRef.current = selector;
  equalityRef.current = equalityFn;

  const cacheRef = useRef<{ hasValue: boolean; value: T }>({
    hasValue: false,
    value: undefined as T,
  });

  const getSlice = (): T => {
    const nextValue = selectorRef.current(store.getSnapshot());
    if (
      cacheRef.current.hasValue &&
      equalityRef.current(cacheRef.current.value, nextValue)
    ) {
      return cacheRef.current.value;
    }
    cacheRef.current.hasValue = true;
    cacheRef.current.value = nextValue;
    return nextValue;
  };

  return useSyncExternalStore(store.subscribe, getSlice, getSlice);
}
