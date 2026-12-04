/** Lectura de la vista actual de la cámara en coordenadas de la escena. */
export class PotreeCamera {
  #viewer;

  constructor(viewer) {
    this.#viewer = viewer;
  }

  getCurrentView() {
    const { view } = this.#viewer.scene;
    return { position: toPlain(view.position), target: toPlain(view.getPivot()) };
  }
}

function toPlain({ x, y, z }) {
  return { x, y, z };
}
