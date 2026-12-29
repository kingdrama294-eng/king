import { HeroPowerId } from '../types';

export interface FusionDefinition {
  id: string;
  name: string;
  firstPower: HeroPowerId;
  secondPower: HeroPowerId;
  /** False when one or both powers are not yet implemented in gameplay */
  active: boolean;
  /** True for temporary developer-only test fusions */
  devOnly?: boolean;
  description: string;
}

const REGISTRY: FusionDefinition[] = [
  {
    id: 'sonic_boom',
    name: 'Sonic Boom',
    firstPower: 'zero_freeze', // Afterburn slot
    secondPower: 'phoenix_cry',
    active: true,
    description: 'Supersonic dash ending in a sonic fire blast.',
  },
  {
    id: 'dev_solar_blink',
    name: 'DEV: Solar Blink',
    firstPower: 'phoenix_cry',
    secondPower: 'blink_surge',
    active: true,
    devOnly: true,
    description: 'Temporary dev test fusion: sonic fire burst + forward blink.',
  },
];

/** Register an additional power pair fusion at runtime */
export function registerFusion(def: FusionDefinition): void {
  const existingIdx = REGISTRY.findIndex((f) => f.id === def.id);
  if (existingIdx >= 0) REGISTRY[existingIdx] = def;
  else REGISTRY.push(def);
}

/** Look up a fusion triggered by pressing `first` then `second` within the fusion window */
export function resolveFusion(
  first: HeroPowerId,
  second: HeroPowerId,
  allowDevFusions: boolean,
): FusionDefinition | null {
  for (let i = 0; i < REGISTRY.length; i++) {
    const f = REGISTRY[i];
    if (!f.active) continue;
    if (f.devOnly && !allowDevFusions) continue;
    if (f.firstPower === first && f.secondPower === second) {
      return f;
    }
  }
  return null;
}

export function getRegisteredFusions(): readonly FusionDefinition[] {
  return REGISTRY;
}
