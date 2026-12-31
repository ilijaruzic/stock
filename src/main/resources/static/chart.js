// The chart on a canvas: one line per series, the time along the bottom and the value up the side,
// marks for what happened along the way, and a crosshair that reads off every line, and any mark,
// at the time under the pointer. With more than one series it shows each one's change in percent
// since the start of the window, so values at very different levels can be compared.

const PAD = { top: 16, right: 64, bottom: 28, left: 12 };

export class Chart {
  constructor(canvas, tip, format = (v) => v.toFixed(2)) {
    this.format = format;
    this.canvas = canvas;
    this.tip = tip;
    this.context = canvas.getContext('2d');
    this.series = [];
    this.marks = [];
    this.windowSeconds = 300;
    this.pointer = null;
    this.pending = false;
    new ResizeObserver(() => this.draw()).observe(canvas);
    canvas.addEventListener('pointermove', (event) => {
      const box = canvas.getBoundingClientRect();
      this.pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      this.draw();
    });
    canvas.addEventListener('pointerleave', () => {
      this.pointer = null;
      this.draw();
    });
  }

  // series: [{ ticker, color, quotes: [{ price, time }] }]
  // marks: [{ time, color, text }]
  show(series, windowSeconds, marks = this.marks) {
    this.series = series;
    this.marks = marks;
    this.windowSeconds = windowSeconds;
    this.draw();
  }

  draw() {
    if (this.pending) return;
    this.pending = true;
    requestAnimationFrame(() => {
      this.pending = false;
      this.paint();
    });
  }

  paint() {
    const { canvas, context } = this;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const style = getComputedStyle(document.documentElement);
    const line = style.getPropertyValue('--line').trim();
    const muted = style.getPropertyValue('--muted').trim();
    const percent = this.series.length > 1;
    const lines = this.series.map((s) => this.points(s, percent)).filter((s) => s.points.length > 1);
    if (!lines.length) {
      this.tip.hidden = true;
      return;
    }

    const end = Math.max(...lines.map((s) => s.points.at(-1).t));
    const start = end - this.windowSeconds * 1000;
    let low = Infinity;
    let high = -Infinity;
    for (const s of lines) {
      for (const p of s.points) {
        low = Math.min(low, p.v);
        high = Math.max(high, p.v);
      }
    }
    const span = high - low || Math.abs(high) * 0.01 || 1;
    low -= span * 0.08;
    high += span * 0.08;

    const plot = { x: PAD.left, y: PAD.top, w: width - PAD.left - PAD.right, h: height - PAD.top - PAD.bottom };
    const x = (t) => plot.x + ((t - start) / (end - start)) * plot.w;
    const y = (v) => plot.y + (1 - (v - low) / (high - low)) * plot.h;

    context.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    context.textBaseline = 'middle';
    context.lineWidth = 1;
    for (const value of ticks(low, high, 5)) {
      const at = Math.round(y(value)) + 0.5;
      context.strokeStyle = line;
      context.beginPath();
      context.moveTo(plot.x, at);
      context.lineTo(plot.x + plot.w, at);
      context.stroke();
      context.fillStyle = muted;
      context.fillText(percent ? `${signed(value)}%` : this.format(value, true), plot.x + plot.w + 8, at);
    }
    context.textBaseline = 'top';
    context.textAlign = 'center';
    const step = this.windowSeconds >= 600 ? 120 : this.windowSeconds >= 300 ? 60 : 15;
    for (let t = Math.ceil(start / (step * 1000)) * step * 1000; t <= end; t += step * 1000) {
      if (x(t) < plot.x + 20 || x(t) > plot.x + plot.w - 20) continue;
      context.fillText(clock(t), x(t), plot.y + plot.h + 8);
    }
    context.textAlign = 'left';

    context.save();
    context.beginPath();
    context.rect(plot.x, plot.y, plot.w, plot.h);
    context.clip();
    for (const s of lines) {
      context.strokeStyle = s.color;
      context.lineWidth = 2;
      context.lineJoin = 'round';
      context.beginPath();
      s.points.forEach((p, i) => (i ? context.lineTo(x(p.t), y(p.v)) : context.moveTo(x(p.t), y(p.v))));
      context.stroke();
      if (lines.length === 1) {
        const fill = context.createLinearGradient(0, plot.y, 0, plot.y + plot.h);
        fill.addColorStop(0, s.color + '33');
        fill.addColorStop(1, s.color + '00');
        context.lineTo(x(s.points.at(-1).t), plot.y + plot.h);
        context.lineTo(x(s.points[0].t), plot.y + plot.h);
        context.fillStyle = fill;
        context.fill();
      }
      const last = s.points.at(-1);
      context.fillStyle = s.color;
      context.beginPath();
      context.arc(x(last.t), y(last.v), 3.5, 0, Math.PI * 2);
      context.fill();
    }
    this.paintMarks(plot, x, start, end);
    context.restore();

    this.crosshair(lines, plot, x, y, start, end, percent, muted);
  }

