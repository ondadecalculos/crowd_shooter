import { BAD_GATES, GOOD_GATES } from '../../data/gates';
import { CFG } from '../../data/config';
import type { Rng } from '../core/rng';
import type { Gate, GatePair } from '../core/types';

const make = (spec: Gate['spec']): Gate => ({ spec, value: spec.value, hits: 0 });

/** garante sempre pelo menos um lado benéfico */
export function makeGatePair(rng: Rng, round: number): GatePair {
  const goods = GOOD_GATES.filter(g => (g.value < 10 || g.kind !== 'add' || round >= 6) && (g.kind !== 'mult' || round >= 4) && (g.kind !== 'rarity' || round >= 3));
  const a = make(rng.pick(goods));
  let spec = a.spec;
  if (round >= 3 && rng.chance(0.4)) spec = rng.pick(BAD_GATES);
  else while (spec === a.spec) spec = rng.pick(goods);
  const b = make(spec);
  const flip = rng.chance(0.5);
  return { y: -30, left: flip ? b : a, right: flip ? a : b, used: false };
}

export const chosenGate = (p: GatePair, squadX: number) => (squadX < CFG.width / 2 ? p.left : p.right);

export function gateText(g: Gate) {
  if (g.spec.shootable) return `Dispare! +${g.value}`;
  return g.spec.label;
}

export function shootGate(g: Gate) {
  if (!g.spec.shootable) return false;
  if (g.value < (g.spec.max ?? g.value) && ++g.hits >= 6) { g.hits = 0; g.value++; }
  return true;
}
