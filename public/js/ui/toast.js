import { h } from './dom.js';

const DISPLAY_MS = 4000;

/** Mensajes breves no bloqueantes (éxito o error). */
export class Toast {
  #container;

  constructor(container) {
    this.#container = container;
  }

  success(message) {
    this.#show(message, 'toast-success');
  }

  error(message) {
    this.#show(message, 'toast-error');
  }

  #show(message, variant) {
    const element = h('div', { class: `toast ${variant}`, role: 'status' }, message);
    this.#container.append(element);
    setTimeout(() => element.remove(), DISPLAY_MS);
  }
}
