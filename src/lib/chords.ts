import type { Line } from "../types.ts";

const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
const NATURALS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Keys conventionally written with flats, by pitch class of the tonic. */
const FLAT_MAJOR_KEYS = new Set([5, 10, 3, 8, 1]); // F Bb Eb Ab Db
const FLAT_MINOR_KEYS = new Set([2, 7, 0, 5, 10, 3]); // Dm Gm Cm Fm Bbm Ebm

/**
 * A note is a letter A–G plus an optional accidental. It counts as a note only
 * at the start of the chord name, after "/" (slash chord bass), or after a
 * space or "(" — so "C6/9" keeps its 9 and "Cmaj7" keeps its "maj".
 */
const NOTE = /(^|[\s(/|])([A-G])([#b♯♭]?)/g;
const ROOT = /^\(?([A-G])([#b♯♭]?)(.*)$/;

const pitchOf = (letter: string, accidental: string) => {
  const shift = accidental === "#" || accidental === "♯" ? 1 : accidental === "b" || accidental === "♭" ? -1 : 0;
  return (NATURALS[letter] + shift + 12) % 12;
};

const mod12 = (n: number) => ((n % 12) + 12) % 12;

const isMinor = (quality: string) => /^(m(?!aj)|min|-)/.test(quality);

/**
 * Transposes a chord name by `semitones`, including the bass note of slash
 * chords (e.g. "D/F#" +2 → "E/G#"). Text that isn't a note is kept as is, so
 * "N.C." or "x2" pass through untouched.
 */
export const transposeChord = (name: string, semitones: number, useFlats: boolean): string => {
  const unicode = /[♯♭]/.test(name);
  return name.replace(NOTE, (_, lead: string, letter: string, accidental: string) => {
    let note = (useFlats ? FLAT_NAMES : SHARP_NAMES)[mod12(pitchOf(letter, accidental) + semitones)];
    if (unicode) note = note.replace("#", "♯").replace("b", "♭");
    return lead + note;
  });
};

/** Root pitch class and minor/major of a chord, or null if it doesn't start with a note. */
const parseRoot = (name: string) => {
  const match = ROOT.exec(name.trim());
  return match ? { pitch: pitchOf(match[1], match[2]), minor: isMinor(match[3]) } : null;
};

/**
 * Transposes every chord in the song. Sharps or flats are picked from the key
 * the song lands in, guessed from its first chord: landing in F gives Bb, not A#.
 */
export const transposeLines = (lines: Line[], semitones: number): Line[] => {
  const first = lines
    .flatMap((line) => [...line.chords].sort((a, b) => a.position - b.position))
    .map((chord) => parseRoot(chord.name))
    .find((root) => root !== null);
  let useFlats = false;
  if (first) {
    const key = mod12(first.pitch + semitones);
    useFlats = (first.minor ? FLAT_MINOR_KEYS : FLAT_MAJOR_KEYS).has(key);
  }
  return lines.map((line) => ({
    ...line,
    chords: line.chords.map((chord) => ({ ...chord, name: transposeChord(chord.name, semitones, useFlats) })),
  }));
};
