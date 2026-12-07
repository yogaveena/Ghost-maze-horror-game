/**
 * levels.js — Complete Definitions for All 7 Levels and 30 Progressive Phases
 */
(function (global) {
  'use strict';

  const LEVELS = [
    {
      level: 1,
      title: 'THE FORGOTTEN MAZE',
      environment: 'Abandoned underground maze',
      objectiveSummary: 'Learn how temporary visibility works.'
    },
    {
      level: 2,
      title: 'THE HAUNTED CORRIDORS',
      environment: 'Haunted mansion basement',
      objectiveSummary: 'Master simultaneous objectives and moving hazards.'
    },
    {
      level: 3,
      title: 'THE FORGOTTEN CATACOMBS',
      environment: 'Ancient underground burial chambers',
      objectiveSummary: 'Navigate complex interconnected burial paths and traps.'
    },
    {
      level: 4,
      title: 'THE CURSED FOREST',
      environment: 'Dark supernatural forest',
      objectiveSummary: 'Survive shifting paths, fog, and the stalking Watcher.'
    },
    {
      level: 5,
      title: 'THE ABANDONED HOSPITAL',
      environment: 'Haunted hospital with dark corridors',
      objectiveSummary: 'Manage health, broken lights, and relentless spirits.'
    },
    {
      level: 6,
      title: 'THE PHANTOM LABYRINTH',
      environment: 'Supernatural dimensional maze',
      objectiveSummary: 'Conquer invisible walls, illusions, and vanishing floors.'
    },
    {
      level: 7,
      title: 'THE FINAL NIGHTMARE',
      environment: 'The deepest haunted dimension',
      objectiveSummary: 'Weaken the Ghost King and escape the Ghost Maze.'
    }
  ];

  const PHASES = [
    // LEVEL 1: THE FORGOTTEN MAZE (1-4)
    {
      phase: 1,
      level: 1,
      title: 'The Awakening',
      description: 'Press SPACE (or click VISION) to activate Ghost Vision. Memorize the lit corridor and reach the glowing green exit.',
      layoutStyle: 'tutorial_corridor',
      cols: 11,
      rows: 9,
      timeLimit: 120,
      visionDuration: 3.4,
      visionCooldown: 4.0,
      visionCost: 20,
      energyRegen: 10,
      visionRadius: 6.4,
      crystals: 1,
      coins: 3,
      ghosts: [],
      threatsLabel: 'None (Tutorial)'
    },
    {
      phase: 2,
      level: 1,
      title: 'Hidden Corridors',
      description: 'Dead ends branch into the dark. Pulse Ghost Vision at intersections and memorize your route before darkness returns.',
      layoutStyle: 'braided',
      braidFactor: 0.15,
      cols: 13,
      rows: 11,
      timeLimit: 105,
      visionDuration: 3.1,
      visionCooldown: 4.5,
      visionCost: 24,
      crystals: 2,
      coins: 4,
      ghosts: [],
      threatsLabel: 'Dead Ends'
    },
    {
      phase: 3,
      level: 1,
      title: 'The First Key',
      description: 'The exit chamber is sealed behind a locked door. Search the side corridors for the golden key first.',
      layoutStyle: 'braided',
      braidFactor: 0.25,
      cols: 15,
      rows: 11,
      timeLimit: 100,
      visionDuration: 3.0,
      visionCooldown: 4.8,
      visionCost: 25,
      keys: 1,
      lockedDoor: true,
      crystals: 2,
      coins: 5,
      ghosts: [],
      threatsLabel: 'Locked Door'
    },
    {
      phase: 4,
      level: 1,
      title: 'Dark Passage',
      description: 'The passage deepens. Ghost Vision fades sooner and the clock ticks faster—move decisively.',
      layoutStyle: 'braided',
      braidFactor: 0.28,
      cols: 17,
      rows: 13,
      timeLimit: 78,
      visionDuration: 2.35,
      visionCooldown: 5.0,
      visionCost: 25,
      keys: 1,
      lockedDoor: true,
      crystals: 2,
      artifacts: 1,
      coins: 5,
      ghosts: [],
      threatsLabel: 'Short Vision & Timer'
    },

    // LEVEL 2: THE HAUNTED CORRIDORS (5-8)
    {
      phase: 5,
      level: 2,
      title: 'The Wandering Spirit',
      description: 'You are no longer alone. A Wandering Spirit patrols the basement—listen for your heartbeat when it draws near.',
      layoutStyle: 'braided',
      braidFactor: 0.35,
      cols: 15,
      rows: 13,
      timeLimit: 95,
      visionDuration: 2.9,
      visionCooldown: 5.0,
      crystals: 2,
      potions: 1,
      coins: 5,
      ghosts: [{ type: 'patrol', speed: 78, damage: 34 }],
      threatsLabel: '1 Patrolling Spirit'
    },
    {
      phase: 6,
      level: 2,
      title: 'Two Lost Souls',
      description: 'Two keys are scattered across opposite wings. Recover both before approaching the locked exit.',
      layoutStyle: 'braided',
      braidFactor: 0.35,
      cols: 17,
      rows: 13,
      timeLimit: 105,
      visionDuration: 2.8,
      visionCooldown: 5.0,
      keys: 2,
      lockedDoor: true,
      crystals: 2,
      potions: 1,
      artifacts: 1,
      coins: 5,
      ghosts: [{ type: 'patrol', speed: 84, damage: 35 }],
      threatsLabel: '2 Keys • 1 Spirit'
    },
    {
      phase: 7,
      level: 2,
      title: 'Moving Shadows',
      description: 'Spinning shadow blades sweep the halls while timed gates slam shut periodically. Time your dashes carefully.',
      layoutStyle: 'braided',
      braidFactor: 0.4,
      cols: 17,
      rows: 15,
      timeLimit: 105,
      visionDuration: 2.8,
      visionCooldown: 5.0,
      keys: 1,
      lockedDoor: true,
      timedGates: 3,
      movingHazards: 2,
      hazardSpeed: 90,
      crystals: 2,
      potions: 1,
      coins: 6,
      ghosts: [{ type: 'patrol', speed: 85, damage: 35 }],
      threatsLabel: 'Moving Blades • Timed Gates'
    },
    {
      phase: 8,
      level: 2,
      title: 'The Haunted Chamber',
      description: 'Spirits, moving shadows, timed gates, and dual keys converge in the mansion heart. Spend Ghost Vision wisely.',
      layoutStyle: 'rooms',
      cols: 19,
      rows: 15,
      timeLimit: 115,
      visionDuration: 2.65,
      visionCooldown: 5.2,
      keys: 2,
      lockedDoor: true,
      timedGates: 3,
      movingHazards: 2,
      hazardSpeed: 98,
      crystals: 3,
      potions: 1,
      artifacts: 1,
      coins: 6,
      ghosts: [
        { type: 'patrol', speed: 88, damage: 35 },
        { type: 'patrol', speed: 82, damage: 35 }
      ],
      threatsLabel: '2 Spirits • Blades • Gates'
    },

    // LEVEL 3: THE FORGOTTEN CATACOMBS (9-12)
    {
      phase: 9,
      level: 3,
      title: 'Ancient Paths',
      description: 'Interconnected burial rooms offer multiple routes—and multiple ways to get cornered by patrolling shades.',
      layoutStyle: 'rooms',
      cols: 19,
      rows: 15,
      timeLimit: 105,
      visionDuration: 2.7,
      visionCooldown: 5.2,
      keys: 1,
      lockedDoor: true,
      crystals: 2,
      potions: 1,
      artifacts: 1,
      coins: 6,
      ghosts: [
        { type: 'patrol', speed: 90, damage: 35 },
        { type: 'patrol', speed: 86, damage: 35 }
      ],
      threatsLabel: '2 Spirits • Crypt Rooms'
    },
    {
      phase: 10,
      level: 3,
      title: 'The False Exit',
      description: 'Mirage portals mimic the true exit. Step carefully—false exits vanish in a burst of psychic shock.',
      layoutStyle: 'rooms',
      cols: 19,
      rows: 15,
      timeLimit: 110,
      visionDuration: 2.7,
      visionCooldown: 5.2,
      keys: 1,
      lockedDoor: true,
      fakeExits: 2,
      crystals: 3,
      potions: 1,
      coins: 6,
      ghosts: [
        { type: 'patrol', speed: 92, damage: 35 },
        { type: 'patrol', speed: 88, damage: 35 }
      ],
      threatsLabel: '2 Fake Exits • 2 Spirits'
    },
    {
      phase: 11,
      level: 3,
      title: 'Shadow Traps',
      description: 'Floor spike traps cycle from slate to amber warning to lethal crimson. Watch the floor before sprinting.',
      layoutStyle: 'rooms',
      cols: 19,
      rows: 17,
      timeLimit: 110,
      visionDuration: 2.65,
      visionCooldown: 5.2,
      traps: 9,
      trapPeriod: 3.9,
      keys: 1,
      lockedDoor: true,
      crystals: 3,
      potions: 2,
      artifacts: 1,
      coins: 6,
      ghosts: [
        { type: 'patrol', speed: 94, damage: 35 },
        { type: 'patrol', speed: 90, damage: 35 }
      ],
      threatsLabel: 'Floor Traps • 2 Spirits'
    },
    {
      phase: 12,
      level: 3,
      title: 'The Lost Relic',
      description: 'Recover all three ancient relics hidden in the crypts to break the catacomb seal and escape.',
      layoutStyle: 'rooms',
      cols: 21,
      rows: 17,
      timeLimit: 120,
      visionDuration: 2.6,
      visionCooldown: 5.3,
      relics: 3,
      relicLabel: 'Ancient Relic',
      lockedDoor: true,
      traps: 6,
      crystals: 3,
      potions: 2,
      artifacts: 1,
      coins: 7,
      ghosts: [
        { type: 'patrol', speed: 96, damage: 35 },
        { type: 'patrol', speed: 92, damage: 35 }
      ],
      threatsLabel: '3 Relics • Traps • 2 Spirits'
    },

    // LEVEL 4: THE CURSED FOREST (13-16)
    {
      phase: 13,
      level: 4,
      title: 'The Whispering Woods',
      description: 'Thick supernatural fog smothers the forest clearings. Keep track of landmarks as you weave through gnarled paths.',
      layoutStyle: 'forest',
      cols: 19,
      rows: 17,
      timeLimit: 110,
      visionDuration: 2.55,
      visionCooldown: 5.2,
      visionRadius: 5.3,
      keys: 1,
      lockedDoor: true,
      crystals: 3,
      potions: 1,
      artifacts: 1,
      coins: 6,
      ghosts: [
        { type: 'patrol', speed: 95, damage: 35 },
        { type: 'patrol', speed: 92, damage: 35 }
      ],
      threatsLabel: 'Dense Fog • 2 Spirits'
    },
    {
      phase: 14,
      level: 4,
      title: 'Shifting Paths',
      description: 'Violet rune walls phase in and out of existence on a timer. Adapt your mental map when corridors seal.',
      layoutStyle: 'forest',
      cols: 21,
      rows: 17,
      timeLimit: 115,
      visionDuration: 2.55,
      visionCooldown: 5.2,
      shiftWalls: 10,
      keys: 2,
      lockedDoor: true,
      crystals: 3,
      potions: 2,
      coins: 6,
      ghosts: [
        { type: 'patrol', speed: 96, damage: 35 },
        { type: 'patrol', speed: 96, damage: 35 }
      ],
      threatsLabel: 'Shifting Walls • 2 Spirits'
    },
    {
      phase: 15,
      level: 4,
      title: 'The Watcher',
      description: 'A purple Watcher stalks your footsteps directly. Step inside glowing blue Safe Zones to break its pursuit.',
      layoutStyle: 'forest',
      cols: 21,
      rows: 17,
      timeLimit: 115,
      visionDuration: 2.6,
      visionCooldown: 5.2,
      safeZones: 3,
      keys: 2,
      lockedDoor: true,
      crystals: 3,
      potions: 2,
      artifacts: 1,
      coins: 6,
      ghosts: [
        { type: 'stalker', speed: 98, damage: 40, aggroRange: 300 },
        { type: 'patrol', speed: 92, damage: 35 }
      ],
      threatsLabel: '1 Stalker • Safe Zones'
    },
    {
      phase: 16,
      level: 4,
      title: 'The Cursed Heart',
      description: 'Gather four magical forest relics to activate the exit portal before the forest consumes your remaining time.',
      layoutStyle: 'forest',
      cols: 23,
      rows: 17,
      timeLimit: 120,
      visionDuration: 2.5,
      visionCooldown: 5.3,
      relics: 4,
      relicLabel: 'Forest Relic',
      lockedDoor: true,
      safeZones: 2,
      shiftWalls: 8,
      crystals: 4,
      potions: 2,
      artifacts: 1,
      coins: 8,
      ghosts: [
        { type: 'stalker', speed: 100, damage: 40, aggroRange: 290 },
        { type: 'patrol', speed: 96, damage: 35 }
      ],
      threatsLabel: '4 Relics • Stalker • Shifting'
    },

    // LEVEL 5: THE ABANDONED HOSPITAL (17-20)
    {
      phase: 17,
      level: 5,
      title: 'Patient Zero',
      description: 'A cyan Wraith sprints down sterile corridors on sight. Collect red potions to survive heavy strikes.',
      layoutStyle: 'rooms',
      cols: 21,
      rows: 17,
      timeLimit: 110,
      visionDuration: 2.5,
      visionCooldown: 5.2,
      keys: 1,
      lockedDoor: true,
      crystals: 3,
      potions: 3,
      artifacts: 1,
      coins: 6,
      ghosts: [
        { type: 'fast', speed: 118, damage: 40, aggroRange: 260 },
        { type: 'patrol', speed: 96, damage: 35 }
      ],
      threatsLabel: 'Fast Wraith • 1 Spirit'
    },
    {
      phase: 18,
      level: 5,
      title: 'Broken Lights',
      description: 'Short-circuiting lamps flicker unpredictably while Ghost Vision duration drops to a razor-thin 2.1 seconds.',
      layoutStyle: 'rooms',
      cols: 21,
      rows: 19,
      timeLimit: 115,
      visionDuration: 2.1,
      visionCooldown: 5.0,
      brokenLights: true,
      keys: 2,
      lockedDoor: true,
      crystals: 4,
      potions: 2,
      coins: 6,
      ghosts: [
        { type: 'fast', speed: 118, damage: 38, aggroRange: 250 },
        { type: 'patrol', speed: 98, damage: 35 }
      ],
      threatsLabel: 'Short Vision • Flicker • 2 Ghosts'
    },
    {
      phase: 19,
      level: 5,
      title: 'The Locked Ward',
      description: 'Locate all three hospital Access Cards across the wards while evading two relentless spirits.',
      layoutStyle: 'rooms',
      cols: 23,
      rows: 19,
      timeLimit: 125,
      visionDuration: 2.4,
      visionCooldown: 5.3,
      keys: 3,
      keyLabel: 'Access Card',
      lockedDoor: true,
      traps: 6,
      crystals: 3,
      potions: 2,
      artifacts: 1,
      coins: 7,
      ghosts: [
        { type: 'patrol', speed: 102, damage: 35 },
        { type: 'stalker', speed: 100, damage: 40, aggroRange: 280 }
      ],
      threatsLabel: '3 Access Cards • 2 Ghosts'
    },
    {
      phase: 20,
      level: 5,
      title: 'Emergency Escape',
      description: 'Power up all three backup generators to restore the emergency exit lock under heavy ghost pressure.',
      layoutStyle: 'rooms',
      cols: 23,
      rows: 19,
      timeLimit: 125,
      visionDuration: 2.4,
      visionCooldown: 5.2,
      generators: 3,
      lockedDoor: true,
      safeZones: 2,
      crystals: 4,
      potions: 3,
      artifacts: 1,
      coins: 8,
      ghosts: [
        { type: 'fast', speed: 120, damage: 38, aggroRange: 260 },
        { type: 'stalker', speed: 102, damage: 40, aggroRange: 290 },
        { type: 'patrol', speed: 98, damage: 35 }
      ],
      threatsLabel: '3 Generators • 3 Ghosts'
    },

    // LEVEL 6: THE PHANTOM LABYRINTH (21-25)
    {
      phase: 21,
      level: 6,
      title: 'Invisible Walls',
      description: 'Phantom barriers block narrow corridors and remain completely unseen unless Ghost Vision illuminates their outline.',
      layoutStyle: 'braided',
      braidFactor: 0.4,
      cols: 21,
      rows: 19,
      timeLimit: 115,
      visionDuration: 2.5,
      visionCooldown: 5.0,
      invisibleWalls: 14,
      keys: 1,
      lockedDoor: true,
      crystals: 4,
      potions: 2,
      artifacts: 1,
      coins: 7,
      ghosts: [
        { type: 'patrol', speed: 102, damage: 38 },
        { type: 'stalker', speed: 102, damage: 40, aggroRange: 280 }
      ],
      threatsLabel: 'Invisible Walls • 2 Ghosts'
    },
    {
      phase: 22,
      level: 6,
      title: 'The Mirror Maze',
      description: 'Symmetrical mirrored wings play tricks on your sense of direction. Trust your key count and Ghost Vision.',
      layoutStyle: 'mirrored',
      cols: 23,
      rows: 19,
      timeLimit: 120,
      visionDuration: 2.4,
      visionCooldown: 5.2,
      mirrorFX: true,
      keys: 2,
      lockedDoor: true,
      fakeExits: 1,
      crystals: 4,
      potions: 2,
      coins: 8,
      ghosts: [
        { type: 'patrol', speed: 104, damage: 38 },
        { type: 'stalker', speed: 104, damage: 40, aggroRange: 280 }
      ],
      threatsLabel: 'Mirrored Paths • Fake Exit'
    },
    {
      phase: 23,
      level: 6,
      title: 'Double Pursuit',
      description: 'Two Watchers hunt you simultaneously. Use Safe Zones to reset aggro while snatching both keys.',
      layoutStyle: 'rooms',
      cols: 23,
      rows: 19,
      timeLimit: 120,
      visionDuration: 2.45,
      visionCooldown: 5.2,
      keys: 2,
      lockedDoor: true,
      safeZones: 3,
      crystals: 4,
      potions: 3,
      artifacts: 1,
      coins: 7,
      ghosts: [
        { type: 'stalker', speed: 106, damage: 40, aggroRange: 330 },
        { type: 'stalker', speed: 102, damage: 40, aggroRange: 330 }
      ],
      threatsLabel: '2 Hunting Watchers'
    },
    {
      phase: 24,
      level: 6,
      title: 'The Vanishing Maze',
      description: 'Temporary bridges phase over abyssal gaps while timed gates snap shut. Do not linger on fading stone.',
      layoutStyle: 'braided',
      braidFactor: 0.45,
      cols: 23,
      rows: 21,
      timeLimit: 125,
      visionDuration: 2.4,
      visionCooldown: 5.2,
      bridges: 10,
      timedGates: 4,
      keys: 2,
      lockedDoor: true,
      crystals: 4,
      potions: 2,
      coins: 8,
      ghosts: [
        { type: 'fast', speed: 118, damage: 38, aggroRange: 260 },
        { type: 'patrol', speed: 104, damage: 38 }
      ],
      threatsLabel: 'Vanishing Bridges • Timed Gates'
    },
    {
      phase: 25,
      level: 6,
      title: 'The Phantom Trial',
      description: 'Every trial of the Labyrinth awaits: invisible walls, shifting runes, floor traps, and relentless phantoms.',
      layoutStyle: 'rooms',
      cols: 25,
      rows: 21,
      timeLimit: 135,
      visionDuration: 2.35,
      visionCooldown: 5.3,
      invisibleWalls: 12,
      shiftWalls: 8,
      traps: 8,
      safeZones: 2,
      relics: 2,
      relicLabel: 'Phantom Shard',
      keys: 1,
      lockedDoor: true,
      crystals: 5,
      potions: 3,
      artifacts: 1,
      coins: 8,
      ghosts: [
        { type: 'stalker', speed: 108, damage: 40, aggroRange: 310 },
        { type: 'fast', speed: 122, damage: 38, aggroRange: 260 },
        { type: 'patrol', speed: 104, damage: 38 }
      ],
      threatsLabel: 'All Phantom Hazards • 3 Ghosts'
    },

    // LEVEL 7: THE FINAL NIGHTMARE (26-30)
    {
      phase: 26,
      level: 7,
      title: 'Into the Abyss',
      description: 'Ghost Vision drains heavily and regenerates slowly in the Abyss. Seek Energy Crystals along deep branches.',
      layoutStyle: 'braided',
      braidFactor: 0.42,
      cols: 27,
      rows: 21,
      timeLimit: 135,
      visionDuration: 2.3,
      visionCooldown: 5.5,
      visionCost: 34,
      energyRegen: 3.5,
      startEnergy: 80,
      keys: 2,
      lockedDoor: true,
      crystals: 6,
      potions: 3,
      artifacts: 1,
      coins: 9,
      ghosts: [
        { type: 'stalker', speed: 110, damage: 40, aggroRange: 310 },
        { type: 'fast', speed: 122, damage: 40, aggroRange: 270 },
        { type: 'patrol', speed: 106, damage: 38 }
      ],
      threatsLabel: 'Scarce Energy • 3 Ghosts'
    },
    {
      phase: 27,
      level: 7,
      title: 'The Three Seals',
      description: 'Break the Nightmare lock by collecting all three crimson Seals guarded by prowling horrors.',
      layoutStyle: 'rooms',
      cols: 25,
      rows: 21,
      timeLimit: 135,
      visionDuration: 2.35,
      visionCooldown: 5.3,
      seals: 3,
      lockedDoor: true,
      traps: 9,
      safeZones: 2,
      crystals: 5,
      potions: 3,
      artifacts: 1,
      coins: 9,
      ghosts: [
        { type: 'stalker', speed: 112, damage: 40, aggroRange: 320 },
        { type: 'fast', speed: 124, damage: 40, aggroRange: 270 },
        { type: 'patrol', speed: 108, damage: 38 }
      ],
      threatsLabel: '3 Seals • Traps • 3 Ghosts'
    },
    {
      phase: 28,
      level: 7,
      title: 'The Endless Corridor',
      description: 'Dimensional portals warp you across the maze while fake exits and timed gates confound your escape.',
      layoutStyle: 'mirrored',
      cols: 25,
      rows: 21,
      timeLimit: 135,
      visionDuration: 2.3,
      visionCooldown: 5.3,
      hasPortals: true,
      fakeExits: 2,
      timedGates: 5,
      keys: 2,
      lockedDoor: true,
      crystals: 5,
      potions: 3,
      artifacts: 1,
      coins: 9,
      ghosts: [
        { type: 'stalker', speed: 112, damage: 42, aggroRange: 320 },
        { type: 'fast', speed: 124, damage: 40, aggroRange: 280 },
        { type: 'patrol', speed: 108, damage: 38 }
      ],
      threatsLabel: 'Warp Portals • Fake Exits'
    },
    {
      phase: 29,
      level: 7,
      title: 'The Ghost King',
      description: 'BOSS ENCOUNTER: Activate all 3 Soul Switches to weaken and stun the Ghost King, grab both final keys, and escape!',
      layoutStyle: 'boss_arena',
      cols: 23,
      rows: 21,
      timeLimit: 145,
      visionDuration: 2.5,
      visionCooldown: 5.0,
      bossSwitches: 3,
      keys: 2,
      lockedDoor: true,
      safeZones: 2,
      crystals: 5,
      potions: 4,
      artifacts: 1,
      coins: 8,
      ghosts: [
        { type: 'boss', speed: 114, damage: 50, aggroRange: 420 },
        { type: 'patrol', speed: 104, damage: 35 }
      ],
      threatsLabel: 'BOSS: Ghost King • 3 Switches'
    },
    {
      phase: 30,
      level: 7,
      title: 'Escape from Darkness',
      description: 'THE FINAL TRIAL: Recover the Final Relic and two Master Keys across shifting, trapped, invisible halls to escape forever!',
      layoutStyle: 'rooms',
      cols: 27,
      rows: 23,
      timeLimit: 160,
      visionDuration: 2.4,
      visionCooldown: 5.2,
      relics: 1,
      relicLabel: 'Heart of Light',
      keys: 2,
      keyLabel: 'Master Key',
      lockedDoor: true,
      invisibleWalls: 12,
      shiftWalls: 8,
      traps: 10,
      timedGates: 4,
      hasPortals: true,
      safeZones: 3,
      movingHazards: 2,
      hazardSpeed: 105,
      crystals: 6,
      potions: 4,
      artifacts: 2,
      coins: 10,
      ghosts: [
        { type: 'boss', speed: 108, damage: 45, aggroRange: 340 },
        { type: 'stalker', speed: 112, damage: 40, aggroRange: 320 },
        { type: 'fast', speed: 124, damage: 40, aggroRange: 280 },
        { type: 'patrol', speed: 108, damage: 38 }
      ],
      threatsLabel: 'Final Pursuit • All Mechanics'
    }
  ];

  function getLevelMeta(levelNum) {
    return LEVELS.find((l) => l.level === levelNum) || LEVELS[0];
  }

  function getPhaseConfig(phaseNum) {
    return PHASES.find((p) => p.phase === phaseNum) || PHASES[0];
  }

  function getPhasesForLevel(levelNum) {
    return PHASES.filter((p) => p.level === levelNum);
  }

  global.GhostMaze = global.GhostMaze || {};
  global.GhostMaze.LEVELS = LEVELS;
  global.GhostMaze.PHASES = PHASES;
  global.GhostMaze.getLevelMeta = getLevelMeta;
  global.GhostMaze.getPhaseConfig = getPhaseConfig;
  global.GhostMaze.getPhasesForLevel = getPhasesForLevel;
})(typeof window !== 'undefined' ? window : globalThis);
