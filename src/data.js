// Cadenza — the five duelists, their bars, and the night's tempos.
// Each bar is one 4/4 bar of sixteen sixteenths. Strikes sit on steps:
//   0,4,8,12 are the beats, 2,6,10,14 the off-beats, odd steps the syncopation.

const slash = (s, d) => ({ s, k: 'slash', d });
const heavy = (s, d) => ({ s, k: 'heavy', d });
const crimson = (s, d) => ({ s, k: 'crimson', d });
const feint = (s, d) => ({ s, k: 'feint', d });

export const STAGES = [
  {
    id: 'bell',
    name: 'The Bell Keeper',
    epithet: 'First of the Twelve',
    line: 'The bell forgives a late answer. I do not.',
    bpm: 84, root: 55, intensity: 1, motif: [0, 2, 4, 2],
    hp: 4200, rim: 0x6f7dff, mask: 0xf3ece0,
    bars: [
      [slash(4, 'r'), slash(12, 'l')],
      [slash(4, 'r'), slash(8, 'l'), slash(12, 'r')],
      [slash(2, 'l'), slash(4, 'r'), slash(10, 'l'), slash(12, 'r')],
      [heavy(0, 'o'), slash(8, 'r'), slash(12, 'l')],
    ],
    bars2: [
      [slash(0, 'r'), slash(4, 'l'), slash(8, 'r'), slash(12, 'l')],
      [slash(3, 'r'), slash(6, 'l'), heavy(10, 'o'), slash(14, 'r')],
      [slash(0, 'l'), slash(4, 'r'), slash(7, 'l'), slash(12, 'r')],
      [heavy(2, 'o'), slash(8, 'r'), slash(10, 'l'), slash(14, 'r')],
    ],
  },
  {
    id: 'lanterns',
    name: 'Twin Lanterns',
    epithet: 'Two shadows, one wick',
    line: 'We strike in pairs. One of us is always a lie.',
    bpm: 96, root: 49, intensity: 2, motif: [0, 3, 4, 1],
    hp: 5200, rim: 0xff9a5c, mask: 0xefe2cc,
    bars: [
      [slash(0, 'r'), slash(3, 'l'), slash(8, 'r'), slash(11, 'l')],
      [slash(4, 'r'), slash(7, 'l'), heavy(12, 'o')],
      [slash(0, 'l'), slash(4, 'r'), slash(6, 'l'), slash(12, 'r'), slash(15, 'l')],
      [slash(2, 'r'), slash(5, 'l'), heavy(8, 'o'), slash(14, 'r')],
    ],
    bars2: [
      [slash(0, 'r'), slash(3, 'l'), crimson(6, 'o'), slash(10, 'r'), slash(13, 'l')],
      [slash(2, 'l'), slash(5, 'r'), slash(8, 'l'), heavy(11, 'o'), slash(14, 'r')],
      [heavy(0, 'o'), slash(4, 'r'), slash(7, 'l'), crimson(12, 'r')],
      [slash(1, 'r'), slash(4, 'l'), slash(8, 'r'), slash(10, 'l'), heavy(14, 'o')],
    ],
  },
  {
    id: 'choir',
    name: 'The Hollow Choir',
    epithet: 'They sing what you cannot answer',
    line: 'Off the beat, off the path. Follow the countermelody, or fall.',
    bpm: 108, root: 58, intensity: 3, motif: [4, 3, 2, 0],
    hp: 6200, rim: 0x8fd0ff, mask: 0xe8eef7,
    bars: [
      [slash(1, 'l'), slash(5, 'r'), slash(9, 'l'), slash(13, 'r')],
      [slash(2, 'r'), slash(6, 'l'), crimson(10, 'o'), slash(14, 'r')],
      [heavy(0, 'o'), slash(4, 'l'), slash(7, 'r'), slash(11, 'l')],
      [slash(3, 'r'), slash(7, 'l'), slash(11, 'r'), heavy(15, 'o')],
    ],
    bars2: [
      [slash(0, 'r'), slash(3, 'l'), crimson(7, 'o'), slash(11, 'r'), slash(15, 'l')],
      [slash(2, 'l'), slash(5, 'r'), slash(9, 'l'), slash(13, 'r')],
      [heavy(0, 'o'), slash(4, 'r'), slash(8, 'l'), slash(10, 'r'), crimson(14, 'l')],
      [slash(1, 'r'), slash(4, 'l'), slash(6, 'r'), slash(10, 'l'), heavy(12, 'o'), slash(15, 'r')],
    ],
  },
  {
    id: 'regent',
    name: 'The Masked Regent',
    epithet: 'Lord of the false beginning',
    line: 'I will flinch, and you will answer nothing. That is how I win.',
    bpm: 120, root: 52, intensity: 4, motif: [0, 4, 3, 4],
    hp: 7400, rim: 0xff7a3c, mask: 0xf6ead2,
    bars: [
      [slash(0, 'r'), feint(4, 'l'), slash(6, 'l'), slash(10, 'r'), heavy(14, 'o')],
      [slash(2, 'l'), slash(6, 'r'), crimson(9, 'o'), slash(13, 'l')],
      [heavy(0, 'o'), slash(4, 'r'), slash(6, 'l'), feint(11, 'r'), slash(13, 'r')],
      [slash(1, 'r'), crimson(4, 'o'), slash(8, 'l'), slash(10, 'r'), heavy(14, 'o')],
    ],
    bars2: [
      [slash(0, 'r'), slash(2, 'l'), crimson(5, 'o'), slash(9, 'r'), feint(12, 'l'), slash(14, 'l')],
      [slash(1, 'r'), slash(4, 'l'), heavy(7, 'o'), slash(11, 'r'), slash(13, 'l')],
      [crimson(0, 'o'), slash(4, 'r'), slash(6, 'l'), slash(10, 'r'), slash(12, 'l'), heavy(15, 'o')],
      [slash(2, 'r'), slash(4, 'l'), crimson(8, 'r'), slash(12, 'l'), slash(14, 'r')],
    ],
  },
  {
    id: 'moon',
    name: "Moon's Own",
    epithet: 'The last duelist of the pavilion',
    line: 'When the moon is your second, every beat is a verdict.',
    bpm: 132, root: 44, intensity: 5, motif: [0, 3, 4, 3],
    hp: 9000, rim: 0xbfd4ff, mask: 0xffffff,
    bars: [
      [slash(0, 'r'), slash(2, 'l'), crimson(4, 'o'), slash(8, 'r'), slash(10, 'l'), heavy(12, 'o')],
      [slash(1, 'r'), slash(4, 'l'), slash(6, 'r'), crimson(9, 'l'), slash(12, 'r'), slash(14, 'l')],
      [heavy(0, 'o'), slash(4, 'r'), feint(6, 'l'), slash(8, 'l'), slash(11, 'r'), crimson(14, 'o')],
      [slash(2, 'r'), slash(4, 'l'), slash(7, 'r'), slash(10, 'l'), slash(12, 'r'), heavy(15, 'o')],
    ],
    bars2: [
      [slash(0, 'r'), slash(2, 'l'), slash(4, 'r'), crimson(7, 'o'), slash(10, 'l'), slash(12, 'r'), heavy(14, 'o')],
      [slash(1, 'l'), slash(3, 'r'), slash(6, 'l'), slash(9, 'r'), crimson(11, 'o'), slash(14, 'l')],
      [crimson(0, 'o'), slash(4, 'l'), slash(6, 'r'), slash(8, 'l'), slash(11, 'r'), slash(13, 'l'), heavy(15, 'o')],
      [slash(2, 'r'), slash(4, 'l'), slash(6, 'r'), slash(8, 'l'), crimson(10, 'r'), slash(13, 'l'), slash(15, 'r')],
    ],
  },
];

