import * as THREE from 'three';

export type TransitKind = 'bus' | 'train' | 'jet' | 'helicopter' | 'car';

export type RideCameraMode = 'chase' | 'window';

export interface ActiveRideInfo {
  id: string;
  kind: TransitKind;
  label: string;
  routeName: string;
  nextStop: string;
  speedMs: number;
  cameraMode: RideCameraMode;
}

export interface ActiveRideProvider {
  getRideInfo(): ActiveRideInfo;
  getSeatPose(
    mode: RideCameraMode,
    outPos: THREE.Vector3,
    outLookDir: THREE.Vector3,
  ): { vehicleYaw: number; chaseDistance: number };
  getSafeDisembarkPosition(outPos: THREE.Vector3): boolean;
  toggleCameraMode(): RideCameraMode;
}

export interface TransitStopWaitPoint {
  id: string;
  kind: 'bus' | 'metro';
  position: THREE.Vector3;
  facingYaw: number;
  approachWaypoints: THREE.Vector3[];
  isBoardingOpen: () => boolean;
  onNpcBoarded: () => void;
}

export interface LiveTransitMapMarker {
  id: string;
  kind: TransitKind;
  x: number;
  z: number;
  yaw: number;
  label: string;
}

export interface TransitStopMapMarker {
  id: string;
  kind: 'bus_stop' | 'metro_station' | 'airport' | 'helipad';
  x: number;
  z: number;
  label: string;
}

export interface TransitAudioEmitter {
  kind: 'traffic' | 'bus' | 'train' | 'jet' | 'helicopter';
  x: number;
  y: number;
  z: number;
  speed: number;
}
