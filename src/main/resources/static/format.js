// How numbers and times read on the page.

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export const dollars = (value) => money.format(value);
export const signedDollars = (value) => (value >= 0 ? '+' : '−') + money.format(Math.abs(value));
export const percent = (value, digits = 2) => `${value.toFixed(digits)}%`;
export const signedPercent = (value, digits = 2) => (value >= 0 ? '+' : '−') + percent(Math.abs(value), digits);
export const time = (instant) => clock.format(new Date(instant));
export const tone = (value) => (value > 0 ? 'up' : value < 0 ? 'down' : '');
