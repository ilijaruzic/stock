// What the user holds: a weight for each stock, ready-made portfolios, and the portfolio kept in
// the link so it can be shared or reloaded.

export const PRESETS = [
  { label: 'Even', pick: (stocks) => stocks.map((s) => [s.ticker, 10]) },
  { label: 'One per sector', pick: (stocks) => firstOfEachSector(stocks).map((s) => [s.ticker, 20]) },
  { label: 'Sector bet', pick: (stocks) => biggestSector(stocks).map((s) => [s.ticker, 25]) },
  { label: 'Lopsided', pick: (stocks) => stocks.slice(0, 4).map((s, i) => [s.ticker, [55, 20, 15, 10][i]]) },
];

export class Portfolio {
  constructor(stocks, onChange) {
    this.stocks = stocks;
    this.onChange = onChange;
    this.weights = new Map();
    const saved = parse(new URLSearchParams(location.search).get('portfolio'), new Set(stocks.map((s) => s.ticker)));
    this.set(saved.size ? saved : new Map(PRESETS[1].pick(stocks)), true);
  }

  set(weights, now = false) {
    this.weights = new Map([...weights].filter(([, w]) => w > 0));
    this.changed(now);
  }

  weigh(ticker, weight) {
    const next = new Map(this.weights);
    if (weight > 0) next.set(ticker, weight);
    else next.delete(ticker);
    this.set(next);
  }

  text() {
    return [...this.weights].map(([t, w]) => `${t}:${w}`).join(',');
  }

  changed(now) {
    clearTimeout(this.timer);
    const send = () => {
      const text = this.text();
      const url = new URL(location.href);
      if (text) url.searchParams.set('portfolio', text);
      else url.searchParams.delete('portfolio');
      history.replaceState(null, '', url);
      this.onChange(this);
    };
    if (now) send();
    else this.timer = setTimeout(send, 200);
  }
}

function parse(text, known) {
  const weights = new Map();
  for (const pair of (text || '').split(',')) {
    const [ticker, weight] = pair.split(':');
    const value = Number(weight);
    if (known.has(ticker?.toUpperCase()) && value > 0) weights.set(ticker.toUpperCase(), Math.min(100, value));
  }
  return weights;
}

function firstOfEachSector(stocks) {
  const seen = new Set();
  return stocks.filter((s) => !seen.has(s.sector) && seen.add(s.sector));
}

function biggestSector(stocks) {
  const counts = new Map();
  for (const s of stocks) counts.set(s.sector, (counts.get(s.sector) || 0) + 1);
  const sector = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  return stocks.filter((s) => s.sector === sector);
}
