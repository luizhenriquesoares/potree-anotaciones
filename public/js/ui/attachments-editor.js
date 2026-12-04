import { formatBytes, h, replaceContent } from './dom.js';
import { icon } from './icons.js';

const IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp)$/i;

/**
 * Edición de adjuntos dentro del formulario. No llama a la API: acumula
 * qué ficheros añadir y qué adjuntos quitar, y el formulario lo aplica al guardar.
 * Así "Cancelar" descarta también los cambios de adjuntos.
 */
export class AttachmentsEditor {
  #existing;
  #toRemove = new Set();
  #toAdd = [];
  #previewUrls = new Map();
  #lightbox;
  #element;
  #limits;
  #rejectionMessage = '';

  constructor({ attachments = [], limits, lightbox }) {
    this.#limits = limits;
    this.#existing = attachments;
    this.#lightbox = lightbox;
    this.#element = h('div', { class: 'attachments-editor' });
    this.#render();
  }

  get element() {
    return this.#element;
  }

  get filesToAdd() {
    return [...this.#toAdd];
  }

  get attachmentIdsToRemove() {
    return [...this.#toRemove];
  }

  dispose() {
    this.#previewUrls.forEach((url) => URL.revokeObjectURL(url));
  }

  /** Aplica en el cliente los mismos límites que el servidor, para no subir megas y recibir un 413. */
  #addFiles(fileList) {
    const { maxFileSizeBytes, maxFilesPerRequest } = this.#limits;
    const rejected = [];
    for (const file of fileList) {
      if (file.size > maxFileSizeBytes) {
        rejected.push(`«${file.name}» supera ${formatBytes(maxFileSizeBytes)}`);
      } else if (this.#toAdd.length >= maxFilesPerRequest) {
        rejected.push(`«${file.name}»: máximo ${maxFilesPerRequest} ficheros nuevos por guardado`);
      } else {
        this.#toAdd.push(file);
      }
    }
    this.#rejectionMessage = rejected.join('. ');
    this.#render();
  }

  #render() {
    const kept = this.#existing.filter(({ id }) => !this.#toRemove.has(id));
    const images = [
      ...kept.filter(({ kind }) => kind === 'image').map((attachment) => ({
        name: attachment.originalName, url: attachment.url, onRemove: () => this.#toRemove.add(attachment.id),
      })),
      ...this.#toAdd.filter(isProbablyImage).map((file) => ({
        name: file.name, url: this.#previewUrl(file), pending: true, onRemove: () => this.#discard(file),
      })),
    ];
    const files = [
      ...kept.filter(({ kind }) => kind === 'file').map((attachment) => ({
        name: attachment.originalName, size: attachment.sizeBytes, url: attachment.url, onRemove: () => this.#toRemove.add(attachment.id),
      })),
      ...this.#toAdd.filter((file) => !isProbablyImage(file)).map((file) => ({
        name: file.name, size: file.size, pending: true, onRemove: () => this.#discard(file),
      })),
    ];

    const fileInput = h('input', {
      type: 'file', multiple: true, hidden: true, 'data-testid': 'attachment-input',
      onChange: (event) => this.#addFiles([...event.target.files]),
    });

    replaceContent(this.#element,
      images.length > 0 && h('div', { class: 'thumbnail-grid' }, images.map((image, index) => this.#thumbnail(image, index, images))),
      files.length > 0 && h('ul', { class: 'file-list' }, files.map((file) => this.#fileRow(file))),
      h('label', { class: 'dropzone', onDragover: preventDefault, onDrop: (event) => this.#onDrop(event) },
        fileInput,
        icon('upload', 20),
        h('span', {}, 'Arrastra aquí o ', h('u', {}, 'elige ficheros')),
        h('small', {}, `Imágenes y ficheros de hasta ${formatBytes(this.#limits.maxFileSizeBytes)}`),
      ),
      this.#rejectionMessage && h('p', { class: 'form-error', role: 'alert' }, this.#rejectionMessage),
    );
  }

  #thumbnail(image, index, images) {
    return h('figure', { class: `thumbnail${image.pending ? ' is-pending' : ''}` },
      h('img', { src: image.url, alt: image.name, title: image.name, onClick: () => this.#lightbox.open(images, index) }),
      this.#removeButton(image),
    );
  }

  #fileRow(file) {
    const name = file.url ? h('a', { href: file.url, download: file.name }, file.name) : h('span', {}, file.name);
    return h('li', { class: file.pending ? 'is-pending' : '' },
      icon('file', 14),
      name,
      h('small', {}, file.pending ? `${formatBytes(file.size)} · pendiente` : formatBytes(file.size)),
      this.#removeButton(file),
    );
  }

  #removeButton(item) {
    return h('button', {
      type: 'button', class: 'icon-button', title: `Quitar ${item.name}`, 'aria-label': `Quitar ${item.name}`,
      onClick: () => { item.onRemove(); this.#render(); },
    }, icon('close', 14));
  }

  #discard(file) {
    this.#toAdd = this.#toAdd.filter((candidate) => candidate !== file);
  }

  #previewUrl(file) {
    if (!this.#previewUrls.has(file)) this.#previewUrls.set(file, URL.createObjectURL(file));
    return this.#previewUrls.get(file);
  }

  #onDrop(event) {
    event.preventDefault();
    this.#addFiles([...event.dataTransfer.files]);
  }
}

/** Solo para la vista previa local; el servidor decide el tipo real por los bytes. */
function isProbablyImage(file) {
  return file.type.startsWith('image/') && file.type !== 'image/svg+xml' && IMAGE_EXTENSIONS.test(file.name);
}

function preventDefault(event) {
  event.preventDefault();
}
