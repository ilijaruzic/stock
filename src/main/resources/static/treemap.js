// The portfolio as a map: a tile for each holding, its size the holding's share of the money and
// its colour how much more, or less, of the risk it carries than of the money. Pointing at a tile
// colours the others by how closely they move with it.

const STEP = 5;

export class Treemap {
  constructor(box, legend, stocks, onWeight) {
    this.box = box;
    this.legend = legend;
    this.stocks = new Map(stocks.map((s) => [s.ticker, s]));
    this.onWeight = onWeight;
    this.tiles = new Map();
    this.weights = new Map();
    this.report = null;
    this.focus = null;
    new ResizeObserver(() => this.paint()).observe(box);
  }

  show(weights, report = this.report) {
    this.weights = weights;
    this.report = report;
    this.paint();
  }

  paint() {
    const width = this.box.clientWidth;
    const height = this.box.clientHeight;
    const held = [...this.weights].filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]);
    const places = squarify(held.map(([ticker, weight]) => ({ ticker, value: weight })), { x: 0, y: 0, w: width, h: height });
    const holdings = new Map((this.report?.holdings || []).map((h) => [h.ticker, h]));
    for (const [ticker, tile] of this.tiles) {
      if (!this.weights.get(ticker)) {
        tile.remove();
        this.tiles.delete(ticker);
      }
    }
    if (this.focus && !this.tiles.has(this.focus) && !held.some(([t]) => t === this.focus)) this.focus = null;
    for (const place of places) {
      const tile = this.tiles.get(place.ticker) || this.tile(place.ticker);
      Object.assign(tile.style, { left: `${place.x}px`, top: `${place.y}px`, width: `${place.w}px`, height: `${place.h}px` });
      tile.classList.toggle('small', place.w < 120 || place.h < 84);
      tile.classList.toggle('tiny', place.w < 72 || place.h < 52);
      this.fill(tile, place.ticker, holdings.get(place.ticker));
    }
    this.legend.innerHTML = this.focus
      ? `Coloured by how closely each moves with <b>${this.focus}</b>: together <span class="key corr"></span> apart`
      : 'Size: share of the money. Colour: share of the risk next to it <span class="key heat"></span> carries more';
  }

  tile(ticker) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.innerHTML = `
      <div class="tile-head"><b class="ticker"></b><span class="pnl"></span></div>
      <div class="tile-name"></div>
      <div class="tile-nums"><span class="weight"></span><span class="risk"></span></div>
      <div class="tile-edit">
        <button data-step="-${STEP}" aria-label="Less ${ticker}">−</button>
        <button data-step="${STEP}" aria-label="More ${ticker}">+</button>
        <button data-step="drop" aria-label="Sell all ${ticker}">×</button>
      </div>`;
    const stock = this.stocks.get(ticker);
    tile.querySelector('.ticker').textContent = ticker;
    tile.querySelector('.tile-name').textContent = `${stock.name} · ${stock.sector}`;
    tile.addEventListener('pointerenter', () => this.point(ticker));
    tile.addEventListener('pointerleave', () => this.point(null));
    for (const button of tile.querySelectorAll('button')) {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        const step = button.dataset.step;
        const now = this.weights.get(ticker) || 0;
        this.onWeight(ticker, step === 'drop' ? 0 : Math.max(0, Math.min(100, now + Number(step))));
      });
    }
    this.box.append(tile);
    this.tiles.set(ticker, tile);
    return tile;
  }

  point(ticker) {
    this.focus = ticker;
    this.paint();
  }

  fill(tile, ticker, holding) {
    const weight = holding?.weight ?? 0;
    const share = holding?.riskShare ?? 0;
    tile.querySelector('.weight').textContent = holding ? `${weight.toFixed(1)}% of money` : '';
    tile.querySelector('.risk').textContent = holding ? `${share.toFixed(1)}% of risk` : '';
    const pnl = tile.querySelector('.pnl');
    pnl.textContent = holding ? `${holding.profitPercent >= 0 ? '+' : '−'}${Math.abs(holding.profitPercent).toFixed(2)}%` : '';
    pnl.className = `pnl ${holding?.profitPercent >= 0 ? 'up' : 'down'}`;
    tile.classList.toggle('focus', this.focus === ticker);
    tile.style.background = this.focus ? this.correlationColour(ticker) : heatColour(weight, share);
  }

  correlationColour(ticker) {
    if (ticker === this.focus) return 'var(--raised)';
    const correlation = this.report?.correlation;
    const i = correlation?.tickers.indexOf(this.focus) ?? -1;
    const j = correlation?.tickers.indexOf(ticker) ?? -1;
    if (i < 0 || j < 0) return 'var(--raised)';
    const c = correlation.matrix[i][j];
    const colour = c >= 0 ? 'var(--hot)' : 'var(--cool)';
    return `color-mix(in oklab, ${colour} ${Math.round(Math.abs(c) * 85)}%, var(--raised))`;
  }
}

// The tile's colour: calm when it carries the risk its money would suggest, hotter the more it carries.
function heatColour(weight, share) {
  if (!weight) return 'var(--calm)';
  const heat = Math.max(0, Math.min(1, (share / weight - 0.7) / 1.1));
  return `color-mix(in oklab, var(--hot) ${Math.round(heat * 90)}%, var(--calm))`;
}

// Squarified treemap (Bruls, Huizing and van Wijk): lay the items out in rows along the shorter side,
// adding to a row while that keeps its tiles closer to square.
function squarify(items, rect) {
  const total = items.reduce((s, i) => s + i.value, 0);
  if (!total || rect.w <= 0 || rect.h <= 0) return [];
  const scale = (rect.w * rect.h) / total;
  const rest = items.map((i) => ({ ...i, area: i.value * scale }));
  const out = [];
  let row = [];
  let space = { ...rect };
  while (rest.length) {
    const side = Math.min(space.w, space.h);
    if (!row.length || worst([...row, rest[0]], side) <= worst(row, side)) row.push(rest.shift());
    else {
      space = lay(row, space, out);
      row = [];
    }
  }
  if (row.length) lay(row, space, out);
  return out;
}

function worst(row, side) {
  const sum = row.reduce((s, i) => s + i.area, 0);
  const most = Math.max(...row.map((i) => i.area));
  const least = Math.min(...row.map((i) => i.area));
  return Math.max((side * side * most) / (sum * sum), (sum * sum) / (side * side * least));
}

function lay(row, space, out) {
  const sum = row.reduce((s, i) => s + i.area, 0);
  if (space.w >= space.h) {
    const width = sum / space.h;
    let y = space.y;
    for (const item of row) {
      const height = item.area / width;
      out.push({ ticker: item.ticker, x: space.x, y, w: width, h: height });
      y += height;
    }
    return { x: space.x + width, y: space.y, w: space.w - width, h: space.h };
  }
  const height = sum / space.w;
  let x = space.x;
  for (const item of row) {
    const width = item.area / height;
    out.push({ ticker: item.ticker, x, y: space.y, w: width, h: height });
    x += width;
  }
  return { x: space.x, y: space.y + height, w: space.w, h: space.h - height };
}
