import { CFG } from '../../data/config';
import { CLASSES } from '../../data/classes';
import { ENVIRONMENTS } from '../../data/environments';
import { PERMANENTS } from '../../data/upgrades';
import { WEAPON, WEAPONS } from '../../data/weapons';
import { RARITY_COLORS, RARITY_NAMES } from '../../data/types';
import { ABILITIES, type AbilityId, type Mode, type World } from '../core/world';
import { buyClass, buyPermanent, buyWeapon, claimMission, MISSIONS, permCost, playerLevel, upgradeWeapon, weaponUpgradeCost } from '../progression/meta';
import { defaultSave, writeSave, type Save, type Settings } from '../storage/save';

export interface Actions {
  start(mode: Mode): void; resume(): void; pause(): void; menu(): void; restart(): void;
  choose(i: number): void; endless(): void; ability(id: AbilityId): void; settingsChanged(): void; click(): void;
}
export type Screen = 'menu' | 'prep' | 'gear' | 'records' | 'settings' | 'pause' | 'upgrade' | 'result' | null;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const btn = (act: string, label: string, cls = '', disabled = false) => `<button data-act="${act}" class="${cls}" ${disabled ? 'disabled' : ''}>${label}</button>`;

export class UI {
  screen: Screen = null;
  private prepMode: Mode = 'campaign';
  private tab: 'weapons' | 'classes' | 'perms' = 'weapons';
  private back: Screen = 'menu';
  private confirmReset = false;
  private cache: Record<string, string> = {};

