import { AnnotationApi } from './core/api-client.js';
import { AnnotationStore } from './core/annotation-store.js';
import { bindStoreToAnnotationLayer } from './core/viewer-sync.js';
import { AnnotationManager } from './ui/annotation-manager.js';
import { ConfirmDialog } from './ui/confirm-dialog.js';
import { h } from './ui/dom.js';
import { ImageLightbox } from './ui/image-lightbox.js';
import { Toast } from './ui/toast.js';
import { PotreeAnnotationLayer } from './viewer/potree-annotation-layer.js';
import { PotreeCamera } from './viewer/potree-camera.js';
import { PotreePointPicker } from './viewer/potree-point-picker.js';
import { PotreeSceneLoader } from './viewer/potree-scene-loader.js';
import { PotreeSidebarTree } from './viewer/potree-sidebar-tree.js';
import { createPotreeViewer } from './viewer/potree-viewer-factory.js';

/** Punto de composición del cliente: crea las piezas y las conecta. */
async function main() {
  const api = new AnnotationApi();
  const store = new AnnotationStore(api);
  const toast = new Toast(document.getElementById('toasts'));

  const viewer = await createPotreeViewer(document.getElementById('potree_render_area'));
  const sceneLoader = new PotreeSceneLoader(viewer);
  const layer = new PotreeAnnotationLayer(viewer, new PotreeSidebarTree(viewer));
  const picker = new PotreePointPicker(viewer);
  const camera = new PotreeCamera(viewer);
  bindStoreToAnnotationLayer(store, layer);

  const { scenes, limits } = await api.getConfig();

  new AnnotationManager({
    root: document.getElementById('annotation-manager'),
    store,
    limits,
    // Puerto mínimo que la interfaz necesita del visor (segregación de interfaces).
    viewerPort: {
      pickPoint: (options) => picker.pickPoint(options),
      getCurrentView: () => camera.getCurrentView(),
      showDraft: (position) => layer.showDraft(position),
      clearDraft: () => layer.clearDraft(),
    },
    lightbox: new ImageLightbox(document.body),
    toast,
    confirm: new ConfirmDialog(document.body),
  });

  // Una escena por carga de página: la barra lateral de Potree solo sigue las
  // anotaciones de la escena inicial, así que cambiar de escena recarga la página.
  const requested = new URLSearchParams(location.search).get('scene');
  const scene = scenes.find(({ id }) => id === requested) ?? scenes[0];
  renderScenePicker(document.getElementById('scene-picker'), scenes, scene, (next) => {
    location.search = `?scene=${encodeURIComponent(next.id)}`;
  });
  try {
    await sceneLoader.load(scene);
    await store.loadScene(scene.id);
  } catch (error) {
    toast.error(`No se pudo abrir la escena: ${error.message}`);
  }
  window.__annotationApp = { viewer, store }; // solo para depuración y tests e2e
}

function renderScenePicker(container, scenes, selected, onChange) {
  const select = h('select', {
    id: 'scene-select',
    'aria-label': 'Escena',
    onChange: (event) => onChange(scenes.find(({ id }) => id === event.target.value)),
  }, scenes.map((scene) => h('option', { value: scene.id, selected: scene.id === selected.id }, scene.name)));
  container.replaceChildren(h('label', { for: 'scene-select' }, 'Escena'), select);
}

main();
