const DRAFT_ID = '__draft__';
const DESCRIPTION_PREVIEW_LENGTH = 280;

/**
 * Representa las anotaciones del gestor como Potree.Annotation en la escena activa.
 *
 * Notas sobre Potree 1.8.2 (comprobadas en su código, sin modificarlo):
 *  - title y description se insertan como HTML. Para evitar XSS siempre se pasan
 *    nodos DOM creados con textContent, nunca cadenas.
 *  - hasView() falla si cameraPosition o cameraTarget no están definidos, así que
 *    siempre se le da una vista (la guardada o una calculada).
 *  - dispose() no quita la etiqueta del DOM (usa parentElement sobre un objeto jQuery),
 *    por eso se elimina aquí explícitamente con domElement.remove().
 *  - La barra lateral muestra el título en un árbol jsTree que interpreta HTML y usa
 *    toString() del título: el nodo de texto devuelve su contenido ya escapado.
 */
export class PotreeAnnotationLayer {
  #viewer;
  #annotations = new Map();
  #highlightedId = null;
  #clickListeners = new Set();
  #sidebarTree;

  constructor(viewer, sidebarTree) {
    this.#viewer = viewer;
    this.#sidebarTree = sidebarTree;
  }

  onAnnotationClick(listener) {
    this.#clickListeners.add(listener);
    return () => this.#clickListeners.delete(listener);
  }

  reset(annotations) {
    for (const id of [...this.#annotations.keys()]) this.remove(id);
    for (const annotation of annotations) this.upsert(annotation);
  }

  upsert(annotation) {
    const existing = this.#annotations.get(annotation.id);
    if (existing) {
      this.#applyData(existing, annotation);
    } else {
      this.#add(annotation.id, annotation);
    }
  }

  remove(id) {
    const potreeAnnotation = this.#annotations.get(id);
    if (!potreeAnnotation) return;
    this.#viewer.scene.annotations.remove(potreeAnnotation);
    potreeAnnotation.domElement.remove();
    this.#sidebarTree.forget(potreeAnnotation);
    this.#annotations.delete(id);
    if (this.#highlightedId === id) this.#highlightedId = null;
  }

  highlight(id) {
    this.#annotations.get(this.#highlightedId)?.setHighlighted(false);
    this.#highlightedId = id;
    const potreeAnnotation = this.#annotations.get(id);
    potreeAnnotation?.setHighlighted(true);
  }

  focus(id) {
    const potreeAnnotation = this.#annotations.get(id);
    potreeAnnotation?.moveHere(this.#viewer.scene.getActiveCamera());
  }

  /** Marcador temporal mientras se crea una anotación que aún no está guardada. */
  showDraft(position) {
    this.upsert({ id: DRAFT_ID, name: 'Nueva anotación', description: '', position, camera: null });
    this.#annotations.get(DRAFT_ID).domElement.addClass('annotation-draft');
  }

  clearDraft() {
    this.remove(DRAFT_ID);
  }

  #add(id, annotation) {
    const { Potree } = window;
    const potreeAnnotation = new Potree.Annotation({ position: toArray(annotation.position) });
    potreeAnnotation.domElement.attr('data-annotation-id', id);
    this.#applyData(potreeAnnotation, annotation);
    potreeAnnotation.addEventListener('click', () => {
      if (id !== DRAFT_ID) this.#clickListeners.forEach((listener) => listener(id));
    });
    this.#viewer.scene.annotations.add(potreeAnnotation);
    this.#annotations.set(id, potreeAnnotation);
  }

  #applyData(potreeAnnotation, { name, description, position, camera }) {
    potreeAnnotation.title = textElement('span', name);
    potreeAnnotation.description = description ? textElement('span', truncate(description)) : '';
    potreeAnnotation.position.set(position.x, position.y, position.z);
    const view = camera ?? this.#defaultViewFor(position);
    potreeAnnotation.cameraPosition = toVector(potreeAnnotation.position, view.position);
    potreeAnnotation.cameraTarget = toVector(potreeAnnotation.position, view.target);
  }

  /** Vista por defecto: mirar al punto desde la dirección actual, a una distancia proporcional a la nube. */
  #defaultViewFor(position) {
    const { view } = this.#viewer.scene;
    const pointcloud = this.#viewer.scene.pointclouds[0];
    const distance = pointcloud ? pointcloud.boundingSphere.radius * 0.5 : 10;
    const direction = view.direction;
    return {
      target: position,
      position: {
        x: position.x - direction.x * distance,
        y: position.y - direction.y * distance,
        z: position.z - direction.z * distance,
      },
    };
  }
}

function textElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  element.toString = () => escapeHtml(text); // lo usa el árbol de la barra lateral
  return element;
}

function escapeHtml(text) {
  const escaper = document.createElement('span');
  escaper.textContent = text;
  return escaper.innerHTML;
}

function truncate(text) {
  return text.length > DESCRIPTION_PREVIEW_LENGTH ? `${text.slice(0, DESCRIPTION_PREVIEW_LENGTH)}…` : text;
}

function toArray({ x, y, z }) {
  return [x, y, z];
}

/** Crea un vector del mismo tipo que usa Potree (clonando uno suyo) sin importar three.js. */
function toVector(templateVector, { x, y, z }) {
  return templateVector.clone().set(x, y, z);
}
