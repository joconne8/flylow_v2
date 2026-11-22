// Transparent deterministic request parser. Rules, not a model. Produces an editable draft,
// a field-by-field provenance list, clarification questions, and a list of phrases it saw but
// could not use (so nothing is silently dropped). It never approves anything.
import { type PolicyDraft, EMPTY_DRAFT, isValidIsoDate, validatePolicy } from './policy';
import { type Cabin } from './types';

export interface Clarification {
  id: 'origin' | 'destination' | 'year' | 'outbound' | 'return' | 'budget' | 'travelers';
  question: string;
  options: { value: string; label: string }[];
  /** Free-entry input shown next to the options: year (YYYY), number (USD), count (1-9), range (YYYY-MM-DD/YYYY-MM-DD). */
  custom?: 'year' | 'number' | 'count' | 'range';
}
export type FieldSource = 'text' | 'answer' | 'assumed' | 'missing';
/** Policy fields plus the two search-form values (travelers, cabin) that are not part of the policy JSON. */
export type FieldKey = keyof PolicyDraft | 'passengers' | 'cabin';
export interface ParsedField { key: FieldKey; label: string; value: string; source: FieldSource; snippet?: string }
/** A phrase the parser recognised as something it cannot use, with a plain-language reason. */
export interface ParseWarning { phrase: string; message: string }
/** Search-form values outside PolicyDraft. passengers is null while a travelers question is open. */
export interface TripExtras { passengers: number | null; cabin: Cabin }
export interface ParseResult {
  draft: PolicyDraft;
  fields: ParsedField[];
  clarifications: Clarification[];
  warnings: ParseWarning[];
  trip: TripExtras;
  complete: boolean; // no open clarifications and draft validates (warnings do not block)
}
export type Answers = Partial<Record<Clarification['id'], string>>;

const MONTHS: Record<string, number> = {
  january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4, may: 5, june: 6, jun: 6, july: 7, jul: 7,
  august: 8, aug: 8, september: 9, sept: 9, sep: 9, october: 10, oct: 10, november: 11, nov: 11, december: 12, dec: 12,
};
const MONTH_RE = '(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept|sep|oct|nov|dec)';
const DATE_SRC = `\\b(?:(early|mid|late)[\\s-]+)?${MONTH_RE}\\b\\.?(?:\\s+(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?(?:\\s*(?:-|–|—|to)\\s*(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?)?)?(?:,?\\s+(20\\d{2}))?`;

export const DEMO_DEFAULT_YEAR = '2027';
const NUMWORDS: Record<string, number> = { no: 0, zero: 0, one: 1, a: 1, two: 2, three: 3 };

const ORIGIN_CODES = ['ORD', 'MDW', 'JFK'];
const DEST_CODES = ['DUB', 'LHR', 'CDG', 'AMS', 'FRA', 'MAD', 'LIS'];
const DEST_NAMES: [RegExp, string][] = [
  [/\bdublin\b/, 'DUB'], [/\blondon\b/, 'LHR'], [/\bparis\b/, 'CDG'], [/\bamsterdam\b/, 'AMS'],
  [/\bfrankfurt\b/, 'FRA'], [/\bmadrid\b/, 'MAD'], [/\blisbon\b/, 'LIS'], [/\banywhere\b|\bsomewhere\b|\bany destination\b/, 'ANY'], [/\beurope\b/, 'EUR'],
];
const DEST_OPTIONS = [
  { value: 'ANY', label: 'Anywhere (7 demo routes)' }, { value: 'EUR', label: 'Europe (7 demo routes)' },
  ...DEST_CODES.map((c) => ({ value: c, label: c })),
];
const DEMO_WINDOWS = {
  outbound: { value: '2027-05-20/2027-05-27', label: 'May 20-27, 2027' },
  return: { value: '2027-08-10/2027-08-17', label: 'Aug 10-17, 2027' },
} as const;

