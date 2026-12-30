import type { WeaponDef } from './types';

type W = Partial<WeaponDef> & Pick<WeaponDef, 'id' | 'name' | 'role' | 'icon' | 'color' | 'damage' | 'rate'>;
const w = (d: W): WeaponDef => ({
  delivery: 'bullet', element: 'kinetic', critMult: 2, critChance: 0.05, range: 620, speed: 620,
  spread: 0.09, count: 1, pierce: 0, area: 0, reload: 0, clip: 0, rarity: 0, cost: 0, unlockLevel: 1,
  growth: 0.12, ...d,
});

export const WEAPONS: WeaponDef[] = [
  w({ id: 'rifle', name: 'Carabina Vector', role: 'Equilibrada', icon: '➤', color: '#ffe27a', damage: 10, rate: 3.2 }),
  w({ id: 'smg', name: 'Submetralhadora Zumbido', role: 'Cadência alta', icon: '⋮', color: '#fff3b0', damage: 4.5, rate: 8, range: 460, spread: 0.16, clip: 40, reload: 1.1 }),
  w({ id: 'shotgun', name: 'Espingarda Leque', role: 'Curto alcance', icon: '⋔', color: '#ffa45c', damage: 6, rate: 1.3, count: 6, spread: 0.12, range: 300 }),
  w({ id: 'marksman', name: 'Fuzil Falcão', role: 'Precisão', icon: '✛', color: '#d8f3ff', damage: 34, rate: 0.95, speed: 1100, range: 700, critChance: 0.3, critMult: 2.5, pierce: 1, cost: 120, unlockLevel: 2, rarity: 1 }),
  w({ id: 'flamer', name: 'Lança-chamas Brasa', role: 'Dano térmico', icon: '♨', color: '#ff6a2a', element: 'thermal', damage: 2.6, rate: 11, count: 2, spread: 0.2, range: 230, speed: 360, pierce: 3, cost: 140, unlockLevel: 2, rarity: 1 }),
  w({ id: 'cryo', name: 'Emissor Criogénico', role: 'Abrandamento', icon: '❄', color: '#8ee7ff', element: 'cryo', damage: 7, rate: 2.6, count: 2, spread: 0.1, cost: 140, unlockLevel: 2, rarity: 1 }),
  w({ id: 'tesla', name: 'Arco Tesla', role: 'Encadeamento', icon: 'ϟ', color: '#9fa8ff', element: 'energy', damage: 11, rate: 2.2, chain: 3, range: 420, speed: 900, cost: 180, unlockLevel: 3, rarity: 2 }),
  w({ id: 'rocket', name: 'Lança-foguetes Cometa', role: 'Explosivo', icon: '✹', color: '#ff7b54', element: 'thermal', damage: 30, rate: 0.75, area: 70, speed: 420, cost: 200, unlockLevel: 3, rarity: 2 }),
  w({ id: 'beam', name: 'Laser Contínuo', role: 'Dano sustentado', icon: '│', color: '#ff5d8f', delivery: 'beam', element: 'energy', damage: 3.6, rate: 10, range: 520, cost: 220, unlockLevel: 4, rarity: 2 }),
  w({ id: 'rail', name: 'Canhão Magnético', role: 'Atravessa uma linha', icon: '⇈', color: '#7dffea', delivery: 'beam', element: 'energy', damage: 48, rate: 0.6, pierce: 99, range: 700, cost: 260, unlockLevel: 5, rarity: 3 }),
  w({ id: 'disc', name: 'Lançador de Discos', role: 'Ricochete', icon: '◎', color: '#c8ff6a', damage: 16, rate: 1.4, bounce: 4, pierce: 2, speed: 480, range: 1400, cost: 220, unlockLevel: 4, rarity: 2 }),
  w({ id: 'mine', name: 'Lançador de Minas', role: 'Defesa', icon: '✪', color: '#ffd23f', delivery: 'mine', element: 'thermal', damage: 45, rate: 0.8, area: 80, range: 260, speed: 340, cost: 200, unlockLevel: 4, rarity: 2 }),
  w({ id: 'sonic', name: 'Arma Sónica', role: 'Controlo de espaço', icon: '≋', color: '#e6b3ff', element: 'sonic', damage: 9, rate: 1.3, count: 3, spread: 0.2, pierce: 8, knockback: 38, range: 330, speed: 400, cost: 240, unlockLevel: 5, rarity: 2 }),
  w({ id: 'corrosive', name: 'Rifle Corrosivo', role: 'Anti-tanque', icon: '☣', color: '#a4f23c', element: 'corrosive', damage: 9, rate: 2.4, cost: 240, unlockLevel: 5, rarity: 2 }),
  w({ id: 'drones', name: 'Drones Orbitais', role: 'Suporte automático', icon: '⌬', color: '#6ad1ff', delivery: 'drone', element: 'energy', damage: 8, rate: 2.5, count: 2, range: 440, speed: 560, homing: 6, cost: 260, unlockLevel: 6, rarity: 3 }),
  w({ id: 'gravity', name: 'Lançador Gravitacional', role: 'Agrupa inimigos', icon: '◉', color: '#b07bff', element: 'gravity', damage: 18, rate: 0.6, area: 100, pull: 55, speed: 320, cost: 300, unlockLevel: 7, rarity: 3 }),
  w({ id: 'particle', name: 'Emissor de Partículas', role: 'Carregado, chefes', icon: '✺', color: '#ffffff', element: 'energy', damage: 120, rate: 0.35, area: 90, speed: 520, range: 700, cost: 380, unlockLevel: 8, rarity: 4 }),
  w({ id: 'seeker', name: 'Enxame Perseguidor', role: 'Mísseis guiados', icon: '➶', color: '#ff9ecf', damage: 9, rate: 1.2, count: 4, spread: 0.3, homing: 4.5, area: 26, speed: 380, range: 900, cost: 300, unlockLevel: 7, rarity: 3 }),
  w({ id: 'needler', name: 'Agulheiro Prisma', role: 'Críticos', icon: '✦', color: '#ff77e9', damage: 6, rate: 5, critChance: 0.35, critMult: 3, speed: 820, pierce: 1, cost: 320, unlockLevel: 8, rarity: 3 }),
  w({ id: 'nova', name: 'Canhão Nova', role: 'Lendária de área', icon: '✸', color: '#ffc14d', element: 'thermal', damage: 40, rate: 0.9, count: 3, spread: 0.26, area: 75, pierce: 1, cost: 600, unlockLevel: 10, rarity: 4 }),
];
export const WEAPON = Object.fromEntries(WEAPONS.map(d => [d.id, d])) as Record<string, WeaponDef>;

