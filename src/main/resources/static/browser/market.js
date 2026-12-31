// The market of the service, run in the page instead, for the demo that has no server: the same
// made-up companies, the same factor model and the same sector news, moved once a second.

const HISTORY = 600;
const TICK = 1000;
const SHOCK_EVERY = 60;
const SHOCK_TICKS = 4;
const RECENT_SHOCKS = 12;
const STEP = 1 / (252 * 390);
const MARKET = 0.45;
const SECTOR = 0.55;
const OWN = Math.sqrt(1 - MARKET * MARKET - SECTOR * SECTOR);

export const STOCKS = [
  ['RIVR', 'River Logistics', 'Industrials', 42.1, 0.06, 0.28],
  ['VOXL', 'Voxel Labs', 'Technology', 118.4, 0.14, 0.52],
  ['NOVA', 'Nova Energy', 'Energy', 67.25, 0.04, 0.36],
  ['ORCA', 'Orca Robotics', 'Technology', 203.8, 0.12, 0.47],
  ['PINE', 'Pine Foods', 'Consumer', 31.6, 0.03, 0.18],
  ['HELX', 'Helix Bio', 'Health care', 88.9, 0.08, 0.61],
  ['QBIT', 'Qubit Systems', 'Technology', 154.2, 0.18, 0.66],
  ['MINT', 'Mint Payments', 'Financials', 59.7, 0.07, 0.33],
  ['GRID', 'Grid Power', 'Energy', 48.3, 0.05, 0.24],
  ['LEDG', 'Ledger Bank', 'Financials', 73.15, 0.05, 0.26],
].map(([ticker, name, sector, open, drift, volatility]) => ({ ticker, name, sector, open, drift, volatility }));

const UP = {
  Technology: ['Chip supply eases; technology rallies', 'Cloud spending beats forecasts'],
  Energy: ['Oil jumps on supply cuts', 'Grid deal lifts energy names'],
  Industrials: ['Freight volumes rebound', 'Factory orders surprise to the upside'],
  Consumer: ['Retail sales beat expectations', 'Food prices ease, margins widen'],
  'Health care': ['Trial results lift biotech', 'Regulator fast-tracks approvals'],
  Financials: ['Rate outlook lifts lenders', 'Payment volumes hit a record'],
};
const DOWN = {
  Technology: ['Export curbs hit technology', 'Tech sells off on valuation fears'],
  Energy: ['Oil slides on demand worries', 'Windfall tax weighs on energy'],
  Industrials: ['Port strike snarls logistics', 'Factory output contracts'],
  Consumer: ['Shoppers pull back', 'Input costs squeeze consumer names'],
  'Health care': ['Drug pricing rules weigh on health care', 'Trial setback hits biotech'],
  Financials: ['Credit worries hit lenders', 'Fraud probe rattles payments'],
};

export class Market {
  constructor() {
    this.history = new Map(STOCKS.map((s) => [s.ticker, []]));
    this.shocks = [];
    this.shocking = new Map();
    this.listeners = new Set();
    const start = Date.now() - (HISTORY - 1) * TICK;
    for (const s of STOCKS) this.history.get(s.ticker).push(quote(s.ticker, s.open, s.open, start));
    for (let i = 1; i < HISTORY; i++) this.step(start + i * TICK);
    setInterval(() => this.tick(), TICK);
  }

  listen(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  tick() {
    const now = Date.now();
    const shock = this.maybeShock(now);
    const moved = this.step(now);
    for (const listener of this.listeners) listener(moved, shock);
  }

  step(now) {
    const market = gaussian();
    const sectors = new Map();
    const shocked = new Map();
    for (const [sector, steps] of this.shocking) {
      shocked.set(sector, steps.shift());
      if (!steps.length) this.shocking.delete(sector);
    }
    return STOCKS.map((s) => {
      if (!sectors.has(s.sector)) sectors.set(s.sector, gaussian());
      const quotes = this.history.get(s.ticker);
      const last = quotes.at(-1);
      const swing = MARKET * market + SECTOR * sectors.get(s.sector) + OWN * gaussian();
      const trend = (s.drift - (s.volatility * s.volatility) / 2) * STEP;
      const price = last.price * Math.exp(trend + s.volatility * Math.sqrt(STEP) * swing + (shocked.get(s.sector) || 0));
      const next = quote(s.ticker, round(price), last.open, now);
      quotes.push(next);
      if (quotes.length > HISTORY) quotes.shift();
      return next;
    });
  }

  maybeShock(now) {
    if (Math.floor(Math.random() * SHOCK_EVERY) !== 0) return null;
    const sectors = [...new Set(STOCKS.map((s) => s.sector))];
    const sector = sectors[Math.floor(Math.random() * sectors.length)];
    if (this.shocking.has(sector)) return null;
    const size = 2 + Math.random() * 4;
    const move = Math.random() < 0.5 ? size : -size;
    const perTick = Math.log(1 + move / 100) / SHOCK_TICKS;
    this.shocking.set(sector, Array(SHOCK_TICKS).fill(perTick));
    const lines = (move >= 0 ? UP : DOWN)[sector];
    const shock = { sector, move: Math.round(move * 10) / 10, headline: lines[Math.floor(Math.random() * lines.length)], time: iso(now) };
    this.shocks.unshift(shock);
    if (this.shocks.length > RECENT_SHOCKS) this.shocks.pop();
    return shock;
  }
}

function quote(ticker, price, open, time) {
  const changePercent = open ? Math.round(((price - open) / open) * 10000) / 100 : 0;
  return { ticker, price, open, time: iso(time), changePercent, millis: time };
}

function gaussian() {
  let u = 0;
  while (u === 0) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

function iso(time) {
  return new Date(time).toISOString();
}

function round(price) {
  return Math.round(price * 100) / 100;
}