// Cities people commonly type that the demo catalog does not serve. A short, honest list, not a gazetteer.
const UNSUPPORTED_CITIES = [
  'boston', 'tokyo', 'los angeles', 'san francisco', 'miami', 'seattle', 'rome', 'berlin', 'barcelona',
  'toronto', 'atlanta', 'dallas', 'denver', 'las vegas', 'sydney', 'hong kong', 'singapore', 'dubai',
];
const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

// Traveler counts
const COUNT_WORDS: Record<string, number> = {
  zero: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};
const CNT = '(\\d{1,3}|an?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const CNT_NO_ARTICLE = '(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const toCount = (s: string) => COUNT_WORDS[s] ?? Number(s);
const COMPANION = '(?:wife|husband|partner|spouse|fianc[eé]e?|boyfriend|girlfriend|friend|mom|mum|mother|dad|father|brother|sister|colleague|coworker|co-worker)';
const KID_NOUN = '(?:kids?|child(?:ren)?|infants?|bab(?:y|ies)|toddlers?|teens?|teenagers?)';

const RELATIVE_DATE_RE = new RegExp(
  '\\b(?:(?:next|this|coming)\\s+(?:week(?:end)?|month|year|summer|spring|fall|autumn|winter|(?:mon|tues|wednes|thurs|fri|satur|sun)day)'
  + '|tomorrow|today|tonight|asap'
  + '|in\\s+(?:\\d+|an?|one|two|three|four|five|six|a few|a couple of)\\s+(?:days?|weeks?|months?)'
  + "|(?:christmas|thanksgiving|easter|new year'?s)(?:\\s+break)?)\\b", 'g',
);
const FEATURES: [RegExp, string][] = [
  [/\b(?:window|aisle|middle|exit[- ]row) seats?\b|\bseat (?:selection|choice)\b|\b(?:extra )?legroom\b/, 'Seat choice'],
  [/\b(?:fully |partially |non-?)?refundable\b|\bfree cancell?ation\b|\bflexible (?:ticket|fare)s?\b|\bchangeable\b/, 'Refund and change rules'],
  [/\bpets?\b|\bdogs?\b|\bcats?\b/, 'Pet travel'],
  [/\bwi-?fi\b|\binternet\b/, 'Wi-Fi'],
  [/\blounges?\b/, 'Lounge access'],
  [/\bmeals?\b|\bfood\b|\bvegetarian\b|\bvegan\b|\bkosher\b|\bhalal\b/, 'Meals'],
  [/\bwheelchair\b|\bspecial assistance\b/, 'Special assistance'],
];

interface Phrase { index: number; end: number; mod?: string; month: number; d1?: number; d2?: number; year?: number; text: string }

function daysIn(y: number, m: number) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); }
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const validPair = (v: string | undefined) => {
  if (!v) return null;
  const [a, b] = v.trim().split('/');
  return a && b && isValidIsoDate(a) && isValidIsoDate(b) && b >= a ? ([a, b] as const) : null;
};

export function extractDatePhrases(text: string): Phrase[] {
  const out: Phrase[] = [];
  for (const m of text.matchAll(new RegExp(DATE_SRC, 'gi'))) {
    const month = MONTHS[m[2].toLowerCase()];
    const mod = m[1]?.toLowerCase();
    if (m[2].toLowerCase() === 'may' && !mod && m[3] === undefined) continue; // the verb, not the month
    out.push({ index: m.index ?? 0, end: (m.index ?? 0) + m[0].length, mod, month, d1: m[3] ? Number(m[3]) : undefined, d2: m[4] ? Number(m[4]) : undefined, year: m[5] ? Number(m[5]) : undefined, text: m[0].trim() });
  }
  return out;
}

interface Found { n: number; snippet: string }

