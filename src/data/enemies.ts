import type { EnemyDef, Behavior } from './types';

export const ENEMIES: EnemyDef[] = [
  { id: 'walker', name: 'Errante', hint: 'Lento, em grupo', color: '#d9546e', sides: 0, hp: 22, speed: 34, radius: 12, damage: 6, cost: 1, minRound: 1, xp: 1 },
  { id: 'runner', name: 'Corredor', hint: 'Investe após piscar', color: '#ff8c42', sides: 3, hp: 18, speed: 55, radius: 11, damage: 8, cost: 2, minRound: 2, xp: 2 },
  { id: 'swarm', name: 'Enxame', hint: 'Pequeno e errático', color: '#f06bd0', sides: 0, hp: 7, speed: 58, radius: 7, damage: 3, cost: 0.6, minRound: 3, xp: 1 },
  { id: 'armored', name: 'Blindado', hint: 'Escudo frontal: use área ou perfuração', color: '#8d99ae', sides: 4, hp: 70, speed: 26, radius: 15, damage: 10, cost: 4, minRound: 4, xp: 4 },
  { id: 'exploder', name: 'Explosivo', hint: 'Detona: veja o círculo', color: '#ff3b30', sides: 8, hp: 24, speed: 46, radius: 12, damage: 18, cost: 3, minRound: 6, xp: 3, immune: ['thermal'] },
  { id: 'jumper', name: 'Saltador', hint: 'Saia da zona de aterragem', color: '#43d17a', sides: 5, hp: 32, speed: 36, radius: 12, damage: 12, cost: 3, minRound: 7, xp: 3 },
  { id: 'spitter', name: 'Cuspidor', hint: 'Ataca à distância', color: '#c9e43a', sides: 6, hp: 36, speed: 32, radius: 13, damage: 7, cost: 4, minRound: 9, xp: 4, immune: ['corrosive'] },
  { id: 'regenerator', name: 'Regenerador', hint: 'Recupera se não for atingido', color: '#2ec4b6', sides: 7, hp: 80, speed: 27, radius: 15, damage: 10, cost: 5, minRound: 11, xp: 5 },
  { id: 'colossus', name: 'Colosso', hint: 'Pisão em área', color: '#a0522d', sides: 4, hp: 240, speed: 18, radius: 25, damage: 16, cost: 10, minRound: 12, xp: 10 },
  { id: 'parasite', name: 'Parasita', hint: 'Desativa um combatente', color: '#b5179e', sides: 3, hp: 26, speed: 52, radius: 9, damage: 2, cost: 3, minRound: 14, xp: 3 },
  { id: 'summoner', name: 'Invocador', hint: 'Cria enxames', color: '#7b61ff', sides: 6, hp: 95, speed: 22, radius: 17, damage: 8, cost: 8, minRound: 16, xp: 8 },
  { id: 'shadow', name: 'Sombra', hint: 'Só é vulnerável quando visível', color: '#5a5f8a', sides: 5, hp: 48, speed: 40, radius: 13, damage: 11, cost: 5, minRound: 18, xp: 5, immune: ['gravity'] },
];
export const ENEMY = Object.fromEntries(ENEMIES.map(e => [e.id, e])) as Record<Behavior, EnemyDef>;

export type BossAttack = 'slam' | 'volley' | 'summon' | 'lanes' | 'pulse' | 'rain';
export interface BossDef {
  id: string; name: string; color: string; hp: number; radius: number;
  /** fases: ataques usados abaixo de cada fração de vida */
  phases: { below: number; attacks: BossAttack[] }[];
  style: 'shield' | 'brood' | 'warden' | 'regen' | 'phases';
  hint: string;
}
export const BOSSES: BossDef[] = [
  { id: 'bulwark', name: 'Bastião Férreo', color: '#9aa7bd', hp: 1100, radius: 46, style: 'shield',
    hint: 'O escudo abre depois de cada ataque.', phases: [{ below: 1, attacks: ['slam', 'volley'] }] },
  { id: 'broodmother', name: 'Matriz Geradora', color: '#c05cff', hp: 1250, radius: 44, style: 'brood',
    hint: 'Fica exposta enquanto invoca.', phases: [{ below: 1, attacks: ['summon', 'volley'] }] },
  { id: 'warden', name: 'Guardião das Faixas', color: '#35c6ff', hp: 1350, radius: 42, style: 'warden',
    hint: 'Procure a faixa livre.', phases: [{ below: 1, attacks: ['lanes', 'volley'] }] },
  { id: 'hydra', name: 'Coração Perpétuo', color: '#37d88a', hp: 1300, radius: 45, style: 'regen',
    hint: 'Mantenha o fogo para travar a regeneração.', phases: [{ below: 1, attacks: ['pulse', 'rain'] }] },
  { id: 'omega', name: 'Entidade Ómega', color: '#ff4d6d', hp: 1700, radius: 50, style: 'phases',
    hint: 'Três fases, cada uma com novos padrões.', phases: [
      { below: 1, attacks: ['slam', 'volley'] },
      { below: 0.66, attacks: ['lanes', 'summon'] },
      { below: 0.33, attacks: ['rain', 'pulse', 'lanes'] },
    ] },
];
