const CLICK_TOLERANCE_PX = 4;

/**
 * Selección interactiva de un punto de la nube.
 * Distingue un clic de un arrastre (que el visor usa para orbitar) y usa
 * Potree.Utils.getMousePointCloudIntersection, parte de la API pública.
 */
export class PotreePointPicker {
  #viewer;

  constructor(viewer) {
    this.#viewer = viewer;
  }

  /**
   * @param {{signal?: AbortSignal}} options
   * @returns {Promise<{x:number,y:number,z:number}|null>} null si se cancela.
   */
  pickPoint({ signal } = {}) {
    const canvas = this.#viewer.renderer.domElement;
    const renderArea = this.#viewer.renderArea;

    return new Promise((resolve) => {
      let pressedAt = null;

      const finish = (result) => {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
        signal?.removeEventListener('abort', onAbort);
        renderArea.classList.remove('is-picking');
        resolve(result);
      };
      const onPointerDown = (event) => {
        pressedAt = { x: event.clientX, y: event.clientY };
      };
      const onPointerUp = (event) => {
        if (!pressedAt || event.button !== 0) return;
        const moved = Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y);
        pressedAt = null;
        if (moved > CLICK_TOLERANCE_PX) return; // fue un arrastre para mover la cámara
        const point = this.#intersect(event);
        if (point) finish(point);
      };
      const onKeyDown = (event) => {
        if (event.key === 'Escape') finish(null);
      };
      const onAbort = () => finish(null);

      if (signal?.aborted) return resolve(null);
      renderArea.classList.add('is-picking');
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointerup', onPointerUp);
      window.addEventListener('keydown', onKeyDown);
      signal?.addEventListener('abort', onAbort);
    });
  }

  #intersect(event) {
    const { Potree } = window;
    const rect = this.#viewer.renderer.domElement.getBoundingClientRect();
    const mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const hit = Potree.Utils.getMousePointCloudIntersection(
      mouse,
      this.#viewer.scene.getActiveCamera(),
      this.#viewer,
      this.#viewer.scene.pointclouds,
    );
    if (!hit) return null;
    const { x, y, z } = hit.location;
    return { x, y, z };
  }
}
