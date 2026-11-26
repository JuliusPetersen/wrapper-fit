// Savings plan simulator: ordinary securities account vs the new national investment account.
// Monthly contributions into one accumulating fund, everything sold at the end.
// Rules as of 26 Nov 2026; every constant cites its source in RULES.
// Simplifications are listed in ASSUMPTIONS and on the page.

export const RULES = {
  IE: {
    currency: "EUR",
    exitTax: 0.35, // ordinary account, Finance (No. 2) Bill 2026, from 1 Jan 2027
    deemedDisposalYears: 8, // kept for ordinary accounts
    accountRate: 0.01, // 1% a year on average value above the threshold
    accountThreshold: 50000,
    annualCap: 12000,
  },
  PL: {
    currency: "PLN",
    belka: 0.19, // 19% on gains at sale in an ordinary account
    rate2027: 0.0085, // Art. 43 OKI act: 0.85% for 2027
    // From 2028: 19% of the NBP reference rate on 31 Oct of the prior year, minimum 0.1% (Art. 25).
    // Default uses today's 3.75%: 0.19 * 3.75% = 0.7125%, rounded down to 0.71%.
    rateLater: 0.0071,
    exemptLimit: 100000, // Art. 26(1)(2): qualifying Polish assets, average value
  },
  ES: {
    currency: "EUR",
    // Base del ahorro 2026 (state scale): 19% to 6k, 21% to 50k, 23% to 200k, 27% to 300k, 30% above.
    brackets: [[6000, 0.19], [50000, 0.21], [200000, 0.23], [300000, 0.27], [Infinity, 0.30]],
    contributionCap: 150000, // contributions pending recovery
    holdYears: 5,
    fullExemptCap: 10000, // first 10,000 of qualifying gains exempt
    partialExempt: 0.20, // 20% of the remaining qualifying gain exempt
  },
};

export const ASSUMPTIONS = [
  "One accumulating fund, bought monthly, all sold at the end of the period; no withdrawals before.",
  "Taxes due during the period (Irish deemed disposal, Irish 1% and Polish asset tax) are paid by selling fund units, so they reduce later growth.",
  "Return is after fund costs; no broker fees (Trade Republic savings plans are free).",
  "Spain: no other savings income in the year of sale; full 2026 savings scale (19% to 30%).",
  "Ireland: deemed disposal taxes each monthly lot every 8 years; tax paid then is credited at the final sale.",
  "Poland: 0.85% in 2027, then the rate you set; the exemption is only modelled for funds that qualify (at least 70% Polish assets).",
];

