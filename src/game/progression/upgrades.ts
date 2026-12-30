import { CLASSES, type ClassId } from '../../data/classes';
import { UPGRADES, type UpgradeId } from '../../data/upgrades';
import { MAX_MODS, MODIFIERS, WEAPON, WEAPONS, type ModId } from '../../data/weapons';
import { RARITY_NAMES, type Rarity } from '../../data/types';
import type { Rng } from '../core/rng';
import type { WeaponInstance } from '../weapons/stats';

export type Choice = { key: string; name: string; desc: string; rarity: Rarity } & (
  | { type: 'upgrade'; id: UpgradeId }
  | { type: 'mod'; id: ModId }
  | { type: 'weapon'; id: string; slot: 'main' | 'aux' }
  | { type: 'class'; id: ClassId });

export interface Build {
  main: WeaponInstance; aux: WeaponInstance[]; levels: Partial<Record<UpgradeId, number>>;
  unlockedWeapons: string[]; unlockedClasses: ClassId[];
}

export function rollChoices(build: Build, rng: Rng, round: number, injured: boolean): Choice[] {
  const pool: { c: Choice; weight: number }[] = [];
  for (const u of UPGRADES) {
    if ((build.levels[u.id] ?? 0) >= u.max) continue;
    if (u.id === 'heal' && !injured) continue;
    if (u.id === 'split' && WEAPON[build.main.id].delivery !== 'bullet') continue;
    pool.push({ c: { type: 'upgrade', id: u.id, key: 'u:' + u.id, name: u.name, desc: u.desc, rarity: u.rarity }, weight: 10 - u.rarity * 2 });
  }
  if (build.main.mods.length < MAX_MODS)
    for (const m of MODIFIERS) {
      if (build.main.mods.includes(m.id) || !m.fits(WEAPON[build.main.id])) continue;
      pool.push({ c: { type: 'mod', id: m.id, key: 'm:' + m.id, name: `Mod: ${m.name}`, desc: `${m.desc} (${WEAPON[build.main.id].name})`, rarity: 2 }, weight: 3 });
    }
  const held = [build.main.id, ...build.aux.map(a => a.id)];
  for (const w of WEAPONS) {
    if (held.includes(w.id) || !build.unlockedWeapons.includes(w.id)) continue;
    const slot = build.aux.length < 2 && round >= 2 ? 'aux' : 'main';
    pool.push({
      c: { type: 'weapon', id: w.id, slot, key: 'w:' + w.id, name: w.name, rarity: w.rarity,
        desc: `${slot === 'aux' ? 'Nova arma auxiliar' : 'Substitui a arma principal'} · ${w.role} · ${RARITY_NAMES[w.rarity]}` },
      weight: 12 / Math.max(6, build.unlockedWeapons.length),
    });
  }
  for (const c of CLASSES) {
    if (c.id === 'recruit' || !build.unlockedClasses.includes(c.id)) continue;
    pool.push({ c: { type: 'class', id: c.id, key: 'c:' + c.id, name: `+2 ${c.name}`, desc: c.role, rarity: 1 }, weight: 3 });
  }
  const out: Choice[] = [];
  while (out.length < 3 && pool.length) {
    let t = rng.next() * pool.reduce((a, p) => a + p.weight, 0), i = 0;
    while (i < pool.length - 1 && (t -= pool[i].weight) > 0) i++;
    out.push(pool.splice(i, 1)[0].c);
  }
  return out;
}
