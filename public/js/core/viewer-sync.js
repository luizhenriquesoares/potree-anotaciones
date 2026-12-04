/**
 * Mantiene el visor sincronizado con el store y devuelve al store los clics en 3D.
 * Es el único punto que conecta ambos mundos; ninguno de los dos se importa entre sí.
 */
export function bindStoreToAnnotationLayer(store, layer) {
  store.addEventListener('reset', ({ detail }) => layer.reset(detail.annotations));
  store.addEventListener('added', ({ detail }) => layer.upsert(detail.annotation));
  store.addEventListener('updated', ({ detail }) => layer.upsert(detail.annotation));
  store.addEventListener('removed', ({ detail }) => layer.remove(detail.id));
  store.addEventListener('selected', ({ detail }) => {
    layer.highlight(detail.id);
    if (detail.id) layer.focus(detail.id);
  });
  layer.onAnnotationClick((id) => store.select(id));
}
