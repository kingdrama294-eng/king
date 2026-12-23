import * as THREE from 'three';

export type ExplosionSize = 'small' | 'medium' | 'large';

export type PropDamageState =
  | 'clean'
  | 'damaged'
  | 'burning'
  | 'charred'
  | 'destroyed';

export type FlammabilityKind =
  | 'wood'
  | 'foliage'
  | 'plastic'
  | 'vehicle'
  | 'metal'
  | 'explosive'
  | 'none';

export interface ExplosiveSpec {
  size: ExplosionSize;
  fuseSec?: number;
  chainDelaySec?: number;
}

export interface DestructionPropConfig {
  flammability: FlammabilityKind;
  burnHealth?: number;
  breakHealth?: number;
  debrisColor?: number;
  toppleOnBreak?: boolean;
  collapseOnBurnOut?: boolean;
  explosive?: ExplosiveSpec;
}

export interface WorldHazardTarget {
  id: string;
  name: string;
  position: THREE.Vector3;
  radius: number;
  explosionSize: ExplosionSize;
  flammability: FlammabilityKind;
  health: number;
  maxHealth: number;
  detonated: boolean;
  onDetonate?: () => void;
}

export interface IncidentEvent {
  id: number;
  kind: 'explosion' | 'fire' | 'hazard';
  x: number;
  y: number;
  z: number;
  severity: ExplosionSize;
  age: number;
  source?: 'player' | 'world';
}

export interface FireSlotSnapshot {
  id: number;
  x: number;
  y: number;
  z: number;
  intensity: number;
  radius: number;
}