  paintMarks(plot, x, start, end) {
    const context = this.context;
    for (const mark of this.marks) {
      if (mark.time < start || mark.time > end) continue;
      const at = Math.round(x(mark.time)) + 0.5;
      context.strokeStyle = mark.color + '66';
      context.setLineDash([2, 3]);
      context.beginPath();
      context.moveTo(at, plot.y + 10);
      context.lineTo(at, plot.y + plot.h);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = mark.color;
      context.beginPath();
      context.moveTo(at, plot.y);
      context.lineTo(at + 5, plot.y + 5);
      context.lineTo(at, plot.y + 10);
      context.lineTo(at - 5, plot.y + 5);
      context.fill();
    }
  }

  points(series, percent) {
    const from = series.quotes.at(-1) ? series.quotes.at(-1).time - this.windowSeconds * 1000 : 0;
    const inView = series.quotes.filter((q) => q.time >= from);
    const base = inView[0]?.price;
    return {
      ticker: series.ticker,
      color: series.color,
      points: inView.map((q) => ({ t: q.time, v: percent ? ((q.price - base) / base) * 100 : q.price, price: q.price })),
    };
  }

  crosshair(lines, plot, x, y, start, end, percent, muted) {
    const pointer = this.pointer;
    if (!pointer || pointer.x < plot.x || pointer.x > plot.x + plot.w) {
      this.tip.hidden = true;
      return;
    }
    const t = start + ((pointer.x - plot.x) / plot.w) * (end - start);
    const context = this.context;
    context.strokeStyle = muted;
    context.setLineDash([4, 4]);
    context.beginPath();
    context.moveTo(Math.round(pointer.x) + 0.5, plot.y);
    context.lineTo(Math.round(pointer.x) + 0.5, plot.y + plot.h);
    context.stroke();
    context.setLineDash([]);

    const rows = lines.map((s) => {
      const p = nearest(s.points, t);
      context.fillStyle = s.color;
      context.beginPath();
      context.arc(x(p.t), y(p.v), 4, 0, Math.PI * 2);
      context.fill();
      const value = percent ? `${this.format(p.price)}  ${signed(p.v)}%` : this.format(p.price);
      return `<div><b style="color:${s.color}">${s.ticker}</b> ${value}</div>`;
    });
    const near = (6 / plot.w) * (end - start);
    const marks = this.marks.filter((m) => Math.abs(m.time - t) <= near)
        .map((m) => `<div class="mark"><b style="color:${m.color}">◆</b> ${escape(m.text)}</div>`);
    this.tip.innerHTML = `<div class="muted">${clock(t, true)}</div>${rows.join('')}${marks.join('')}`;
    this.tip.hidden = false;
    const left = pointer.x + 16 + this.tip.offsetWidth > plot.x + plot.w ? pointer.x - 16 - this.tip.offsetWidth : pointer.x + 16;
    this.tip.style.left = `${left}px`;
    this.tip.style.top = `${plot.y + 8}px`;
  }
}

function escape(text) {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

function nearest(points, t) {
  let best = points[0];
  for (const p of points) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
  return best;
}

// Round values for the side of the chart, about count of them, at 1, 2 or 5 times a power of ten.
function ticks(low, high, count) {
  const raw = (high - low) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw);
  const out = [];
  for (let v = Math.ceil(low / step) * step; v <= high; v += step) out.push(Number(v.toFixed(6)));
  return out;
}

function signed(value) {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}`;
}

const MINUTES = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const SECONDS = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });

function clock(t, seconds = false) {
  return (seconds ? SECONDS : MINUTES).format(new Date(t));
}
