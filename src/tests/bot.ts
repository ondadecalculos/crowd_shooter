import { CFG } from '../data/config';
import { isSimulating } from '../game/core/state';
import { World, ABILITIES } from '../game/core/world';
import { defaultSave, type Save } from '../game/storage/save';

export function newWorld(seed = 1, save: Save = defaultSave(), mode: 'campaign' | 'survival' = 'campaign') {
  const w = new World();
  w.start({ mode, env: seed % 5, save, seed });
  return w;
}
export function run(w: World, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds; t += CFG.step) { each?.(); w.step(CFG.step); w.fx.length = 0; }
}

/** jogador automático simples: esquiva avisos, escolhe portais bons, mira inimigos */
export function botMove(w: World) {
  let best = w.squad.x, bestScore = -Infinity;
  const gate = w.gates.find(g => !g.used && g.y > 250);
  let low: { x: number; y: number } | null = null;
  for (const e of w.enemies.items) if (e.active && !e.hidden && e.y > 0 && (!low || e.y > low.y)) low = e;
  for (let x = 40; x <= 360; x += 20) {
    let s = 0;
    for (const h of w.hazards) {
      if (h.shape === 'rect' ? x + 40 > h.x && x - 40 < h.x + h.w : Math.abs(x - h.x) < h.r + 30 && Math.abs(h.y - CFG.squadY) < h.r + 30) s -= 1000;
    }
    for (const p of w.shots.items) if (p.active && p.hostile && p.y > 450 && Math.abs(p.x + p.vx * 0.4 - x) < 45) s -= 200;
    if (gate) s += (x < 200 ? gate.left : gate.right).spec.good ? ((x < 200 ? gate.left : gate.right).spec.kind === 'add' || (x < 200 ? gate.left : gate.right).spec.kind === 'mult' ? 400 : 300) : -300;
    if (low) s -= Math.abs(x - low.x) * 0.5;
    s -= Math.abs(x - w.squad.x) * 0.05;
    if (s > bestScore) { bestScore = s; best = x; }
  }
  w.move(best, CFG.step);
  if (isSimulating(w.state)) for (const a of ABILITIES) {
    const near = w.enemies.items.filter(e => e.active && e.y > 380).length;
    if (a.id === 'repair' ? w.squad.totalHp < w.squad.totalMaxHp * 0.55 : near > 3 || !!w.boss) w.useAbility(a.id);
  }
}

const PREF = ['u:recruit', 'u:damage', 'u:rate', 'u:triple', 'u:drone', 'u:split', 'w:', 'm:', 'c:'];
export function botChoose(w: World) {
  const rank = (k: string) => { const i = PREF.findIndex(p => k.startsWith(p)); return i < 0 ? 99 : i; };
  if (w.squad.count < 12) { const r = w.choices.findIndex(c => c.key === 'u:recruit'); if (r >= 0) return w.choose(r); }
  let bi = 0;
  w.choices.forEach((c, i) => { if (rank(c.key) < rank(w.choices[bi].key)) bi = i; });
  return w.choose(bi);
}

export function campaign(seed: number, upTo: number, save?: Save) {
  const w = newWorld(seed, save);
  const log: { round: number; squad: number; seconds: number }[] = [];
  let t = 0;
  while (w.state !== 'GAME_OVER' && w.state !== 'VICTORY' && w.round <= upTo && t < 4000) {
    if (w.state === 'UPGRADE_SELECTION') { log.push({ round: w.round, squad: w.squad.count, seconds: Math.round(w.roundTime) }); if (w.round === upTo) break; botChoose(w); continue; }
    botMove(w); w.step(CFG.step); w.fx.length = 0; t += CFG.step;
  }
  return { w, log, reached: w.round, state: w.state };
}
