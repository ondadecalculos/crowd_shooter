import { MAX_MODS, MODIFIERS, WEAPON, type ModId } from '../../data/weapons';
import type { Rarity, WeaponDef } from '../../data/types';

export interface WeaponInstance { id: string; rarity: Rarity; mods: ModId[]; level: number }
export interface Bonuses { damage: number; rate: number; crit: number; critMult: number; range: number; pierce: number; proj: number; split: number }
export const noBonuses = (): Bonuses => ({ damage: 0, rate: 0, crit: 0, critMult: 0, range: 0, pierce: 0, proj: 0, split: 0 });

export const newWeapon = (id: string, level = 0): WeaponInstance => ({ id, rarity: WEAPON[id].rarity, mods: [], level });

/** retornos decrescentes: cresce cada vez menos e nunca passa de 1/k */
export const diminish = (x: number, k = 0.35) => x / (1 + x * k);

export function addMod(w: WeaponInstance, mod: ModId): boolean {
  const def = MODIFIERS.find(m => m.id === mod)!;
  if (w.mods.length >= MAX_MODS || w.mods.includes(mod) || !def.fits(WEAPON[w.id])) return false;
  w.mods.push(mod);
  return true;
}

export interface Stats extends WeaponDef { split: number; burn: boolean; bounce: number; knockback: number; homing: number; chain: number; pull: number }

export function computeStats(w: WeaponInstance, b: Bonuses): Stats {
  const d = WEAPON[w.id];
  const has = (m: ModId) => w.mods.includes(m);
  const rarityUp = Math.max(0, w.rarity - d.rarity);
  const extra = (has('extra') ? 1 : 0) + b.proj;
  const count = d.delivery === 'beam' ? d.count : Math.min(10, d.count + extra);
  // mais projéteis aumentam o total apenas pela raiz quadrada
  const perShot = Math.sqrt(d.count / count);
  const beamExtra = d.delivery === 'beam' ? 1 + 0.2 * diminish(extra) : 1;
  return {
    ...d,
    rarity: w.rarity,
    damage: d.damage * (1 + d.growth * w.level) * (1 + 0.15 * rarityUp) * (1 + diminish(b.damage, 0.2)) * perShot * beamExtra,
    rate: d.rate * (1 + diminish(b.rate + (has('reload') ? 0.2 : 0))),
    reload: d.reload * (has('reload') ? 0.6 : 1),
    critChance: Math.min(0.75, d.critChance + b.crit + (has('crit') ? 0.1 : 0)),
    critMult: Math.min(4, d.critMult + b.critMult),
    range: d.range * (1 + b.range),
    count,
    pierce: d.pierce >= 50 ? d.pierce : Math.min(8, d.pierce + b.pierce + (has('pierce') ? 1 : 0)),
    area: Math.min(140, d.area + (has('area') ? (d.area ? 20 : 30) : 0)),
    bounce: Math.min(6, (d.bounce ?? 0) + (has('ricochet') ? 1 : 0)),
    knockback: d.knockback ?? 0, homing: d.homing ?? 0, chain: d.chain ?? 0, pull: d.pull ?? 0,
    split: d.delivery === 'bullet' ? Math.min(3, b.split + (has('split') ? 1 : 0)) : 0,
    burn: d.element === 'thermal' || has('element'),
  };
}
