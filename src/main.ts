import './style.css';
import { CFG } from './data/config';
import { World, type Mode } from './game/core/world';
import { Renderer } from './game/scenes/renderer';
import { Input } from './game/scenes/input';
import { loadSave, writeSave } from './game/storage/save';
import { Sound } from './game/ui/audio';
import { UI, type Actions } from './game/ui/ui';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const stage = document.getElementById('stage')!;
const save = loadSave();
const world = new World();
const renderer = new Renderer(canvas, save.settings);
const sound = new Sound();
sound.enabled = save.settings.sound;

let mode: Mode = 'campaign';
let paid = { xp: 0, cores: 0, kills: 0, bosses: 0 };

/** guarda o progresso da expedição sem contar nada duas vezes */
function commit() {
  if (world.state === 'MENU') return;
  const s = world.stats;
  const now = { xp: Math.floor(s.xp), cores: Math.floor(s.cores), kills: s.kills, bosses: s.bosses };
  save.xp += now.xp - paid.xp; save.cores += now.cores - paid.cores;
  save.totals.kills += now.kills - paid.kills; save.totals.bosses += now.bosses - paid.bosses;
  paid = now;
  save.best[world.mode] = Math.max(save.best[world.mode], world.round);
  save.best.score = Math.max(save.best.score, s.score);
  if (world.state === 'VICTORY') save.best.cleared = true;
  if (world.round >= 3) save.tutorialDone = true;
  writeSave(save);
}

const actions: Actions = {
  start(m) {
    mode = m; sound.unlock(); commit();
    renderer.clear(); input.reset();
    paid = { xp: 0, cores: 0, kills: 0, bosses: 0 };
    const seed = Number(new URLSearchParams(location.search).get('seed')) || Date.now();
    world.start({ mode, env: save.loadout.env, save, seed });
    save.totals.runs++; writeSave(save);
    ui.show(null); fit();
  },
  restart() { this.start(mode); },
  pause() { if (world.state === 'PAUSED') return; world.pause(); if ((world.state as string) === 'PAUSED') ui.show('pause'); input.reset(); },
  resume() { if (world.state !== 'PAUSED') return; world.unpause(); ui.show(null); input.reset(); },
  menu() { commit(); world.quit(); renderer.clear(); ui.show('menu'); fit(); },
  choose(i) { if (world.choose(i)) { ui.show(null); input.reset(); } },
  endless() { world.continueEndless(); seen = world.state; ui.show('upgrade'); },
  ability(id) { world.useAbility(id); },
  settingsChanged() { sound.enabled = save.settings.sound; fit(); },
  click() { sound.unlock(); sound.play('click'); },
};
const ui = new UI(world, save, actions);

const input = new Input(canvas, k => {
  if (k === 'escape' || k === 'p') { if (world.state === 'PAUSED') actions.resume(); else actions.pause(); }
  const i = ['1', '2', '3', '4'].indexOf(k);
  if (i >= 0) {
    if (world.state === 'UPGRADE_SELECTION') { if (world.choose(i)) ui.show(null); }
    else world.useAbility((['shockwave', 'shield', 'repair', 'orbital'] as const)[i]);
  }
});

function fit() {
  const r = stage.getBoundingClientRect();
  const k = Math.min(r.width / CFG.width, r.height / CFG.height);
  renderer.resize(Math.floor(CFG.width * k), Math.floor(CFG.height * k));
}
new ResizeObserver(fit).observe(stage);

const autoPause = () => {
  if (world.state === 'COMBAT' || world.state === 'BOSS' || world.state === 'ROUND_INTRO') { world.pause(); ui.show('pause'); }
  input.reset();
};
document.addEventListener('visibilitychange', () => { if (document.hidden) { autoPause(); commit(); } });
window.addEventListener('pagehide', commit);
window.addEventListener('orientationchange', autoPause);

let last = performance.now(), acc = 0, seen = world.state;
const showFps = new URLSearchParams(location.search).has('fps');
const fpsEl = document.getElementById('fps')!;
let frames = 0, fpsT = 0;

function frame(now: number) {
  const dt = Math.min(CFG.maxFrame, Math.max(0, (now - last) / 1000));
  last = now;
  acc += dt;
  while (acc >= CFG.step) {
    const dir = input.axis;
    if (dir) world.move(world.squad.x + dir * 60, CFG.step);
    else if (input.target !== null) world.move(input.target, CFG.step);
    world.step(CFG.step);
    acc -= CFG.step;
  }
  if (world.fx.length) {
    for (const f of world.fx) {
      if (f.type === 'shot' || f.type === 'gate' || f.type === 'hurt' || f.type === 'die' || f.type === 'boom' || f.type === 'ability') sound.play(f.type);
      if (f.type === 'hurt' && save.settings.vibration) navigator.vibrate?.(15);
    }
    renderer.consume(world.fx);
    world.fx.length = 0;
  }
  if (world.state !== seen) {
    seen = world.state;
    if (seen === 'UPGRADE_SELECTION') { commit(); input.reset(); ui.show('upgrade'); }
    if (seen === 'GAME_OVER' || seen === 'VICTORY') { commit(); input.reset(); ui.show('result'); }
  }
  renderer.draw(world, dt);
  ui.hud();
  if (showFps) { frames++; fpsT += dt; if (fpsT >= 1) { fpsEl.textContent = `${Math.round(frames / fpsT)} FPS`; frames = 0; fpsT = 0; } }
  requestAnimationFrame(frame);
}
ui.show('menu');
requestAnimationFrame(frame);
if (import.meta.env.DEV) (window as unknown as { __game: unknown }).__game = { world, save, ui };
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
