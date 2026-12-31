// The service's risk report, worked out in the page for the demo: the same sums as Risk.java.

const CAPITAL = 100000;
const MINUTES_A_DAY = 390;
const DAYS_A_YEAR = 252;
const Z95 = 1.6448536269514722;

export function parse(text) {
  const raw = new Map();
  for (const pair of text.split(',')) {
    const [ticker, weight] = pair.trim().split(':');
    const value = Number(weight);
    if (ticker && value > 0) raw.set(ticker.toUpperCase(), (raw.get(ticker.toUpperCase()) || 0) + value);
  }
  const total = [...raw.values()].reduce((a, b) => a + b, 0);
  return new Map([...raw].map(([t, w]) => [t, w / total]));
}

export function report(market, weights, withSeries) {
  const tickers = [...weights.keys()].filter((t) => market.history.has(t));
  const n = tickers.length;
  const length = Math.min(...tickers.map((t) => market.history.get(t).length));
  const prices = tickers.map((t) => market.history.get(t).slice(-length));
  const shares = tickers.map((t, i) => (weights.get(t) * CAPITAL) / prices[i][length - 1].open);
  const now = prices.map((p, i) => shares[i] * p[length - 1].price);
  const value = sum(now);
  const values = Array.from({ length }, (_, t) => sum(prices.map((p, i) => shares[i] * p[t].price)));
  const covariance = covarianceOf(prices, n, length);
  const held = now.map((v) => v / value);
  const marginal = covariance.map((row) => dot(row, held));
  const variance = dot(held, marginal);
  const daily = Math.sqrt(Math.max(variance, 0) * MINUTES_A_DAY);
  const yearly = daily * Math.sqrt(DAYS_A_YEAR);
  const valueAtRisk = Z95 * daily * value;
  return {
    time: prices[0][length - 1].time,
    value: round(value),
    profit: round(value - CAPITAL),
    profitPercent: round(((value - CAPITAL) / CAPITAL) * 100),
    volatility: round(yearly * 100),
    valueAtRisk: round(valueAtRisk),
    valueAtRiskPercent: round((valueAtRisk / value) * 100),
    maxDrawdown: round(maxDrawdown(values) * 100),
    drawdown: round(drawdownNow(values) * 100),
    holdings: tickers.map((ticker, i) => ({
      ticker,
      weight: round(held[i] * 100),
      value: round(now[i]),
      profitPercent: round(prices[i][length - 1].changePercent),
      riskShare: round(variance > 0 ? ((held[i] * marginal[i]) / variance) * 100 : 0),
    })),
    correlation: { tickers, matrix: correlationOf(covariance, n) },
    series: withSeries ? values.map((v, t) => ({ time: prices[0][t].time, value: round(v) })) : null,
  };
}

function covarianceOf(prices, n, length) {
  const steps = length - 1;
  const returns = prices.map((p) => p.slice(1).map((q, t) => Math.log(q.price / p[t].price)));
  const mean = returns.map((r) => sum(r) / Math.max(steps, 1));
  const covariance = Array.from({ length: n }, () => Array(n).fill(0));
  if (steps < 2) return covariance;
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      let s = 0;
      for (let t = 0; t < steps; t++) s += (returns[i][t] - mean[i]) * (returns[j][t] - mean[j]);
      covariance[i][j] = covariance[j][i] = s / (steps - 1);
    }
  }
  return covariance;
}

function correlationOf(covariance, n) {
  return covariance.map((row, i) => row.map((c, j) => {
    const scale = Math.sqrt(covariance[i][i] * covariance[j][j]);
    return i === j ? 1 : scale > 0 ? Math.round((c / scale) * 100) / 100 : 0;
  }));
}

function maxDrawdown(values) {
  let peak = 0;
  let deepest = 0;
  for (const v of values) {
    peak = Math.max(peak, v);
    if (peak > 0) deepest = Math.max(deepest, (peak - v) / peak);
  }
  return deepest;
}

function drawdownNow(values) {
  const peak = Math.max(...values);
  return peak > 0 ? (peak - values.at(-1)) / peak : 0;
}

function sum(values) {
  return values.reduce((a, b) => a + b, 0);
}

function dot(a, b) {
  return a.reduce((s, v, i) => s + v * b[i], 0);
}

function round(value) {
  return Math.round(value * 100) / 100;
}
