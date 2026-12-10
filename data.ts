import type { EngineerSpec, WeaponSpec, MissionSpec, Profile, HUDState } from './types';

export const CREWS: EngineerSpec[] = [
  { id: 'rigger', name: 'Rigger', title: 'THE RIGGING MASTER', element: 'Thermal', color: '#9aa5c3', description: 'A steady hand on the weather line. Thread the rigging, tune the sails, and keep the yard moving.', ability: 'Updraft Step', abilityDescription: 'Reload instantly, evade incoming fire, and scorch nearby enemies.', super: 'Suncoil', health: 100, speed: 9, cooldown: 12, stats: [95, 55, 70] },
  { id: 'aerostat', name: 'Aerostat', title: 'THE PRESSURE KEEPER', element: 'Pressure', color: '#94d2df', description: 'Be the line they cannot cross. Turn your Lift into a storm and break the enemy advance.', ability: 'Pressure Pulse', abilityDescription: 'Release a pressure shockwave and restore your protective shield.', super: 'Storm Drum', health: 140, speed: 7.5, cooldown: 14, stats: [60, 95, 65] },
  { id: 'mistwright', name: 'Mistwright', title: 'THE CLOUD WEAVER', element: 'Condensate', color: '#c6b2e1', description: 'Gather the mist into a sheltering canopy. Every lost droplet can become a new current.', ability: 'Mist Canopy', abilityDescription: 'Restore your health and drain the life of enemies around you.', super: 'Rainburst', health: 110, speed: 8, cooldown: 13, stats: [65, 65, 95] },
];

export const WEAPONS: WeaponSpec[] = [
  { id: 'auto', name: 'Coil Nine', type: 'AUTO RIFLE', flavor: 'Every legend starts somewhere.', damage: 29, magazine: 32, rate: 0.105, reload: 1.65, color: '#a3aec9', stats: [59, 77, 88] },
  { id: 'handcannon', name: 'Rainbell', type: 'HAND CANNON', flavor: 'Carry a little daylight into the dark.', damage: 90, magazine: 10, rate: 0.39, reload: 1.8, color: '#7e8fbc', stats: [94, 58, 70] },
  { id: 'scout', name: 'Longdraft', type: 'SCOUT RIFLE', flavor: 'For the worlds we have yet to find.', damage: 57, magazine: 18, rate: 0.22, reload: 1.55, color: '#a5bfbc', stats: [74, 94, 62] },
];

export const MISSIONS: MissionSpec[] = [
  { id: 'story', label: 'CAMPAIGN', title: 'The Beryl Signal', eyebrow: 'ECHOES OF THE FIRST ASCENT', description: 'Something stirs beneath the ruins of Cirrus Reach. Follow a forgotten signal. Discover what the Squall left behind.', detail: 'Fight through three enemy waves, defeat the Rotor Marshal, and reclaim the Beryl Gate.', location: 'BERYL SINK, CIRRUS REACH', duration: '5–8 MIN', team: 'SOLO', difficulty: 'NORMAL', reward: 'rainbell', color: '#8898c1' },
  { id: 'strike', label: 'VANGUARD', title: 'Through the Squall', eyebrow: 'A VANGUARD OPERATION', description: 'The Turbine are gathering at the gateway. Join two AI fireteam companions and bring their operation to an end.', detail: 'Your two allied drones support you through four waves and an empowered Rotor Marshal.', location: 'BERYL SINK, CIRRUS REACH', duration: '7–10 MIN', team: 'AI FIRETEAM', difficulty: 'HEROIC', reward: 'longdraft', color: '#8eb9c5' },
  { id: 'windtrials', label: 'WIND TRIALS', title: 'Trial by Wind', eyebrow: 'PROVE YOUR LIFT', description: 'The arena is open, Engineer. Hone your instincts in a fast-paced skirmish against combat bots.', detail: 'Score 12 eliminations before the four-minute timer expires. You respawn after falling.', location: 'BERYL ARENA, CIRRUS REACH', duration: '4 MIN', team: 'VS. BOTS', difficulty: 'SKIRMISH', reward: 'windtrials-emblem', color: '#c98672' },
];

export const COLLECTIBLES = [
  { id: 'coil-nine', name: 'Coil Nine', type: 'Kinetic auto rifle', rarity: 'Legendary', description: 'A dependable rifle from the Balloon Yard foundry. Your first chapter is written in Lift.', icon: 'rifle', color: '#bab0d0' },
  { id: 'pathfinder', name: 'Pathfinder Set', type: 'Engineer armor', rarity: 'Legendary', description: 'Field armor issued to engineers who answer a signal beyond the City walls.', icon: 'armor', color: '#aabec7' },
  { id: 'rainbell', name: 'Rainbell', type: 'Thermal hand cannon', rarity: 'Exotic', description: 'A First Ascent relic, recovered from the Rotor Marshal. Complete The Beryl Signal to discover it.', icon: 'cannon', color: '#8898c1' },
  { id: 'longdraft', name: 'Longdraft', type: 'Precision scout rifle', rarity: 'Exotic', description: 'A clear sightline to a distant future. Complete Through the Squall to recover this weapon.', icon: 'rifle', color: '#a6c7c2' },
  { id: 'windtrials-emblem', name: 'Trial by Wind', type: 'Engineer emblem', rarity: 'Legendary', description: 'A mark earned under fire. Win a Wind Trials skirmish to claim this emblem.', icon: 'emblem', color: '#cf8d78' },
  { id: 'cloudwright-seal', name: 'Cloudwright', type: 'Mastery seal', rarity: 'Exotic', description: 'Answer every call. Complete all three activities to earn the Cloudwright seal.', icon: 'seal', color: '#92a1c7' },
];

export const INITIAL_PROFILE: Profile = {
  engineer: 'rigger', weapon: 'auto', spoolTokens: 2500, xp: 0, kills: 0, victories: 0, bestScore: 0,
  unlocked: ['coil-nine', 'pathfinder'], completedModes: [],
  settings: { volume: 0.35, sensitivity: 1, quality: 'high', reducedMotion: false, invertY: false },
};

export const EMPTY_HUD: HUDState = {
  phase: 'menu', health: 100, maxHealth: 100, shield: 75, ammo: 32, reserve: 320, magazine: 32,
  reloading: false, reloadProgress: 0, kills: 0, score: 0, wave: 0, totalWaves: 3, enemies: 0, time: 0,
  abilityCooldown: 0, grenadeCooldown: 0, superCharge: 0, hit: 0, damaged: 0, aim: false, sprinting: false,
  yaw: 0, position: { x: 0, z: 25 }, markers: [], radar: [], damageNumbers: [], message: '', subtitle: '',
  messageTime: 0, bossHealth: 0, bossMaxHealth: 0, pointerLocked: false, reward: '', shots: 0, hits: 0,
  spoolTokens: 0, reviveTime: 0,
};
