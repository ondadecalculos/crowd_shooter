import { describe, expect, it } from 'vitest';
import { CFG, hpFactor, threatBudget } from '../data/config';
import { CLASSES } from '../data/classes';
import { BOSSES, ENEMIES } from '../data/enemies';
import { GOOD_GATES } from '../data/gates';
import { MODIFIERS, WEAPONS } from '../data/weapons';
import { isSimulating } from '../game/core/state';
import { Rng } from '../game/core/rng';
import { World } from '../game/core/world';
import { bossAttack } from '../game/enemies/bosses';
import { bossForRound, pickWave, planRound } from '../game/directors/director';
import { makeGatePair } from '../game/gates/gates';
import { rollChoices } from '../game/progression/upgrades';
import { buyWeapon } from '../game/progression/meta';
import { defaultSave, parseSave } from '../game/storage/save';
import { addMod, computeStats, newWeapon, noBonuses } from '../game/weapons/stats';
import { botMove, newWorld, run } from './bot';

/** arena controlada: sem vagas, portais nem eventos */
function arena(seed = 1) {
  const w = newWorld(seed);
  run(w, 2);
  w.budget = 0; w.plan.gates = []; w.plan.event = 'none'; w.plan.objective = 'none'; w.items = []; w.gates = [];
  w.enemies.clear(); w.shots.clear();
  return w;
}
const only = (w: World, id: string) => { w.build.main = newWeapon(id); w.build.aux = []; };

describe('configuração', () => {
  it('tem o conteúdo pedido', () => {
    expect(WEAPONS).toHaveLength(20);
    expect(new Set(WEAPONS.map(w => w.id)).size).toBe(20);
    expect(ENEMIES).toHaveLength(12);
    expect(CLASSES).toHaveLength(8);
    expect(BOSSES).toHaveLength(5);
    expect(new Set(WEAPONS.map(w => w.rarity)).size).toBe(5);
    for (const b of BOSSES) expect(new Set(b.phases.flatMap(p => p.attacks)).size).toBeGreaterThanOrEqual(2);
  });
  it('fórmulas de dificuldade', () => {
    expect(threatBudget(1)).toBe(16);
    expect(threatBudget(10)).toBe(64);
    expect(hpFactor(1)).toBe(1);
    expect(hpFactor(11)).toBeCloseTo(1.75);
  });
});

describe('armas', () => {
  for (const def of WEAPONS) it(`${def.name} causa dano real`, () => {
    const w = arena(); only(w, def.id);
    const e = w.spawnEnemy('colossus', w.squad.x, 450)!;
    e.speed = 0; e.hp = e.maxHp = 1e6;
    run(w, 6, () => { e.t = 0; e.x = 200; e.y = def.delivery === 'mine' ? 400 : 450; if (def.delivery === 'mine') for (const s of w.shots.items) if (s.active && s.mine && s.arm <= 0) { e.x = s.x; e.y = s.y; } });
    expect(e.hp).toBeLessThan(1e6);
  });
  it('no máximo três modificadores, compatíveis e sem repetição', () => {
    const g = newWeapon('rifle');
    const ok = MODIFIERS.map(m => addMod(g, m.id)).filter(Boolean).length;
    expect(ok).toBe(3);
    expect(addMod(newWeapon('beam'), 'extra')).toBe(false);
  });
  it('retornos decrescentes e limites', () => {
    const b = noBonuses(); b.proj = 50; b.crit = 9; b.pierce = 40;
    const s = computeStats(newWeapon('rifle'), b);
    expect(s.count).toBeLessThanOrEqual(10);
    expect(s.critChance).toBeLessThanOrEqual(0.75);
    expect(s.pierce).toBeLessThanOrEqual(8);
    expect(s.damage * s.count).toBeLessThan(10 * 4);
  });
});