/** Traveler count from the text, or null when nothing countable is mentioned. Pure keyword rules. */
export function extractTravelers(text: string): Found | null {
  const lower = text.toLowerCase();
  const orig = (m: RegExpMatchArray) => text.slice(m.index ?? 0, (m.index ?? 0) + m[0].length);
  // 1) An explicit total wins: "2 people", "three passengers", "two of us", "family of four".
  const generic = lower.match(new RegExp(`\\b${CNT}\\s+(?:people|persons?|ppl|passengers?|pax|travell?ers?|guests?|of us)\\b`));
  if (generic) return { n: toCount(generic[1]), snippet: orig(generic) };
  const fam = lower.match(new RegExp(`\\bfamily of ${CNT}\\b`));
  if (fam) return { n: toCount(fam[1]), snippet: orig(fam) };
  const both = lower.match(/\bboth of us\b/);
  if (both) return { n: 2, snippet: orig(both) };
  // 2) Parts that add up: "two adults", "me and my wife", plus any counted kids.
  const parts: string[] = [];
  let total = 0;
  const adults = lower.match(new RegExp(`\\b${CNT}\\s+(?:adults?|grown-?ups?|seniors?)\\b`));
  const comp = lower.match(new RegExp(`\\b(?:me and my|with my) ${COMPANION}\\b|\\bmy ${COMPANION} and (?:i|me)\\b`));
  if (adults) { total += toCount(adults[1]); parts.push(orig(adults)); }
  else if (comp) { total += 2; parts.push(orig(comp)); }
  for (const k of lower.matchAll(new RegExp(`\\b${CNT}\\s+${KID_NOUN}\\b`, 'g'))) { total += toCount(k[1]); parts.push(orig(k)); }
  if (parts.length) return { n: total, snippet: parts.join(' + ') };
  // 3) "for two" / "for 3", but not "for two weeks", "for one checked bag", "for one way".
  const forN = lower.match(new RegExp(`\\bfor ${CNT_NO_ARTICLE}\\b(?!\\s*(?:-|bags?|checked|suitcases?|carry|stops?|nights?|days?|weeks?|months?|years?|hours?|hrs?|h\\b|layovers?|way|usd|dollars?|bucks|k\\b|%|am\\b|pm\\b))`));
  if (forN) return { n: toCount(forN[1]), snippet: orig(forN) };
  const solo = lower.match(/\b(?:solo|just me|only me|by myself|on my own|alone|single traveller?)\b/);
  if (solo) return { n: 1, snippet: orig(solo) };
  return null;
}

