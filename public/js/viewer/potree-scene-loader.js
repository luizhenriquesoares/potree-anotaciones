/** Carga la nube de puntos de una escena en el visor y encuadra la cámara. */
export class PotreeSceneLoader {
  #viewer;

  constructor(viewer) {
    this.#viewer = viewer;
  }

  async load({ id, pointCloudUrl }) {
    const { Potree } = window;
    const { scene } = this.#viewer;
    const { pointcloud } = await Potree.loadPointCloud(pointCloudUrl, id);
    pointcloud.material.size = 1;
    pointcloud.material.pointSizeType = Potree.PointSizeType.ADAPTIVE;
    scene.addPointCloud(pointcloud);
    this.#viewer.fitToScreen();
  }
}
