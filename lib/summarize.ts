import { mulberry32 } from "./prng";

export type Section = {
  n: string;
  heading: string;
  body: string;
};

export type Hierarchy = {
  mode: "empty" | "prose" | "structured";
  kicker: string;
  headline: string;
  deck: string;
  sections: Section[];
  pull: string;
  keywords: string[];
  words: number;
  unit: "words" | "characters";
  truncated: boolean;
  extra: number;
};

const STOP = new Set(
  `a an the of and or to in for on with from by as at into over after before about between without within across through during including via per is are was were be been being it this that these those i you we they he she them his her their our your not no nor but if then than so such its also can may might must should would could will just very more most other some any each few both own same too only there here when where who whom whose which while what how why all any own than then once off out up down not nor yet along toward towards upon onto near around against among amongst until within`.split(
    /\s+/,
  ),
);

const CLAUSE = new Set(
  "still while which that because when before after and but so if as who whose where until unless although though or however therefore".split(
    " ",
  ),
);

const LEAD = new Set("and but or so because however therefore also then".split(" "));

const WEAK = new Set(
  `single every other long best public most many much last next same such high full real very just more also thing things people person something everything anything nothing everyone someone three two four five six seven eight nine ten one first second third minute minutes`.split(
    /\s+/,
  ),
);

const LIMIT = 12000;

export function bare(word: string): string {
  return word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}'’-]+$/gu, "");
}

function isStop(word: string): boolean {
  const token = bare(word);
  if (!token) return true;
  return STOP.has(token);
}

export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

function isUnspaced(text: string): boolean {
  const compact = text.replace(/\s/g, "");
  if (compact.length < 24) return false;
  const spaces = text.match(/\s/g)?.length ?? 0;
  return spaces / compact.length < 0.05;
}

export function measure(text: string): { count: number; unit: "words" | "characters" } {
  const trimmed = text.trim();
  if (!trimmed) return { count: 0, unit: "words" };
  if (isUnspaced(trimmed)) {
    return { count: Array.from(trimmed.replace(/\s/g, "")).length, unit: "characters" };
  }
  return { count: countWords(trimmed), unit: "words" };
}

function polish(text: string): string {
  const clean = text
    .replace(/\s+/g, " ")
    .replace(/^[\s"'“‘«]+/, "")
    .replace(/[\s"'”’»,;:–—-]+$/g, "")
    .trim();
  if (!clean) return "";
  return clean.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase());
}

function boundaryEnd(words: string[], maxWords: number): { end: number; bounded: boolean } {
  if (words.length <= maxWords) return { end: words.length, bounded: true };
  let clauseEnd = -1;
  let commaEnd = -1;
  for (let index = 0; index < words.length; index += 1) {
    const inclusive = index + 1;
    if (clauseEnd < 0 && CLAUSE.has(bare(words[index])) && index >= 6 && index <= maxWords) {
      clauseEnd = index;
    }
    if (commaEnd < 0 && /[,;:]$/.test(words[index]) && inclusive >= 6 && inclusive <= maxWords) {
      commaEnd = inclusive;
    }
  }
  const end = clauseEnd >= 6 ? clauseEnd : commaEnd;
  if (end >= 6) return { end, bounded: true };
  return { end: Math.min(maxWords, words.length), bounded: false };
}

/**
 * Cut a sentence on a comma or a conjunction so the phrase stays readable.
 * Title mode drops the closing period. Body mode keeps it when the sentence is whole.
 */
export function trimPhrase(
  sentence: string,
  maxWords: number,
  mode: "title" | "body" = "title",
): string {
  const source = sentence.replace(/\s+/g, " ").trim();
  const words = source.replace(/[.!?…]+$/g, "").split(/\s+/).filter(Boolean);
  if (!words.length) return "";

  const cut = boundaryEnd(words, maxWords);
  let end = cut.end;
  while (end > 1 && isStop(words[end - 1])) end -= 1;
  if (end < 1) end = Math.min(words.length, maxWords);

  let start = 0;
  while (start < end - 1 && LEAD.has(bare(words[start]))) start += 1;

  let text = polish(words.slice(start, end).join(" "));
  if (Array.from(text).length > 240) {
    return `${polish(Array.from(text).slice(0, 220).join("").replace(/\s+\S*$/, ""))}…`;
  }

  const whole = end >= words.length && start === 0;
  if (mode === "body" && whole && /[.!?…]$/.test(source) && !/[.!?…]$/.test(text)) {
    text += source.endsWith("…") ? "…" : ".";
  } else if (mode === "body" && !whole && !cut.bounded && text && !text.endsWith("…")) {
    text += "…";
  }
  return text;
}

function splitSentences(paragraph: string): string[] {
  const cleaned = paragraph.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const shielded = cleaned
    .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|Fig|No)\./gi, "$1§")
    .replace(/\b([A-Z])\./g, "$1§");
  return shielded
    .split(/(?<=[.!?…])\s+/)
    .map((part) => part.replace(/§/g, ".").trim())
    .filter((part) => countWords(part) > 0);
}

function contentDensity(sentence: string): number {
  const words = sentence.split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  const useful = words.filter((word) => !isStop(word) && bare(word).length > 2).length;
  return useful / words.length;
}

function softenShouting(text: string): string {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length < 40) return text;
  const upper = letters.filter(
    (letter) => letter === letter.toLocaleUpperCase() && letter !== letter.toLocaleLowerCase(),
  ).length;
  if (upper / letters.length < 0.85) return text;
  return text
    .toLocaleLowerCase()
    .replace(/(^|[.!?…]\s+|\n+)(\p{L})/gu, (_match, lead: string, letter: string) => {
      return lead + letter.toLocaleUpperCase();
    });
}

