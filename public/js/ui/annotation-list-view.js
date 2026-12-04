import { formatBytes, formatDate, formatPosition, h, replaceContent } from './dom.js';
import { icon } from './icons.js';

/**
 * Vista de listado: búsqueda, selección y acciones por anotación. Solo pinta y avisa.
 * La anotación seleccionada se despliega y muestra su detalle (descripción completa,
 * galería de imágenes, ficheros y posición) sin entrar en modo edición.
 */
export class AnnotationListView {
  #element;
  #body;
  #counter;
  #searchBox;
  #filter = '';
  #annotations = [];
  #selectedId = null;
  #actions;
  #lightbox;

  /**
   * @param {{onCreate, onSelect, onEdit, onDelete}} actions
   * @param {{open(images, index)}} lightbox
   */
  constructor(actions, lightbox) {
    this.#actions = actions;
    this.#lightbox = lightbox;
    this.#counter = h('span', { class: 'count-badge', 'data-testid': 'annotation-count' });
    this.#body = h('div', { class: 'list-body' });
    this.#searchBox = h('label', { class: 'search-box' },
      icon('search'),
      h('input', {
        type: 'search', placeholder: 'Buscar por nombre o descripción',
        'aria-label': 'Buscar anotaciones', onInput: (event) => this.#setFilter(event.target.value),
      }),
    );
    this.#element = h('section', { class: 'list-view' },
      h('header', { class: 'panel-header' },
        h('h2', {}, 'Anotaciones', this.#counter),
        h('button', { class: 'btn btn-primary', type: 'button', onClick: actions.onCreate }, icon('plus'), 'Nueva anotación'),
      ),
      this.#searchBox,
      this.#body,
    );
  }

  get element() {
    return this.#element;
  }

  render(annotations, selectedId) {
    this.#annotations = annotations;
    this.#selectedId = selectedId;
    this.#renderBody();
  }

  #setFilter(value) {
    this.#filter = value.trim().toLowerCase();
    this.#renderBody();
  }

  #renderBody() {
    const total = this.#annotations.length;
    this.#counter.textContent = String(total);
    this.#searchBox.hidden = total === 0;
    if (total === 0) return replaceContent(this.#body, this.#emptyState());

    const visible = this.#annotations.filter((annotation) => matches(annotation, this.#filter));
    if (visible.length === 0) {
      return replaceContent(this.#body, h('p', { class: 'no-results' }, 'Ninguna anotación coincide con la búsqueda.'));
    }
    return replaceContent(this.#body,
      h('ul', { class: 'annotation-list', 'data-testid': 'annotation-list' }, visible.map((annotation) => this.#row(annotation))),
    );
  }

  #emptyState() {
    return h('div', { class: 'empty' },
      h('div', { class: 'empty-icon' }, icon('pin', 28)),
      h('h3', {}, 'Aún no hay anotaciones'),
      h('p', {}, 'Marca un punto de la nube y añádele un nombre, una descripción, imágenes o ficheros.'),
      h('ol', { class: 'steps' },
        h('li', {}, 'Pulsa «Nueva anotación».'),
        h('li', {}, 'Haz clic sobre la nube de puntos.'),
        h('li', {}, 'Rellena los datos y guarda.'),
      ),
      h('button', { class: 'btn btn-primary', type: 'button', onClick: this.#actions.onCreate }, icon('plus'), 'Crear la primera'),
    );
  }

  #row(annotation) {
    const isSelected = annotation.id === this.#selectedId;
    const images = annotation.attachments.filter(({ kind }) => kind === 'image');
    const files = annotation.attachments.filter(({ kind }) => kind === 'file');
    return h('li', { class: `annotation-row${isSelected ? ' is-selected' : ''}`, dataset: { id: annotation.id } },
      h('div', {
        class: 'row-summary', role: 'button', tabIndex: 0, 'aria-expanded': String(isSelected),
        onClick: () => this.#actions.onSelect(isSelected ? null : annotation.id),
        onKeydown: (event) => activateOnEnter(event, () => this.#actions.onSelect(isSelected ? null : annotation.id)),
      },
        this.#leading(images),
        h('div', { class: 'row-text' },
          h('strong', { class: 'item-name' }, annotation.name),
          !isSelected && annotation.description && h('p', { class: 'item-description' }, annotation.description),
          h('p', { class: 'item-meta' },
            images.length > 0 && h('span', { class: 'chip', title: 'Imágenes' }, icon('image', 13), String(images.length)),
            files.length > 0 && h('span', { class: 'chip', title: 'Ficheros' }, icon('file', 13), String(files.length)),
            h('span', { class: 'item-date' }, formatDate(annotation.updatedAt)),
          ),
        ),
        h('span', { class: 'row-chevron' }, icon('chevron')),
      ),
      isSelected && this.#detail(annotation, images, files),
    );
  }

  /** Miniatura de la primera imagen o, si no hay, un marcador. */
  #leading(images) {
    if (images.length === 0) return h('span', { class: 'row-leading' }, icon('pin', 18));
    return h('span', { class: 'row-leading has-image' }, h('img', { src: images[0].url, alt: '', loading: 'lazy' }));
  }

  #detail(annotation, images, files) {
    const gallery = images.map(({ url, originalName }) => ({ url, name: originalName }));
    return h('div', { class: 'row-detail' },
      annotation.description
        ? h('p', { class: 'detail-description' }, annotation.description)
        : h('p', { class: 'detail-description is-empty' }, 'Sin descripción.'),
      images.length > 0 && h('div', { class: 'detail-gallery' }, gallery.map((image, index) =>
        h('button', { type: 'button', class: 'gallery-thumb', title: image.name, 'aria-label': `Ver ${image.name}`, onClick: () => this.#lightbox.open(gallery, index) },
          h('img', { src: image.url, alt: '', loading: 'lazy' }),
        ))),
      files.length > 0 && h('ul', { class: 'detail-files' }, files.map((file) =>
        h('li', {},
          icon('file', 14),
          h('a', { href: file.url, download: file.originalName }, file.originalName),
          h('small', {}, formatBytes(file.sizeBytes)),
        ))),
      h('p', { class: 'detail-position' }, icon('target', 13), formatPosition(annotation.position)),
      h('div', { class: 'detail-actions' },
        h('button', { type: 'button', class: 'btn', onClick: () => this.#actions.onEdit(annotation.id) }, icon('edit', 14), 'Editar'),
        h('button', { type: 'button', class: 'btn btn-danger', onClick: () => this.#actions.onDelete(annotation.id) }, icon('trash', 14), 'Eliminar'),
      ),
    );
  }
}

function matches({ name, description }, filter) {
  return !filter || name.toLowerCase().includes(filter) || description.toLowerCase().includes(filter);
}

function activateOnEnter(event, action) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  action();
}
