import { AttachmentsEditor } from './attachments-editor.js';
import { formatPosition, h } from './dom.js';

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
  #attachments;
  #state;
  #callbacks;

  /**
   * @param {object} options
   * @param {'create'|'edit'} options.mode
   * @param {{name?, description?, position, camera?, attachments?}} options.initial
   * @param {{nameMaxLength: number, descriptionMaxLength: number}} options.limits  leídos de /api/config
   * @param {{onSubmit, onCancel, onRelocate, onCaptureView}} options.callbacks
   */
  constructor({ mode, initial, limits, lightbox, callbacks }) {
    this.#callbacks = callbacks;
    this.#state = { position: initial.position, camera: initial.camera ?? null };
    this.#attachments = new AttachmentsEditor({ attachments: initial.attachments ?? [], lightbox });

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

    this.#element = h('form', { class: 'form-view', novalidate: true, onSubmit: (event) => this.#submit(event) },
      h('div', { class: 'panel-header' },
        h('h2', {}, mode === 'create' ? 'Nueva anotación' : 'Editar anotación'),
      ),
      h('label', { for: 'annotation-name' }, 'Nombre ', h('span', { class: 'required' }, '*')),
      this.#nameInput,
      h('label', { for: 'annotation-description' }, 'Descripción'),
      this.#descriptionInput,
      h('div', { class: 'field-row' },
        h('div', {}, h('span', { class: 'label' }, 'Posición'), this.#positionOutput),
        h('button', { type: 'button', class: 'btn btn-small', onClick: () => callbacks.onRelocate(this) }, 'Reubicar'),
      ),
      h('div', { class: 'field-row' },
        h('span', { class: 'hint' }, 'La vista de cámara se usa al ir a la anotación.'),
        h('button', { type: 'button', class: 'btn btn-small', onClick: () => this.#captureView() }, 'Usar vista actual'),
      ),
      h('span', { class: 'label' }, 'Imágenes y ficheros'),
      this.#attachments.element,
      this.#errorBox,
      h('div', { class: 'form-actions' },
        h('button', { class: 'btn', type: 'button', onClick: callbacks.onCancel }, 'Cancelar'),
        this.#submitButton,
      ),
    );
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

  setBusy(isBusy) {
    this.#submitButton.disabled = isBusy;
    this.#submitButton.classList.toggle('is-busy', isBusy);
  }

  dispose() {
    this.#attachments.dispose();
  }

  #captureView() {
    this.#state.camera = this.#callbacks.onCaptureView();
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