function usableToken(token: string): boolean {
  if (token.length < 4 || STOP.has(token) || WEAK.has(token)) return false;
  if (/^\d/.test(token)) return false;
  if (token.split("-").some((part) => WEAK.has(part) || /^\d+$/.test(part))) return false;
  return true;
}

function keywordsOf(text: string, headline: string): string[] {
  const freq = new Map<string, { n: number; display: string }>();
  for (const word of text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []) {
    const token = word.toLowerCase();
    if (!usableToken(token)) continue;
    const current = freq.get(token);
    if (current) current.n += 1;
    else freq.set(token, { n: 1, display: word });
  }
  const used = new Set(
    (headline.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).map((word) =>
      word.toLowerCase(),
    ),
  );
  const ranked = [...freq.entries()].sort((a, b) => {
    const score = (token: string, count: number) => count * token.length ** 1.15;
    return score(b[0], b[1].n) - score(a[0], a[1].n);
  });
  const fresh = ranked.filter(([token]) => !used.has(token)).map((entry) => entry[1].display);
  const fallback = ranked.map((entry) => entry[1].display);
  const chosen = (fresh.length >= 3 ? fresh : fallback).slice(0, 4);
  return chosen.map((word) => word.slice(0, 1).toLocaleUpperCase() + word.slice(1).toLocaleLowerCase());
}

function kickerFor(headline: string, keywords: string[], wordCount: number): string {
  if (wordCount > 0 && wordCount < 12) return "Note";
  for (const token of headline.split(/\s+/)) {
    const value = bare(token);
    if (usableToken(value) && value.length <= 16) {
      return value[0].toLocaleUpperCase() + value.slice(1);
    }
  }
  const keyword = keywords.find((item) => item.length <= 16);
  if (!keyword) return "Notes";
  return keyword[0] + keyword.slice(1).toLocaleLowerCase();
}

export function specimen(): Hierarchy {
  return {
    mode: "empty",
    kicker: "Specimen",
    headline: "Form follows the grid",
    deck: "Paste any text. It is reduced to a headline, a deck, and numbered sections, then composed on a modular grid.",
    sections: [
      {
        n: "01",
        heading: "Grid",
        body: "Columns, margins, and modules hold every line in place.",
      },
      {
        n: "02",
        heading: "Type",
        body: "One grotesque, flush left, in a clear order of size.",
      },
      {
        n: "03",
        heading: "Shape",
        body: "Circles, bars, and squares sit on the same grid as the words.",
      },
    ],
    pull: "Say less, larger.",
    keywords: ["Grid", "Type", "Ink"],
    words: 0,
    unit: "words",
    truncated: false,
    extra: 0,
  };
}

