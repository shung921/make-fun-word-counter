// Fastest Top-10 Word Counter — main.ts (Node 22, standard library only).
//
// Reads the text from /input/<id>.in (the only .in file in /input) and writes
// the 10 most frequent words to /output/<id>.out. Standard input is closed
// and standard output is not read, so this program uses files only.
// Local runs: MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR override the dirs,
// or pass <input-file> <output-file> as argv[2]/argv[3].
//
// A word is a maximal run of ASCII letters (a-z, A-Z). Every other byte
// separates words. Words compare case-insensitively, print lower case.
// Output: up to 10 lines "word count", count descending, ties by word in
// byte order ascending. Fewer than 10 distinct words: print them all.
// No words: print nothing (an empty file).
//
// Speed: one pass over the input bytes. Letters are folded with one OR and
// a range check (no table load); the FNV-1a hash is computed once per word
// from the folded bytes in 4-byte chunks, not once per byte, so the hot
// loop carries no serial multiply chain. Counts live in an open-addressing
// table keyed on the raw bytes (no string allocation per word occurrence,
// no regex, no split, no Map). Distinct words are stored once, lower case.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

// --- input / output discovery ---------------------------------------------

let inPath: string;
let outPath: string;

if (process.argv.length >= 4) {
  inPath = process.argv[2] as string;
  outPath = process.argv[3] as string;
} else {
  const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const names = readdirSync(inDir).filter((f) => f.endsWith('.in')).sort();
  if (names.length === 0) process.exit(0);
  const name = names[0] as string;
  inPath = `${inDir}/${name}`;
  outPath = `${outDir}/${name.slice(0, -3)}.out`;
  mkdirSync(outDir, { recursive: true });
}

const buf = readFileSync(inPath);
const n = buf.length;

// --- distinct-word store ---------------------------------------------------
let cap = 1 << 19; // hash slots (power of two)
let mask = cap - 1;
let table = new Int32Array(cap).fill(-1); // slot -> distinct index, -1 empty

let dCap = 4096; // distinct-word array capacity
let offs = new Int32Array(dCap); // distinct idx -> offset in words buffer
let lens = new Int32Array(dCap); // distinct idx -> byte length
let counts = new Uint32Array(dCap); // distinct idx -> count
let hashes = new Uint32Array(dCap); // distinct idx -> hash
let distinct = 0;

let words = Buffer.alloc(1 << 20); // stored lower-case word bytes
let wordEnd = 0;

let scratch = Buffer.alloc(2048); // current word's folded bytes

function growDistinct(): void {
  const nc = dCap * 2;
  const no = new Int32Array(nc);
  no.set(offs);
  offs = no;
  const nl = new Int32Array(nc);
  nl.set(lens);
  lens = nl;
  const nco = new Uint32Array(nc);
  nco.set(counts);
  counts = nco;
  const nh = new Uint32Array(nc);
  nh.set(hashes);
  hashes = nh;
  dCap = nc;
}

function growTable(): void {
  const ncap = cap * 2;
  const nmask = ncap - 1;
  const nt = new Int32Array(ncap).fill(-1);
  for (let d = 0; d < distinct; d++) {
    let s = (hashes[d] as number) & nmask;
    while (nt[s] !== -1) s = (s + 1) & nmask;
    nt[s] = d;
  }
  table = nt;
  cap = ncap;
  mask = nmask;
}

function wordsEqual(idx: number, len: number): boolean {
  const o = offs[idx] as number;
  for (let k = 0; k < len; k++) {
    if (words[o + k] !== scratch[k]) return false;
  }
  return true;
}

// FNV-1a over the folded word bytes, 4 bytes at a time, then the tail.
function hashWord(len: number): number {
  let h = 0x811c9dc5;
  let k = 0;
  const end4 = len & ~3;
  while (k < end4) {
    const b0 = scratch[k] as number;
    const b1 = scratch[k + 1] as number;
    const b2 = scratch[k + 2] as number;
    const b3 = scratch[k + 3] as number;
    const chunk = b0 | (b1 << 8) | (b2 << 16) | (b3 << 24);
    h = Math.imul(h ^ chunk, 16777619) >>> 0;
    k += 4;
  }
  while (k < len) {
    h = Math.imul(h ^ (scratch[k] as number), 16777619) >>> 0;
    k++;
  }
  return h;
}

// Insert (or count) the word currently in scratch[0..len).
function insertWord(len: number): void {
  const h = hashWord(len);
  let slot = h & mask;
  for (;;) {
    const idx = table[slot] as number;
    if (idx === -1) {
      if (distinct === dCap) growDistinct();
      if (wordEnd + len > words.length) {
        let nw = words.length * 2;
        while (wordEnd + len > nw) nw *= 2;
        const nb = Buffer.alloc(nw);
        words.copy(nb, 0, 0, wordEnd);
        words = nb;
      }
      scratch.copy(words, wordEnd, 0, len);
      offs[distinct] = wordEnd;
      lens[distinct] = len;
      counts[distinct] = 1;
      hashes[distinct] = h;
      table[slot] = distinct;
      wordEnd += len;
      distinct++;
      if (distinct * 10 > cap * 7) growTable();
      return;
    }
    if (lens[idx] === len && wordsEqual(idx, len)) {
      counts[idx] = (counts[idx] as number) + 1;
      return;
    }
    slot = (slot + 1) & mask;
  }
}

// --- single pass -----------------------------------------------------------
// (b | 32) folds A-Z to a-z; the range test then accepts only a-z. Every
// other byte (digits, punctuation, whitespace, bytes >= 128, and the six
// bytes between the letter ranges) fails the test and ends the word.
let i = 0;
let wlen = 0;
while (i < n) {
  const b = buf[i] as number;
  const c = b | 32;
  if (c >= 97 && c <= 122) {
    if (wlen === scratch.length) {
      const ns = Buffer.alloc(scratch.length * 2);
      scratch.copy(ns);
      scratch = ns;
    }
    scratch[wlen] = c;
    wlen++;
    i++;
  } else {
    if (wlen > 0) {
      insertWord(wlen);
      wlen = 0;
    }
    i++;
  }
}
if (wlen > 0) insertWord(wlen);

// --- top 10: count desc, ties by word byte order asc ----------------------
function cmpWord(a: number, b: number): number {
  const oa = offs[a] as number;
  const ob = offs[b] as number;
  const la = lens[a] as number;
  const lb = lens[b] as number;
  const m = la < lb ? la : lb;
  for (let k = 0; k < m; k++) {
    const d = (words[oa + k] as number) - (words[ob + k] as number);
    if (d !== 0) return d;
  }
  return la - lb;
}

function better(a: number, b: number): boolean {
  const ca = counts[a] as number;
  const cb = counts[b] as number;
  if (ca !== cb) return ca > cb;
  return cmpWord(a, b) < 0;
}

const top: number[] = [];
for (let d = 0; d < distinct; d++) {
  if (top.length < 10 || better(d, top[top.length - 1] as number)) {
    let pos = top.length;
    while (pos > 0 && better(d, top[pos - 1] as number)) pos--;
    top.splice(pos, 0, d);
    if (top.length > 10) top.length = 10;
  }
}

// --- write output ----------------------------------------------------------
let out = '';
for (const idx of top) {
  out += words.toString('latin1', offs[idx] as number, (offs[idx] as number) + (lens[idx] as number));
  out += ' ';
  out += String(counts[idx]);
  out += '\n';
}
writeFileSync(outPath, out);
