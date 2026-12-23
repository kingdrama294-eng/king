import * as THREE from 'three';

export type EmergencyUnitRole = 'police' | 'firetruck' | 'ambulance' | 'tow_rescue';

export type EmergencyUnitState =
  | 'pooled'
  | 'station_parked'
  | 'exiting_station'
  | 'patrolling'
  | 'enroute'
  | 'on_scene'
  | 'returning'
  | 'entering_station'
  | 'booking';

export interface EmergencyRouteSegment {
  edgeId: string;
  direction: 1 | -1;
  startS: number;
  endS: number;
  length: number;
}

export interface EmergencyIncident {
  id: number;
  kind: 'fire' | 'explosion' | 'injury' | 'disturbance';
  x: number;
  y: number;
  z: number;
  severity: 1 | 2 | 3;
  age: number;
  assignedPolice: boolean;
  assignedFire: boolean;
  assignedAmbulance: boolean;
}

export interface EmergencySirenEmitter {
  role: 'police' | 'firetruck' | 'ambulance';
  x: number;
  y: number;
  z: number;
  sirenActive: boolean;
}

export interface EmergencyCallbacks {
  onFireOfficerShot?: (
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    speed: number,
    damage: number,
    isElite: boolean,
    attackerId: string,
  ) => void;
  onApplyWaterSuppression?: (
    x: number,
    y: number,
    z: number,
    radius: number,
    strength: number,
  ) => number;
  onTreatInjuredNear?: (
    x: number,
    y: number,
    z: number,
    radius: number,
  ) => number;
  onDispatchAlert?: (bannerText: string, wantedLevel: number) => void;
  onIgniteFire?: (x: number, y: number, z: number, radius: number) => void;
  onAwardEmbers?: (amount: number, reason: string) => void;
}