  constructor(private world: World, private save: Save, private act: Actions) {
    $('abilities').innerHTML = ABILITIES.map((a, i) =>
      `<button id="ab-${a.id}" data-act="ability:${a.id}" aria-label="${a.name}"><b>${a.icon}</b><span>${a.name}</span><small>${i + 1}</small><i></i></button>`).join('');
    // pointerdown permite usar habilidades enquanto outro dedo move o esquadrão
    $('abilities').addEventListener('pointerdown', e => {
      const b = (e.target as HTMLElement).closest('button');
      if (b) { e.preventDefault(); this.act.ability(b.dataset.act!.split(':')[1] as AbilityId); }
    });
    $('abilities').addEventListener('keydown', e => {
      const b = (e.target as HTMLElement).closest('button');
      if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.act.ability(b.dataset.act!.split(':')[1] as AbilityId); }
    });
    for (const root of [$('overlay'), $('hud')])
      root.addEventListener('click', e => {
        const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
        if (b && !b.disabled) { this.act.click(); this.handle(b.dataset.act!); }
      });
  }

  private handle(a: string) {
    const [cmd, arg] = a.split(':'), s = this.save;
    const persist = () => { writeSave(s); this.render(); };
    switch (cmd) {
      case 'play': this.act.start('campaign'); break;
      case 'prep': this.prepMode = arg as Mode; this.show('prep'); break;
      case 'go': this.act.start(this.prepMode); break;
      case 'env': s.loadout.env = +arg; persist(); break;
      case 'weapon': s.loadout.weapon = arg; persist(); break;
      case 'screen': if (arg === 'gear' || arg === 'settings') this.back = this.screen; this.confirmReset = false; this.show(arg as Screen); break;
      case 'back': this.show(this.back ?? 'menu'); break;
      case 'tab': this.tab = arg as UI['tab']; this.render(); break;
      case 'buyw': if (buyWeapon(s, arg)) persist(); break;
      case 'upw': if (upgradeWeapon(s, arg)) persist(); break;
      case 'buyc': if (buyClass(s, arg as never)) persist(); break;
      case 'buyp': if (buyPermanent(s, arg as never)) persist(); break;
      case 'claim': if (claimMission(s, arg)) persist(); break;
      case 'set': s.settings[arg as keyof Settings] = !s.settings[arg as keyof Settings]; this.act.settingsChanged(); persist(); break;
      case 'wipe':
        if (!this.confirmReset) this.confirmReset = true;
        else { const keep = s.settings; Object.assign(s, defaultSave()); s.settings = keep; // o renderizador partilha esta referência
          this.confirmReset = false; writeSave(s); }
        this.render(); break;
      case 'resume': this.act.resume(); break;
      case 'pause': this.act.pause(); break;
      case 'menu': this.act.menu(); break;
      case 'restart': this.act.restart(); break;
      case 'choose': this.act.choose(+arg); break;
      case 'endless': this.act.endless(); break;
      case 'skip': s.tutorialDone = true; writeSave(s); break;
    }
  }

  show(screen: Screen) {
    this.screen = screen;
    $('overlay').hidden = !screen;
    if (screen) { this.render(); $('overlay').scrollTop = 0; }
  }

  private render() {
    if (!this.screen) return;
    const s = this.save, lvl = playerLevel(s.xp), el = $('panel'), y = $('overlay').scrollTop;
    const wallet = `<p class="wallet">Nível ${lvl} · ◆ ${s.cores} núcleos</p>`;
    const views: Record<Exclude<Screen, null>, () => string> = {
      menu: () => `<h1>Esquadrão<br><em>Fenda</em></h1><p class="sub">Atirador de multidões · ficção científica</p>${wallet}
        ${btn('play', '▶ Jogar', 'primary')}${btn('prep:campaign', 'Campanha')}${btn('prep:survival', 'Sobrevivência')}
        ${btn('screen:gear', 'Equipamentos')}${btn('screen:records', 'Recordes')}${btn('screen:settings', 'Configurações')}`,
      prep: () => `<h2>${this.prepMode === 'campaign' ? 'Campanha · 50 rondas' : 'Sobrevivência infinita'}</h2>
        <h3>Cenário</h3><div class="grid">${ENVIRONMENTS.map((e, i) => btn(`env:${i}`, `${i === s.loadout.env ? '✔ ' : ''}${e.name}`, i === s.loadout.env ? 'on' : '')).join('')}</div>
        <h3>Arma principal</h3><div class="grid">${s.weapons.map(id => btn(`weapon:${id}`, `${id === s.loadout.weapon ? '✔ ' : ''}${WEAPON[id].icon} ${WEAPON[id].name}<small>${WEAPON[id].role}</small>`, id === s.loadout.weapon ? 'on' : '')).join('')}</div>
        ${btn('go', '▶ Começar expedição', 'primary')}${btn('screen:menu', '← Voltar')}`,
      gear: () => `<h2>Equipamentos</h2>${wallet}
        <div class="tabs">${(['weapons', 'classes', 'perms'] as const).map(t => btn(`tab:${t}`, { weapons: 'Armas', classes: 'Classes', perms: 'Melhorias' }[t], this.tab === t ? 'on' : '')).join('')}</div>
        ${this.tab === 'weapons' ? WEAPONS.map(w => {
          const owned = s.weapons.includes(w.id), l = s.weaponLevels[w.id] ?? 0, cost = weaponUpgradeCost(l);
          return `<div class="card" style="border-color:${RARITY_COLORS[w.rarity]}"><b>${w.icon} ${w.name}</b>
            <span>${w.role} · ${RARITY_NAMES[w.rarity]} · dano ${w.damage} · ${w.rate}/s${owned ? ` · nv ${l}/5` : ''}</span>
            ${owned ? btn('upw:' + w.id, l >= 5 ? 'Máximo' : `Melhorar ◆${cost}`, '', l >= 5 || s.cores < cost)
              : btn('buyw:' + w.id, lvl < w.unlockLevel ? `🔒 Nível ${w.unlockLevel}` : `Desbloquear ◆${w.cost}`, '', lvl < w.unlockLevel || s.cores < w.cost)}</div>`;
        }).join('') : this.tab === 'classes' ? CLASSES.map(c => `<div class="card" style="border-color:${c.color}"><b>${c.glyph} ${c.name}</b><span>${c.role}</span>
            ${s.classes.includes(c.id) ? '<em>✔ Disponível nas expedições</em>' : btn('buyc:' + c.id, lvl < c.unlockLevel ? `🔒 Nível ${c.unlockLevel}` : `Desbloquear ◆${c.cost}`, '', lvl < c.unlockLevel || s.cores < c.cost)}</div>`).join('')
          : PERMANENTS.map(p => { const l = s.perms[p.id] ?? 0, cost = permCost(p.id, l); return `<div class="card"><b>${p.name} ${l}/${p.max}</b><span>${p.desc}</span>${btn('buyp:' + p.id, l >= p.max ? 'Máximo' : `Comprar ◆${cost}`, '', l >= p.max || s.cores < cost)}</div>`; }).join('')}
        ${btn('back', '← Voltar')}`,
      records: () => `<h2>Recordes</h2>${wallet}
        <ul class="stats"><li>Campanha: ronda <b>${s.best.campaign}</b>${s.best.cleared ? ' ✔ concluída' : ''}</li><li>Sobrevivência: ronda <b>${s.best.survival}</b></li>
        <li>Melhor pontuação: <b>${s.best.score}</b></li><li>Eliminações: <b>${s.totals.kills}</b> · Chefes: <b>${s.totals.bosses}</b> · Expedições: <b>${s.totals.runs}</b></li></ul>
        <h3>Missões opcionais</h3>${MISSIONS.map(m => `<div class="card"><b>${m.name}</b><span>Prémio ◆${m.reward}</span>${s.claimed.includes(m.id) ? '<em>✔ Recebido</em>' : btn('claim:' + m.id, m.done(s) ? 'Receber' : 'Por concluir', '', !m.done(s))}</div>`).join('')}
        ${btn('screen:menu', '← Voltar')}`,
      settings: () => `<h2>Configurações</h2>
        ${([['sound', 'Som'], ['vibration', 'Vibração'], ['flashes', 'Flashes'], ['effects', 'Efeitos intensos'], ['lowQuality', 'Modo de baixo desempenho']] as const)
          .map(([k, n]) => btn('set:' + k, `${n}: <b>${s.settings[k] ? '✔ Ligado' : '✖ Desligado'}</b>`)).join('')}
        ${this.back === 'menu' ? btn('wipe', this.confirmReset ? '⚠ Confirmar: apagar todo o progresso' : 'Apagar progresso', 'danger') : ''}
        ${btn('back', '← Voltar')}`,
      pause: () => { const w = this.world; return `<h2>Pausa</h2><p>Ronda ${w.round} · ${w.squad.count} combatentes</p>
        <p class="sub">Armas: ${[w.build.main, ...w.build.aux].map(x => `${WEAPON[x.id].name} (${RARITY_NAMES[x.rarity]}${x.mods.length ? `, ${x.mods.length} mod.` : ''})`).join(' + ')}</p>
        ${btn('resume', '▶ Continuar', 'primary')}${btn('restart', '↻ Reiniciar expedição')}${btn('screen:settings', 'Configurações')}${btn('menu', 'Menu principal')}`; },
      upgrade: () => `<h2>Ronda ${this.world.round} concluída</h2><p>Escolha uma melhoria</p>
        ${this.world.choices.map((c, i) => `<button data-act="choose:${i}" class="choice" style="border-color:${RARITY_COLORS[c.rarity]}">
          <em style="color:${RARITY_COLORS[c.rarity]}">${'★'.repeat(c.rarity + 1)} ${RARITY_NAMES[c.rarity]}</em><b>${esc(c.name)}</b><span>${esc(c.desc)}</span></button>`).join('')}
        ${btn('menu', 'Terminar expedição')}`,
      result: () => { const w = this.world, st = w.stats, win = w.state === 'VICTORY'; return `<h2>${win ? '🏆 Vitória!' : '☠ Esquadrão eliminado'}</h2>
        <ul class="stats"><li>Ronda alcançada: <b>${w.round}</b></li><li>Recorde (${w.mode === 'campaign' ? 'campanha' : 'sobrevivência'}): <b>${s.best[w.mode]}</b></li>
        <li>Eliminações: <b>${st.kills}</b> · Chefes: <b>${st.bosses}</b></li><li>Pontuação: <b>${st.score}</b></li>
        <li>Ganhou ◆ <b>${Math.floor(st.cores)}</b> e <b>${Math.floor(st.xp)}</b> XP</li></ul>
        ${st.upgrades.length ? `<p class="sub">Melhorias: ${st.upgrades.slice(-10).map(esc).join(', ')}</p>` : ''}
        ${win ? btn('endless', '∞ Continuar em modo infinito', 'primary') : ''}${btn('restart', '↻ Jogar outra vez', win ? '' : 'primary')}${btn('screen:gear', 'Equipamentos')}${btn('menu', 'Menu principal')}`; },
    };
    el.innerHTML = views[this.screen]();
    $('overlay').scrollTop = y;
  }

  private set(id: string, v: string) { if (this.cache[id] !== v) { this.cache[id] = v; $(id).innerHTML = v; } }
  private width(id: string, f: number) { $(id).style.width = `${Math.round(Math.max(0, Math.min(1, f)) * 100)}%`; }

  private hint() {
    const w = this.world;
    if (this.save.tutorialDone || w.round > 2) return '';
    if (w.round === 2) return 'Use as habilidades em baixo. Caixas e cápsulas dão prémios ao serem destruídas.';
    if (w.roundTime < 7) return 'Arraste na arena (ou use ← →). O disparo é automático.';
    if (w.roundTime < 18) return 'Atravesse um portal ▲ para ganhar o bónus.';
    return 'Não deixe as criaturas tocarem no esquadrão.';
  }

  hud() {
    const w = this.world, active = w.state !== 'MENU';
    $('hud').hidden = $('abilities').hidden = !active;
    if (!active || !w.plan) return;
    this.set('round', `R ${w.round}${w.mode === 'campaign' ? `/${CFG.campaignRounds}` : ' ∞'}`);
    this.set('count', `♟\uFE0E ${w.squad.count}`);
    this.set('res', `◆ ${Math.floor(w.stats.cores)}`);
    const hint = this.hint();
    this.set('info', hint ? `<span class="hint">${hint}</span><button data-act="skip" class="mini">Saltar</button>`
      : [w.build.main, ...w.build.aux].map(x => `<span style="color:${WEAPON[x.id].color}">${WEAPON[x.id].icon} ${WEAPON[x.id].name}</span>`).join(' '));
    this.width('wave', w.plan.boss && w.boss ? 1 - w.boss.hp / w.boss.maxHp : 1 - w.budget / Math.max(1, w.budgetStart));
    this.width('hp', w.squad.totalHp / Math.max(1, w.squad.totalMaxHp));
    this.width('shield', w.squad.shield / 200);
    this.width('over', w.overdriveTime > 0 ? w.overdriveTime / 6 : w.overdrive);
    for (const a of ABILITIES) {
      const b = $<HTMLButtonElement>('ab-' + a.id), cd = w.abilities[a.id];
      b.classList.toggle('cooling', cd > 0);
      b.querySelector('small')!.textContent = cd > 0 ? Math.ceil(cd) + 's' : 'pronto';
      (b.querySelector('i') as HTMLElement).style.height = `${(cd / a.cd) * 100}%`;
    }
  }
}
