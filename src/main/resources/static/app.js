// The risk desk: follows the portfolio's risk report as prices move, shows it on the dial, the map
// and the value chart, and raises an alert when value at risk or the drawdown crosses its limit.

import { Chart } from './chart.js';
import { Feed } from './feed.js';
import { dollars, percent, signedDollars, signedPercent, time, tone } from './format.js';
import { Gauge } from './gauge.js';
import { Portfolio, PRESETS } from './portfolio.js';
import { connect } from './source.js';
import { Treemap } from './treemap.js';

const HISTORY_MOST = 600;
const MARKS_MOST = 40;
const LIMITS = { var: 2.5, dd: 1.5 };

const $ = (id) => document.getElementById(id);
const feed = new Feed($('feed'));
const gauge = new Gauge($('gauge'));
const chart = new Chart($('chart'), $('tip'), (value) => dollars(value));
const limits = { var: limitInput('var-limit', 'var'), dd: limitInput('dd-limit', 'dd') };
const breached = { var: false, dd: false };
let windowSeconds = 600;
let series = [];
let marks = [];
let stop = null;
let source = null;
let stocks = [];
let treemap = null;
let last = null;
const followers = [];

theme();
windows();
start();

async function start() {
  source = await connect();
  const [listed, news] = await Promise.all([source.stocks(), source.news()]);
  stocks = listed;
  for (const shock of [...news].reverse()) noteShock(shock, false);
  treemap = new Treemap($('treemap'), $('legend'), stocks, (ticker, weight) => portfolio.weigh(ticker, weight));
  const portfolio = new Portfolio(stocks, follow);
  extras(portfolio);
  for (const preset of PRESETS) {
    const button = document.createElement('button');
    button.textContent = preset.label;
    button.addEventListener('click', () => portfolio.set(new Map(preset.pick(stocks))));
    $('presets').append(button);
  }
}

async function follow(portfolio) {
  for (const follower of followers) follower(portfolio.text());
  treemap.show(portfolio.weights);
  adders(portfolio);
  stop?.();
  stop = null;
  const text = portfolio.text();
  if (!text) {
    empty();
    return;
  }
  const report = await source.risk(text);
  if (portfolio.text() !== text) return;
  series = report.series.map((p) => ({ price: p.value, time: Date.parse(p.time) }));
  breached.var = false;
  breached.dd = false;
  show(report, portfolio);
  stop = source.follow(text, {
    open: () => status('live', 'Live'),
    error: () => status('reconnecting', 'Reconnecting'),
    risk: (next) => {
      series.push({ price: next.value, time: Date.parse(next.time) });
      if (series.length > HISTORY_MOST) series.shift();
      show(next, portfolio);
    },
    shock: (shock) => noteShock(shock, true),
  });
}

// The full app adds screens of its own from ./pro/; the public code and the demo go without them.
async function extras(portfolio) {
  if (document.documentElement.dataset.source === 'browser') return;
  let pro = null;
  try {
    pro = await import('./pro/index.js');
  } catch {
    return;
  }
  pro.install({
    stocks,
    portfolio: () => portfolio.text(),
    follow: (follower) => followers.push(follower),
    apply: (weights) => portfolio.set(weights),
  });
}

function show(report, portfolio) {
  last = report;
  $('clock').textContent = time(report.time);
  $('value').textContent = dollars(report.value);
  const profit = $('profit');
  profit.textContent = `${signedDollars(report.profit)}  ${signedPercent(report.profitPercent)}`;
  profit.className = tone(report.profit);
  $('volatility').textContent = percent(report.volatility, 1);
  $('var').textContent = dollars(report.valueAtRisk);
  $('var-pct').textContent = `${percent(report.valueAtRiskPercent)} of value`;
  gauge.show(report.valueAtRiskPercent, limits.var());
  drawdown(report);
  check('var', report.valueAtRiskPercent, 'Value at risk', report.time);
  check('dd', report.drawdown, 'Drawdown', report.time);
  chart.show([{ ticker: 'Value', color: css(report.profit < 0 ? '--down' : '--up'), quotes: series }], windowSeconds, marks);
  treemap.show(portfolio.weights, report);
}

function drawdown(report) {
  const limit = limits.dd();
  const top = Math.max(limit * 2, report.drawdown);
  $('drawdown').textContent = percent(report.drawdown);
  $('max-dd').textContent = `worst ${percent(report.maxDrawdown)}`;
  $('dd-fill').style.width = `${(report.drawdown / top) * 100}%`;
  $('dd-tick').style.left = `${(limit / top) * 100}%`;
  $('dd-box').classList.toggle('over', report.drawdown > limit);
}

function check(kind, value, name, at) {
  const over = value > limits[kind]();
  if (over === breached[kind]) return;
  breached[kind] = over;
  const limit = percent(limits[kind](), 1);
  const text = over ? `${name} at ${percent(value)}, over the ${limit} limit` : `${name} back under ${limit}, at ${percent(value)}`;
  feed.add(over ? 'alert' : 'clear', over ? 'Limit' : 'Back', text, at);
  mark(Date.parse(at), css(over ? '--down' : '--up'), text);
}

function noteShock(shock, fresh) {
  const text = `${shock.sector}: ${shock.headline} ${signedPercent(shock.move, 1)}`;
  feed.add('news', shock.sector, `${shock.headline} ${signedPercent(shock.move, 1)}`, shock.time, fresh);
  mark(Date.parse(shock.time), css('--accent'), text);
}

function mark(at, color, text) {
  marks.push({ time: at, color, text });
  if (marks.length > MARKS_MOST) marks.shift();
  chart.show(chart.series, windowSeconds, marks);
}

function adders(portfolio) {
  const out = stocks.filter((s) => !portfolio.weights.has(s.ticker));
  $('add').replaceChildren(...out.map((s) => {
    const button = document.createElement('button');
    button.innerHTML = `+ <b></b> ${s.sector}`;
    button.querySelector('b').textContent = s.ticker;
    button.title = `Add ${s.name}`;
    button.addEventListener('click', () => portfolio.weigh(s.ticker, 10));
    return button;
  }));
}

function limitInput(id, kind) {
  const input = $(id);
  input.value = localStorage.getItem(`limit-${kind}`) || LIMITS[kind];
  input.addEventListener('change', () => {
    if (Number(input.value) > 0) localStorage.setItem(`limit-${kind}`, input.value);
    else input.value = LIMITS[kind];
    if (last) {
      gauge.show(last.valueAtRiskPercent, limits.var());
      drawdown(last);
    }
  });
  return () => Number(input.value) || LIMITS[kind];
}

function empty() {
  last = null;
  series = [];
  for (const id of ['value', 'volatility', 'var', 'drawdown']) $(id).textContent = '—';
  for (const id of ['profit', 'var-pct', 'max-dd']) $(id).textContent = '';
  gauge.show(0, limits.var());
  chart.show([], windowSeconds, marks);
  status('connecting', 'Add a stock');
}

function status(state, label) {
  $('status').dataset.state = state;
  $('status').querySelector('.label').textContent = label;
}

function windows() {
  for (const button of document.querySelectorAll('[data-window]')) {
    button.addEventListener('click', () => {
      for (const other of document.querySelectorAll('[data-window]')) other.classList.toggle('on', other === button);
      windowSeconds = Number(button.dataset.window);
      chart.show(chart.series, windowSeconds, marks);
    });
  }
}

function theme() {
  $('theme').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
    if (last) treemap.paint();
    chart.draw();
  });
}

function css(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
