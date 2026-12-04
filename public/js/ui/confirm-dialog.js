import { h } from './dom.js';

/** Confirmación modal accesible basada en <dialog>; devuelve una promesa con la respuesta. */
export class ConfirmDialog {
  #dialog;
  #message;
  #resolve = null;

  constructor(host) {
    this.#message = h('p', {});
    this.#dialog = h('dialog', { class: 'confirm-dialog', onClose: () => this.#settle(false) },
      this.#message,
      h('div', { class: 'form-actions' },
        h('button', { class: 'btn', type: 'button', onClick: () => this.#settle(false) }, 'Cancelar'),
        h('button', { class: 'btn btn-danger', type: 'button', 'data-testid': 'confirm-accept', onClick: () => this.#settle(true) }, 'Eliminar'),
      ),
    );
    host.append(this.#dialog);
  }

  ask(message) {
    this.#message.textContent = message;
    this.#dialog.showModal();
    return new Promise((resolve) => { this.#resolve = resolve; });
  }

  #settle(answer) {
    const resolve = this.#resolve;
    this.#resolve = null;
    if (this.#dialog.open) this.#dialog.close();
    resolve?.(answer);
  }
}
