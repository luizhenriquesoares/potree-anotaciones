/**
 * Crea el visor de Potree con la configuración del "visor básico".
 * Todo acceso a la API de Potree está en la carpeta viewer/; el resto del cliente no la conoce.
 */
export function createPotreeViewer(renderArea) {
  const { Potree } = window;
  const viewer = new Potree.Viewer(renderArea);
  viewer.setEDLEnabled(true);
  viewer.setFOV(60);
  viewer.setPointBudget(2_000_000);
  viewer.setBackground('gradient');
  return viewer;
}
