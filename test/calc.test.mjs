import { test } from "node:test";
import assert from "node:assert/strict";
import { simulate, progressiveTax, RULES } from "../public/calc.js";

const base = { monthly: 200, years: 20, annualReturn: 0.06 };
const close = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);

test("Spanish savings scale matches the 2026 brackets", () => {
  close(progressiveTax(6000, RULES.ES.brackets), 1140, 0.01);
  close(progressiveTax(50000, RULES.ES.brackets), 1140 + 44000 * 0.21, 0.01);
  close(progressiveTax(400000, RULES.ES.brackets), 1140 + 9240 + 34500 + 27000 + 30000, 0.01);
});

test("zero return means no tax and no difference in Ireland and Spain", () => {
  for (const c of ["IE", "ES"]) {
    const r = simulate(c, { ...base, annualReturn: 0, esEligible: true });
    close(r.ordinary.net, r.contributed);
    close(r.account.net, r.contributed);
  }
});

test("Polish OKI charges asset tax even without a gain", () => {
  const r = simulate("PL", { ...base, monthly: 800, annualReturn: 0 });
  close(r.ordinary.net, r.contributed);
  assert.ok(r.account.net < r.contributed);
});

test("qualifying Polish assets below 100,000 zl pay nothing in an OKI", () => {
  const r = simulate("PL", { monthly: 300, years: 10, annualReturn: 0.05, plQualifying: true });
  assert.equal(Math.round(r.taxesAccount), 0);
});

test("a global ETF is not eligible for the Spanish account, so nothing changes", () => {
  const r = simulate("ES", base);
  close(r.difference, 0);
});

test("a global ETF above the Spanish cap still shows no benefit", () => {
  const r = simulate("ES", { monthly: 1000, years: 20, annualReturn: 0.06 });
  assert.equal(r.capped, true);
  close(r.difference, 0);
});

test("Spanish gains above the cap are taxed in one savings base with the account gain", () => {
  const r = simulate("ES", { monthly: 1000, years: 20, annualReturn: 0.06, esEligible: true });
  assert.ok(r.difference > 0 && r.difference < 20000, String(r.difference));
});

test("Spanish exemption needs five years", () => {
  const short = simulate("ES", { ...base, years: 4, esEligible: true });
  close(short.difference, 0);
  const long = simulate("ES", { ...base, years: 10, esEligible: true });
  assert.ok(long.difference > 0);
});

test("Irish account beats the ordinary account for a long savings plan", () => {
  const r = simulate("IE", base);
  assert.ok(r.difference > 0);
  assert.equal(r.capped, false);
});

test("Irish contributions above 12,000 a year go to an ordinary account", () => {
  const r = simulate("IE", { ...base, monthly: 1500 });
  assert.equal(r.capped, true);
});

test("Irish ordinary account with deemed disposal ends close to a single 35% exit tax", () => {
  // with credits the total tax should be within 15% of a plain 35% charge on the final gain
  const r = simulate("IE", base);
  const grossValue = r.ordinary.net + r.taxesOrdinary;
  const plain = (grossValue - r.contributed) * 0.35;
  assert.ok(r.taxesOrdinary >= plain * 0.85 && r.taxesOrdinary <= plain * 1.15, `${r.taxesOrdinary} vs ${plain}`);
});

test("bad input is rejected with a clear message", () => {
  assert.throws(() => simulate("IE", { ...base, monthly: 0 }), /monthly amount/);
  assert.throws(() => simulate("IE", { ...base, years: 80 }), /1 and 40 years/);
  assert.throws(() => simulate("XX", base), /No rules/);
});