describe('esquadrão e portais', () => {
  it('limita a 40 e converte o excedente', () => {
    const w = arena(); w.squad.add('recruit', 100);
    expect(w.squad.count).toBe(CFG.maxSquad);
    expect(w.squad.veteran).toBeGreaterThan(0);
    expect(w.squad.veteran).toBeLessThanOrEqual(CFG.veteranCap);
  });
  it('o portal aplica-se uma única vez', () => {
    const w = arena(), spec = GOOD_GATES.find(g => g.kind === 'add' && g.value === 5)!;
    const n = w.squad.count;
    w.gates = [{ y: CFG.squadY - 20, used: false, left: { spec, value: 5, hits: 0 }, right: { spec, value: 5, hits: 0 } }];
    run(w, 0.5);
    expect(w.squad.count).toBe(n + 5);
  });
  it('nunca gera duas opções adversas e perdas não eliminam o esquadrão', () => {
    const rng = new Rng(9);
    for (let i = 0; i < 2000; i++) { const p = makeGatePair(rng, 1 + (i % 50)); expect(p.left.spec.good || p.right.spec.good).toBe(true); }
    const w = arena(); w.squad.lose(999);
    expect(w.squad.count).toBe(1);
  });
  it('um portal numerado melhora ao levar tiros, até ao máximo', () => {
    const w = arena(), spec = GOOD_GATES.find(g => g.shootable)!;
    const gate = { spec, value: 1, hits: 0 };
    w.gates = [{ y: 300, used: false, left: gate, right: gate }];
    for (let i = 0; i < 200; i++) w.hitGate({ y: 300, x: 100 } as never);
    expect(gate.value).toBe(spec.max);
  });
  it('a perda de soldados reduz o poder de fogo', () => {
    const w = arena(), p = w.squad.power();
    w.squad.soldiers[0].hp = 0; w.squad.removeDead();
    expect(w.squad.power()).toBeLessThan(p);
  });
});

describe('inimigos e chefes', () => {
  const behave = (kind: (typeof ENEMIES)[number]['id'], seconds: number, y = 300) => {
    const w = arena(); w.squad.soldiers.forEach(s => (s.hp = s.maxHp = 1e6));
    w.build.main = newWeapon('rifle'); w.squad.soldiers.forEach(s => (s.disabled = 1e6));
    const e = w.spawnEnemy(kind, 200, y)!;
    let hazards = 0, hostile = 0, hidden = false;
    run(w, seconds, () => { hazards = Math.max(hazards, w.hazards.length); hostile = Math.max(hostile, w.shots.items.filter(s => s.active && s.hostile).length); hidden ||= e.hidden; });
    return { w, e, hazards, hostile, hidden };
  };
  it('saltador, colosso e explosivo avisam antes de atacar', () => {
    expect(behave('jumper', 5, 200).hazards).toBeGreaterThan(0);
    expect(behave('colossus', 6).hazards).toBeGreaterThan(0);
    expect(behave('exploder', 8, 560).hazards).toBeGreaterThan(0);
  });
  it('cuspidor dispara, invocador cria até ao limite, sombra esconde-se', () => {
    expect(behave('spitter', 8, 200).hostile).toBeGreaterThan(0);
    const s = behave('summoner', 40, 100);
    expect(s.e.children).toBeGreaterThan(0);
    expect(s.e.children).toBeLessThanOrEqual(9);
    expect(behave('shadow', 5).hidden).toBe(true);
  });
  it('regenerador recupera vida', () => {
    const w = arena(); w.squad.soldiers.forEach(s => (s.disabled = 1e6));
    const e = w.spawnEnemy('regenerator', 200, 100)!; e.hp = e.maxHp / 2;
    run(w, 5);
    expect(e.hp).toBeGreaterThan(e.maxHp / 2);
  });
  it('um chefe a cada 5 rondas, os cinco por ordem', () => {
    const rng = new Rng(3);
    expect([5, 10, 15, 20, 25].map(r => bossForRound(r, rng)!.id)).toEqual(BOSSES.map(b => b.id));
    expect(bossForRound(7, rng)).toBeNull();
    expect(bossForRound(60, rng)).not.toBeNull();
  });
  it('todos os padrões de chefe deixam aviso e uma zona segura', () => {
    for (const a of ['slam', 'lanes', 'pulse', 'rain'] as const) for (let i = 0; i < 30; i++) {
      const w = arena(i); bossAttack(w, { x: 200, y: 150 } as never, a);
      expect(w.hazards.length).toBeGreaterThan(0);
      for (const h of w.hazards) expect(h.delay).toBeGreaterThanOrEqual(1);
      if (a === 'rain') continue;
      const safe = [20, 60, 100, 150, 200, 250, 300, 340, 380].some(x => w.hazards.every(h =>
        h.shape === 'rect' ? x < h.x || x >= h.x + h.w : Math.hypot(x - h.x, 0) > h.r));
      expect(safe).toBe(true);
    }
  });
});