function progressiveTax(amount, brackets) {
  let tax = 0, lower = 0;
  for (const [upper, rate] of brackets) {
    if (amount <= lower) break;
    tax += (Math.min(amount, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

function validate(p) {
  const errors = [];
  if (!(p.monthly > 0)) errors.push("Enter a monthly amount above zero.");
  if (!(p.years >= 1 && p.years <= 40)) errors.push("Choose between 1 and 40 years.");
  if (!(p.annualReturn > -0.5 && p.annualReturn < 0.3)) errors.push("Choose a yearly return between -50% and 30%.");
  if (errors.length) throw new RangeError(errors.join(" "));
}

// lots: [{cost, value, base, month}] ; base = cost basis for tax (after deemed disposal resets)
function grow(lots, g) {
  for (const l of lots) l.value *= 1 + g;
}

function sellFraction(lots, amount) {
  // pay an amount by selling pro rata across lots; returns amount actually paid
  const total = lots.reduce((s, l) => s + l.value, 0);
  if (total <= 0 || amount <= 0) return 0;
  const f = Math.min(1, amount / total);
  for (const l of lots) {
    l.value *= 1 - f;
    l.base *= 1 - f;
    l.cost *= 1 - f;
    if (l.credit) l.credit *= 1 - f;
  }
  return f * total;
}

export function simulate(country, params) {
  const p = { ...params };
  validate(p);
  const R = RULES[country];
  if (!R) throw new RangeError(`No rules for ${country}.`);
  const months = Math.round(p.years * 12);
  const g = Math.pow(1 + p.annualReturn, 1 / 12) - 1;
  const startYear = p.startYear || 2027;

  const ord = { lots: [], taxPaid: 0, series: [] };
  const acc = { lots: [], taxPaid: 0, series: [], overflow: { lots: [] }, note: null };
  let yearAvgAcc = 0, contribYear = 0;

  for (let m = 0; m < months; m++) {
    const yearIdx = Math.floor(m / 12);
    if (m % 12 === 0) { yearAvgAcc = 0; contribYear = 0; }

    // contributions at start of month
    ord.lots.push({ cost: p.monthly, value: p.monthly, base: p.monthly, credit: 0, month: m });
    let toAccount = p.monthly;
    if (country === "IE") {
      toAccount = Math.max(0, Math.min(p.monthly, R.annualCap - contribYear));
    }
    if (country === "ES") {
      const contributed = acc.lots.reduce((s, l) => s + l.cost, 0);
      toAccount = Math.max(0, Math.min(p.monthly, R.contributionCap - contributed));
    }
    contribYear += toAccount;
    if (toAccount > 0) acc.lots.push({ cost: toAccount, value: toAccount, base: toAccount, credit: 0, month: m });
    if (p.monthly - toAccount > 0) {
      acc.overflow.lots.push({ cost: p.monthly - toAccount, value: p.monthly - toAccount, base: p.monthly - toAccount, credit: 0, month: m });
    }

    grow(ord.lots, g); grow(acc.lots, g); grow(acc.overflow.lots, g);

    // Irish deemed disposal on ordinary lots (and on overflow above the cap)
    if (country === "IE") {
      for (const book of [ord, acc.overflow]) {
        for (const l of book.lots) {
          const age = m + 1 - l.month;
          if (age > 0 && age % (R.deemedDisposalYears * 12) === 0) {
            const gain = Math.max(0, l.value - l.base);
            const tax = gain * R.exitTax;
            l.value -= tax; // units sold to pay
            l.credit += tax;
            l.base = l.value;
            if (book === ord) ord.taxPaid += tax; else acc.taxPaid += tax;
          }
        }
      }
    }

    const accValue = acc.lots.reduce((s, l) => s + l.value, 0);
    yearAvgAcc += accValue / 12;

    // year end: annual account taxes
    const yearEnd = (m + 1) % 12 === 0 || m === months - 1;
    if (yearEnd) {
      const avg = yearAvgAcc; // average over the calendar year; the simulation always starts in January
      let tax = 0;
      if (country === "IE") tax = Math.max(0, avg - R.accountThreshold) * R.accountRate;
      if (country === "PL") {
        const rate = startYear + yearIdx === 2027 ? R.rate2027 : (p.plRateLater ?? R.rateLater);
        const base = p.plQualifying ? Math.max(0, avg - R.exemptLimit) : avg;
        tax = base * rate;
      }
      if (tax > 0) acc.taxPaid += sellFraction(acc.lots, tax);
      ord.series.push(net(country, "ord", ord, R, m + 1));
      acc.series.push(net(country, "acc", acc, R, m + 1, p));
    }
  }

  const contributed = p.monthly * months;
  const ordFinal = net(country, "ord", ord, R, months);
  const accFinal = net(country, "acc", acc, R, months, p);
  return {
    country, currency: R.currency, contributed,
    ordinary: { net: ordFinal },
    account: { net: accFinal },
    taxesOrdinary: taxesAtSale(country, "ord", ord, R, months) + ord.taxPaid,
    taxesAccount: taxesAtSale(country, "acc", acc, R, months, p) + acc.taxPaid,
    difference: accFinal - ordFinal,
    seriesOrdinary: ord.series,
    seriesAccount: acc.series,
    capped: acc.overflow.lots.length > 0,
  };
}

// tax due if everything were sold now
function taxesAtSale(country, kind, book, R, monthNow, p = {}) {
  const lots = book.lots;
  if (kind === "ord") return ordinarySaleTax(country, lots, R);
  if (country === "ES") {
    // One savings base for the year of sale: account gain after the exemption plus any gain above the cap.
    const overflowLots = book.overflow ? book.overflow.lots : [];
    if (!p.esEligible) return ordinarySaleTax(country, lots.concat(overflowLots), R);
    let gainAll = 0, gainQual = 0;
    for (const l of lots) {
      const gain = l.value - l.cost;
      gainAll += gain;
      if (monthNow - l.month >= R.holdYears * 12) gainQual += Math.max(0, gain);
    }
    const exempt = Math.min(gainQual, R.fullExemptCap) + Math.max(0, gainQual - R.fullExemptCap) * R.partialExempt;
    const overflowGain = overflowLots.reduce((s, l) => s + l.value - l.cost, 0);
    return progressiveTax(Math.max(0, gainAll - exempt + overflowGain), R.brackets);
  }
  // IE and PL accounts: no tax at withdrawal; contributions above the Irish cap are taxed as ordinary
  return book.overflow ? ordinarySaleTax(country, book.overflow.lots, R) : 0;
}

function ordinarySaleTax(country, lots, R) {
  if (country === "IE") {
    // exit tax on gain over original cost, minus credit for deemed disposal tax already paid (not below zero)
    let t = 0;
    for (const l of lots) {
      const due = Math.max(0, l.value + l.credit - l.cost) * R.exitTax - l.credit;
      t += Math.max(0, due);
    }
    return t;
  }
  const gain = Math.max(0, lots.reduce((s, l) => s + l.value - l.cost, 0));
  if (country === "PL") return gain * R.belka;
  if (country === "ES") return progressiveTax(gain, R.brackets);
  return 0;
}

function net(country, kind, book, R, monthNow, p = {}) {
  const value = book.lots.reduce((s, l) => s + l.value, 0) + (book.overflow ? book.overflow.lots.reduce((s, l) => s + l.value, 0) : 0);
  return value - taxesAtSale(country, kind, book, R, monthNow, p);
}

export { progressiveTax };
