/** Carga una escena (una nube de puntos) en el visor y encuadra la cámara. */
export class PotreeSceneLoader {
  #viewer;

  constructor(viewer) {
    this.#viewer = viewer;
  }

  async load({ id, pointCloudUrl }) {
    const { Potree } = window;
    const scene = new Potree.Scene();
    this.#viewer.setScene(scene);

    const { pointcloud } = await Potree.loadPointCloud(pointCloudUrl, id);
    pointcloud.material.size = 1;
    pointcloud.material.pointSizeType = Potree.PointSizeType.ADAPTIVE;
    scene.addPointCloud(pointcloud);
    this.#viewer.fitToScreen();
  }
}
