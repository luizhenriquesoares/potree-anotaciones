import { h } from './dom.js';

/** Visor de imágenes a pantalla completa con navegación entre las imágenes de una anotación. */
export class ImageLightbox {
  #dialog;
  #image;
  #caption;
  #images = [];
  #index = 0;

  constructor(host) {
    this.#image = h('img', { class: 'lightbox-image', alt: '' });
    this.#caption = h('p', { class: 'lightbox-caption' });
    this.#dialog = h('dialog', { class: 'lightbox', onClick: (event) => this.#closeOnBackdrop(event), onKeydown: (event) => this.#onKey(event) },
      h('button', { class: 'lightbox-close', type: 'button', 'aria-label': 'Cerrar', onClick: () => this.close() }, '×'),
      h('button', { class: 'lightbox-nav lightbox-prev', type: 'button', 'aria-label': 'Anterior', onClick: () => this.#step(-1) }, '‹'),
      h('figure', {}, this.#image, this.#caption),
      h('button', { class: 'lightbox-nav lightbox-next', type: 'button', 'aria-label': 'Siguiente', onClick: () => this.#step(1) }, '›'),
    );
    host.append(this.#dialog);
  }

  /** @param {{url: string, name: string}[]} images */
  open(images, startIndex = 0) {
    this.#images = images;
    this.#index = startIndex;
    this.#dialog.classList.toggle('has-many', images.length > 1);
    this.#render();
    this.#dialog.showModal();
  }

  close() {
    this.#dialog.close();
  }

  #step(delta) {
    this.#index = (this.#index + delta + this.#images.length) % this.#images.length;
    this.#render();
  }

  #render() {
    const { url, name } = this.#images[this.#index];
    this.#image.src = url;
    this.#image.alt = name;
    this.#caption.textContent = this.#images.length > 1 ? `${name} (${this.#index + 1}/${this.#images.length})` : name;
  }

  #onKey(event) {
    if (event.key === 'ArrowLeft') this.#step(-1);
    if (event.key === 'ArrowRight') this.#step(1);
  }

  #closeOnBackdrop(event) {
    if (event.target === this.#dialog) this.close();
  }
}