export type ModId = 'pierce' | 'extra' | 'split' | 'reload' | 'area' | 'element' | 'crit' | 'ricochet';
export const MODIFIERS: { id: ModId; name: string; desc: string; fits: (w: WeaponDef) => boolean }[] = [
  { id: 'pierce', name: 'Perfuração', desc: '+1 alvo atravessado', fits: w => w.pierce < 50 && w.delivery !== 'mine' },
  { id: 'extra', name: 'Projétil extra', desc: '+1 projétil (dano por projétil reduzido)', fits: w => w.delivery !== 'beam' },
  { id: 'split', name: 'Disparo dividido', desc: 'Fragmenta ao acertar', fits: w => w.delivery === 'bullet' },
  { id: 'reload', name: 'Recarga rápida', desc: 'Cadência e recarga melhoradas', fits: () => true },
  { id: 'area', name: 'Dano em área', desc: 'Explosão no impacto', fits: w => w.delivery !== 'beam' },
  { id: 'element', name: 'Núcleo elemental', desc: 'Queima os alvos', fits: w => w.element === 'kinetic' },
  { id: 'crit', name: 'Ótica crítica', desc: '+10% de crítico', fits: () => true },
  { id: 'ricochet', name: 'Ricochete', desc: '+1 salto nas paredes', fits: w => w.delivery === 'bullet' },
];
export const MAX_MODS = 3;
