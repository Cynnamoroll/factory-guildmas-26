import type { CarolId, RadioChannel } from "./stations-data";

type VoiceStyle = "musicbox" | "waltz" | "lounge" | "chime" | "finale";

interface CarolEvent {
  /** Melody note name (e.g. "C5", "F#4", "Bb4") or null for rest */
  note: string | null;
  /** Duration in score beats */
  dur: number;
  /** Optional accompaniment chord notes triggered at this event */
  chord?: readonly string[];
  /** Optional chord sustain in score beats (defaults to dur) */
  chordDur?: number;
  /** Optional bass note triggered at this event */
  bass?: string;
}

interface CarolScore {
  bpm: number;
  voice: VoiceStyle;
  events: readonly CarolEvent[];
}

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  "C#": 1,
  Db: 1,
  D: 2,
  "D#": 3,
  Eb: 3,
  E: 4,
  F: 5,
  "F#": 6,
  Gb: 6,
  G: 7,
  "G#": 8,
  Ab: 8,
  A: 9,
  "A#": 10,
  Bb: 10,
  B: 11,
};

function noteToFreq(name: string): number {
  const match = /^([A-G][#b]?)(-?\d)$/.exec(name);
  if (!match) return 440;
  const semitone = NOTE_SEMITONES[match[1]] ?? 0;
  const octave = Number(match[2]);
  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// =============================================================================
// 100% PUBLIC-DOMAIN TRADITIONAL CHRISTMAS CAROL SCORES
// Pure Web Audio API synthesis — zero external audio fetches, zero copyright risk.
// =============================================================================

const CAROLS: Record<CarolId, CarolScore> = {
  // 88.5 MHz — Silent Night (Franz Xaver Gruber, 1818 — Public Domain)
  // Key of F major, 6/8 lullaby (1 beat = 1 eighth note, 6 beats per bar)
  "silent-night": {
    bpm: 132,
    voice: "musicbox",
    events: [
      // Bar 1: Silent night
      { note: "C5", dur: 1.5, bass: "F3", chord: ["A3", "C4", "F4"], chordDur: 6 },
      { note: "D5", dur: 0.5 },
      { note: "C5", dur: 1 },
      { note: "A4", dur: 3 },
      // Bar 2: Holy night
      { note: "C5", dur: 1.5, bass: "F3", chord: ["A3", "C4", "F4"], chordDur: 6 },
      { note: "D5", dur: 0.5 },
      { note: "C5", dur: 1 },
      { note: "A4", dur: 3 },
      // Bar 3: All is calm
      { note: "G5", dur: 2, bass: "C3", chord: ["G3", "Bb3", "E4"], chordDur: 6 },
      { note: "G5", dur: 1 },
      { note: "E5", dur: 3 },
      // Bar 4: All is bright
      { note: "F5", dur: 2, bass: "F3", chord: ["A3", "C4", "F4"], chordDur: 6 },
      { note: "F5", dur: 1 },
      { note: "C5", dur: 3 },
      // Bar 5: Round yon Virgin
      { note: "D5", dur: 2, bass: "Bb2", chord: ["F3", "Bb3", "D4"], chordDur: 6 },
      { note: "D5", dur: 1 },
      { note: "F5", dur: 1.5 },
      { note: "E5", dur: 0.5 },
      { note: "D5", dur: 1 },
      // Bar 6: Mother and Child
      { note: "C5", dur: 1.5, bass: "F3", chord: ["A3", "C4", "F4"], chordDur: 6 },
      { note: "D5", dur: 0.5 },
      { note: "C5", dur: 1 },
      { note: "A4", dur: 3 },
      // Bar 7: Holy Infant so
      { note: "D5", dur: 2, bass: "Bb2", chord: ["F3", "Bb3", "D4"], chordDur: 6 },
      { note: "D5", dur: 1 },
      { note: "F5", dur: 1.5 },
      { note: "E5", dur: 0.5 },
      { note: "D5", dur: 1 },
      // Bar 8: Tender and mild
      { note: "C5", dur: 1.5, bass: "F3", chord: ["A3", "C4", "F4"], chordDur: 6 },
      { note: "D5", dur: 0.5 },
      { note: "C5", dur: 1 },
      { note: "A4", dur: 3 },
      // Bar 9: Sleep in heavenly
      { note: "G5", dur: 2, bass: "C3", chord: ["G3", "Bb3", "E4"], chordDur: 6 },
      { note: "G5", dur: 1 },
      { note: "Bb5", dur: 1.5 },
      { note: "G5", dur: 0.5 },
      { note: "E5", dur: 1 },
      // Bar 10: Peace
      { note: "F5", dur: 3, bass: "F3", chord: ["A3", "C4", "F4"], chordDur: 6 },
      { note: "A5", dur: 3 },
      // Bar 11: Sleep in heavenly
      { note: "F5", dur: 1.5, bass: "F3", chord: ["A3", "C4"], chordDur: 3 },
      { note: "C5", dur: 0.5 },
      { note: "A4", dur: 1 },
      { note: "C5", dur: 1.5, bass: "C3", chord: ["G3", "Bb3", "E4"], chordDur: 3 },
      { note: "Bb4", dur: 0.5 },
      { note: "G4", dur: 1 },
      // Bar 12: Peace
      { note: "F4", dur: 6, bass: "F3", chord: ["A3", "C4", "F4"], chordDur: 6 },
    ],
  },

  // 93.1 MHz — O Christmas Tree / O Tannenbaum (Traditional, 1824 — Public Domain)
  // Key of G major, 3/4 warm waltz
  "o-christmas-tree": {
    bpm: 98,
    voice: "waltz",
    events: [
      // Pickup
      { note: "D4", dur: 1 },
      // Phrase A1: O Christmas tree, O Christmas tree, how lovely are thy branches
      { note: "G4", dur: 0.75, bass: "G2", chord: ["B3", "D4"], chordDur: 3 },
      { note: "G4", dur: 0.25 },
      { note: "G4", dur: 1 },
      { note: "A4", dur: 1, chord: ["C4", "D4"], chordDur: 1 },
      { note: "B4", dur: 0.75, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3 },
      { note: "B4", dur: 0.25 },
      { note: "B4", dur: 1.5 },
      { note: "B4", dur: 0.5 },
      { note: "A4", dur: 0.5, bass: "C3", chord: ["E3", "G3", "C4"], chordDur: 2 },
      { note: "B4", dur: 0.5 },
      { note: "C5", dur: 1 },
      { note: "F#4", dur: 1, bass: "D3", chord: ["A3", "C4"], chordDur: 1.5 },
      { note: "A4", dur: 1 },
      { note: "G4", dur: 1, bass: "G2", chord: ["B3", "D4"], chordDur: 2 },
      { note: "D4", dur: 1 },
      // Phrase A2
      { note: "G4", dur: 0.75, bass: "G2", chord: ["B3", "D4"], chordDur: 3 },
      { note: "G4", dur: 0.25 },
      { note: "G4", dur: 1 },
      { note: "A4", dur: 1, chord: ["C4", "D4"], chordDur: 1 },
      { note: "B4", dur: 0.75, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3 },
      { note: "B4", dur: 0.25 },
      { note: "B4", dur: 1.5 },
      { note: "B4", dur: 0.5 },
      { note: "A4", dur: 0.5, bass: "C3", chord: ["E3", "G3", "C4"], chordDur: 2 },
      { note: "B4", dur: 0.5 },
      { note: "C5", dur: 1 },
      { note: "F#4", dur: 1, bass: "D3", chord: ["A3", "C4"], chordDur: 1.5 },
      { note: "A4", dur: 1 },
      { note: "G4", dur: 1, bass: "G2", chord: ["B3", "D4"], chordDur: 1.5 },
      // Pickup into B: Not only green when summer's here, but also when 'tis cold and drear
      { note: "D5", dur: 0.5 },
      { note: "D5", dur: 0.5 },
      { note: "B4", dur: 0.5, bass: "E3", chord: ["G3", "B3", "E4"], chordDur: 3 },
      { note: "E5", dur: 1.5 },
      { note: "D5", dur: 0.5 },
      { note: "D5", dur: 0.5 },
      { note: "C5", dur: 0.5, bass: "A2", chord: ["E3", "A3", "C4"], chordDur: 3 },
      { note: "C5", dur: 1.5 },
      { note: "C5", dur: 0.5 },
      { note: "C5", dur: 0.5 },
      { note: "A4", dur: 0.5, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 3 },
      { note: "D5", dur: 1.5 },
      { note: "C5", dur: 0.5 },
      { note: "C5", dur: 0.5 },
      { note: "B4", dur: 0.5, bass: "G2", chord: ["B3", "D4"], chordDur: 2.5 },
      { note: "B4", dur: 1.5 },
      { note: "D4", dur: 1 },
      // Phrase A3 finale
      { note: "G4", dur: 0.75, bass: "G2", chord: ["B3", "D4"], chordDur: 3 },
      { note: "G4", dur: 0.25 },
      { note: "G4", dur: 1 },
      { note: "A4", dur: 1, chord: ["C4", "D4"], chordDur: 1 },
      { note: "B4", dur: 0.75, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3 },
      { note: "B4", dur: 0.25 },
      { note: "B4", dur: 1.5 },
      { note: "B4", dur: 0.5 },
      { note: "A4", dur: 0.5, bass: "C3", chord: ["E3", "G3", "C4"], chordDur: 2 },
      { note: "B4", dur: 0.5 },
      { note: "C5", dur: 1 },
      { note: "F#4", dur: 1, bass: "D3", chord: ["A3", "C4"], chordDur: 1.5 },
      { note: "A4", dur: 1 },
      { note: "G4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2 },
    ],
  },

  // 98.7 MHz (Default) — Jingle Bells (James Lord Pierpont, 1857 — Public Domain)
  // Key of G major, 4/4 cozy vintage celesta & lounge bass (Chorus + Verse)
  "jingle-bells": {
    bpm: 124,
    voice: "lounge",
    events: [
      // Chorus part 1
      { note: "B4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "B4", dur: 2, bass: "D3", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "B4", dur: 2, bass: "D3", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2 },
      { note: "D5", dur: 1 },
      { note: "G4", dur: 1.5, bass: "B2", chord: ["D4", "G4"], chordDur: 2 },
      { note: "A4", dur: 0.5 },
      { note: "B4", dur: 4, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3.5 },
      // Oh what fun it is to ride in a one-horse open sleigh
      { note: "C5", dur: 1, bass: "C3", chord: ["E3", "G3", "C4"], chordDur: 2 },
      { note: "C5", dur: 1 },
      { note: "C5", dur: 1.5, bass: "G2", chord: ["E3", "G3", "C4"], chordDur: 2 },
      { note: "C5", dur: 0.5 },
      { note: "C5", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "B4", dur: 1, bass: "D3", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 0.5 },
      { note: "B4", dur: 0.5 },
      { note: "B4", dur: 1, bass: "A2", chord: ["E3", "G3", "C#4"], chordDur: 2 },
      { note: "A4", dur: 1 },
      { note: "A4", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "A4", dur: 2, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "D5", dur: 2, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      // Chorus part 2
      { note: "B4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "B4", dur: 2, bass: "D3", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "B4", dur: 2, bass: "D3", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2 },
      { note: "D5", dur: 1 },
      { note: "G4", dur: 1.5, bass: "B2", chord: ["D4", "G4"], chordDur: 2 },
      { note: "A4", dur: 0.5 },
      { note: "B4", dur: 4, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3.5 },
      { note: "C5", dur: 1, bass: "C3", chord: ["E3", "G3", "C4"], chordDur: 2 },
      { note: "C5", dur: 1 },
      { note: "C5", dur: 1.5, bass: "G2", chord: ["E3", "G3", "C4"], chordDur: 2 },
      { note: "C5", dur: 0.5 },
      { note: "C5", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "B4", dur: 1, bass: "D3", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 0.5 },
      { note: "B4", dur: 0.5 },
      { note: "D5", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "D5", dur: 1 },
      { note: "C5", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "A4", dur: 1 },
      { note: "G4", dur: 4, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3.5 },
      // Verse: Dashing through the snow, in a one-horse open sleigh
      { note: "D4", dur: 1, bass: "G2", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "A4", dur: 1, bass: "D3", chord: ["B3", "D4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "D4", dur: 3, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3 },
      { note: "D4", dur: 0.5 },
      { note: "D4", dur: 0.5 },
      { note: "D4", dur: 1, bass: "G2", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "A4", dur: 1, bass: "G2", chord: ["B3", "D4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "E4", dur: 4, bass: "C3", chord: ["E3", "G3", "C4"], chordDur: 3.5 },
      // O'er the fields we go, laughing all the way
      { note: "E4", dur: 1, bass: "A2", chord: ["E3", "A3", "C4"], chordDur: 2 },
      { note: "C5", dur: 1 },
      { note: "B4", dur: 1, bass: "A2", chord: ["E3", "A3", "C4"], chordDur: 2 },
      { note: "A4", dur: 1 },
      { note: "F#4", dur: 4, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 3.5 },
      { note: "D5", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "D5", dur: 1 },
      { note: "C5", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "A4", dur: 1 },
      { note: "B4", dur: 4, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3.5 },
      // Bells on bobtails ring, making spirits bright
      { note: "D4", dur: 1, bass: "G2", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "A4", dur: 1, bass: "D3", chord: ["B3", "D4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "D4", dur: 4, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3.5 },
      { note: "D4", dur: 1, bass: "G2", chord: ["B3", "D4"], chordDur: 2 },
      { note: "B4", dur: 1 },
      { note: "A4", dur: 1, bass: "G2", chord: ["B3", "D4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "E4", dur: 4, bass: "C3", chord: ["E3", "G3", "C4"], chordDur: 3.5 },
      // What fun it is to ride and sing a sleighing song tonight
      { note: "E4", dur: 1, bass: "C3", chord: ["E3", "G3", "C4"], chordDur: 2 },
      { note: "C5", dur: 1 },
      { note: "B4", dur: 1, bass: "A2", chord: ["E3", "A3", "C4"], chordDur: 2 },
      { note: "A4", dur: 1 },
      { note: "D5", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "D5", dur: 1 },
      { note: "D5", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "D5", dur: 1 },
      { note: "E5", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "D5", dur: 1 },
      { note: "C5", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 2 },
      { note: "A4", dur: 1 },
      { note: "G4", dur: 4, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3.5 },
    ],
  },

  // 103.3 MHz — Deck the Halls (Traditional Welsh Nos Galan / 1862 — Public Domain)
  // Key of F major, 4/4 festive chime & warm chord bounce
  "deck-the-halls": {
    bpm: 132,
    voice: "chime",
    events: [
      // A1: Deck the halls with boughs of holly
      { note: "C5", dur: 1.5, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      { note: "Bb4", dur: 0.5 },
      { note: "A4", dur: 1, bass: "C3", chord: ["A3", "C4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "F4", dur: 1, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "A4", dur: 1, bass: "F2", chord: ["A3", "C4"], chordDur: 2 },
      { note: "F4", dur: 1 },
      // Fa-la-la-la-la, la-la, la, la
      { note: "G4", dur: 0.5, bass: "Bb2", chord: ["D3", "F3", "Bb3"], chordDur: 2 },
      { note: "A4", dur: 0.5 },
      { note: "Bb4", dur: 0.5 },
      { note: "G4", dur: 0.5 },
      { note: "A4", dur: 1.5, bass: "F2", chord: ["A3", "C4"], chordDur: 2 },
      { note: "G4", dur: 0.5 },
      { note: "F4", dur: 1, bass: "C3", chord: ["G3", "Bb3", "E4"], chordDur: 2 },
      { note: "E4", dur: 1 },
      { note: "F4", dur: 2, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      // A2: 'Tis the season to be jolly
      { note: "C5", dur: 1.5, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      { note: "Bb4", dur: 0.5 },
      { note: "A4", dur: 1, bass: "C3", chord: ["A3", "C4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "F4", dur: 1, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "A4", dur: 1, bass: "F2", chord: ["A3", "C4"], chordDur: 2 },
      { note: "F4", dur: 1 },
      { note: "G4", dur: 0.5, bass: "Bb2", chord: ["D3", "F3", "Bb3"], chordDur: 2 },
      { note: "A4", dur: 0.5 },
      { note: "Bb4", dur: 0.5 },
      { note: "G4", dur: 0.5 },
      { note: "A4", dur: 1.5, bass: "F2", chord: ["A3", "C4"], chordDur: 2 },
      { note: "G4", dur: 0.5 },
      { note: "F4", dur: 1, bass: "C3", chord: ["G3", "Bb3", "E4"], chordDur: 2 },
      { note: "E4", dur: 1 },
      { note: "F4", dur: 2, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      // B: Don we now our gay apparel, fa-la-la, la-la-la, la-la-la
      { note: "G4", dur: 1.5, bass: "C3", chord: ["G3", "Bb3", "E4"], chordDur: 2 },
      { note: "A4", dur: 0.5 },
      { note: "Bb4", dur: 1, bass: "C3", chord: ["G3", "Bb3", "E4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "A4", dur: 1.5, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      { note: "Bb4", dur: 0.5 },
      { note: "C5", dur: 1, bass: "C3", chord: ["G3", "C4", "E4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "A4", dur: 0.5, bass: "D3", chord: ["A3", "D4"], chordDur: 2 },
      { note: "B4", dur: 0.5 },
      { note: "C5", dur: 1 },
      { note: "D5", dur: 0.5, bass: "G2", chord: ["B3", "D4", "F4"], chordDur: 2 },
      { note: "E5", dur: 0.5 },
      { note: "F5", dur: 1 },
      { note: "E5", dur: 1, bass: "C3", chord: ["G3", "C4", "E4"], chordDur: 2 },
      { note: "D5", dur: 1, bass: "G2", chord: ["B3", "D4"], chordDur: 1 },
      { note: "C5", dur: 2, bass: "C3", chord: ["G3", "C4", "E4"], chordDur: 2 },
      // A3: Troll the ancient Yuletide carol
      { note: "C5", dur: 1.5, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      { note: "Bb4", dur: 0.5 },
      { note: "A4", dur: 1, bass: "C3", chord: ["A3", "C4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "F4", dur: 1, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "A4", dur: 1, bass: "F2", chord: ["A3", "C4"], chordDur: 2 },
      { note: "F4", dur: 1 },
      { note: "D5", dur: 0.5, bass: "Bb2", chord: ["F3", "Bb3", "D4"], chordDur: 2 },
      { note: "D5", dur: 0.5 },
      { note: "D5", dur: 0.5 },
      { note: "D5", dur: 0.5 },
      { note: "C5", dur: 1.5, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
      { note: "Bb4", dur: 0.5 },
      { note: "A4", dur: 1, bass: "C3", chord: ["G3", "Bb3", "E4"], chordDur: 2 },
      { note: "G4", dur: 1 },
      { note: "F4", dur: 2, bass: "F2", chord: ["A3", "C4", "F4"], chordDur: 2 },
    ],
  },

  // 107.9 MHz — We Wish You a Merry Christmas (Traditional — Public Domain)
  // Key of G major, 3/4 cheerful music-box & cozy pad finale
  "we-wish-you": {
    bpm: 136,
    voice: "finale",
    events: [
      // Pickup: We
      { note: "D4", dur: 1 },
      // Bar 1-2: wish you a Merry Christmas, we
      { note: "G4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3 },
      { note: "G4", dur: 0.5 },
      { note: "A4", dur: 0.5 },
      { note: "G4", dur: 0.5 },
      { note: "F#4", dur: 0.5 },
      { note: "E4", dur: 1, bass: "C3", chord: ["E3", "G3", "C4"], chordDur: 3 },
      { note: "E4", dur: 1 },
      { note: "E4", dur: 1 },
      // Bar 3-4: wish you a Merry Christmas, we
      { note: "A4", dur: 1, bass: "A2", chord: ["E3", "A3", "C#4"], chordDur: 3 },
      { note: "A4", dur: 0.5 },
      { note: "B4", dur: 0.5 },
      { note: "A4", dur: 0.5 },
      { note: "G4", dur: 0.5 },
      { note: "F#4", dur: 1, bass: "D3", chord: ["F#3", "A3", "D4"], chordDur: 3 },
      { note: "D4", dur: 1 },
      { note: "D4", dur: 1 },
      // Bar 5-6: wish you a Merry Christmas and a
      { note: "B4", dur: 1, bass: "B2", chord: ["F#3", "B3", "D#4"], chordDur: 3 },
      { note: "B4", dur: 0.5 },
      { note: "C5", dur: 0.5 },
      { note: "B4", dur: 0.5 },
      { note: "A4", dur: 0.5 },
      { note: "G4", dur: 1, bass: "E3", chord: ["G3", "B3", "E4"], chordDur: 2 },
      { note: "E4", dur: 1 },
      { note: "D4", dur: 0.5, bass: "C3", chord: ["E3", "G3"], chordDur: 1 },
      { note: "D4", dur: 0.5 },
      // Bar 7-8: Happy New Year! Good
      { note: "E4", dur: 1, bass: "A2", chord: ["E3", "A3", "C4"], chordDur: 1.5 },
      { note: "A4", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 1.5 },
      { note: "F#4", dur: 1 },
      { note: "G4", dur: 2, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2.5 },
      { note: "D4", dur: 1 },
      // Bar 9-12: Good tidings we bring to you and your kin;
      { note: "G4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3 },
      { note: "G4", dur: 1 },
      { note: "G4", dur: 1 },
      { note: "F#4", dur: 2, bass: "D3", chord: ["F#3", "A3", "D4"], chordDur: 3 },
      { note: "F#4", dur: 1 },
      { note: "G4", dur: 1, bass: "E3", chord: ["G3", "B3", "E4"], chordDur: 3 },
      { note: "F#4", dur: 1 },
      { note: "E4", dur: 1 },
      { note: "D4", dur: 2, bass: "D3", chord: ["F#3", "A3", "D4"], chordDur: 3 },
      { note: "A4", dur: 1 },
      // Bar 13-16: Good tidings for Christmas and a Happy New Year!
      { note: "B4", dur: 1, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 3 },
      { note: "A4", dur: 1 },
      { note: "G4", dur: 1 },
      { note: "D5", dur: 1, bass: "D3", chord: ["F#3", "A3", "D4"], chordDur: 2 },
      { note: "D4", dur: 1 },
      { note: "D4", dur: 0.5, bass: "C3", chord: ["E3", "G3"], chordDur: 1 },
      { note: "D4", dur: 0.5 },
      { note: "E4", dur: 1, bass: "A2", chord: ["E3", "A3", "C4"], chordDur: 1.5 },
      { note: "A4", dur: 1, bass: "D3", chord: ["F#3", "A3", "C4"], chordDur: 1.5 },
      { note: "F#4", dur: 1 },
      { note: "G4", dur: 2, bass: "G2", chord: ["B3", "D4", "G4"], chordDur: 2.5 },
    ],
  },
};

function makeWarmTubeCurve(amount = 2.4): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const norm = Math.tanh(amount);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * amount) / norm;
  }
  return curve;
}

/**
 * Muted-by-default Web Audio API vintage tube-radio synthesizer for Stop R.
 * Plays 5 continuous 100% public-domain Christmas carols (one per station)
 * through a warm tube-radio tone bus with gentle analog hiss & heater hum.
 *
 * AudioContext is NEVER created unless the user explicitly clicks "Audio: On".
 */
export class RadioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseGain: GainNode | null = null;
  private humGain: GainNode | null = null;

  private active = false;
  private currentCarolId: CarolId | null = null;
  private schedulerId: number | null = null;
  private stepIndex = 0;
  private nextNoteTime = 0;

  private readonly lookaheadMs = 50;
  private readonly scheduleAheadSec = 0.18;

  public setEnabled(enabled: boolean, channel: RadioChannel): boolean {
    if (!enabled) {
      this.active = false;
      this.stopScheduler();
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.05);
      }
      if (this.ctx && this.musicBus) {
        const now = this.ctx.currentTime;
        this.musicBus.gain.cancelScheduledValues(now);
        this.musicBus.gain.setTargetAtTime(0.0001, now, 0.04);
      }
      return false;
    }

    if (typeof window === "undefined") return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.buildGraph(this.ctx);
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }

    this.active = true;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.36, now, 0.08);
    }

    this.tuneTo(channel, false);
    return true;
  }

  private buildGraph(ctx: AudioContext) {
    // Master safety compressor -> masterGain -> speakers
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3.2;
    compressor.attack.value = 0.01;
    compressor.release.value = 0.18;

    const master = ctx.createGain();
    master.gain.value = 0.0001;
    compressor.connect(master);
    master.connect(ctx.destination);
    this.masterGain = master;

    // =========================================================================
    // WARM VINTAGE TUBE-RADIO TONE BUS
    // Highpass (~140 Hz) -> Presence warmth -> Soft tube saturation -> Lowpass (~3400 Hz)
    // + Subtle cozy carriage parlor delay shimmer
    // =========================================================================
    const musicBus = ctx.createGain();
    musicBus.gain.value = 0.0001;

    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 140;
    highpass.Q.value = 0.7;

    const presence = ctx.createBiquadFilter();
    presence.type = "peaking";
    presence.frequency.value = 1150;
    presence.Q.value = 0.85;
    presence.gain.value = 2.2;

    const tubeSat = ctx.createWaveShaper();
    tubeSat.curve = makeWarmTubeCurve(1.8);
    tubeSat.oversample = "2x";

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 3400;
    lowpass.Q.value = 0.75;

    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.86;

    // Gentle warm room delay for parlor-car atmosphere
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.21;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = "lowpass";
    delayFilter.frequency.value = 2100;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.22;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.2;

    musicBus.connect(highpass);
    highpass.connect(presence);
    presence.connect(tubeSat);
    tubeSat.connect(lowpass);

    lowpass.connect(dryGain);
    dryGain.connect(compressor);

    lowpass.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(wetGain);
    wetGain.connect(compressor);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delay);

    this.musicBus = musicBus;

    // =========================================================================
    // SUBTLE ANALOG SHORTWAVE HISS + GENTLE TUBE HEATER HUM
    // Kept low so the public-domain Christmas music shines clearly and warmly.
    // =========================================================================
    const bufferLen = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.02) * 0.36;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 1550;
    bandpass.Q.value = 0.9;

    const nGain = ctx.createGain();
    nGain.gain.value = 0.012;

    noiseSrc.connect(bandpass);
    bandpass.connect(nGain);
    nGain.connect(compressor);
    noiseSrc.start();
    this.noiseGain = nGain;

    const humOsc = ctx.createOscillator();
    humOsc.type = "sine";
    humOsc.frequency.value = 110;
    const hGain = ctx.createGain();
    hGain.gain.value = 0.006;
    humOsc.connect(hGain);
    hGain.connect(compressor);
    humOsc.start();
    this.humGain = hGain;
  }

  public tuneTo(channel: RadioChannel, withSweep = true) {
    if (!this.active || !this.ctx || !this.masterGain || !this.musicBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // Subtle analog static bed inversely proportional to station clarity
    if (this.noiseGain) {
      const baseNoise = 0.008 + (1 - channel.clarity) * 0.028;
      this.noiseGain.gain.cancelScheduledValues(now);
      if (withSweep) {
        this.noiseGain.gain.setValueAtTime(0.085, now);
        this.noiseGain.gain.exponentialRampToValueAtTime(baseNoise, now + 0.24);
      } else {
        this.noiseGain.gain.setTargetAtTime(baseNoise, now, 0.08);
      }
    }

    if (this.humGain) {
      this.humGain.gain.setTargetAtTime(0.005 + channel.strength * 0.0008, now, 0.1);
    }

    // Brief crossfade duck on the music bus when switching stations
    this.musicBus.gain.cancelScheduledValues(now);
    if (withSweep) {
      this.musicBus.gain.setTargetAtTime(0.0001, now, 0.025);
      this.musicBus.gain.setTargetAtTime(0.95, now + 0.16, 0.07);
    } else {
      this.musicBus.gain.setTargetAtTime(0.95, now, 0.08);
    }

    this.startCarol(channel.carolId, now + (withSweep ? 0.22 : 0.08));
  }

  private startCarol(carolId: CarolId, startTime: number) {
    this.stopScheduler();
    this.currentCarolId = carolId;
    this.stepIndex = 0;
    this.nextNoteTime = startTime;

    if (typeof window === "undefined") return;
    this.scheduleAhead();
    this.schedulerId = window.setInterval(() => {
      this.scheduleAhead();
    }, this.lookaheadMs);
  }

  private stopScheduler() {
    if (this.schedulerId !== null && typeof window !== "undefined") {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private scheduleAhead() {
    if (!this.active || !this.ctx || !this.musicBus || !this.currentCarolId) return;
    const score = CAROLS[this.currentCarolId];
    if (!score || score.events.length === 0) return;

    const secPerBeat = 60 / score.bpm;

    // Catch up gracefully if tab was backgrounded
    if (this.nextNoteTime < this.ctx.currentTime - 0.1) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadSec) {
      const ev = score.events[this.stepIndex];
      const durSec = ev.dur * secPerBeat;

      if (ev.note) {
        this.triggerMelodyVoice(ev.note, this.nextNoteTime, durSec, score.voice);
      }
      if (ev.bass) {
        const bassDur = (ev.chordDur ?? ev.dur) * secPerBeat;
        this.triggerBassVoice(ev.bass, this.nextNoteTime, bassDur, score.voice);
      }
      if (ev.chord && ev.chord.length > 0) {
        const chordDur = (ev.chordDur ?? ev.dur) * secPerBeat;
        this.triggerChordPad(ev.chord, this.nextNoteTime, chordDur, score.voice);
      }

      this.nextNoteTime += durSec;
      this.stepIndex = (this.stepIndex + 1) % score.events.length;
    }
  }

  private triggerMelodyVoice(
    noteName: string,
    start: number,
    durSec: number,
    style: VoiceStyle
  ) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const freq = noteToFreq(noteName);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();
    const env = ctx.createGain();

    const release = Math.min(1.65, Math.max(0.42, durSec * 1.15));
    const peak =
      style === "musicbox"
        ? 0.24
        : style === "waltz"
          ? 0.22
          : style === "lounge"
            ? 0.25
            : 0.23;

    // Warm celesta / bell-chime harmonic recipe
    osc1.type = style === "lounge" ? "triangle" : "sine";
    osc1.frequency.setValueAtTime(freq, start);

    osc2.type = style === "waltz" ? "sine" : "triangle";
    osc2.frequency.setValueAtTime(freq * 2, start);
    osc2.detune.setValueAtTime(2.5, start);

    osc3.type = "sine";
    osc3.frequency.setValueAtTime(freq * 3, start);
    osc3.detune.setValueAtTime(-2, start);

    g1.gain.value = 0.82;
    g2.gain.setValueAtTime(style === "chime" || style === "musicbox" ? 0.2 : 0.14, start);
    g2.gain.exponentialRampToValueAtTime(0.015, start + Math.min(0.65, release));

    g3.gain.setValueAtTime(style === "musicbox" || style === "finale" ? 0.065 : 0.035, start);
    g3.gain.exponentialRampToValueAtTime(0.002, start + Math.min(0.32, release * 0.6));

    // Smooth click-free percussive celesta envelope
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + 0.012);
    env.gain.exponentialRampToValueAtTime(peak * 0.42, start + Math.min(durSec * 0.72, 0.45));
    env.gain.exponentialRampToValueAtTime(0.0001, start + release);

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(env);
    g2.connect(env);
    g3.connect(env);
    env.connect(this.musicBus);

    const stopAt = start + release + 0.03;
    osc1.start(start);
    osc2.start(start);
    osc3.start(start);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  }

  private triggerBassVoice(
    noteName: string,
    start: number,
    durSec: number,
    style: VoiceStyle
  ) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const freq = noteToFreq(noteName);

    const osc = ctx.createOscillator();
    osc.type = style === "lounge" || style === "chime" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(freq, start);

    const env = ctx.createGain();
    const hold = Math.min(2.2, Math.max(0.38, durSec * 0.92));
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(0.16, start + 0.028);
    env.gain.exponentialRampToValueAtTime(0.06, start + hold * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, start + hold);

    osc.connect(env);
    env.connect(this.musicBus);

    osc.start(start);
    osc.stop(start + hold + 0.03);
  }

  private triggerChordPad(
    chordNotes: readonly string[],
    start: number,
    durSec: number,
    style: VoiceStyle
  ) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const hold = Math.min(2.4, Math.max(0.36, durSec * 0.9));
    const perNoteGain = (style === "waltz" || style === "musicbox" ? 0.065 : 0.052) / Math.max(1, chordNotes.length * 0.5);

    chordNotes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      osc.type = style === "waltz" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(noteToFreq(n), start);
      osc.detune.setValueAtTime((idx - 1) * 3.5, start);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(perNoteGain, start + 0.045);
      env.gain.exponentialRampToValueAtTime(perNoteGain * 0.55, start + hold * 0.65);
      env.gain.exponentialRampToValueAtTime(0.0001, start + hold);

      osc.connect(env);
      env.connect(this.musicBus!);

      osc.start(start);
      osc.stop(start + hold + 0.03);
    });
  }

  public playStarChime() {
    if (!this.active || !this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const sparkleNotes = [1046.5, 1318.5, 1567.98, 2093.0];

    sparkleNotes.forEach((freq, idx) => {
      const start = now + idx * 0.048;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.08 / (1 + idx * 0.18), start + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      osc.connect(env);
      env.connect(this.musicBus!);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  }

  public dispose() {
    this.active = false;
    this.stopScheduler();
    this.currentCarolId = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.musicBus = null;
      this.noiseGain = null;
      this.humGain = null;
    }
  }
}
