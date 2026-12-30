import { CLASSES, type ClassId } from '../../data/classes';
import { ENVIRONMENTS } from '../../data/environments';
import { PERMANENTS, type PermId } from '../../data/upgrades';
import { WEAPON } from '../../data/weapons';

export const SAVE_KEY = 'crowd-shooter-save';
export const SAVE_VERSION = 1;

export interface Settings { sound: boolean; vibration: boolean; flashes: boolean; effects: boolean; lowQuality: boolean }
export interface Save {
  v: number; xp: number; cores: number;
  weapons: string[]; classes: ClassId[];
  weaponLevels: Record<string, number>; perms: Partial<Record<PermId, number>>;
  best: { campaign: number; survival: number; score: number; cleared: boolean };
  totals: { kills: number; bosses: number; runs: number };
  claimed: string[];
  loadout: { weapon: string; env: number };
  tutorialDone: boolean;
  settings: Settings;
}

export const defaultSave = (): Save => ({
  v: SAVE_VERSION, xp: 0, cores: 0, weapons: ['rifle', 'smg', 'shotgun'], classes: ['recruit', 'shooter'],
  weaponLevels: {}, perms: {}, best: { campaign: 0, survival: 0, score: 0, cleared: false },
  totals: { kills: 0, bosses: 0, runs: 0 }, claimed: [], loadout: { weapon: 'rifle', env: 0 }, tutorialDone: false,
  settings: { sound: true, vibration: true, flashes: true, effects: true, lowQuality: false },
});

const num = (v: unknown, d: number, max = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {});

/** valida campo a campo: dados corrompidos ou de outra versão nunca partem o jogo */
export function parseSave(text: string | null): Save {
  const d = defaultSave();
  let raw: Record<string, any>;
  try { raw = obj(JSON.parse(text ?? '')); } catch { return d; }
  if (raw.v !== SAVE_VERSION) return d;
  d.xp = num(raw.xp, 0); d.cores = num(raw.cores, 0);
  if (Array.isArray(raw.weapons)) d.weapons = [...new Set([...d.weapons, ...raw.weapons.filter((x: any) => Object.hasOwn(WEAPON, x))])];
  if (Array.isArray(raw.classes)) d.classes = [...new Set([...d.classes, ...raw.classes.filter((x: any) => CLASSES.some(c => c.id === x))])] as ClassId[];
  for (const [k, v] of Object.entries(obj(raw.weaponLevels))) if (Object.hasOwn(WEAPON, k)) d.weaponLevels[k] = num(v, 0, 5);
  for (const p of PERMANENTS) d.perms[p.id] = num(obj(raw.perms)[p.id], 0, p.max);
  const b = obj(raw.best);
  d.best = { campaign: num(b.campaign, 0), survival: num(b.survival, 0), score: num(b.score, 0), cleared: bool(b.cleared, false) };
  const t = obj(raw.totals);
  d.totals = { kills: num(t.kills, 0), bosses: num(t.bosses, 0), runs: num(t.runs, 0) };
  if (Array.isArray(raw.claimed)) d.claimed = raw.claimed.filter((x: any) => typeof x === 'string');
  const l = obj(raw.loadout);
  d.loadout = { weapon: d.weapons.includes(l.weapon) ? l.weapon : 'rifle', env: num(l.env, 0, ENVIRONMENTS.length - 1) };
  d.tutorialDone = bool(raw.tutorialDone, false);
  const s = obj(raw.settings);
  for (const k of Object.keys(d.settings) as (keyof Settings)[]) d.settings[k] = bool(s[k], d.settings[k]);
  return d;
}

export function loadSave(): Save {
  try { return parseSave(localStorage.getItem(SAVE_KEY)); } catch { return defaultSave(); }
}
export function writeSave(s: Save) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* armazenamento indisponível */ }
}
