# Wrapper fit 2027

Which of Europe's new tax-advantaged investment accounts fit a global ETF savings plan, market by market, seen from Trade Republic's 18 markets.

Live page: https://wrapper-fit.bot-pulse.workers.dev (noindex)

## The question
In 2027 Germany, Poland, Ireland and Spain open new investment accounts with tax breaks. For a broker whose main product is a monthly savings plan into a global ETF, they are very different. In Ireland the account makes that plan better as it is. In Spain a global ETF is not allowed in. In Poland it is allowed but pays a tax on its value every year. The page lays this out with the article of each law and suggests an order: Ireland first (tax operations), Spain second (a new fund range), Poland after a legal check.

## What is in it
- A comparison of the accounts on three questions: may an EU bank with a local branch offer it, does a global ETF earn the tax break, who does the tax work.
- A calculator for one saver in Ireland, Poland and Spain: ordinary account against the new account, after tax, year by year.
- A suggested order with a launch checklist for Ireland (1 July 2027) and the open legal questions.
- All 18 markets with their status on 26 November 2026.

## How the view changed while building
The first idea was a map of which countries have an account. Reading the laws showed that the tax rate matters less than two rules most summaries skip: who may provide the account and which funds count. In Poland the calculator then showed that a global ETF in the new account loses to an ordinary account in flat years and needs about 4.9% a year over 20 years just to break even. So the recommendation for Poland moved from "launch" to "check the law first, then build around Polish assets and PLN cash".

## Not validated yet
- Nobody at Trade Republic or a regulator has reviewed this. Legal points are readings of public texts, not legal advice.
- Spain's ministerial order and Ireland's final Finance Act can still change details.
- The calculator simplifies (see `public/calc.js`, `ASSUMPTIONS`). It is tested against its own rules, not checked by a tax adviser.
- The Polish eligibility reading rests on one consolidated copy of the securities act.

## Run and test
Static page, no build step. `public/calc.js` is the simulator, used by the page and by the tests.

```
npm test                         # 12 tests on the tax rules and bad input
python3 -m http.server 8791 --directory public
```

Deploy: Cloudflare Workers static assets (`wrangler.jsonc`).

## Sources
Listed on the page under Notes, with links to the laws (Dz.U. 2026 poz. 1098, RDL 29/2026, Finance (No. 2) Bill 2026), Trade Republic's own press releases and its January 2026 submission on the Polish draft.

## Author
Julius Petersen, MSc student at Nova SBE, Lisbon. [LinkedIn](https://www.linkedin.com/in/julius-petersen-is). Built with Claude Code. Independent work from public sources, not affiliated with or endorsed by Trade Republic. Not investment or tax advice.
