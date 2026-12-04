/**
 * Crea el visor de Potree con la misma configuración que su visor básico
 * (examples/viewer.html), incluida su barra lateral de herramientas.
 * Todo acceso a la API de Potree está en la carpeta viewer/; el resto del cliente no la conoce.
 */
export async function createPotreeViewer(renderArea, { language = 'es' } = {}) {
  const { Potree } = window;
  const viewer = new Potree.Viewer(renderArea);
  viewer.setEDLEnabled(true);
  viewer.setFOV(60);
  viewer.setPointBudget(2_000_000);
  viewer.setBackground('gradient');
  await loadSidebar(viewer, language);
  return viewer;
}

function loadSidebar(viewer, language) {
  return new Promise((resolve) => {
    viewer.loadGUI(() => {
      viewer.setLanguage(language);
      window.$('#menu_tools').next().show();
      viewer.toggleSidebar(); // abierta al arrancar, como en el visor básico
      resolve();
    });
  });
}
