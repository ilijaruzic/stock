// The demo's source: the market and the risk sums in the page, answering as the service would.

import { Market, STOCKS } from './market.js';
import { parse, report } from './risk.js';

export class Browser {
  constructor() {
    this.market = new Market();
  }

  async stocks() {
    return STOCKS.map((s) => ({ ticker: s.ticker, name: s.name, sector: s.sector, quote: this.market.history.get(s.ticker).at(-1) }));
  }

  async news() {
    return [...this.market.shocks];
  }

  async risk(portfolio) {
    return report(this.market, parse(portfolio), true);
  }

  follow(portfolio, on) {
    const weights = parse(portfolio);
    queueMicrotask(on.open);
    return this.market.listen((moved, shock) => {
      if (shock) on.shock(shock);
      on.risk(report(this.market, weights, false));
    });
  }
}