export function parseRequest(raw: string, answers: Answers = {}): ParseResult {
  const text = raw.replace(/\s+/g, ' ').trim();
  const lower = text.toLowerCase();
  const orig = (m: RegExpMatchArray) => text.slice(m.index ?? 0, (m.index ?? 0) + m[0].length);
  const d: PolicyDraft = { ...EMPTY_DRAFT };
  const fields: ParsedField[] = [];
  const clar: Clarification[] = [];
  const warns: (ParseWarning & { at: number })[] = [];
  const warn = (m: RegExpMatchArray | null, message: string) => { if (m) warns.push({ phrase: orig(m), message, at: m.index ?? 0 }); };
  const put = (key: keyof PolicyDraft, label: string, value: string, source: FieldSource, snippet?: string) => {
    (d as unknown as Record<string, unknown>)[key] = value;
    fields.push({ key, label, value, source, snippet });
  };
  const miss = (key: FieldKey, label: string) => fields.push({ key, label, value: '', source: 'missing' });

  // Named cities the demo catalog does not serve. Role is guessed from "from X" / "to X" / "X to ...".
  // A bare city with no "from"/"to" cue is read as the destination unless one is already named.
  const knownDest = /\b(dub|lhr|cdg|ams|fra|mad|lis)\b/.test(lower) || DEST_NAMES.some(([re]) => re.test(lower));
  let badOrigin: string | null = null; let badDest: string | null = null;
  const cityHits = UNSUPPORTED_CITIES
    .flatMap((c) => [...lower.matchAll(new RegExp(`\\b${c}\\b`, 'g'))].slice(0, 1))
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  for (const m of cityHits) {
    const at = m.index ?? 0;
    const before = lower.slice(Math.max(0, at - 14), at);
    const after = lower.slice(at + m[0].length, at + m[0].length + 6);
    const name = titleCase(m[0]);
    const role = /\b(?:to|into|in|visit|visiting|towards?)\s+$/.test(before) ? 'destination'
      : /\bfrom\s+$/.test(before) || /^\s*(?:to\b|->|-|–)/.test(after) ? 'origin'
      : !knownDest && !badDest ? 'destination' : 'origin';
    if (role === 'origin') {
      badOrigin ??= name;
      warn(m, `${name} isn't in the demo catalog (ORD, MDW, JFK origins), so it was not used as the origin.`);
    } else {
      badDest ??= name;
      warn(m, `${name} isn't in the demo catalog (${DEST_CODES.join(', ')} destinations), so it was not used as the destination.`);
    }
  }

  // Origin
  let origin: string | null = null; let oSrc: FieldSource = 'text'; let oSnip = '';
  const oc = lower.match(/\b(ord|mdw|jfk)\b/);
  const originOpts = ORIGIN_CODES.map((c) => ({ value: c, label: c }));
  if (answers.origin && ORIGIN_CODES.includes(answers.origin)) { origin = answers.origin; oSrc = 'answer'; oSnip = 'your answer'; }
  else if (oc) { origin = oc[1].toUpperCase(); oSnip = oc[0]; }
  else if (/o'?hare/.test(lower)) { origin = 'ORD'; oSnip = "O'Hare"; }
  else if (/midway/.test(lower)) { origin = 'MDW'; oSnip = 'Midway'; }
  else if (/new york|\bnyc\b/.test(lower)) { origin = 'JFK'; oSnip = 'New York'; }
  else if (/chicago/.test(lower)) {
    clar.push({ id: 'origin', question: "Did you mean Chicago O'Hare (ORD) or Chicago Midway (MDW)?", options: [{ value: 'ORD', label: "O'Hare (ORD)" }, { value: 'MDW', label: 'Midway (MDW)' }] });
  } else if (badOrigin) {
    clar.push({ id: 'origin', question: `${badOrigin} isn't in the demo catalog (ORD, MDW, JFK origins). Which supported origin airport should FlyLow use instead?`, options: originOpts });
  } else clar.push({ id: 'origin', question: 'Which origin airport? The demo catalog serves ORD, MDW and JFK.', options: originOpts });
  if (origin) put('origin', 'Origin', origin, oSrc, oSnip); else miss('origin', 'Origin');

  // Destination
  let dest: string | null = null; let dSrc: FieldSource = 'text'; let dSnip = '';
  const dcode = lower.match(/\b(dub|lhr|cdg|ams|fra|mad|lis)\b/);
  if (answers.destination && DEST_OPTIONS.some((o) => o.value === answers.destination)) { dest = answers.destination; dSrc = 'answer'; dSnip = 'your answer'; }
  else if (dcode) { dest = dcode[1].toUpperCase(); dSnip = dcode[0]; }
  else {
    for (const [re, code] of DEST_NAMES) { const m = lower.match(re); if (m) { dest = code; dSnip = m[0]; break; } }
  }
  if (dest) put('destination', 'Destination', dest, dSrc, dSnip);
  else {
    miss('destination', 'Destination');
    clar.push({
      id: 'destination',
      question: badDest
        ? `${badDest} isn't in the demo catalog (${DEST_CODES.join(', ')} destinations). Where to instead? Only these demo destinations are available.`
        : 'Where to? Only these demo destinations are available.',
      options: DEST_OPTIONS,
    });
  }

  // Relative dates are never converted (no guessing from today's date); they are flagged instead.
  const relDates = [...lower.matchAll(RELATIVE_DATE_RE)];
  for (const m of relDates) warn(m, "Relative dates aren't converted to calendar dates (FlyLow doesn't guess from today's date). Set exact dates in the questions below.");
  const firstRel = relDates[0] ? orig(relDates[0]) : null;

  // Dates
  const phrases = extractDatePhrases(text);
  let outP: Phrase | undefined; let retP: Phrase | undefined;
  let prevEnd = 0;
  for (const p of phrases) {
    const between = text.slice(Math.max(prevEnd, p.index - 40), p.index).toLowerCase();
    const isRet = /return|back|home/.test(between);
    if (isRet && !retP) retP = p; else if (!outP && !isRet) outP = p; else if (!retP) retP = p;
    prevEnd = p.end;
  }
  const yearAns = answers.year && /^20\d{2}$/.test(answers.year.trim()) ? answers.year.trim() : null;
  const needsYear = [outP, retP].some((p) => p && p.year === undefined);
  if (needsYear && !yearAns) {
    clar.push({
      id: 'year', question: 'Which year? A year is required; no date is guessed.', custom: 'year',
      options: [{ value: DEMO_DEFAULT_YEAR, label: `Use demo default ${DEMO_DEFAULT_YEAR} (confirm)` }],
    });
  }
  const resolve = (p: Phrase | undefined, role: 'outbound' | 'return', label: string, a: keyof PolicyDraft, b: keyof PolicyDraft) => {
    if (!p) {
      const given = validPair(answers[role]);
      if (given) { put(a, `${label} start`, given[0], 'answer', 'your answer'); put(b, `${label} end`, given[1], 'answer', 'your answer'); return; }
      miss(a, `${label} start`); miss(b, `${label} end`);
      const lead = role === 'outbound' && firstRel ? `"${firstRel}" is a relative date and FlyLow doesn't guess calendar dates. ` : '';
      clar.push({
        id: role, custom: 'range',
        question: `${lead}When is the ${role} window? Name a month and days, e.g. "May 20-27, 2027", or enter a range as YYYY-MM-DD/YYYY-MM-DD.`,
        options: [{ value: DEMO_WINDOWS[role].value, label: `Use demo window ${DEMO_WINDOWS[role].label} (confirm)` }],
      });
      return;
    }
    const y = p.year ?? (yearAns ? Number(yearAns) : null);
    const ans = validPair(answers[role]);
    if (ans) { put(a, `${label} start`, ans[0], 'answer', 'your answer'); put(b, `${label} end`, ans[1], 'answer', 'your answer'); return; }
    if (y === null) { miss(a, `${label} start`); miss(b, `${label} end`); return; }
    const last = daysIn(y, p.month);
    const mk = (x: number, z: number) => `${iso(y, p.month, x)}/${iso(y, p.month, Math.min(z, last))}`;
    const lab = (x: number, z: number) => `${p.text.replace(/\s+\d.*$/, '').replace(/^(early|mid|late)[\s-]+/i, '')} ${x}-${Math.min(z, last)}, ${y}`;
    if (p.d1 !== undefined && !p.mod) {
      const e = p.d2 ?? p.d1;
      const s0 = iso(y, p.month, p.d1); const e0 = iso(y, p.month, e);
      if (isValidIsoDate(s0) && isValidIsoDate(e0) && e0 >= s0) { put(a, `${label} start`, s0, 'text', p.text); put(b, `${label} end`, e0, 'text', p.text); return; }
      miss(a, `${label} start`); miss(b, `${label} end`);
      clar.push({ id: role, question: `"${p.text}" is not a real date range. Pick one.`, options: [{ value: mk(1, 31), label: `Whole month (${lab(1, 31)})` }] });
      return;
    }
    miss(a, `${label} start`); miss(b, `${label} end`);
    const opts = p.mod === 'late' ? [[20, 27, ' (demo default)'], [20, 31, '']] : p.mod === 'mid' ? [[10, 17, ' (demo default)'], [10, 20, ''], [8, 22, '']] : p.mod === 'early' ? [[1, 10, ' (demo default)'], [1, 15, '']] : [[1, 31, ' (whole month)']];
    clar.push({
      id: role, question: p.mod ? `Which exact days do you mean by "${p.text}"? Choose, or set exact dates in the JSON.` : `Do you mean all of "${p.text}"? Choose, or set exact dates in the JSON.`,
      options: (opts as [number, number, string][]).map(([x, z, s]) => ({ value: mk(x, z), label: `${lab(x, z)}${s}` })),
    });
  };
  resolve(outP, 'outbound', 'Outbound', 'outboundStart', 'outboundEnd');
  resolve(retP, 'return', 'Return', 'returnStart', 'returnEnd');
  warn(lower.match(/\bone[\s-]?way\b/), 'FlyLow v2 searches round trips only, so a return window is still required.');

  // Budget
  const bm = answers.budget && /^\d+(\.\d{1,2})?$/.test(answers.budget.trim()) ? [answers.budget, answers.budget] : (text.match(/(?:under|below|less than|max(?:imum)?|up to|budget(?: of)?|within|<)\s*\$?\s*(\d[\d,]*(?:\.\d{1,2})?)/i) ?? text.match(/\$\s*(\d[\d,]*(?:\.\d{1,2})?)/));
  if (bm) put('budgetUsd', 'Max total (USD)', bm[1].replace(/,/g, ''), answers.budget ? 'answer' : 'text', bm[0]);
  else { miss('budgetUsd', 'Max total (USD)'); clar.push({ id: 'budget', question: 'What is the maximum all-in total in USD?', options: [], custom: 'number' }); }
  warn(lower.match(/€|£|\beuros?\b|\bpounds?\b|\bgbp\b|\beur\b/), 'Budgets are read in US dollars only; any amount was treated as USD. Check the Max total.');
  warn(lower.match(/\bper (?:person|head|traveller?|ticket|way)\b|\beach(?: way)?\b|\bpp\b/), 'The budget is one all-in round-trip total for all travelers; per-person or per-direction amounts are not supported. Check the Max total.');

  // Travelers (search-form value, not part of the policy JSON)
  let passengers: number | null = 1;
  const tAns = answers.travelers?.trim();
  const tFound = extractTravelers(text);
  if (tAns && /^\d$/.test(tAns) && Number(tAns) >= 1) {
    passengers = Number(tAns);
    fields.push({ key: 'passengers', label: 'Travelers', value: tAns, source: 'answer', snippet: 'your answer' });
  } else if (tFound && Number.isInteger(tFound.n) && tFound.n >= 1 && tFound.n <= 9) {
    passengers = tFound.n;
    fields.push({ key: 'passengers', label: 'Travelers', value: String(tFound.n), source: 'text', snippet: tFound.snippet });
  } else if (tFound) {
    passengers = null;
    miss('passengers', 'Travelers');
    clar.push({
      id: 'travelers', custom: 'count',
      question: `"${tFound.snippet}" is outside what the demo supports (1-9 travelers per search). How many travelers should FlyLow search for?`,
      options: ['1', '2', '3', '4'].map((v) => ({ value: v, label: v })),
    });
  } else fields.push({ key: 'passengers', label: 'Travelers', value: '1', source: 'assumed' });
  warn(lower.match(new RegExp(`\\b${KID_NOUN}\\b|\\blap infant\\b`)), "Child and infant fares aren't modelled in this demo. Everyone is counted as a full-fare traveler, so check the Travelers count.");

  // Cabin (search-form value). "basic economy" is a fare rule, not a cabin.
  let cabin: Cabin = 'economy';
  const bus = lower.match(/\bbusiness[\s-]*(?:class|cabin|seats?)\b|\b(?:in|fly|flying) business\b|\bbiz class\b/);
  const prem = lower.match(/\bpremium(?:[\s-]+(?:economy|cabin|class))?\b/);
  const eco = lower.match(/(?<!basic[\s-])\b(?:economy|coach)(?:[\s-]class)?\b/);
  const cm = bus ?? prem ?? eco;
  if (cm) {
    cabin = bus ? 'business' : prem ? 'premium' : 'economy';
    fields.push({ key: 'cabin', label: 'Cabin', value: cabin, source: 'text', snippet: orig(cm) });
  } else fields.push({ key: 'cabin', label: 'Cabin', value: cabin, source: 'assumed' });
  warn(lower.match(/\bfirst[\s-]class\b/), "First class isn't in the demo catalog (economy, premium economy and business only). The cabin was not set from it; change it in the search form if needed.");

  // Bags
  const nb = lower.match(/\bno (?:checked )?bags?\b|carry-?on only/);
  const pb = lower.match(/\b(one|two|three|a|\d)\s+(?:checked\s+)?(?:bags?|suitcases?)\b/);
  if (nb) put('checkedBags', 'Checked bags', '0', 'text', nb[0]);
  else if (pb) put('checkedBags', 'Checked bags', String(NUMWORDS[pb[1]] ?? Number(pb[1])), 'text', pb[0]);
  else put('checkedBags', 'Checked bags', '0', 'assumed');

  const tog = (key: 'allowBasicEconomy' | 'allowSelfTransfer' | 'allowOvernight', label: string, no: RegExp, yes: RegExp) => {
    const n = lower.match(no); const y = lower.match(yes);
    if (n) { put(key, label, '', 'text', n[0]); d[key] = false; }
    else if (y) { put(key, label, '', 'text', y[0]); d[key] = true; }
    else { put(key, label, '', 'assumed'); d[key] = false; }
    fields[fields.length - 1].value = d[key] ? 'allowed' : 'blocked';
  };
  tog('allowBasicEconomy', 'Basic economy', /(?:no|avoid|not|without|exclude) basic/, /allow basic|basic(?: economy)? (?:is )?(?:ok|fine|okay)/);
  tog('allowSelfTransfer', 'Self-transfer', /(?:no|avoid|without) self[- ]?transfer/, /self[- ]?transfer (?:is )?(?:ok|fine|allowed)|allow self/);
  tog('allowOvernight', 'Overnight layover', /(?:no|avoid|without) overnight/, /overnight (?:is )?(?:ok|fine|allowed)|allow overnight/);

  // Stops
  let stops: string | null = null; let ss = '';
  if (/non-?stop|\bdirect\b/.test(lower)) { stops = '0'; ss = 'nonstop'; }
  else { const sm = lower.match(/\b(one|two|zero|no|\d)\s+stops?\b/); if (sm) { stops = String(NUMWORDS[sm[1]] ?? Number(sm[1])); ss = sm[0]; } }
  if (stops !== null) { put('maxStopsOutbound', 'Max stops outbound', stops, 'text', ss); put('maxStopsReturn', 'Max stops return', stops, 'text', ss); }
  else { put('maxStopsOutbound', 'Max stops outbound', '1', 'assumed'); put('maxStopsReturn', 'Max stops return', '1', 'assumed'); }

  const lm = lower.match(/(\d+(?:\.\d+)?)[\s-]*(?:hour|hr|h)s?\s+(?:max\s+)?layover/) ?? lower.match(/layover (?:of |under |max |up to |at most )?(\d+(?:\.\d+)?)/);
  if (lm) put('maxLayoverHours', 'Max layover (h)', lm[1], 'text', lm[0]); else put('maxLayoverHours', 'Max layover (h)', '4', 'assumed');

  // Features the demo fare data cannot honour.
  for (const [re, label] of FEATURES) warn(lower.match(re), `${label} isn't in the demo fare data, so this was not turned into a rule and nothing was checked for it.`);

  const warnings = warns.sort((a, b) => a.at - b.at).map(({ phrase, message }) => ({ phrase, message }));
  const complete = clar.length === 0 && validatePolicy(d).ok;
  return { draft: d, fields, clarifications: clar, warnings, trip: { passengers, cabin }, complete };
}
