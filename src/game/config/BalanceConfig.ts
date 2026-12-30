/**
 * Single easy-to-edit balance config for PHONIX's Ember Gauge, Rebirth,
 * Burnout, Ignite, Loadout, Fusions, Call-Ins, and Spare/Absorb Hero Powers.
 *
 * Change numbers here rather than scattering magic constants across code.
 */
export const BALANCE = {
  emberGauge: {
    baseSegments: 3,
    extraSegmentPerAbsorbedHero: 1,
    /** Target fill time: ~90s of steady combat fills 3.0 base segments (~0.0333 seg/s) */
    targetFullCombatSeconds: 90,
    /** Per-event fill amounts (in segment units; 1.0 = one full segment) */
    fillRates: {
      /** Plain damage fill: base per hit + small scaling by damage amount */
      damageDealtBase: 0.012,
      damageDealtPerHp: 0.00055,
      damageDealtCapPerHit: 0.055,
      /** Combo hits fill faster than plain damage */
      comboHit: 0.032,
      comboFinisherBonus: 0.055,
      /** Parries (Guard Burn perfect parry) fill very fast */
      parry: 0.28,
      /** Civilian rescues fill fastest */
      civilianSaved: 0.45,
    },
    /** Passive idle fill is strictly zero */
    idleFillPerSec: 0,
  },

  rebirth: {
    /** Auto-Rebirth restores PHONIX to this fraction of current max HP */
    autoRestoreHealthRatio: 0.5,
    /** Nearby fire burst damage & radius on auto-Rebirth or Ignite */
    burstRadiusMeters: 11.5,
    burstDamage: 110,
    burstKnockback: 18,
    /** Brief post-Rebirth invulnerability window */
    invulnSeconds: 2.6,
    /** Open-world encounter ends this many seconds after the last enemy is down */
    openWorldEncounterResetSeconds: 20,
    /** Fraction of unspent Kindling dropped at death spot when Ashed */
    ashedKindlingDropRatio: 0.25,
    ashedMinDrop: 10,
    ashedMaxDrop: 180,
    ashedTickerText: 'SUBJECT 07 DESTROYED?',
  },

  burnout: {
    /** Max health penalty while in Burnout (0.25 = -25% max HP) */
    maxHealthPenaltyRatio: 0.25,
    /** Both conditions must be met to exit Burnout */
    durationSeconds: 30,
    requiredRefilledSegments: 1,
  },

  ignite: {
    /** Seconds player must hold G with a full gauge to trigger Ignite */
    holdSeconds: 0.6,
    /** Fraction of CURRENT health paid on Ignite (never kills; leaves at least 1 HP) */
    currentHealthCostRatio: 0.5,
    /** Flare Time slow-motion window */
    flareTimeSeconds: 4.0,
    /** World simulation speed during Flare Time (0.20 = 20% speed) */
    flareWorldTimeScale: 0.2,
    /** Unlocks later in story — when true, Ignite is free, skips Burnout, works any time */
    rebirthUnbound: false,
  },

  loadout: {
    slotCount: 4,
    /** Press two slot keys within this window to trigger a registered Fusion */
    fusionWindowSeconds: 1.0,
    /** World simulation speed while holding Tab quick wheel (0.10 = 10% speed) */
    quickWheelTimeScale: 0.1,
  },

  callIns: {
    drake: {
      cooldownSeconds: 35,
      rangeMeters: 28,
      halfAngleRad: 0.9,
      staggerSeconds: 3.6,
      damage: 28,
      line: 'DRAKE: "Encore!"',
      colorHex: '#f59e0b',
    },
    emily: {
      cooldownSeconds: 38,
      rescueRadiusMeters: 18,
      carryDistanceMeters: 14,
      line: 'EMILY: "Hold on — blinking out!"',
      colorHex: '#14b8a6',
    },
    kai: {
      cooldownSeconds: 42,
      rangeMeters: 28,
      controlSeconds: 8.5,
      line: 'KAI: "I have them. Keep moving."',
      colorHex: '#a855f7',
    },
    brian: {
      cooldownSeconds: 45,
      rangeMeters: 36,
      hitRadiusMeters: 4.5,
      damage: 36,
      slowSeconds: 2.6,
      line: 'BRIAN: "Don\'t blink."',
      colorHex: '#facc15',
    },
    mark: {
      cooldownSeconds: 56,
      rangeMeters: 22,
      staggerSeconds: 3.4,
      damage: 58,
      coverDurationSeconds: 4.5,
      line: 'Vanguard, airborne.',
      colorHex: '#38bdf8',
    },
  },

  heroPowers: {
    drake: {
      spare: {
        name: 'Phoenix Cry',
        shortName: 'PHOENIX CRY',
        cooldownSeconds: 5.0,
        damage: 34,
        rangeMeters: 18,
        halfAngleRad: 0.64,
        staggerSeconds: 3.2,
        knockback: 14,
        shattersShields: true,
        shattersGlassAndLocks: true,
        description:
          'Sonic fire cone · Staggers groups, shatters shields, glass & locks',
      },
      absorb: {
        name: 'Klaxon Inferno',
        shortName: 'KLAXON INFERNO',
        /** ~40% more damage, longer cooldown */
        cooldownSeconds: 7.5,
        damage: 48,
        radiusMeters: 14.5,
        staggerSeconds: 1.5,
        knockback: 20,
        shattersShields: true,
        shattersGlassAndLocks: true,
        /** Passive: heavy attacks leave a ringing burn DOT */
        passiveBurnDurationSeconds: 3.5,
        passiveBurnDps: 8,
        description:
          '360° sonic firestorm · Passive: heavy attacks leave a ringing burn',
      },
    },
    emily: {
      spare: {
        name: 'Flashpoint',
        shortName: 'FLASHPOINT',
        cooldownSeconds: 3.5,
        rangeMeters: 15,
        blastRadiusMeters: 6.0,
        damage: 32,
        stunSeconds: 2.6,
        knockback: 18,
        decoyDurationSeconds: 5.0,
        decoyRadiusMeters: 18,
        civilianCarryRadiusMeters: 6.5,
        description:
          '15m blink · Leaves burning decoy, can carry a nearby civilian to safety',
      },
      absorb: {
        name: 'Blink Pyre',
        shortName: 'BLINK PYRE',
        cooldownSeconds: 7.0,
        chainRangeMeters: 22,
        maxChains: 3,
        blastRadiusMeters: 8.0,
        /** ~40% stronger per-burst total vs Flashpoint */
        damagePerBlast: 46,
        stunSeconds: 1.4,
        knockback: 15,
        passiveDashTeleportMeters: 8.5,
        description:
          'Chain-blink up to 3 enemies, exploding at each · Passive: micro-teleport dash',
      },
    },
    kai: {
      spare: {
        name: 'Ember Link',
        shortName: 'EMBER LINK',
        cooldownSeconds: 7.5,
        rangeMeters: 26,
        maxTargets: 1,
        durationSeconds: 8.0,
        calmsCiviliansAndDiscards: true,
        description:
          'Control 1 enemy (8s) · Calms panicking civilians & Discards non-lethally',
      },
      absorb: {
        name: 'Puppet Fire',
        shortName: 'PUPPET FIRE',
        cooldownSeconds: 11.5,
        rangeMeters: 28,
        maxTargets: 4,
        durationSeconds: 6.0,
        explosionRadiusMeters: 7.5,
        explosionDamage: 88,
        passiveHesitateChance: 0.28,
        passiveHesitateRadiusMeters: 14,
        passiveHesitateSeconds: 0.9,
        description:
          'Control up to 4 enemies; explode on expiry · Passive: enemies hesitate',
      },
    },
    brian: {
      spare: {
        name: 'Afterburn',
        shortName: 'AFTERBURN',
        cooldownSeconds: 8.5,
        durationSeconds: 3.0,
        sprintSpeedMult: 3.4,
        worldTimeScale: 0.4,
        trailDamagePerSec: 26,
        trailRadiusMeters: 2.4,
        damage: 26,
        description:
          '3s supersonic line sprint · Leaves burning trail & slows time to 40%',
      },
      absorb: {
        name: 'Stopped Clock',
        shortName: 'STOPPED CLOCK',
        cooldownSeconds: 16.0,
        durationSeconds: 5.0,
        passiveSpeedMult: 1.15,
        /** ~40% more damage across absorbed burst detonation */
        damageScale: 1.4,
        damage: 42,
        description:
          '5s full time stop; attacks detonate on resume · Passive: +15% speed',
      },
    },
    mark: {
      spare: {
        name: 'Titanfall',
        shortName: 'TITANFALL',
        cooldownSeconds: 8.5,
        minAltitudeMeters: 8,
        blastRadiusMeters: 16,
        damage: 58,
        staggerSeconds: 2.2,
        shieldDurationSeconds: 5.0,
        description: 'Dive slam crater of fire & shockwave; shields nearby civilians',
      },
      absorb: {
        name: 'Meteor',
        shortName: 'METEOR',
        cooldownSeconds: 14.0,
        minAltitudeMeters: 18,
        blastRadiusMeters: 24,
        damage: 96,
        damageScale: 1.4,
        staggerSeconds: 2.8,
        armorBreak: true,
        passiveFlightSpeedMult: 1.2,
        extraEmberSegments: 1,
        description: 'Max-altitude armor-breaking crater · Passive: +20% flight speed, +40% dmg, +1 Ember',
      },
    },
  },

  bossOrder: {
    /** Applied by number of bosses already defeated (index 0..4 -> 1st..5th fight) */
    healthMultipliers: [1.0, 1.18, 1.38, 1.62, 1.88] as readonly number[],
    damageMultipliers: [1.0, 1.12, 1.26, 1.44, 1.62] as readonly number[],
  },

  markSightings: {
    /** Rare open-world sightings after Mission 2 (never during missions) */
    minIntervalSec: 180,
    maxIntervalSec: 300,
    spawnMinDistMeters: 68,
    spawnMaxDistMeters: 115,
    /** Mark flies away as soon as PHONIX gets within this range */
    fleeDistanceMeters: 52,
    maxVisibleDurationSec: 45,
    fleeSpeedMs: 42,
  },

  choiceMoment: {
    /** Seconds to hold E (Spare) or Q (Absorb) for hold-action boss choices */
    holdSeconds: 2.0,
    /** World slow-motion scale during the choice moment */
    slowMoScale: 0.14,
    /** Number of glowing strings PHONIX must click to cut when sparing Kai */
    kaiStringsCount: 6,
    /** Reputation witness weights (saved with each choice; meter built later) */
    witnessWeights: {
      live_broadcast: 1.0,
      crowd: 0.72,
      camera: 0.55,
      unseen: 0.15,
    },
  },

  foreshadow: {
    /** Per-level intensity tuning (1 = barely noticeable, 2 = GENESIS line, 3 = stronger visual clues, 4 = strongest) */
    mission3: {
      1: { emergencyLights: true, genesisLine: false, scratchHighlight: false, movingShadow: false },
      2: { emergencyLights: true, genesisLine: true, scratchHighlight: false, movingShadow: false },
      3: { emergencyLights: true, genesisLine: true, scratchHighlight: true, movingShadow: true },
      4: { emergencyLights: true, genesisLine: true, scratchHighlight: true, movingShadow: true },
    },
    mission4: {
      1: { terminalActive: true, genesisLine: false, d00FrostStrong: false, haleQuietSec: 0 },
      2: { terminalActive: true, genesisLine: true, d00FrostStrong: false, haleQuietSec: 2.2 },
      3: { terminalActive: true, genesisLine: true, d00FrostStrong: true, haleQuietSec: 2.8 },
      4: { terminalActive: true, genesisLine: true, d00FrostStrong: true, haleQuietSec: 3.4 },
    },
    mission5: {
      1: { showLine: false, handGlassDurationSec: 1.6, handGlassOpacity: 0.42 },
      2: { showLine: true, handGlassDurationSec: 2.6, handGlassOpacity: 0.65 },
      3: { showLine: true, handGlassDurationSec: 3.8, handGlassOpacity: 0.85 },
      4: { showLine: true, handGlassDurationSec: 5.0, handGlassOpacity: 0.96 },
    },
    mission6: {
      1: { trucksYield: true, dashboardGenesisText: false, manifestLine: true, hunchedFigureTurnSpeed: 0.35 },
      2: { trucksYield: true, dashboardGenesisText: true, manifestLine: true, hunchedFigureTurnSpeed: 0.65 },
      3: { trucksYield: true, dashboardGenesisText: true, manifestLine: true, hunchedFigureTurnSpeed: 1.0 },
      4: { trucksYield: true, dashboardGenesisText: true, manifestLine: true, hunchedFigureTurnSpeed: 1.35 },
    },
  },

  bossCounters: {
    /** Counter phase triggers once boss health drops to or below this fraction */
    triggerHealthRatio: 0.5,
    /** Drake vs Flashpoint/Blink Pyre: sweeping arena floor sound shockwave rings */
    drakeRingSpeedMs: 14.5,
    drakeRingDamage: 18,
    drakeRingMaxRadius: 34,
    drakeRingCooldownSec: 3.2,
    /** Emily vs Phoenix Cry/Klaxon Inferno/Ember Link/Puppet Fire */
    emilyDodgeCooldownSec: 1.15,
    /** Kai vs Flashpoint/Blink Pyre: purple pullback lattice */
    kaiLatticeRadius: 18,
    kaiLatticeCooldownSec: 3.6,
  },

  mission5Passphrase: {
    hintText: 'Hale set a passphrase. Use it if you doubt her.',
    questionLine: "What's painted on the platform wall?",
    realHaleReply: 'A phoenix. Good. Keep asking.',
    fakeSilenceSec: 1.6,
    bonusKaiLine: '...Impressive. Nobody checks. You checked.',
  },

  sungaze: {
    /** Base maximum Heat capacity (separate from Ember gauge) */
    maxHeat: 100,
    /** During Burnout, max Heat capacity drops by 25% */
    burnoutMaxHeatRatio: 0.75,
    /** Passive Heat drain per second when not firing */
    coolRatePerSec: 22,
    /** Brief cooldown after releasing before cooling begins */
    coolDelaySec: 0.18,
    /** Overheat lock duration (seconds) when Heat hits 100% */
    overheatLockSec: 3.0,
    /** Recover to 50% of effective max Heat when overheat clears */
    overheatRecoverRatio: 0.5,
    /** Seconds held below this threshold counts as a tap (Pinpoint) */
    tapThresholdSec: 0.18,
    /** Seconds to charge eyes before continuous Sunbeam begins */
    sunbeamChargeSec: 0.5,
    /** Total hold seconds while flying outdoors to fire Daybreak */
    daybreakChargeSec: 3.0,
    /** Minimum altitude above ground/floor required to consider airborne outdoors for Daybreak */
    daybreakMinAirborneY: 3.2,
    /** Base Daybreak cooldown (seconds) */
    daybreakCooldownSec: 45,
    /** Brief "BEAM CUT OFF" indicator duration when a civilian crosses the beam line */
    civilianCutoffSec: 1.15,
    /** Radius around beam segment checked for civilian safety cutoff */
    civilianSafetyRadius: 1.35,

    pinpoint: {
      heatCost: 11,
      range: 110,
      damage: 14,
      weakPointBonusMult: 1.85,
      staggerSec: 0.45,
      beamDurationSec: 0.18,
      lingerFlareSec: 3.6,
      scorchDurationSec: 9.0,
      coreRadius: 0.045,
      glowRadius: 0.13,
      cooldownSec: 0.22,
    },

    sunbeam: {
      heatPerSec: 26,
      range: 72,
      dps: 28,
      armorMeltPerSec: 42,
      droneWeakPointMult: 1.5,
      moveSpeedMult: 0.52,
      staggerSec: 0.25,
      coreRadius: 0.085,
      glowRadius: 0.28,
      scorchIntervalSec: 0.16,
      scorchDurationSec: 11.0,
      lingerFlareSec: 3.2,
    },

    daybreak: {
      range: 185,
      bandRadius: 5.5,
      damage: 145,
      staggerSec: 2.2,
      slowMoScale: 0.2,
      slowMoDurationSec: 1.0,
      beamVisualDurationSec: 1.15,
      scorchLineLength: 145,
      scorchLineWidth: 3.6,
      scorchDurationSec: 24.0,
      coreRadius: 1.15,
      glowRadius: 3.1,
      shockwaveMaxRadius: 34,
      shockwaveDurationSec: 0.95,
      lingerFlareSec: 4.0,
      cameraOffsetRight: 8.5,
      cameraOffsetUp: 5.0,
      cameraOffsetBack: 14.5,
      cameraFov: 68,
    },

    /** Mark boss fight (Mission 2A): tiny stagger only, never opens him up */
    markBossStaggerSec: 0.2,

    /** Three Upgrade Station tracks (each 3 levels, purchased with Kindling) */
    upgrades: {
      heatCapacityMult: [1.0, 1.2, 1.42, 1.68] as const,
      heatRecoveryMult: [1.0, 1.25, 1.52, 1.85] as const,
      daybreakCooldownMult: [1.0, 0.85, 0.72, 0.58] as const,
    },
  },

  sonicBoom: {
    dashDistanceMeters: 24,
    blastRadiusMeters: 12.5,
    damage: 78,
    knockback: 22,
    staggerSeconds: 2.4,
  },

  mission6PartB: {
    bossMaxHealth: 1150,
    phase1AmbushDamage: 11,
    phase1Knockback: 15,
    phase1TelegraphSeconds: 0.3,
    phase1DashCooldownMinSec: 1.6,
    phase1DashCooldownMaxSec: 2.5,
    phase1ParryStaggerSec: 0.55,
    /** Fast Ember fill rates strictly during Phase 1 */
    phase1ParryEmberFill: 0.95,
    phase1DodgeEmberFill: 0.65,
    /** Failsafe: auto-fill gauge after 45s so the fight never soft-locks */
    phase1FailsafeSeconds: 45,
    /** Sync world tuning (Flare Time lasts whole duel; Burnout deferred) */
    syncTintStrength: 0.62,
    syncHeartbeatIntervalSec: 1.15,
    syncInfiniteFlareValue: 9999,
    /** Phase 2: The Frozen Duel (100% -> 50% HP) */
    phase2AttackDamage: 13,
    phase2AttackIntervalSec: 2.1,
    phase2FireballDamage: 16,
    phase2FireballSpeed: 22,
    phase2CarPushDamage: 18,
    phase2CableDropDamage: 110,
    phase2DeckDropIntervalSec: 20,
    phase2DeckDropMeters: 2.6,
    sungazeDodgeHoldSec: 1.0,
    sunbeamBriefStunSec: 0.75,
    fireTrailAvoidRadius: 3.4,
    /** Counter phase trigger */
    counterHealthRatio: 0.5,
    /** Phase 3: The Collapse (50% -> 0% HP) */
    phase3AttackDamage: 16,
    phase3AttackIntervalSec: 1.65,
    /** Spare Sprint in Flare Time (routes along real west off-ramp to West Headland Toll Plaza) */
    spareSprintDurationSec: 12.0,
    spareSprintStartT: 0.88,
    spareSprintGoalT: 1.0,
    spareSprintGoalX: -840,
    spareSprintGoalY: 1.4,
    spareSprintGoalZ: 660,
    spareSprintGoalRadius: 24,
    /** Thick temporary collapse chunk colliders (>= 2.0 units thick for swept collision) */
    deckChunkColliderThickness: 2.6,
    debrisChunkColliderThickness: 2.4,
    /** Open-world ticker repair-to-reopen delay */
    bridgeReopenDelaySec: 18,
  },

  nest: {
    /** Full Nest day/night cycle length in real seconds (~10 minutes) */
    dayCycleDurationSec: 600,
    /** Normalized time of day when starting fresh or after resting on a cot (0.28 ≈ 06:43 morning) */
    morningResetTime: 0.28,
    /** Normalized phase thresholds */
    phaseMorningStart: 0.22,
    phaseAfternoonStart: 0.5,
    phaseEveningStart: 0.74,
    phaseNightStart: 0.9,

    /** Overall walkable interior bounds for collision & camera clamping */
    worldBounds: {
      minX: -39.5,
      maxX: 39.5,
      minZ: -21.5,
      maxZ: 21.5,
    },
    spawnPos: { x: 0, y: 0.25, z: 9.2 },
    spawnYaw: Math.PI,

    /** Distance within which residents actively run routine animations/pathing */
    residentActiveDistance: 46,
    /** Emily blink interval range (seconds) */
    emilyBlinkMinSec: 3.4,
    emilyBlinkMaxSec: 5.8,
    /** Brian running lap speed (radians/sec along platform track loop) */
    brianLapSpeedRadSec: 2.05,
    /** Brian zip speed between crew rooms during evenings */
    brianZipIntervalSec: 4.5,

    /** Training Ground tuning */
    training: {
      dummyMaxHealth: 240,
      dummyArmoredArmor: 100,
      dummyRespawnDelaySec: 2.4,
      attackerIntervalSec: 2.5,
      attackerTelegraphSec: 0.42,
      attackerDamage: 12,
      fastDummySpeedRadSec: 3.9,
      /** 5-hit combo timing window (ms) */
      comboWindowMs: 1150,
      /** Rolling DPS window (seconds) */
      dpsWindowSec: 4.0,
      resetSwitchCooldownSec: 0.6,
    },

    /** Rest activity fade transition duration (seconds) */
    restFadeDurationSec: 0.65,
    /** Rest healing ratio (1.0 = full health & full ember gauge, clears Burnout) */
    restHealRatio: 1.0,

    /** Confession interlude staging */
    confession: {
      fragmentSlideDurationSec: 2.2,
      absorbedFlickerSpeed: 7.5,
      absorbedFlickerMinOpacity: 0.08,
      absorbedFlickerMaxOpacity: 0.36,
      /** World marker position for "THE VAULT" at KILLA Tower Service Annex gate (KILLA Campus side) */
      vaultMarkerX: -26,
      vaultMarkerY: 0.8,
      vaultMarkerZ: -165,
      vaultMarkerRadius: 12,
    },

    /** Memory wall slot capacity */
    memoryWallCapacity: 5,
    /** Total crew quarter rooms */
    crewRoomsCount: 5,
    /** Lighting cap inside the isolated Nest scene */
    workLightBaseIntensity: 18,
    corridorLightBaseIntensity: 14,
  },

  vault: {
    /** Isolated interior origin (far outside open world) */
    originX: 0,
    originY: -120,
    originZ: -18000,
    /** Corridor vs tall atrium ceiling heights (m) */
    corridorCeilingHeight: 4.4,
    atriumCeilingHeight: 24.0,
    /** Flashlight (SpotLight attached to PHONIX's chest, toggled with L) */
    flashlight: {
      colorHex: 0xffe4b8,
      intensity: 34,
      distance: 30,
      angle: 0.44,
      penumbra: 0.58,
      decay: 1.5,
      defaultOn: true,
    },
    /** Max pooled room PointLights reassigned dynamically to the player's current chunk */
    pooledRoomLights: 2,
    /** Heartbeat sound scaling by depth (Sublevel -10 -> -20) */
    heartbeat: {
      baseGain: 0.04,
      maxGain: 0.14,
      minBpm: 54,
      maxBpm: 84,
    },
    /** Intro elevator descent duration (seconds) */
    elevatorIntroDurationSec: 5.2,
    /** Sublevel -20 ending blackout duration before card (seconds) */
    elevatorEndingBlackoutSec: 3.2,
    /** Calming (always-available slow alternative) */
    calming: {
      sootheHoldSec: 3.0,
      sootheRangeMeters: 3.8,
      emberLinkRangeMeters: 22.0,
      calmKindlingReward: 25,
    },
    /** Stealth & player noise meter (0..100) */
    noise: {
      crouch: 0,
      walk: 22,
      sprint: 62,
      flameDash: 82,
      combat: 92,
      breakWall: 100,
      throwableImpact: 88,
      decayPerSec: 36,
      /** How far (m) noise draws Discards relative to noise level (0..100 -> meters) */
      maxHearRadiusMeters: 26,
      distractSearchSec: 6.5,
    },
    /** Flooded server room (-17) electrical hazard */
    floodedHazard: {
      cycleSec: 4.8,
      activeSec: 1.65,
      damagePerSec: 18,
      waterSpeedMult: 0.72,
    },
    /** Awakened Discard archetype tuning (never killed — knocked out at 0 HP) */
    discards: {
      wanderer: {
        hp: 75,
        patrolSpeed: 1.35,
        chaseSpeed: 3.4,
        damage: 9,
        attackCooldownSec: 1.45,
        attackRange: 2.0,
        hearingRadius: 8.5,
        sightRange: 9.0,
        sightHalfAngleRad: 0.42,
        searchDurationSec: 5.0,
        calmKindlingReward: 20,
      },
      climber: {
        hp: 58,
        patrolSpeed: 2.6,
        chaseSpeed: 5.3,
        damage: 11,
        attackCooldownSec: 1.05,
        attackRange: 2.1,
        hearingRadius: 10.5,
        sightRange: 10.5,
        sightHalfAngleRad: 0.48,
        searchDurationSec: 5.5,
        dropTriggerRadius: 5.2,
        dropHeight: 3.4,
        calmKindlingReward: 25,
      },
      hulk: {
        hp: 190,
        patrolSpeed: 1.1,
        chaseSpeed: 3.1,
        chargeSpeed: 8.4,
        chargeDurationSec: 1.35,
        chargeCooldownSec: 4.2,
        damage: 20,
        chargeDamage: 26,
        attackCooldownSec: 1.9,
        attackRange: 2.65,
        hearingRadius: 9.5,
        sightRange: 8.5,
        sightHalfAngleRad: 0.38,
        searchDurationSec: 6.0,
        calmKindlingReward: 40,
      },
    },
    /** Total collectible GENESIS Audio Logs in Part A */
    totalLogsPartA: 6,
    /** Distance threshold to keep Discard AI simulated (current room + neighbors) */
    aiActiveRadiusMeters: 34,
    /** Training Yard spawn offset for Dev Menu Discard testing */
    trainingYardSpawnOffset: { x: 0, y: 0.25, z: -8 },
  },

  /** Mission 7 Part B: THE VAULT Sublevels -20 to -30 */
  vaultPartB: {
    /** Intro / outro card display durations (seconds) */
    sublevel20CardSec: 2.8,
    sublevel30CardSec: 2.8,
    /** Audio log counts */
    totalLogsPartB: 6,
    totalLogsCombined: 12,
    /** Rosa (D-03) encounter parameters */
    rosa: {
      shrinePos: { x: -12.5, y: -12.0, z: -200.2 },
      liftWaitPos: { x: -21.0, y: -12.0, z: -212.2 },
      hiddenTerminalPos: { x: -8.2, y: -10.8, z: -207.2 },
      crouchCalmRangeMeters: 4.6,
      crouchCalmDurationSec: 3.4,
      calmPromptRangeMeters: 3.8,
      sootheHoldSec: 3.0,
      followSpeed: 2.35,
      followStopDist: 2.6,
      wakeAfterKoSec: 18.0,
      humIntervalSec: 6.2,
      humHearRadiusMeters: 16.0,
      /** Gentle slow descending/ascending lullaby notes (Hz) */
      humNotesHz: [261.63, 293.66, 329.63, 293.66, 246.94] as readonly number[],
      humGain: 0.036,
      calmKindlingReward: 30,
    },
    /** Discard Archive (-26) 3-pylon puzzle & pod note interaction range */
    archive: {
      pylonsRequired: 3,
      podInteractRangeMeters: 3.2,
      personalPodPos: { x: -21.0, y: -18.8, z: -265.2 },
      galleryDoorPos: { x: -21.0, y: -17.4, z: -256.2 },
      galleryCenterPos: { x: -21.0, y: -18.8, z: -262.0 },
      pylonPositions: [
        { id: 'arc_pylon_1', x: -34.0, y: -18.6, z: -254.0 },
        { id: 'arc_pylon_2', x: -8.0, y: -18.6, z: -254.0 },
        { id: 'arc_pylon_3', x: -21.0, y: -12.1, z: -262.0 },
      ] as readonly { id: string; x: number; y: number; z: number }[],
    },
    /** Final Log (#12) cutscene camera pullback & dimming */
    finalLog: {
      dimLightIntensity: 0.08,
      hemiDimIntensity: 0.08,
      camPullbackBack: 7.4,
      camPullbackUp: 2.8,
      camPullbackRight: 2.1,
    },
    /** Sublevel -30 ending sealed round door & breathing cue */
    sub30: {
      roundDoorZ: -337.6,
      doorCrackAngleRad: 0.24,
      doorInteractRangeMeters: 4.5,
      handprintTriggerZ: -328.0,
      breathingGain: 0.065,
      breathingPauseSec: 2.1,
    },
    /** Corridor weak wall in Sublevel -21 broken by Hulk charge or Blaze Fist */
    corridorWeakWallZ: -179.0,
    /** Shortcut door opening from Cleaner's Wing far side */
    shortcutDoorZ: -190.4,
  },

  /** Mission 7 Part C: Hollow calming fight, Touch memory reveal, Ascent Shaft & Rooftop ending */
  vaultPartC: {
    chamberCenterX: -21,
    chamberCenterZ: -362,
    chamberFloorY: -34,
    chamberRadius: 22.0,
    entrySpawnPos: { x: -21, y: -33.75, z: -344.5 },
    ascentCabPos: { x: -21, y: -33.75, z: -396.0 },
    roundDoorOpenAngleRad: Math.PI * 0.62,
    hollow: {
      agitationMax: 100,
      phase2Threshold: 66,
      phase3Threshold: 33,
      entranceCutsceneSec: 5.2,
      roarShakeSec: 1.4,
      bounceHintSec: 3.4,
      baseSlamDamage: 14,
      baseDebrisDamage: 11,
      baseChargeDamage: 18,
      baseReachSwingDamage: 9,
      shockwaveWarnSec: 0.5,
      shockwaveIntervalPhase1Sec: 4.2,
      shockwaveSpeed: 11.5,
      shockwaveMaxRadius: 22.0,
      shockwaveHitThickness: 1.3,
      debrisIntervalPhase1Sec: 3.6,
      debrisSpeed: 15.5,
      debrisPoolSize: 10,
      shockwavePoolSize: 4,
      ashPoolSize: 64,
      plateBreakDrain: 14,
      emberLinkCalmDrain: 20,
      puppetFireHoldSec: 4.0,
      timeSlowWindowSec: 4.5,
      chargeSpeed: 13.5,
      chargeCooldownSec: 5.0,
      wallStunDurationSec: 3.2,
      parryStaggerSec: 1.0,
      rigSwingIntervalSec: 4.2,
      rosaPassiveDrainPerSec: 1.8,
      rosaPauseDurationSec: 2.8,
      reachSwingIntervalSec: 4.8,
      reachFlinchAgitationGain: 2.6,
      reachCancelAgitationGain: 3.5,
      reachHoldCalmSec: 3.0,
      reachInteractRangeMeters: 4.8,
      plateReFormSec: 14.0,
      homePos: { x: -21, y: -34.0, z: -368.5 },
    },
    touch: {
      fadeWarmSec: 1.4,
      beatCount: 6,
      doorRosaPos: { x: -21, y: -34.0, z: -341.0 },
    },
    ascent: {
      rideDurationSec: 24.0,
      commsReturnProgress: 0.34,
      heroCommsStartProgress: 0.62,
      heroCommsSpacingProgress: 0.085,
      floorClickCount: 12,
      shaftLightCount: 10,
    },
    rooftop: {
      playerSpawnPos: { x: -60.5, y: 32.2, z: -166.0 },
      markPos: { x: -84.0, y: 32.0, z: -166.0 },
      thunderIntervalSec: 6.5,
      summaryDelaySec: 4.2,
      mission8CardDurationSec: 3.4,
    },
  },

  /** Mission 7 & 8 permanent world locations and sky/weather prep */
  locations: {
    /** KILLA Tower Service Annex + mid-rise Campus Annex Roof (KILLA Campus NW block) */
    campusAnnex: {
      centerX: -68,
      centerZ: -166,
      width: 74,
      depth: 74,
      roofY: 32.0,
      slabThickness: 2.2,
      parapetHeight: 1.35,
      parapetThickness: 0.85,
      /** Ground-floor Service Annex loading dock facing East toward killa-srv-bay */
      dockX: -26,
      dockY: 0.28,
      dockZ: -165,
      gatehouseX: -24,
      gatehouseZ: -150,
      triggerRadius: 5.2,
      /** Rooftop Ascent Shaft elevator housing */
      elevatorHousingX: -68,
      elevatorHousingZ: -166,
      elevatorHousingW: 9.0,
      elevatorHousingH: 5.6,
      elevatorHousingD: 9.0,
      helipadX: -48,
      helipadZ: -180,
      helipadRadius: 11.5,
      antennaX: -94,
      antennaZ: -194,
      antennaHeight: 24,
    },
    /** Service Annex interior Freight Elevator Hall (lazy-loaded isolated scene) */
    serviceAnnexInterior: {
      originX: -4000,
      originY: -80,
      originZ: -18000,
      width: 22,
      depth: 18,
      height: 6.2,
    },
    /** Arena Quarter Service Tunnel (lazy-loaded isolated scene linking Arena stage <-> Vault -16) */
    arenaServiceTunnel: {
      originX: 4000,
      originY: -90,
      originZ: -18000,
      length: 136,
      width: 6.8,
      height: 4.4,
    },
    /** Founders Square open landing check for Mission 8 (Mark set-down area) */
    foundersSquareLanding: {
      x: 34,
      y: 0.24,
      z: -24,
      radius: 16,
    },
    /** Rooftop rain effect (cheap pooled particles, off in free roam by default) */
    rooftopRain: {
      particleCount: 160,
      radius: 44,
      height: 28,
      fallSpeed: 22,
    },
    /** Mission 8 sky & stratosphere preparation */
    mission8Prep: {
      stratosphereCeilingY: 790,
      defaultFlightCeilingY: 790,
      cloudDeckY: 310,
      stormLayerY: 220,
      cloudDeckTileCount: 44,
      cloudDeckSpread: 960,
    },
  },

  /** Permanent Stratosphere altitude band & Thin Air tuning */
  stratosphere: {
    startY: 360,
    fullDarkY: 660,
    thinAirStartY: 420,
    softCeilingStartY: 700,
    maxY: 790,
    softPullStrength: 18,
    maxAir: 100,
    missionDrainPerSec: 6.8,
    freeRoamDrainPerSec: 2.8,
    refillPerSec: 18.0,
    minSpeedMult: 0.58,
    minBoostMult: 0.5,
    minHeatCapMult: 0.55,
    starCount: 720,
    starSphereRadius: 640,
    horizonBandY: 365,
  },

  /** Mission 8: GRAVITY — Vanguard rematch, Storm Clouds, Stratosphere & The Fall */
  mission8: {
    markBaseHp: 900,
    roofPhaseEndRatio: 0.66,
    cloudPhaseEndRatio: 0.33,
    counterTriggerRatio: 0.5,
    learnRepeatThreshold: 4,
    learnHintDurationSec: 3.2,
    parryStaggerSec: 2.0,
    heavyComboDamage: 24,
    heavyComboKnockback: 26,
    heavyComboCooldownSec: 3.6,
    chargeDamage: 28,
    chargeSpeed: 42,
    chargeCooldownSec: 5.2,
    grabDamage: 32,
    grabRange: 5.2,
    grabCooldownSec: 7.4,
    slamDamage: 26,
    slamRingRadius: 22,
    slamRingSpeed: 18,
    slamCooldownSec: 6.4,
    attackWarnSec: 0.68,
    lightningIntervalSec: 5.8,
    lightningWarningSec: 1.45,
    lightningStrikeRadius: 7.8,
    lightningMarkDamage: 92,
    lightningPlayerDamage: 20,
    lightningWindowSec: 2.8,
    windShearStrength: 12.5,
    cloudArenaY: 295,
    cloudPillarCount: 16,
    cloudPillarRadius: 22,
    cloudPillarHeight: 92,
    ascentTargetY: 560,
    ascentClimbSpeed: 18,
    ascentSlowMoScale: 0.84,
    thinAirMarkSlowMult: 0.54,
    thinAirMarkDamageMult: 0.6,
    thinAirDescendAirThreshold: 22,
    thinAirDescendTargetY: 390,
    cryThinAirMult: 0.32,
    choiceSlowMoScale: 0.1,
    choiceHoldSpareSec: 1.0,
    choiceHoldAbsorbSec: 2.0,
    diveStartY: 540,
    diveGroundY: 1.2,
    diveCatchRadius: 11.5,
    diveCountdownSec: 14.5,
    diveFallSpeed: 38,
    diveBoostSpeed: 64,
    diveSteerSpeed: 32,
    diveDebrisCount: 16,
    diveHazardDamageSec: 0.9,
    roofDebrisPoolSize: 28,
    summaryHoldSec: 4.6,
    act3CardSec: 3.4,
    daysLaterCardSec: 2.8,
    foundersSquarePos: { x: 34, y: 0.24, z: -24 },
    campusRoofPlayerPos: { x: -56, y: 32.2, z: -166 },
    campusRoofMarkPos: { x: -78, y: 32.2, z: -166 },
    markWoundHealDays: 4,
    counterBlinkTrapRadius: 8.5,
    counterBlinkTrapDamage: 22,
  },

  /** Permanent Meridian Bay, Drift Island, Barge Graveyard, Patrol Station, Swimming & Patrol Boat AI */
  bay: {
    waterSurfaceY: -0.35,
    /** Deep bay playable bounds (south of Sapphire Bayfront) */
    bayBounds: {
      minX: -1020,
      maxX: 240,
      minZ: 540,
      maxZ: 2240,
    },
    chunkSize: 256,
    streamLoadRadius: 720,
    streamUnloadRadius: 940,
    /** Seabed shaping & caustics */
    seabed: {
      shallowDepthY: -3.8,
      channelDepthY: -12.5,
      graveyardDepthY: -11.5,
      islandShelfDepthY: -1.6,
      kelpCountPerChunk: 26,
      debrisCountPerChunk: 14,
      lightShaftCount: 16,
      causticScrollSpeed: 0.045,
      underwaterFogColor: 0x052836,
      underwaterFogDensity: 0.028,
      surfaceTintOpacity: 0.84,
      underwaterTintOpacity: 0.42,
    },
    /** Drift Island (~250x250m stilt village off camera grids in Meridian Bay) */
    driftIsland: {
      centerX: -340,
      centerZ: 1900,
      radiusX: 125,
      radiusZ: 125,
      deckY: 2.2,
      fogInnerRadius: 158,
      fogOuterRadius: 235,
      fogPushStrength: 16.5,
      fogPushDamp: 4.2,
      villagerCount: 12,
      villagerSimRadius: 195,
      lanternCount: 38,
      barrelCount: 34,
      plankCount: 120,
      ropeSegmentCount: 44,
      places: {
        tomas_house: { id: 'drift_tomas_house', name: "Tomas's House", x: -340, y: 2.2, z: 1900 },
        dive_shed: { id: 'drift_dive_shed', name: "Tomas's Dive Shed", x: -358, y: 2.2, z: 1894 },
        dock: { id: 'drift_dock', name: 'The Dock', x: -340, y: 2.2, z: 1832 },
        dees_gym: { id: 'drift_dees_gym', name: "Dee's Gym", x: -292, y: 2.2, z: 1868 },
        pips_roof: { id: 'drift_pips_roof', name: "Pip's Roof", x: -378, y: 6.4, z: 1918 },
        lighthouse: { id: 'drift_lighthouse', name: 'Drift Lighthouse', x: -432, y: 9.2, z: 1958 },
        common_kitchen: { id: 'drift_common_kitchen', name: 'The Common Kitchen', x: -322, y: 2.2, z: 1918 },
        boat_yard: { id: 'drift_boat_yard', name: 'The Boat Yard', x: -272, y: 2.2, z: 1922 },
        cellar: { id: 'drift_cellar', name: 'Low Cellar', x: -340, y: -0.9, z: 1900 },
      },
      diveSites: [
        { id: 'dive-site-1', name: 'North Piling Salvage', x: -322, y: -7.8, z: 1762, crateCount: 4 },
        { id: 'dive-site-2', name: 'West Reef Wreck', x: -478, y: -9.6, z: 1882, crateCount: 5 },
        { id: 'dive-site-3', name: 'East Channel Drop', x: -212, y: -9.2, z: 1956, crateCount: 4 },
      ],
    },
    /** The Barge Graveyard anchored between the city and Drift Island */
    bargeGraveyard: {
      centerX: -360,
      centerZ: 1180,
      bargeCount: 7,
      craneCount: 3,
      hullClearanceY: 3.4, // walkable underwater hide gap beneath hulls
    },
    /** KILLA Harbor Patrol Station on Sapphire Bayfront waterfront */
    patrolStation: {
      centerX: -268,
      centerZ: 522,
      padY: 0.96,
      dockZStart: 534,
      dockZEnd: 590,
      dockDeckY: 1.4,
      towerHeight: 17.5,
      searchlightSweepSpeed: 0.55,
      searchlightRange: 95,
      searchlightConeAngleRad: 0.28,
    },
    /** Permanent Swimming, Diving & Breath Meter */
    swimming: {
      surfaceOffset: -1.15,
      submergeThresholdY: -1.35,
      swimSpeed: 5.4,
      fastSwimSpeed: 9.2,
      verticalSpeed: 4.6,
      accel: 7.5,
      drag: 4.8,
      maxBreath: 100,
      breathDrainPerSec: 4.8,
      fastBreathDrainMult: 1.85,
      breathRefillPerSec: 32.0,
      surfacePushSpeed: 7.6,
      swimNoiseNormal: 0.22,
      swimNoiseFast: 0.78,
      splashPoolSize: 40,
      bubblePoolSize: 60,
      fireFizzleBubbleCount: 10,
    },
    /** Reusable KILLA Patrol Boats, Searchlights & Sonar AI */
    patrolBoat: {
      maxBoats: 5,
      activeSimRadius: 440,
      patrolSpeed: 9.5,
      investigateSpeed: 12.0,
      chaseSpeed: 15.8,
      turnSpeed: 1.85,
      searchlightRange: 56,
      searchlightRadius: 12.5,
      searchlightSweepAmp: 0.52,
      searchlightSweepFreq: 0.72,
      detectFillPerSec: 0.62,
      detectDecayPerSec: 0.28,
      sonarIntervalSec: 4.2,
      sonarMaxRadius: 68,
      sonarExpandSpeed: 34,
      sonarFastSpeedThreshold: 5.8,
      noiseHearRadius: 85,
      investigateDurationSec: 9.0,
      searchDurationSec: 7.0,
      engineAudioRadius: 95,
    },
  },
} as const;

export type BalanceConfig = typeof BALANCE;