type Scored = { text: string; score: number };

function scoreSentences(sentences: string[], rand: () => number, late: boolean): Scored[] {
  return sentences.map((text, index) => {
    const words = countWords(text);
    const density = contentDensity(text);
    const length = words < 5 ? 0.55 : words < 8 ? 0.88 : words > 42 ? 0.72 : 1;
    const progress = sentences.length <= 1 ? 0 : index / (sentences.length - 1);
    const position = late ? 0.82 + progress * 0.4 : 1.16 - progress * 0.38;
    const jitter = 0.94 + rand() * 0.12;
    return { text, score: (0.35 + density) * length * position * jitter * Math.log(words + 3) };
  });
}

function pick(scored: Scored[], candidates: number[], rand: () => number): number {
  const ranked = candidates
    .map((index) => ({ index, score: scored[index]?.score ?? 0 }))
    .sort((a, b) => b.score - a.score);
  if (!ranked.length) return candidates[0] ?? 0;
  const top = ranked.filter((item) => item.score >= ranked[0].score * 0.9).slice(0, 4);
  return top[Math.floor(rand() * top.length)]?.index ?? ranked[0].index;
}

function overlap(a: string, b: string): number {
  const left = new Set(
    (a.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []).filter((word) => !STOP.has(word)),
  );
  const right = (b.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []).filter((word) => !STOP.has(word));
  if (!right.length || !left.size) return 0;
  return right.filter((word) => left.has(word)).length / right.length;
}

