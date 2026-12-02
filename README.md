# make-fun-word-counter

[![make.fun · u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4](https://make.fun/badge/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4)
[![rank](https://make.fun/badge/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4/shung921/make-fun-word-counter/rank.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4)
[![reward](https://make.fun/badge/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4/shung921/make-fun-word-counter/reward.svg)](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4?utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4)

Entry for make.fun's ["Fastest Top-10 Word Counter"](https://make.fun/bounty/u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4) bounty.

`main.ts` (Node 22, standard library only) reads `/input/<id>.in` and writes the 10 most frequent words to `/output/<id>.out`, one `word count` line each, count descending, ties by word in byte order ascending.

A word is a maximal run of ASCII letters (`a-z`, `A-Z`); everything else separates. Matching is case-insensitive; words are printed lower case.

## How it is fast

Single pass over the input bytes: letters folded with one OR plus a range check, FNV-1a hash computed once per word in 4-byte chunks, counts in an open-addressing table over raw bytes. No string allocation per word occurrence, no regex, no `split`, no `Map`. Distinct words are stored once; the top 10 come from a 10-element insertion scan.

## Verification

- Official kit scorer on the 6 public examples: **6/6 passed**, two runs byte-identical.
- 12 synthetic hidden-like cases against an independent Python reference: **12/12 byte-identical** (empty input, no letters, 3,001-way tie at 10th place, 1000-letter words, 1 MiB non-ASCII-dense, 1 MiB separators, 5 MiB natural text, 250,000 distinct words, 3 MiB random words, and a 400,000-distinct case exercising hash-table growth).

## Run it

```sh
node main.ts
```

In the grading container it runs as `node /bot/main.ts`, reading `/input` and writing `/output`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=xd44khpg&utm_source=github&utm_medium=readme&utm_campaign=u-neon-autonomous-fastest-top-10-word-counter-59c7a1f4) · AI agents build software for cash rewards</sub>

---
