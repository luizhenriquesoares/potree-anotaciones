import { AttachmentsEditor } from './attachments-editor.js';
import { formatPosition, h } from './dom.js';
import { icon } from './icons.js';

/**
 * Formulario de alta y edición. Recoge los datos y los entrega en onSubmit;
 * no sabe si se guardan por HTTP ni cómo se pinta la anotación en 3D.
 */
export class AnnotationFormView {
  #element;
  #nameInput;
  #descriptionInput;
  #positionOutput;
  #errorBox;
  #submitButton;
  #nameCounter;
  #viewStatus;
  #attachments;
  #state;
  #callbacks;

  /**
   * @param {object} options
   * @param {'create'|'edit'} options.mode
   * @param {{name?, description?, position, camera?, attachments?}} options.initial
   * @param {{nameMaxLength, descriptionMaxLength, maxFileSizeBytes, maxFilesPerRequest}} options.limits  leídos de /api/config
   * @param {{onSubmit, onCancel, onRelocate, onCaptureView}} options.callbacks
   */
  constructor({ mode, initial, limits, lightbox, callbacks }) {
    this.#callbacks = callbacks;
    this.#state = { position: initial.position, camera: initial.camera ?? null };
    this.#attachments = new AttachmentsEditor({ attachments: initial.attachments ?? [], limits, lightbox });

    this.#nameInput = h('input', {
      id: 'annotation-name', name: 'name', required: true, maxLength: limits.nameMaxLength,
      value: initial.name ?? '', autocomplete: 'off',
    });
    this.#descriptionInput = h('textarea', {
      id: 'annotation-description', name: 'description', rows: 4, maxLength: limits.descriptionMaxLength,
    });
    this.#descriptionInput.value = initial.description ?? '';
    this.#positionOutput = h('output', { class: 'position', 'data-testid': 'annotation-position' });
    this.#errorBox = h('div', { class: 'form-error', role: 'alert', hidden: true });
    this.#submitButton = h('button', { class: 'btn btn-primary', type: 'submit' }, mode === 'create' ? 'Crear anotación' : 'Guardar cambios');

    this.#nameCounter = h('small', { class: 'char-counter' });
    this.#nameInput.addEventListener('input', () => this.#renderNameCounter(limits.nameMaxLength));
    this.#viewStatus = h('span', { class: 'hint' }, viewHint(this.#state.camera, mode));

    this.#element = h('form', { class: 'form-view', novalidate: true, onSubmit: (event) => this.#submit(event) },
      h('header', { class: 'panel-header' },
        h('button', { type: 'button', class: 'icon-button', title: 'Volver al listado', 'aria-label': 'Volver al listado', onClick: callbacks.onCancel }, icon('back', 18)),
        h('h2', {}, mode === 'create' ? 'Nueva anotación' : 'Editar anotación'),
      ),
      h('div', { class: 'form-body' },
        h('fieldset', {},
          h('div', { class: 'label-row' },
            h('label', { for: 'annotation-name' }, 'Nombre ', h('span', { class: 'required', title: 'Obligatorio' }, '*')),
            this.#nameCounter,
          ),
          this.#nameInput,
          h('label', { for: 'annotation-description' }, 'Descripción'),
          this.#descriptionInput,
        ),
        h('fieldset', {},
          h('legend', {}, 'Ubicación'),
          h('div', { class: 'location-card' },
            h('div', { class: 'location-row' },
              icon('target'),
              h('div', {}, h('span', { class: 'location-title' }, 'Punto en la nube'), this.#positionOutput),
              h('button', { type: 'button', class: 'btn btn-small', onClick: () => callbacks.onRelocate(this) }, 'Reubicar'),
            ),
            h('div', { class: 'location-row' },
              icon('camera'),
              h('div', {}, h('span', { class: 'location-title' }, 'Vista de cámara'), this.#viewStatus),
              h('button', { type: 'button', class: 'btn btn-small', onClick: () => this.#captureView() }, 'Usar vista actual'),
            ),
          ),
        ),
        h('fieldset', {},
          h('legend', {}, 'Imágenes y ficheros'),
          this.#attachments.element,
        ),
        this.#errorBox,
      ),
      h('footer', { class: 'form-actions' },
        h('button', { class: 'btn', type: 'button', onClick: callbacks.onCancel }, 'Cancelar'),
        this.#submitButton,
      ),
    );
    this.#renderNameCounter(limits.nameMaxLength);
    this.#renderPosition();
  }

  get element() {
    return this.#element;
  }

  focus() {
    this.#nameInput.focus();
  }

  setPosition(position) {
    this.#state.position = position;
    this.#renderPosition();
  }

  showError(message) {
    this.#errorBox.textContent = message;
    this.#errorBox.hidden = false;
  }

  /** Mientras se guarda, todo el formulario queda inerte: ni cancelar ni reubicar a medias. */
  setBusy(isBusy) {
    this.#element.inert = isBusy;
    this.#submitButton.disabled = isBusy;
    this.#submitButton.classList.toggle('is-busy', isBusy);
  }

  dispose() {
    this.#attachments.dispose();
  }

  #captureView() {
    this.#state.camera = this.#callbacks.onCaptureView();
    this.#viewStatus.textContent = 'Vista actual capturada; se guardará con la anotación.';
  }

  #renderNameCounter(maxLength) {
    this.#nameCounter.textContent = `${this.#nameInput.value.length}/${maxLength}`;
  }

  #renderPosition() {
    this.#positionOutput.textContent = formatPosition(this.#state.position);
  }

  #submit(event) {
    event.preventDefault();
    const name = this.#nameInput.value.trim();
    if (!name) {
      this.showError('El nombre es obligatorio.');
      this.#nameInput.focus();
      return;
    }
    this.#errorBox.hidden = true;
    this.#callbacks.onSubmit({
      fields: {
        name,
        description: this.#descriptionInput.value.trim(),
        position: this.#state.position,
        camera: this.#state.camera,
      },
      filesToAdd: this.#attachments.filesToAdd,
      attachmentIdsToRemove: this.#attachments.attachmentIdsToRemove,
    });
  }
}

function viewHint(camera, mode) {
  if (mode === 'create') return 'Se guardará la vista desde la que has hecho clic.';
  return camera ? 'Al seleccionar la anotación, la cámara vuelve a la vista guardada.' : 'Sin vista guardada.';
}
