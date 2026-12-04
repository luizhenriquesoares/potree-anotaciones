import { h } from './dom.js';

/** Vista de listado: búsqueda, selección y acciones por anotación. Solo pinta y avisa. */
export class AnnotationListView {
  #element;
  #listElement;
  #counter;
  #filter = '';
  #annotations = [];
  #selectedId = null;
  #actions;

  /** @param {{onCreate, onSelect, onEdit, onDelete}} actions */
  constructor(actions) {
    this.#actions = actions;
    this.#counter = h('span', { class: 'counter', 'data-testid': 'annotation-count' });
    this.#listElement = h('ul', { class: 'annotation-list', 'data-testid': 'annotation-list' });
    this.#element = h('section', { class: 'list-view' },
      h('div', { class: 'panel-header' },
        h('h2', {}, 'Anotaciones ', this.#counter),
        h('button', { class: 'btn btn-primary', type: 'button', onClick: actions.onCreate }, '+ Nueva'),
      ),
      h('input', {
        class: 'search', type: 'search', placeholder: 'Buscar por nombre o descripción',
        'aria-label': 'Buscar anotaciones', onInput: (event) => this.#setFilter(event.target.value),
      }),
      this.#listElement,
    );
  }

  get element() {
    return this.#element;
  }

  render(annotations, selectedId) {
    this.#annotations = annotations;
    this.#selectedId = selectedId;
    this.#renderItems();
  }

  #setFilter(value) {
    this.#filter = value.trim().toLowerCase();
    this.#renderItems();
  }

  #renderItems() {
    const visible = this.#annotations.filter((annotation) => matches(annotation, this.#filter));
    this.#counter.textContent = `(${this.#annotations.length})`;
    if (visible.length === 0) {
      this.#listElement.replaceChildren(h('li', { class: 'empty' }, this.#emptyMessage()));
      return;
    }
    this.#listElement.replaceChildren(...visible.map((annotation) => this.#item(annotation)));
  }

  #emptyMessage() {
    return this.#annotations.length === 0
      ? 'Aún no hay anotaciones. Pulsa «+ Nueva» y haz clic sobre la nube.'
      : 'Ninguna anotación coincide con la búsqueda.';
  }

  #item(annotation) {
    const images = annotation.attachments.filter(({ kind }) => kind === 'image').length;
    const files = annotation.attachments.length - images;
    const isSelected = annotation.id === this.#selectedId;
    return h('li', {
      class: `annotation-item${isSelected ? ' is-selected' : ''}`,
      dataset: { id: annotation.id },
      onClick: () => this.#actions.onSelect(annotation.id),
    },
      h('div', { class: 'item-main' },
        h('strong', { class: 'item-name' }, annotation.name),
        annotation.description && h('p', { class: 'item-description' }, annotation.description),
        (images > 0 || files > 0) && h('p', { class: 'item-meta' },
          images > 0 && h('span', { title: 'Imágenes' }, `🖼 ${images}`),
          files > 0 && h('span', { title: 'Ficheros' }, `📎 ${files}`),
        ),
      ),
      h('div', { class: 'item-actions' },
        h('button', { type: 'button', class: 'btn btn-small', onClick: stop(() => this.#actions.onEdit(annotation.id)) }, 'Editar'),
        h('button', { type: 'button', class: 'btn btn-small btn-danger', onClick: stop(() => this.#actions.onDelete(annotation.id)) }, 'Eliminar'),
      ),
    );
  }
}

function matches({ name, description }, filter) {
  return !filter || name.toLowerCase().includes(filter) || description.toLowerCase().includes(filter);
}

function stop(handler) {
  return (event) => {
    event.stopPropagation();
    handler();
  };
}
