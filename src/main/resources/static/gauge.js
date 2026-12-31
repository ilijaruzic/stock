// The risk budget: value at risk as a dial against the user's limit, the part past the limit in red.

const SWEEP = 240;
const RADIUS = 80;

export class Gauge {
  constructor(svg) {
    this.svg = svg;
    svg.setAttribute('viewBox', '0 0 200 150');
    svg.innerHTML = `
      <path class="track" d="${arc(0, 1)}"/>
      <path class="over-zone"/>
      <path class="fill"/>
      <line class="limit-tick"/>`;
    this.fill = svg.querySelector('.fill');
    this.zone = svg.querySelector('.over-zone');
    this.tick = svg.querySelector('.limit-tick');
  }

  // value and limit in percent of the portfolio
  show(value, limit) {
    const top = limit * 2;
    const at = Math.min(1, value / top);
    this.zone.setAttribute('d', arc(0.5, 1));
    this.fill.setAttribute('d', at > 0.002 ? arc(0, at) : '');
    this.svg.classList.toggle('over', value > limit);
    const [x1, y1] = point(0.5, RADIUS - 12);
    const [x2, y2] = point(0.5, RADIUS + 12);
    Object.entries({ x1, y1, x2, y2 }).forEach(([k, v]) => this.tick.setAttribute(k, v.toFixed(2)));
  }
}

function point(share, radius = RADIUS) {
  const angle = ((-90 - SWEEP / 2 + share * SWEEP) * Math.PI) / 180;
  return [100 + radius * Math.cos(angle), 95 + radius * Math.sin(angle)];
}

function arc(from, to) {
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  const large = (to - from) * SWEEP > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${RADIUS} ${RADIUS} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}
