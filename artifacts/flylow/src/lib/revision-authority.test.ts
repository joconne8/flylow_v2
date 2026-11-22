// Revision tests for peer feedback: single-use approvals, consistent limits, and persisted "used" state.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, evaluateAll, settingsToPolicy, settingsToQuery } from './results';
import { createProviders, type FlightProvider } from './providers';
import {
  authorityState, createAuthority, markAuthorityUsed, revokeAuthority, runPurchase, validatePurchase, type Authority,
} from './authority';
import { emptyState, parseStoredState, serializeState, STORE_VERSION } from './store';
import type { BookingReceipt, FlightOffer } from './types';

const now = new Date('2026-10-14T03:00:00Z');
const policyResult = settingsToPolicy(DEFAULT_SETTINGS);
if (!policyResult.ok) throw new Error('Invalid demo defaults');
const policy = policyResult.policy;
const scope = { passengers: 1, cabin: 'economy' as const, airlines: [] as string[] };

function authority(capCents = 65000, threshold = 62500): Authority {
  const a = createAuthority({ policy, scope, expiresAt: '2027-04-30', spendCapCents: capCents, confirmThresholdCents: threshold }, now);
  if (!a.ok) throw new Error(a.errors.join('; '));
  return a.authority;
}
const vault = { connected: true, vaultRef: 'vault_pay_demo_4242', travelerLabel: 'Demo Traveler', cardDisplay: 'Visa ending 4242' };
function purchase(provider: FlightProvider, offer: FlightOffer, auth: Authority, existingReceipts: BookingReceipt[] = []) {
  return runPurchase({ provider, offer, authority: auth, now, scenario: 'unchanged', confirmed: false, vault, existingReceipts });
}

/** Two different demo offers that both match every rule under DEFAULT_SETTINGS and book without confirmation. */
async function twoMatches() {
  const providers = createProviders();
  const offers = await providers.demo.searchFlights(settingsToQuery(DEFAULT_SETTINGS));
  const ev = evaluateAll(offers, DEFAULT_SETTINGS);
  assert.equal(ev.ok, true);
  const auth = authority();
  const bookable = (ev.ok ? ev.explained : [])
    .filter((e) => e.verdict === 'match')
    .map((e) => e.offer)
    .filter((o) => validatePurchase({ authority: auth, offer: o, now, vaultConnected: true, confirmed: false }).decision === 'BOOK');
  const first = bookable.find((o) => o.fixtureId === 'A') ?? bookable[0];
  assert.ok(first, 'expected at least one bookable match');
  // Prefer a real second match; otherwise derive one from the first with a new id and a slightly higher price.
  const second = bookable.find((o) => o.id !== first.id) ?? { ...first, id: `${first.id}-alt`, totalCents: first.totalCents + 1000, fixtureId: undefined };
  return { providers, first, second };
}

/** Wraps a provider and counts calls, so a blocked attempt can be shown to make no provider call. */
function spy(p: FlightProvider) {
  const calls = { price: 0, order: 0 };
  const wrapped: FlightProvider = {
    searchFlights: (q) => p.searchFlights(q),
    priceOffer: (id, o) => { calls.price++; return p.priceOffer(id, o); },
    createOrder: (r) => { calls.order++; return p.createOrder(r); },
  };
  return { wrapped, calls };
}

test('single use: a second, different offer under the same approval is BLOCKED with no new receipt', async () => {
  const { providers, first, second } = await twoMatches();
  assert.notEqual(first.id, second.id);
  const auth = authority();
  const one = await purchase(providers.demo, first, auth);
  assert.equal(one.outcome, 'BOOKED');
  const receipt = one.receipt as BookingReceipt;
  assert.equal(receipt.authorityId, auth.id);

  const { wrapped, calls } = spy(providers.demo);
  const two = await purchase(wrapped, second, auth, [receipt]);
  assert.equal(two.outcome, 'BLOCKED');
  assert.equal(two.receipt, null);
  assert.equal(calls.price, 0, 'no reprice call for a used approval');
  assert.equal(calls.order, 0, 'no order call for a used approval');
  assert.match(two.reason ?? '', new RegExp(`already used for booking ${receipt.reference}`));
  assert.match(two.reason ?? '', /Approve a new authority to book again/);
  assert.ok(two.audit.some((e) => e.kind === 'authority.used' && e.message.includes(receipt.reference)));
  assert.equal(two.gate?.decision, 'BLOCK');
  assert.equal(two.gate?.checks.find((c) => c.id === 'approval')?.status, 'fail');
});

