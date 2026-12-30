import type { Behavior } from './types';
export interface EnvDef { id: string; name: string; bg: string; line: string; accent: string; obstacle: 'crate' | 'pillar' | 'barrel' | 'spore' | 'ice'; favored: Behavior[] }
export const ENVIRONMENTS: EnvDef[] = [
  { id: 'factory', name: 'Instalação Industrial', bg: '#141a24', line: '#26324a', accent: '#ffb43a', obstacle: 'barrel', favored: ['armored', 'exploder', 'colossus'] },
  { id: 'ruins', name: 'Ruínas Urbanas', bg: '#1b1a1f', line: '#38343f', accent: '#d9a066', obstacle: 'pillar', favored: ['walker', 'jumper', 'runner'] },
  { id: 'orbital', name: 'Laboratório Orbital', bg: '#0c1026', line: '#232c5c', accent: '#7aa2ff', obstacle: 'crate', favored: ['shadow', 'summoner', 'spitter'] },
  { id: 'forest', name: 'Floresta Contaminada', bg: '#0f1e17', line: '#1f4030', accent: '#8be04e', obstacle: 'spore', favored: ['swarm', 'parasite', 'regenerator'] },
  { id: 'cryo', name: 'Zona Criogénica', bg: '#0d1b26', line: '#24475c', accent: '#8ee7ff', obstacle: 'ice', favored: ['armored', 'regenerator', 'walker'] },
];
export type EventId = 'none' | 'fog' | 'swarm' | 'defense' | 'elites' | 'scarcity' | 'bounty';
export const EVENTS: Record<EventId, string> = {
  none: '', fog: 'Nevoeiro', swarm: 'Maré de enxames', defense: 'Defesa do núcleo', elites: 'Elites em campo',
  scarcity: 'Escassez de portais', bounty: 'Bónus de recursos',
};
export type ObjectiveId = 'none' | 'capsule' | 'nest' | 'wave';
export const OBJECTIVES: Record<ObjectiveId, string> = {
  none: '', capsule: 'Proteger a cápsula', nest: 'Destruir o ninho', wave: 'Sobreviver à vaga especial',
};
