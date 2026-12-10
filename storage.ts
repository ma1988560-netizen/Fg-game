import { INITIAL_PROFILE } from './data';
import type { Profile, MissionResult } from './types';

const KEY = 'nimbus-engineer-v1';
const number = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(INITIAL_PROFILE);
    const saved = JSON.parse(raw);
    const settings = saved?.settings ?? {};
    return {
      engineer: ['rigger', 'aerostat', 'mistwright'].includes(saved.engineer) ? saved.engineer : 'rigger',
      weapon: ['auto', 'handcannon', 'scout'].includes(saved.weapon) ? saved.weapon : 'auto',
      spoolTokens: number(saved.spoolTokens, 2500, 0, 9999999), xp: number(saved.xp, 0, 0, 9999999),
      kills: number(saved.kills, 0, 0, 9999999), victories: number(saved.victories, 0, 0, 9999999),
      bestScore: number(saved.bestScore, 0, 0, 9999999),
      unlocked: Array.isArray(saved.unlocked) ? [...new Set([...INITIAL_PROFILE.unlocked, ...saved.unlocked.filter((x: unknown) => typeof x === 'string')])] as string[] : [...INITIAL_PROFILE.unlocked],
      completedModes: Array.isArray(saved.completedModes) ? saved.completedModes.filter((x: string) => ['story', 'strike', 'windtrials'].includes(x)) : [],
      settings: {
        volume: number(settings.volume, 0.35, 0, 1), sensitivity: number(settings.sensitivity, 1, 0.25, 2.5),
        quality: settings.quality === 'low' ? 'low' : 'high', reducedMotion: settings.reducedMotion === true, invertY: settings.invertY === true,
      },
    };
  } catch { return structuredClone(INITIAL_PROFILE); }
}

export function saveProfile(profile: Profile) {
  try { localStorage.setItem(KEY, JSON.stringify(profile)); } catch { /* Play remains available with storage disabled. */ }
}

export function applyResult(profile: Profile, result: MissionResult): Profile {
  const unlocked = new Set(profile.unlocked);
  const modes = new Set(profile.completedModes);
  if (result.victory) { unlocked.add(result.reward); modes.add(result.mode); }
  if (modes.size === 3) unlocked.add('cloudwright-seal');
  return {
    ...profile, spoolTokens: profile.spoolTokens + result.spoolTokens, xp: profile.xp + result.score,
    kills: profile.kills + result.kills, victories: profile.victories + Number(result.victory),
    bestScore: Math.max(profile.bestScore, result.score), unlocked: [...unlocked], completedModes: [...modes],
  };
}
