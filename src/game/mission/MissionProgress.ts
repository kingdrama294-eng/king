import { loadStorySave, updateStoryCheckpoint } from './StorySave';

const MISSION1_COMPLETE_STORAGE_KEY = 'phonix_mission1_complete_v1';

export function isMission1Completed(): boolean {
  const story = loadStorySave();
  if (story?.completedMissions.includes('mission1')) {
    return true;
  }
  try {
    return window.localStorage.getItem(MISSION1_COMPLETE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markMission1Completed(): void {
  try {
    window.localStorage.setItem(MISSION1_COMPLETE_STORAGE_KEY, '1');
  } catch {
    // Ignore private-mode storage restrictions
  }
  updateStoryCheckpoint('mission1_complete', {
    currentMission: 'mission2',
    addCompletedMission: 'mission1',
    unlockPowers: ['telekinesis', 'flight'],
  });
}
