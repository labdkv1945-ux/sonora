import type { AccentPreset, EqPreset } from '../types/music';

export const APP_IMAGES = {
  heroStudio: '/src/assets/images/sonora_hero_studio_1797905027536.jpg',
  vinylAbstract: '/src/assets/images/sonora_vinyl_abstract_1797905027611.jpg',
  acousticWaves: '/src/assets/images/sonora_acoustic_waves_1797905026171.jpg',
  listeningRoom: '/src/assets/images/sonora_listening_room_1797905024479.jpg',
} as const;

export const EQ_BANDS = [
  { freq: 31, label: '31' },
  { freq: 62, label: '62' },
  { freq: 125, label: '125' },
  { freq: 250, label: '250' },
  { freq: 500, label: '500' },
  { freq: 1000, label: '1k' },
  { freq: 2400, label: '2.4k' },
  { freq: 4000, label: '4k' },
  { freq: 8000, label: '8k' },
  { freq: 16000, label: '16k' },
] as const;

export const DEFAULT_EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Flat', preampDb: 0, gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'bass-boost', name: 'Bass Boost', preampDb: -2, gains: [6, 5.5, 4.5, 2.5, 0, 0, 0, 0, 0, 0] },
  { id: 'bass-reducer', name: 'Bass Reducer', preampDb: 0, gains: [-6, -5, -4, -2, 0, 0, 0, 0, 0, 0] },
  { id: 'treble-boost', name: 'Treble Boost', preampDb: -1, gains: [0, 0, 0, 0, 0, 1, 2.5, 4, 5, 6] },
  { id: 'treble-reducer', name: 'Treble Reducer', preampDb: 0, gains: [0, 0, 0, 0, 0, -1, -2.5, -4, -5, -6] },
  { id: 'vocal', name: 'Vocal', preampDb: -1, gains: [-2, -1, 0, 2, 4, 4, 2.5, 1, 0, -1] },
  { id: 'rock', name: 'Rock', preampDb: -2, gains: [5, 4, 2.5, -1, -1.5, 1, 3, 4, 4.5, 4.5] },
  { id: 'pop', name: 'Pop', preampDb: -1.5, gains: [-1, 1.5, 3, 3.5, 2, 0, -1, 1, 2.5, 3] },
  { id: 'classical', name: 'Classical', preampDb: -1, gains: [4, 3, 2, 1, -1, -1, 0, 2, 3.5, 4] },
  { id: 'electronic', name: 'Electronic', preampDb: -2, gains: [5, 4.5, 2, 0, -2, 1, 2.5, 3.5, 4.5, 5] },
  { id: 'jazz', name: 'Jazz', preampDb: -1, gains: [3.5, 2.5, 1.5, 1, -1, -1, 0, 1.5, 2.5, 3.5] },
];

export const ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'violet',
    name: 'Violet',
    darkPrimary: '#A78BFA',
    darkSecondary: '#8B5CF6',
    darkSoft: '#C4B5FD',
    lightPrimary: '#7C3AED',
    lightSecondary: '#6D28D9',
  },
  {
    id: 'indigo',
    name: 'Indigo',
    darkPrimary: '#818CF8',
    darkSecondary: '#6366F1',
    darkSoft: '#A5B4FC',
    lightPrimary: '#4F46E5',
    lightSecondary: '#4338CA',
  },
  {
    id: 'sky',
    name: 'Sky',
    darkPrimary: '#38BDF8',
    darkSecondary: '#0EA5E9',
    darkSoft: '#7DD3FC',
    lightPrimary: '#0284C7',
    lightSecondary: '#0369A1',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    darkPrimary: '#34D399',
    darkSecondary: '#10B981',
    darkSoft: '#6EE7B7',
    lightPrimary: '#059669',
    lightSecondary: '#047857',
  },
  {
    id: 'rose',
    name: 'Rose',
    darkPrimary: '#FB7185',
    darkSecondary: '#F43F5E',
    darkSoft: '#FDA4AF',
    lightPrimary: '#E11D48',
    lightSecondary: '#BE123C',
  },
  {
    id: 'amber',
    name: 'Amber',
    darkPrimary: '#FBBF24',
    darkSecondary: '#F59E0B',
    darkSoft: '#FCD34D',
    lightPrimary: '#D97706',
    lightSecondary: '#B45309',
  },
];

export const POPULAR_SEARCHES = [
  'Khruangbin',
  'Nujabes',
  'Daft Punk',
  'Bonobo',
  'Radiohead',
  'Tame Impala',
  'Ryuichi Sakamoto',
  'Tycho',
  'Massive Attack',
  'Portishead',
];

export const KEYBOARD_SHORTCUTS = [
  { key: 'Space', action: 'Play / Pause' },
  { key: 'Arrow Right', action: 'Seek forward 10 seconds' },
  { key: 'Arrow Left', action: 'Seek backward 10 seconds' },
  { key: 'Arrow Up', action: 'Increase volume' },
  { key: 'Arrow Down', action: 'Decrease volume' },
  { key: 'N', action: 'Next track' },
  { key: 'P', action: 'Previous track' },
  { key: 'S', action: 'Toggle shuffle' },
  { key: 'R', action: 'Cycle repeat mode' },
  { key: 'Ctrl / Cmd + K', action: 'Open quick search' },
  { key: 'Escape', action: 'Close dialog or expanded player' },
];