describe('fluxo', () => {
  it('pausa congela simulação, dano e geração', () => {
    const w = newWorld(4); run(w, 8); w.pause();
    const snap = () => JSON.stringify([w.roundTime, w.budget, w.squad.totalHp, w.enemies.items.map(e => e.y), w.abilities]);
    const a = snap(); run(w, 10);
    expect(snap()).toBe(a);
    w.unpause(); run(w, 1);
    expect(snap()).not.toBe(a);
  });
  it('reiniciar não acumula nada', () => {
    const w = newWorld(5); run(w, 25, () => botMove(w));
    w.quit(); w.start({ mode: 'campaign', env: 0, save: defaultSave(), seed: 5 });
    expect([w.enemies.count, w.shots.count, w.hazards.length, w.gates.length, w.round, w.stats.kills]).toEqual([0, 0, 0, 0, 1, 0]);
  });
  it('a mesma seed reproduz a mesma partida', () => {
    const play = () => { const w = newWorld(11); run(w, 30, () => botMove(w)); return [w.stats.kills, w.squad.count, w.squad.totalHp]; };
    expect(play()).toEqual(play());
  });
  it('derrota quando não resta ninguém', () => {
    const w = arena(); w.budget = 5; w.squad.soldiers.forEach(s => (s.hp = 0)); run(w, 0.1);
    expect(w.state).toBe('GAME_OVER');
  });
  it('só avança depois de concluir a ronda e escolher', () => {
    const w = arena(); run(w, 0.1);
    expect(w.state).toBe('UPGRADE_SELECTION');
    run(w, 5);
    expect(w.round).toBe(1);
    w.choose(0);
    expect([w.round, w.state]).toEqual([2, 'ROUND_INTRO']);
  });
  it('vitória na ronda 50 e modo infinito depois', () => {
    const w = arena(); w.round = CFG.campaignRounds; run(w, 0.1);
    expect(w.state).toBe('VICTORY');
    w.continueEndless(); w.choose(0);
    expect([w.round, w.mode]).toEqual([51, 'survival']);
  });
  it('escolhas sem duplicados nem melhorias no máximo', () => {
    const rng = new Rng(1), w = newWorld();
    w.build.levels.triple = 1;
    for (let i = 0; i < 300; i++) {
      const c = rollChoices(w.build, rng, 5, false);
      expect(new Set(c.map(x => x.key)).size).toBe(3);
      expect(c.some(x => x.key === 'u:triple' || x.key === 'u:heal')).toBe(false);
    }
  });
  it('as vagas respeitam o orçamento e a ronda mínima', () => {
    const rng = new Rng(2);
    for (let r = 1; r <= 50; r++) {
      const plan = planRound(r, rng);
      for (const k of pickWave(plan, r % 5, plan.budget, {}, rng)) expect(ENEMIES.find(e => e.id === k)!.minRound).toBeLessThanOrEqual(r);
    }
  });
});

describe('persistência', () => {
  it('sobrevive a dados corrompidos', () => {
    for (const bad of [null, '', '{', '[]', '{"v":99}', '{"v":1,"cores":"muito","weapons":[1,"toString"],"perms":{"dmg":999}}']) {
      const s = parseSave(bad as string);
      expect(s.cores).toBe(0);
      expect(s.weapons).toEqual(['rifle', 'smg', 'shotgun']);
      expect(s.perms.dmg ?? 0).toBeLessThanOrEqual(5);
    }
  });
  it('mantém desbloqueios e recordes', () => {
    const s = defaultSave(); s.cores = 1000; s.xp = 5000; s.best.campaign = 12;
    expect(buyWeapon(s, 'tesla')).toBe(true);
    expect(buyWeapon(s, 'tesla')).toBe(false);
    const back = parseSave(JSON.stringify(s));
    expect(back.weapons).toContain('tesla');
    expect(back.best.campaign).toBe(12);
  });
});

describe('resistência', () => {
  it('rondas 1, 5, 10, 20, 50 e 55 correm sem erros e dentro dos limites', () => {
    for (const r of [1, 5, 10, 20, 50, 55]) {
      const w = newWorld(r, defaultSave(), 'survival');
      w.squad.add('shooter', 30); w.squad.soldiers.forEach(s => (s.hp = s.maxHp = 1e7));
      (w as { state: string }).state = 'PREPARATION'; w.startRound(r);
      run(w, 45, () => { botMove(w); });
      expect(w.enemies.count).toBeLessThanOrEqual(CFG.maxEnemies);
      expect(w.shots.count).toBeLessThanOrEqual(CFG.maxShots);
      expect(w.stats.kills).toBeGreaterThan(0);
      expect(isSimulating(w.state) || w.state === 'UPGRADE_SELECTION').toBe(true);
      for (const s of w.squad.soldiers) expect(Number.isFinite(s.hp)).toBe(true);
    }
  });
});
