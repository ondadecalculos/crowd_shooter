import { CFG, densityFactor, spawnInterval, threatBudget } from '../../data/config';
import { ENEMIES, BOSSES, type BossDef } from '../../data/enemies';
import { ENVIRONMENTS, type EventId, type ObjectiveId } from '../../data/environments';
import type { Behavior } from '../../data/types';
import type { Rng } from '../core/rng';

export interface RoundPlan {
  round: number; boss: BossDef | null; budget: number; interval: number;
  event: EventId; objective: ObjectiveId; gates: number[];
}

export function bossForRound(round: number, rng: Rng): BossDef | null {
  if (round % CFG.bossEvery !== 0) return null;
  const i = round / CFG.bossEvery - 1;
  return i < BOSSES.length ? BOSSES[i] : rng.pick(BOSSES);
}

export function planRound(round: number, rng: Rng): RoundPlan {
  const boss = bossForRound(round, rng);
  const events: EventId[] = ['fog', 'swarm', 'defense', 'elites', 'scarcity', 'bounty'];
  const event: EventId = !boss && round >= 7 && rng.chance(0.35) ? rng.pick(events) : 'none';
  const objective: ObjectiveId = event === 'defense' ? 'capsule'
    : !boss && round >= 4 && rng.chance(0.25) ? rng.pick(['capsule', 'nest', 'wave'] as const) : 'none';
  let budget = Math.round(threatBudget(round) * densityFactor(round));
  if (boss) budget = Math.round(budget * 0.3);
  if (event === 'swarm') budget = Math.round(budget * 1.2);
  const gates = round === 1 ? [3, 14] : event === 'scarcity' ? [8] : [3, 11, 20];
  return { round, boss, budget, interval: spawnInterval(round), event, objective, gates };
}

const CAPS: Partial<Record<Behavior, number>> = { colossus: 2, summoner: 2, spitter: 4, shadow: 4, regenerator: 3, parasite: 3 };

/** escolhe uma vaga sem exceder o orçamento nem os limites de composição */
export function pickWave(plan: RoundPlan, envIndex: number, remaining: number, alive: Record<string, number>, rng: Rng): Behavior[] {
  const env = ENVIRONMENTS[envIndex];
  const pool = ENEMIES.filter(e => e.minRound <= plan.round);
  const out: Behavior[] = [];
  let spend = Math.min(remaining, Math.max(3, plan.budget / 9));
  const counts = { ...alive };
  while (spend > 0.5 && out.length < 14) {
    const opts = pool.filter(e => e.cost <= spend + 0.5 && (counts[e.id] ?? 0) < (CAPS[e.id] ?? CFG.maxEnemies));
    if (!opts.length) break;
    const weighted = opts.flatMap(e => {
      let n = env.favored.includes(e.id) ? 3 : 2;
      if (e.id === 'walker') n += 3;
      if (plan.event === 'swarm' && e.id === 'swarm') n += 10;
      return Array(n).fill(e) as typeof opts;
    });
    const e = rng.pick(weighted);
    const group = e.id === 'swarm' ? 5 : e.id === 'walker' ? 3 : 1;
    for (let i = 0; i < group && spend > 0; i++) { out.push(e.id); spend -= e.cost; counts[e.id] = (counts[e.id] ?? 0) + 1; }
  }
  return out;
}