const DIR = { l: 'left', r: 'right', o: 'over' };
export const LEAD = { slash: 4, heavy: 6, crimson: 5, feint: 4 };

export function expand(bars) {
  // returns a flat strike list for a four-bar pattern, with bar index and step
  const out = [];
  bars.forEach((bar, bi) => {
    bar.forEach((st, i) => out.push({
      id: `${bi}:${i}:${st.s}`,
      bar: bi, s: st.s, kind: st.k, dir: DIR[st.d] || 'right',
      lead: LEAD[st.k] || 4,
    }));
  });
  return out;
}

export function stageInfo(index) {
  const def = STAGES[Math.min(index, STAGES.length - 1)];
  return def;
}

export function encoreStage(wave) {
  // Endless: a mix of everyone's bars, faster each round.
  const pool = STAGES.flatMap((s) => s.bars.concat(s.bars2));
  const pick = [];
  for (let i = 0; i < 4; i++) {
    const bar = pool[Math.floor(Math.random() * pool.length)];
    pick.push(bar.map((o) => ({ ...o })));
  }
  const bpm = Math.min(168, 132 + wave * 3);
  const root = 44 + (wave % 3) * 3;
  return {
    id: 'encore',
    name: wave === 0 ? 'The Encore' : `The Encore · ${wave + 1}`,
    epithet: 'No one is keeping score but the night',
    line: 'They come back. They always come back.',
    bpm, root, intensity: Math.min(5, 4 + (wave > 3 ? 1 : 0)), motif: [0, 4, 3, 2],
    hp: 7000 + wave * 1400, rim: 0xffb066, mask: 0xf7f0e2,
    bars: pick,
    bars2: pick,
    endless: true,
  };
}