test('single use: even without receipts, an approval marked used is BLOCKED and the gate approval check fails', async () => {
  const { providers, first, second } = await twoMatches();
  const used = markAuthorityUsed(authority(), { id: 'rcpt_x', createdAt: now.toISOString() });
  const r = await purchase(providers.demo, second, used);
  assert.equal(r.outcome, 'BLOCKED');
  assert.equal(r.receipt, null);
  const gate = validatePurchase({ authority: used, offer: first, now, vaultConnected: true, confirmed: false });
  assert.equal(gate.decision, 'BLOCK');
  const approval = gate.checks.find((c) => c.id === 'approval');
  assert.equal(approval?.status, 'fail');
  assert.match(approval?.detail ?? '', /already used/);
});

test('same offer twice under one approval still returns DUPLICATE with the original receipt', async () => {
  const { providers, first } = await twoMatches();
  const auth = authority();
  const one = await purchase(providers.demo, first, auth);
  assert.equal(one.outcome, 'BOOKED');
  const receipt = one.receipt as BookingReceipt;
  const again = await purchase(providers.demo, first, markAuthorityUsed(auth, receipt), [receipt]);
  assert.equal(again.outcome, 'DUPLICATE');
  assert.equal(again.receipt, receipt);
  assert.equal(again.receipt?.reference, receipt.reference);
});

test('limits: cap above trip max and threshold above cap are rejected; equal values are allowed', () => {
  assert.equal(policy.budgetCents, 65000);
  const make = (cap: number, th: number) => createAuthority({ policy, scope, expiresAt: '2027-04-30', spendCapCents: cap, confirmThresholdCents: th }, now);

  const capTooHigh = make(100000, 62500);
  assert.equal(capTooHigh.ok, false);
  if (!capTooHigh.ok) {
    const msg = capTooHigh.errors.find((e) => e.startsWith('Spending cap'));
    assert.ok(msg, capTooHigh.errors.join('; '));
    assert.match(msg, /\$1,000/);
    assert.match(msg, /\$650/);
    assert.match(msg, /Lower the cap to \$650 or less/);
  }

  const thTooHigh = make(65000, 200000);
  assert.equal(thTooHigh.ok, false);
  if (!thTooHigh.ok) {
    const msg = thTooHigh.errors.find((e) => e.startsWith('Confirmation threshold'));
    assert.ok(msg, thTooHigh.errors.join('; '));
    assert.match(msg, /\$2,000/);
    assert.match(msg, /\$650/);
    assert.match(msg, /never ask you to confirm/);
  }

  // The classmate's exact case: both wrong at once reports both problems.
  const both = make(100000, 200000);
  assert.equal(both.ok, false);
  if (!both.ok) {
    assert.ok(both.errors.some((e) => e.startsWith('Spending cap')));
    assert.ok(both.errors.some((e) => e.startsWith('Confirmation threshold')));
  }

  const equal = make(65000, 65000);
  assert.equal(equal.ok, true, equal.ok ? '' : equal.errors.join('; '));
  assert.equal(make(60000, 55000).ok, true);
});

test('authorityState reports used after usedAt is set; revoked and invalidated still win', () => {
  const base = authority();
  assert.equal(authorityState(base, now, true), 'active');
  assert.equal(base.usedAt, null);
  const used = markAuthorityUsed(base, { id: 'rcpt_1', createdAt: now.toISOString() });
  assert.equal(used.usedReceiptId, 'rcpt_1');
  assert.equal(authorityState(used, now, true), 'used');
  assert.equal(authorityState(used, now, false), 'used');
  assert.equal(authorityState(revokeAuthority(used, now), now, true), 'revoked');
  assert.equal(authorityState({ ...used, invalidatedAt: now.toISOString() }, now, true), 'invalidated');
  // First booking wins: marking again keeps the original receipt.
  assert.equal(markAuthorityUsed(used, { id: 'rcpt_2', createdAt: now.toISOString() }).usedReceiptId, 'rcpt_1');
});

test('store round-trip keeps usedAt; legacy authority JSON without usedAt loads as unused', () => {
  const used = markAuthorityUsed(authority(), { id: 'rcpt_1', createdAt: now.toISOString() });
  const loaded = parseStoredState(serializeState({ ...emptyState(), authorities: [used] }));
  assert.equal(loaded.authorities.length, 1);
  assert.equal(loaded.authorities[0].usedAt, now.toISOString());
  assert.equal(loaded.authorities[0].usedReceiptId, 'rcpt_1');
  assert.equal(authorityState(loaded.authorities[0], now, true), 'used');

  const legacy: Record<string, unknown> = { ...authority() };
  delete legacy.usedAt;
  delete legacy.usedReceiptId;
  const raw = JSON.stringify({ version: STORE_VERSION, authorities: [legacy] });
  const old = parseStoredState(raw);
  assert.equal(old.authorities.length, 1);
  assert.equal(old.recovered, false);
  assert.equal(old.authorities[0].usedAt, null);
  assert.equal(old.authorities[0].usedReceiptId, null);
  assert.equal(authorityState(old.authorities[0], now, true), 'active');
});