function fromProse(text: string, rand: () => number): Omit<Hierarchy, "words" | "unit" | "truncated"> {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  let sentences = paragraphs.flatMap(splitSentences);
  if (sentences.length < 4) {
    sentences = sentences.flatMap((sentence) => {
      const bits = sentence
        .split(/(?<=[;:—–])\s+/)
        .map((bit) => bit.trim())
        .filter((bit) => countWords(bit) > 0);
      return bits.length > 1 ? bits : [sentence];
    });
  }

  if (!sentences.length) {
    const headline = trimPhrase(text, 12) || "Untitled";
    return {
      mode: "prose",
      kicker: "Notes",
      headline,
      deck: "",
      sections: [],
      pull: "",
      keywords: keywordsOf(text, headline),
      extra: 0,
    };
  }

  const late = rand() < 0.4;
  const scored = scoreSentences(sentences, rand, late);
  const headlinePool = sentences
    .map((_, index) => index)
    .filter((index) => {
      if (sentences.length < 4) return true;
      const progress = index / (sentences.length - 1);
      return late ? progress > 0.28 : progress < 0.72;
    });
  const headlineIndex = pick(scored, headlinePool.length ? headlinePool : [0], rand);
  const headline = trimPhrase(sentences[headlineIndex], 11) || polish(sentences[headlineIndex]);

  const used = new Set<number>([headlineIndex]);
  const deckPool = scored
    .map((item, index) => ({ index, ...item }))
    .filter((item) => !used.has(item.index) && countWords(item.text) >= 8)
    .sort((a, b) => b.score - a.score);
  const deckPick = deckPool.length
    ? deckPool[Math.min(deckPool.length - 1, Math.floor(rand() * Math.min(3, deckPool.length)))]
    : undefined;
  if (deckPick) used.add(deckPick.index);
  const deck = deckPick ? trimPhrase(deckPick.text, 26, "body") : "";

  let pool = sentences.map((_, index) => index).filter((index) => !used.has(index));
  if (pool.length > 12) {
    const keep = new Set(
      [...pool].sort((a, b) => scored[b].score - scored[a].score).slice(0, 12),
    );
    pool = pool.filter((index) => keep.has(index));
  }

  const wanted = pool.length >= 8 && rand() > 0.42 ? 4 : 3;
  const groupCount = Math.min(wanted, pool.length);
  const groups: number[][] = [];
  if (groupCount > 0) {
    for (let group = 0; group < groupCount; group += 1) groups.push([]);
    pool.forEach((index, order) => {
      const slot = Math.min(groupCount - 1, Math.floor((order * groupCount) / pool.length));
      groups[slot].push(index);
    });
  }

  const seen = new Set<string>();
  const sections: Section[] = [];
  groups.forEach((group) => {
    if (!group.length) return;
    const ordered = [...group].sort((a, b) => scored[b].score - scored[a].score);
    let chosen = ordered[0];
    let piece = splitHeading(sentences[chosen] ?? "", 14);
    if (
      !piece.heading ||
      piece.heading.toLowerCase() === headline.toLowerCase() ||
      seen.has(piece.heading.toLowerCase())
    ) {
      const alt = ordered.find((index) => {
        const next = splitHeading(sentences[index] ?? "", 14);
        return (
          next.heading &&
          next.heading.toLowerCase() !== headline.toLowerCase() &&
          !seen.has(next.heading.toLowerCase())
        );
      });
      if (alt === undefined) return;
      chosen = alt;
      piece = splitHeading(sentences[chosen] ?? "", 14);
    }
    seen.add(piece.heading.toLowerCase());
    sections.push({
      n: String(sections.length + 1).padStart(2, "0"),
      heading: piece.heading,
      body: piece.body,
    });
    used.add(chosen);
  });

  const pullPool = scored
    .map((item, index) => ({ index, ...item }))
    .filter((item) => {
      const words = countWords(item.text);
      return !used.has(item.index) && words >= 6 && words <= 24 && overlap(item.text, headline) < 0.72;
    })
    .sort((a, b) => b.score - a.score);
  const pullItem = pullPool.length
    ? pullPool[Math.min(pullPool.length - 1, Math.floor(rand() * Math.min(3, pullPool.length)))]
    : undefined;
  let pull = pullItem ? trimPhrase(pullItem.text, 22, "body") : "";
  if (pull && (pull === deck || overlap(pull, deck) > 0.8)) pull = "";

  const keywords = keywordsOf(text, headline);
  return {
    mode: "prose",
    kicker: kickerFor(headline, keywords, countWords(text)),
    headline,
    deck,
    sections,
    pull,
    keywords,
    extra: 0,
  };
}

type Block = { heading: string; lines: string[] };

function parseDocument(text: string): {
  title: string | null;
  preface: string;
  blocks: Block[];
  bullets: string[];
  intro: string;
  plain: string;
} {
  const lines = text.split("\n");
  let title: string | null = null;
  const preface: string[] = [];
  const blocks: Block[] = [];
  let current: Block | null = null;
  const bullets: string[] = [];
  const intro: string[] = [];
  let seenBullet = false;

  for (const line of lines) {
    const heading = line.match(/^(#{1,3})\s+(.+?)\s*$/);
    if (heading) {
      const level = heading[1].length;
      const label = heading[2].trim();
      if (level === 1 && !title) {
        title = label;
        current = null;
        continue;
      }
      current = { heading: label, lines: [] };
      blocks.push(current);
      continue;
    }
    const bullet = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)\s*$/);
    if (bullet && !current) {
      seenBullet = true;
      bullets.push(bullet[1].trim());
      continue;
    }
    if (current) current.lines.push(line);
    else if (line.trim()) {
      if (seenBullet) intro.push(line.trim());
      else preface.push(line.trim());
    }
  }

  const plain = text
    .replace(/^(#{1,3})\s+/gm, "")
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, "");

  return {
    title,
    preface: preface.join(" "),
    blocks,
    bullets,
    intro: intro.join(" "),
    plain,
  };
}

function splitHeading(sentence: string, maxWords: number): { heading: string; body: string } {
  const source = sentence.replace(/\s+/g, " ").trim();
  const words = source.replace(/[.!?…]+$/g, "").split(/\s+/).filter(Boolean);
  const heading = trimPhrase(source, maxWords);
  const cut = boundaryEnd(words, maxWords);
  if (!heading || !cut.bounded || cut.end >= words.length) return { heading, body: "" };
  const after = words.slice(cut.end).join(" ");
  if (countWords(after) < 6) return { heading, body: "" };
  const next = bare(after.split(/\s+/)[0] ?? "");
  const brokeOnComma = /[,;:]$/.test(words[cut.end - 1] ?? "");
  if (!brokeOnComma && !CLAUSE.has(next)) return { heading, body: "" };
  const body = trimPhrase(after, 24, "body");
  return { heading, body };
}

function blockBody(lines: string[]): string {
  const chunks: string[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (!bullets.length) return;
    chunks.push(bullets.join(" · "));
    bullets = [];
  };
  for (const line of lines) {
    const bullet = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.+)\s*$/);
    if (bullet) {
      bullets.push(bullet[1].trim());
      continue;
    }
    if (line.trim()) {
      flush();
      chunks.push(line.trim());
    }
  }
  flush();
  if (!chunks.length) return "";
  const text = chunks
    .map((chunk, index) =>
      index < chunks.length - 1 && !/[.!?…]$/.test(chunk) ? `${chunk}.` : chunk,
    )
    .join(" ");
  if (chunks.length === 1 && text.includes(" · ")) return text;
  return trimPhrase(text, 36, "body");
}

