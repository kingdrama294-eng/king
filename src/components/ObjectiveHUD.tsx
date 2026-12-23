import { Crosshair } from 'lucide-react';
import { MissionTelemetry } from '../game/types';

interface ObjectiveHUDProps {
  mission: MissionTelemetry;
}

export function ObjectiveHUD({ mission }: ObjectiveHUDProps) {
  if (
    !mission.objective ||
    mission.mode === 'title' ||
    mission.mode === 'story_transition' ||
    mission.missionComplete
  ) {
    return null;
  }

  const dist = mission.objective.distanceMeters ?? 0;
  const isPartB = mission.mode === 'mission1_part_b';
  const isMission2A = mission.mode === 'mission2_part_a';
  const isMission2B = mission.mode === 'mission2_part_b';

  return (
    <div className="pointer-events-none w-[190px] rounded-lg border border-orange-400/45 bg-[#060d18]/90 px-3 py-2 text-left shadow-lg backdrop-blur-sm sm:w-[235px]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Crosshair className="h-3.5 w-3.5 shrink-0 text-orange-400" />
          <span className="font-mono-tabular text-[10px] font-semibold tracking-widest text-orange-300 uppercase">
            Objective
          </span>
        </div>
        {dist > 0 && !mission.cutsceneActive && (
          <span className="font-mono-tabular text-[10px] font-semibold text-cyan-300">
            {dist} m
          </span>
        )}
      </div>

      <div className="mt-1 font-display text-xs font-bold tracking-wide text-white sm:text-sm">
        {mission.objective.title}
      </div>

      {mission.objective.detail && (
        <p className="mt-0.5 text-[10px] leading-snug text-slate-300 sm:text-[11px]">
          {mission.objective.detail}
        </p>
      )}

      {!mission.cutsceneActive && (
        <div className="mt-1.5 flex items-center justify-between border-t border-white/10 pt-1 font-mono-tabular text-[10px] text-slate-400">
          {isMission2B ? (
            <>
              <span>Alt {mission.altitudeMeters}m</span>
              <span className="text-orange-300">
                {mission.flightEnabled ? 'Flight Chase' : 'Freefall'}
              </span>
            </>
          ) : isMission2A ? (
            <>
              <span>
                {mission.survivalSecondsRemaining !== undefined &&
                mission.survivalSecondsRemaining !== null
                  ? `Survive ${mission.survivalSecondsRemaining}s`
                  : 'Server Spire'}
              </span>
              <span className="text-sky-300">Flight Enabled</span>
            </>
          ) : isPartB ? (
            <>
              <span>Alt {mission.altitudeMeters}m / 66m</span>
              <span className={mission.flightEnabled ? 'text-amber-300' : 'text-slate-500'}>
                {mission.slowMoActive ? 'Slow-Mo' : mission.flightEnabled ? 'Flight On' : 'Ground'}
              </span>
            </>
          ) : (
            <>
              <span>Doors {mission.doorsBreached}/4</span>
              <span>
                Out {mission.guardsNeutralized}/{mission.totalGuards}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
