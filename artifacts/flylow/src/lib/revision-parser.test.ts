import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRequest, type ParseResult } from './nlParse';
import { DEFAULT_SETTINGS, draftToSettings } from './results';

const EXAMPLE = 'Find me a cheap flight from Chicago to Dublin in late May, returning mid August, under $650, one checked bag, no basic economy.';
const field = (r: ParseResult, key: string) => r.fields.find((f) => f.key === key);
const clar = (r: ParseResult, id: string) => r.clarifications.find((c) => c.id === id);
const warned = (r: ParseResult, re: RegExp) => r.warnings.some((w) => re.test(w.phrase) || re.test(w.message));

test('peer case: Boston to Tokyo next week for 2 people is flagged, not silently dropped', () => {
  const r = parseRequest('Boston to Tokyo next week for 2 people, under $300, nonstop');
  assert.equal(r.complete, false);
  assert.equal(r.trip.passengers, 2);
  assert.equal(field(r, 'passengers')?.source, 'text');
  assert.equal(field(r, 'passengers')?.value, '2');
  assert.equal(r.draft.budgetUsd, '300');
  assert.equal(r.draft.maxStopsOutbound, '0');
  assert.equal(r.draft.maxStopsReturn, '0');
  assert.match(clar(r, 'origin')?.question ?? '', /Boston isn't in the demo catalog \(ORD, MDW, JFK origins\)/);
  assert.match(clar(r, 'destination')?.question ?? '', /Tokyo isn't in the demo catalog/);
  assert.match(clar(r, 'outbound')?.question ?? '', /"next week" is a relative date/);
  assert.ok(clar(r, 'return'));
  assert.ok(r.warnings.some((w) => w.phrase === 'Boston' && /origin/.test(w.message)));
  assert.ok(r.warnings.some((w) => w.phrase === 'Tokyo' && /destination/.test(w.message)));
  assert.ok(r.warnings.some((w) => w.phrase === 'next week' && /Relative dates/.test(w.message)));
  assert.equal(r.draft.origin, '');
  assert.equal(r.draft.destination, '');
});

test('default Chicago to Dublin example keeps its previous questions and assumes 1 traveler', () => {
  const r = parseRequest(EXAMPLE);
  assert.equal(r.complete, false);
  assert.deepEqual(r.clarifications.map((c) => c.id), ['origin', 'year']);
  assert.match(clar(r, 'origin')?.question ?? '', /O'Hare \(ORD\) or Chicago Midway \(MDW\)/);
  // Once the year is confirmed, the exact-day questions for "late May" / "mid August" appear, as before.
  const withYear = parseRequest(EXAMPLE, { year: '2027' });
  assert.deepEqual(withYear.clarifications.map((c) => c.id), ['origin', 'outbound', 'return']);
  assert.equal(clar(withYear, 'outbound')?.options[0].value, '2027-05-20/2027-05-27');
  assert.equal(clar(withYear, 'return')?.options[0].value, '2027-08-10/2027-08-17');
  assert.deepEqual(r.warnings, []);
  assert.equal(r.trip.passengers, 1);
  assert.equal(field(r, 'passengers')?.source, 'assumed');
  assert.equal(r.trip.cabin, 'economy');
  assert.equal(field(r, 'cabin')?.source, 'assumed', '"no basic economy" is a fare rule, not a cabin choice');
  const final = parseRequest(EXAMPLE, { origin: 'ORD', year: '2027', outbound: '2027-05-20/2027-05-27', return: '2027-08-10/2027-08-17' });
  assert.equal(final.complete, true);
  assert.equal(final.draft.budgetUsd, '650');
});

test('traveler phrases: companions, families, solo, and out-of-range counts', () => {
  const cases: [string, number][] = [
    ['me and my wife to Paris', 2], ['my husband and I want London', 2], ['family of four to Dublin', 4],
    ['3 passengers to Madrid', 3], ['two adults to Lisbon', 2], ['for two, to Amsterdam', 2], ['solo trip to Paris', 1],
    ['just me, Frankfurt', 1], ['2 travelers to Europe', 2],
  ];
  for (const [t, n] of cases) {
    const r = parseRequest(t);
    assert.equal(r.trip.passengers, n, t);
    assert.equal(field(r, 'passengers')?.source, 'text', t);
  }
  assert.equal(parseRequest('to Paris for two weeks').trip.passengers, 1, '"for two weeks" is a duration');
  assert.equal(parseRequest('to Paris for one checked bag').trip.passengers, 1);

  const big = parseRequest('12 people from ORD to DUB');
  assert.equal(big.trip.passengers, null);
  assert.equal(field(big, 'passengers')?.source, 'missing');
  const q = clar(big, 'travelers');
  assert.ok(q);
  assert.equal(q.custom, 'count');
  assert.match(q.question, /"12 people" is outside what the demo supports \(1-9 travelers/);
  const answered = parseRequest('12 people from ORD to DUB', { travelers: '4' });
  assert.equal(answered.trip.passengers, 4);
  assert.equal(field(answered, 'passengers')?.source, 'answer');
  assert.ok(!clar(answered, 'travelers'));
  assert.ok(clar(parseRequest('12 people from ORD to DUB', { travelers: '15' }), 'travelers'), 'invalid answers re-ask');
  assert.ok(clar(parseRequest('zero passengers ORD to DUB'), 'travelers'), 'a count of 0 is also out of range');
});

test('kids are counted as travelers with a fare warning', () => {
  const r = parseRequest('me and my wife and two kids to Dublin');
  assert.equal(r.trip.passengers, 4);
  assert.ok(warned(r, /Child and infant fares aren't modelled/));
  const noCount = parseRequest('ORD to DUB with the kids');
  assert.equal(noCount.trip.passengers, 1);
  assert.equal(field(noCount, 'passengers')?.source, 'assumed');
  assert.ok(warned(noCount, /Child and infant/));
});

test('cabin: business and premium are applied, first class is flagged', () => {
  const b = parseRequest('ORD to LHR in business class');
  assert.equal(b.trip.cabin, 'business');
  assert.equal(field(b, 'cabin')?.source, 'text');
  assert.equal(parseRequest('ORD to LHR premium economy').trip.cabin, 'premium');
  assert.equal(parseRequest('ORD to LHR economy').trip.cabin, 'economy');
  const f = parseRequest('ORD to LHR first class');
  assert.equal(f.trip.cabin, 'economy');
  assert.equal(field(f, 'cabin')?.source, 'assumed');
  assert.ok(f.warnings.some((w) => /first class/i.test(w.phrase) && /isn't in the demo catalog/.test(w.message)));
});

test('one way, relative dates and unsupported features are listed as warnings', () => {
  const text = 'One way ORD to DUB tomorrow, window seat, refundable, with my dog, wifi, lounge, vegetarian meal, under $500';
  const r = parseRequest(text);
  assert.ok(warned(r, /round trips only/));
  assert.ok(warned(r, /Relative dates/));
  assert.match(clar(r, 'outbound')?.question ?? '', /"tomorrow" is a relative date/);
  for (const label of ['Seat choice', 'Refund and change rules', 'Pet travel', 'Wi-Fi', 'Lounge access', 'Meals']) {
    assert.ok(r.warnings.some((w) => w.message.startsWith(label)), label);
  }
  for (const t of ['this weekend', 'in 3 weeks', 'next month']) assert.ok(warned(parseRequest(`ORD to DUB ${t}`), /Relative dates/), t);
  // Warnings come out in the order the phrases appear in the text.
  const at = r.warnings.map((w) => text.indexOf(w.phrase));
  assert.ok(at.every((x) => x >= 0));
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
});

test('empty input does not crash and asks for everything required', () => {
  const r = parseRequest('');
  assert.equal(r.complete, false);
  for (const id of ['origin', 'destination', 'outbound', 'return', 'budget']) assert.ok(clar(r, id), id);
  assert.deepEqual(r.warnings, []);
  assert.equal(r.trip.passengers, 1);
});

test('fully specified sentence is complete and carries travelers and cabin into the form', () => {
  const r = parseRequest('ORD to DUB, May 20-27, 2027, returning August 10-17, 2027, under $650, for 2 travelers, premium economy, 1 checked bag');
  assert.deepEqual(r.clarifications, []);
  assert.equal(r.complete, true);
  assert.equal(r.trip.passengers, 2);
  assert.equal(r.draft.outboundStart, '2027-05-20');
  assert.equal(r.draft.returnEnd, '2027-08-17');
  const s = draftToSettings(r.draft, DEFAULT_SETTINGS, { passengers: r.trip.passengers, cabin: r.trip.cabin });
  assert.equal(s.passengers, 2);
  assert.equal(s.cabin, 'premium');
  // Existing two-argument callers keep the base values.
  const legacy = draftToSettings(r.draft, { ...DEFAULT_SETTINGS, passengers: 3 });
  assert.equal(legacy.passengers, 3);
  assert.equal(draftToSettings(r.draft, DEFAULT_SETTINGS, { passengers: 42 }).passengers, DEFAULT_SETTINGS.passengers);
});

test('relative-date and unsupported-city questions can be answered and parsing stays deterministic', () => {
  const t = 'Boston to Tokyo next week for 2 people, under $300, nonstop';
  assert.deepEqual(parseRequest(t), parseRequest(t));
  const r = parseRequest(t, { origin: 'ORD', destination: 'DUB', outbound: '2027-05-20/2027-05-27', return: '2027-08-10/2027-08-17' });
  assert.equal(r.complete, true);
  assert.equal(r.draft.origin, 'ORD');
  assert.equal(field(r, 'outboundStart')?.source, 'answer');
  assert.ok(r.warnings.length >= 3, 'warnings about the original text stay visible after answering');
});
