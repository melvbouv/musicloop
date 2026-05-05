import type { MusicPost } from './types';

const GENRES = ['Hip-Hop', 'Jazz', 'Lo-Fi', 'R&B', 'Indie', 'Electronic', 'Pop', 'Classical'];
const KEYS = ['C maj', 'D min', 'E maj', 'F# min', 'G maj', 'A min', 'Bb maj', 'C# min'];
const INSTRUMENT_SETS = [
  ['Guitar', 'Drums', 'Bass'],
  ['Piano', 'Vocals'],
  ['Synth', 'Drums', 'Bass', 'Pad'],
  ['Violin', 'Cello', 'Piano'],
  ['Guitar', 'Vocals', 'Harmonica'],
  ['Drums', 'Bass', 'Trumpet', 'Keys'],
];

const USERNAMES = [
  'beatmaker_jay', 'loopqueen', 'midi_maestro', 'chordcrafter',
  'groove_scientist', 'synth_witch', 'bassline_bob', 'keys_kira',
];

// Solid-color placeholder videos via a data URL canvas approach — use color backgrounds
const BG_COLORS = [
  '#1a1a2e', '#16213e', '#0f3460', '#533483',
  '#2d132c', '#1b262c', '#0a3d62', '#1e3799',
];

export function generateMockPosts(count: number, offset = 0): MusicPost[] {
  return Array.from({ length: count }, (_, i) => {
    const idx = (offset + i) % USERNAMES.length;
    const colorIdx = (offset + i) % BG_COLORS.length;
    return {
      id: `post-${offset + i}`,
      username: USERNAMES[idx],
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${USERNAMES[idx]}`,
      caption: [
        'New loop just dropped 🔥',
        'Midnight session vibes ✨',
        'Collab with me on this one 🎵',
        'Raw session, unfiltered 🎸',
        'Working on something big 🎹',
        'Quick loop before bed 🌙',
      ][i % 6],
      // Use a looping video from a CDN that has music content feel
      // These are royalty-free short clips
      videoUrl: `https://www.w3schools.com/html/mov_bbb.mp4`,
      thumbnailUrl: `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='700' style='background:${encodeURIComponent(BG_COLORS[colorIdx])}'/>`,
      likes: Math.floor(Math.random() * 50000) + 100,
      comments: Math.floor(Math.random() * 5000) + 10,
      shares: Math.floor(Math.random() * 2000) + 5,
      metadata: {
        bpm: [70, 80, 90, 95, 100, 105, 110, 120, 128, 140][Math.floor(Math.random() * 10)],
        key: KEYS[(offset + i) % KEYS.length],
        genre: GENRES[(offset + i) % GENRES.length],
        instruments: INSTRUMENT_SETS[(offset + i) % INSTRUMENT_SETS.length],
      },
    };
  });
}