function fromBlocks(
  doc: ReturnType<typeof parseDocument>,
  rand: () => number,
): Omit<Hierarchy, "words" | "unit" | "truncated"> {
  const headlineSource = doc.title ?? doc.blocks[0]?.heading ?? "Untitled";
  const headline = doc.title || trimPhrase(headlineSource, 12) || headlineSource;
  const sectionBlocks = doc.title ? doc.blocks : doc.blocks.slice(1);
  const deckSource =
    doc.preface ||
    (!doc.title ? blockBody(doc.blocks[0]?.lines ?? []) : "") ||
    doc.intro;
  const deck = deckSource ? trimPhrase(deckSource, 28, "body") : "";

  const count = Math.min(4, sectionBlocks.length);
  const startMax = Math.max(0, sectionBlocks.length - count);
  const start = startMax > 0 ? Math.floor(rand() * (startMax + 1)) : 0;
  const chosen = sectionBlocks.slice(start, start + count);
  const sections = chosen.map((block, index) => ({
    n: String(start + index + 1).padStart(2, "0"),
    heading: countWords(block.heading) > 8 ? trimPhrase(block.heading, 8) : polish(block.heading),
    body: blockBody(block.lines),
  }));

  const pullSource = [...chosen]
    .flatMap((block) => splitSentences(blockBody(block.lines)))
    .filter((sentence) => {
      const words = countWords(sentence);
      return words >= 6 && words <= 24 && overlap(sentence, headline) < 0.75;
    });
  const pull = pullSource.length
    ? trimPhrase(pullSource[Math.floor(rand() * pullSource.length)] ?? "", 22, "body")
    : "";

  const keywords = keywordsOf(`${headline} ${deck} ${sections.map((section) => section.body).join(" ")}`, headline);
  return {
    mode: "structured",
    kicker: kickerFor(headline, keywords, countWords(doc.plain)),
    headline,
    deck: deck === headline ? "" : deck,
    sections,
    pull: pull === deck ? "" : pull,
    keywords,
    extra: Math.max(0, sectionBlocks.length - chosen.length),
  };
}

