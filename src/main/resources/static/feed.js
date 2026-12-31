// The log of what happened: sector news and the user's limits crossed, newest first.

import { time } from './format.js';

const MOST = 60;

export class Feed {
  constructor(list) {
    this.list = list;
  }

  add(kind, tag, text, at, fresh = true) {
    this.list.querySelector('.empty')?.remove();
    const item = document.createElement('li');
    item.className = kind + (fresh ? ' fresh' : '');
    item.innerHTML = `<time></time><span class="tag"></span><span class="text"></span>`;
    item.querySelector('time').textContent = time(at);
    item.querySelector('.tag').textContent = tag;
    item.querySelector('.text').textContent = text;
    this.list.prepend(item);
    while (this.list.children.length > MOST) this.list.lastChild.remove();
  }
}
