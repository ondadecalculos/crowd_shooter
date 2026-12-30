import { CLASS, type ClassId } from '../../data/classes';
import { PERMANENTS, type PermId } from '../../data/upgrades';
import { WEAPON } from '../../data/weapons';
import type { Save } from '../storage/save';

export const playerLevel = (xp: number) => Math.floor(Math.sqrt(xp / 60)) + 1;

export const MISSIONS = [
  { id: 'kills', name: 'Eliminar 500 criaturas', reward: 100, done: (s: Save) => s.totals.kills >= 500 },
  { id: 'boss', name: 'Derrotar um chefe', reward: 80, done: (s: Save) => s.totals.bosses >= 1 },
  { id: 'r10', name: 'Alcançar a ronda 10', reward: 120, done: (s: Save) => Math.max(s.best.campaign, s.best.survival) >= 10 },
  { id: 'runs', name: 'Fazer 5 expedições', reward: 60, done: (s: Save) => s.totals.runs >= 5 },
];
export function claimMission(s: Save, id: string) {
  const m = MISSIONS.find(x => x.id === id);
  if (!m || s.claimed.includes(id) || !m.done(s)) return false;
  s.claimed.push(id); s.cores += m.reward; return true;
}

function pay(s: Save, cost: number) { if (s.cores < cost) return false; s.cores -= cost; return true; }

export function buyWeapon(s: Save, id: string) {
  const w = WEAPON[id];
  if (s.weapons.includes(id) || playerLevel(s.xp) < w.unlockLevel || !pay(s, w.cost)) return false;
  s.weapons.push(id); return true;
}
export function buyClass(s: Save, id: ClassId) {
  const c = CLASS[id];
  if (s.classes.includes(id) || playerLevel(s.xp) < c.unlockLevel || !pay(s, c.cost)) return false;
  s.classes.push(id); return true;
}
export const weaponUpgradeCost = (level: number) => 50 * (level + 1);
export function upgradeWeapon(s: Save, id: string) {
  const l = s.weaponLevels[id] ?? 0;
  if (!s.weapons.includes(id) || l >= 5 || !pay(s, weaponUpgradeCost(l))) return false;
  s.weaponLevels[id] = l + 1; return true;
}
export const permCost = (id: PermId, level: number) => PERMANENTS.find(p => p.id === id)!.cost * (level + 1);
export function buyPermanent(s: Save, id: PermId) {
  const l = s.perms[id] ?? 0, p = PERMANENTS.find(x => x.id === id)!;
  if (l >= p.max || !pay(s, permCost(id, l))) return false;
  s.perms[id] = l + 1; return true;
}
