/**
 * Crea elementos DOM de forma declarativa. Los textos se insertan siempre como
 * nodos de texto (nunca innerHTML), así los datos del usuario no se interpretan como HTML.
 *
 *   h('button', { class: 'btn', onClick: save }, 'Guardar')
 */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') {
      element.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'class') {
      element.className = value;
    } else if (key === 'dataset') {
      Object.assign(element.dataset, value);
    } else if (key in element && typeof value !== 'string') {
      element[key] = value;
    } else {
      element.setAttribute(key, value === true ? '' : value);
    }
  }
  append(element, children);
  return element;
}

/** Sustituye el contenido de un elemento; ignora hijos falsy como en h(). */
export function replaceContent(element, ...children) {
  element.replaceChildren();
  append(element, children);
}

function append(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatPosition({ x, y, z }) {
  return [x, y, z].map((value) => value.toFixed(2)).join(', ');
}

const DATE_FORMAT = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function formatDate(isoString) {
  return DATE_FORMAT.format(new Date(isoString));
}
