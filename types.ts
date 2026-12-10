export type EngineerClass = 'rigger' | 'aerostat' | 'mistwright';
export type ModeId = 'story' | 'strike' | 'windtrials';
export type WeaponId = 'auto' | 'handcannon' | 'scout';
export type Screen = 'play' | 'destinations' | 'engineer' | 'collections';
export type GamePhase = 'menu' | 'playing' | 'paused' | 'won' | 'lost';

export interface EngineerSpec {
  id: EngineerClass;
  name: string;
  title: string;
  element: string;
  color: string;
  description: string;
  ability: string;
  abilityDescription: string;
  super: string;
  health: number;
  speed: number;
  cooldown: number;
  stats: [number, number, number];
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  type: string;
  flavor: string;
  damage: number;
  magazine: number;
  rate: number;
  reload: number;
  color: string;
  stats: [number, number, number];
}

export interface MissionSpec {
  id: ModeId;
  label: string;
  title: string;
  eyebrow: string;
  description: string;
  detail: string;
  location: string;
  duration: string;
  team: string;
  difficulty: string;
  reward: string;
  color: string;
}

export interface Settings {
  volume: number;
  sensitivity: number;
  quality: 'high' | 'low';
  reducedMotion: boolean;
  invertY: boolean;
}

export interface Profile {
  engineer: EngineerClass;
  weapon: WeaponId;
  spoolTokens: number;
  xp: number;
  kills: number;
  victories: number;
  bestScore: number;
  unlocked: string[];
  completedModes: ModeId[];
  settings: Settings;
}

export interface EnemyMarker {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  name: string;
  distance: number;
  boss: boolean;
}

export interface DamageNumber {
  id: number;
  x: number;
  y: number;
  value: number;
  critical: boolean;
  born: number;
}

export interface HUDState {
  phase: GamePhase;
  health: number;
  maxHealth: number;
  shield: number;
  ammo: number;
  reserve: number;
  magazine: number;
  reloading: boolean;
  reloadProgress: number;
  kills: number;
  score: number;
  wave: number;
  totalWaves: number;
  enemies: number;
  time: number;
  abilityCooldown: number;
  grenadeCooldown: number;
  superCharge: number;
  hit: number;
  damaged: number;
  aim: boolean;
  sprinting: boolean;
  yaw: number;
  position: { x: number; z: number };
  markers: EnemyMarker[];
  radar: { x: number; z: number; boss: boolean }[];
  damageNumbers: DamageNumber[];
  message: string;
  subtitle: string;
  messageTime: number;
  bossHealth: number;
  bossMaxHealth: number;
  pointerLocked: boolean;
  reward: string;
  shots: number;
  hits: number;
  spoolTokens: number;
  reviveTime: number;
}

export interface EngineCallbacks {
  onReady: (previews: Record<ModeId, string>) => void;
  onHUD: (hud: HUDState) => void;
  onComplete: (result: MissionResult) => void;
  onError: (message: string) => void;
}

export interface MissionResult {
  mode: ModeId;
  victory: boolean;
  score: number;
  kills: number;
  time: number;
  shots: number;
  hits: number;
  reward: string;
  spoolTokens: number;
}