function fromBullets(
  doc: ReturnType<typeof parseDocument>,
  rand: () => number,
): Omit<Hierarchy, "words" | "unit" | "truncated"> {
  const introWords = countWords(doc.preface);
  const headline =
    introWords > 0 && introWords <= 16
      ? trimPhrase(doc.preface, 12)
      : trimPhrase(doc.bullets[0] ?? doc.preface, 10);
  const deck =
    introWords > 16 ? trimPhrase(doc.preface, 26, "body") : introWords > 0 && headline !== trimPhrase(doc.preface, 12) ? "" : "";
  const items = doc.bullets.filter((bullet) => overlap(bullet, headline) < 0.9);
  const count = Math.min(4, items.length);
  const startMax = Math.max(0, items.length - count);
  const start = startMax > 0 ? Math.floor(rand() * (startMax + 1)) : 0;
  const chosen = items.slice(start, start + count);
  const sections = chosen.map((bullet, index) => {
    const words = bullet.split(/\s+/);
    const heading = trimPhrase(words.slice(0, Math.min(8, words.length)).join(" "), 6);
    const rest = words.slice(Math.min(8, words.length)).join(" ");
    return {
      n: String(start + index + 1).padStart(2, "0"),
      heading: heading || polish(bullet),
      body: countWords(rest) >= 4 ? trimPhrase(rest, 24, "body") : countWords(bullet) > 8 ? trimPhrase(bullet, 24, "body") : "",
    };
  });
  const keywords = keywordsOf(`${doc.preface} ${doc.bullets.join(" ")}`, headline);
  return {
    mode: "structured",
    kicker: kickerFor(headline || "Notes", keywords, countWords(doc.plain)),
    headline: headline || "Notes",
    deck,
    sections,
    pull: "",
    keywords,
    extra: Math.max(0, items.length - chosen.length),
  };
}

function fromUnspaced(
  text: string,
  rand: () => number,
): Omit<Hierarchy, "words" | "unit" | "truncated"> {
  const marked = text
    .split(/(?<=[。！？!?；;、，,\n])/)
    .map((part) => part.trim())
    .filter(Boolean);
  const parts =
    marked.length >= 2
      ? marked
      : Array.from(text.replace(/\s/g, "")).reduce<string[]>((chunks, _char, index, all) => {
          if (index % 22 === 0) chunks.push(all.slice(index, index + 22).join(""));
          return chunks;
        }, []);
  const shift = parts.length > 4 ? Math.floor(rand() * Math.min(3, parts.length - 2)) : 0;
  const ordered = parts.slice(shift);
  const headline = ordered[0] ?? text.slice(0, 22);
  const deck = ordered[1] ?? "";
  const sections = ordered.slice(2, 6).map((part, index) => ({
    n: String(index + 1).padStart(2, "0"),
    heading: Array.from(part).slice(0, 18).join(""),
    body: Array.from(part).length > 18 ? Array.from(part).slice(18).join("") : "",
  }));
  return {
    mode: "prose",
    kicker: "Text",
    headline,
    deck,
    sections,
    pull: ordered.at(-1) && ordered.at(-1) !== headline ? (ordered.at(-1) ?? "") : "",
    keywords: [],
    extra: Math.max(0, ordered.length - 6),
  };
}

export function structureText(raw: string, seed: number): Hierarchy {
  const original = raw.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").trim();
  if (!original) return specimen();

  let text = softenShouting(original);
  let truncated = false;
  if (text.length > LIMIT) {
    truncated = true;
    text = text.slice(0, LIMIT);
    const breakAt = text.lastIndexOf("\n\n");
    if (breakAt > 8000) text = text.slice(0, breakAt);
  }

  const measured = measure(original);
  const rand = mulberry32(seed >>> 0);

  let body: Omit<Hierarchy, "words" | "unit" | "truncated">;
  if (isUnspaced(text)) {
    body = fromUnspaced(text, rand);
  } else {
    const doc = parseDocument(text);
    if (doc.blocks.length >= 1 && (doc.title || doc.blocks.length >= 2)) {
      body = fromBlocks(doc, rand);
    } else if (!doc.title && doc.blocks.length === 0 && doc.bullets.length >= 3) {
      body = fromBullets(doc, rand);
    } else if (doc.title) {
      body = fromProse(doc.plain, rand);
      body.headline = trimPhrase(doc.title, 12) || doc.title;
      body.mode = "structured";
    } else {
      body = fromProse(doc.plain, rand);
    }
  }

  return {
    ...body,
    words: measured.count,
    unit: measured.unit,
    truncated,
  };
}
