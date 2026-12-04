const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

/** Trazos de los iconos (rejilla de 24, estilo de línea). Son constantes propias, no datos del usuario. */
const PATHS = {
  plus: ['M12 5v14', 'M5 12h14'],
  search: ['M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14z', 'M20 20l-3.5-3.5'],
  pin: ['M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.500 15.400 12 21 12 21z', 'M12 8.200a2.300 2.300 0 1 0 0 4.600a2.300 2.300 0 0 0 0-4.600z'],
  edit: ['M4 20h4L19 9l-4-4L4 16v4z', 'M13.500 6.500l4 4'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13', 'M10 11v6', 'M14 11v6'],
  image: ['M4 5h16v14H4z', 'M4 16l4.500-4.500l3.500 3.500l3-3l5 5', 'M9 9.500a1 1 0 1 0 0 .010'],
  file: ['M7 3h7l4 4v14H7z', 'M14 3v4h4'],
  target: ['M12 3v4', 'M12 17v4', 'M3 12h4', 'M17 12h4', 'M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z'],
  camera: ['M4 8h3l1.500-2h7L17 8h3v11H4z', 'M12 10.500a3 3 0 1 0 0 6a3 3 0 0 0 0-6z'],
  upload: ['M12 16V5', 'M7.500 9.500L12 5l4.500 4.500', 'M5 19h14'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  back: ['M15 5l-7 7l7 7'],
  chevron: ['M9 6l6 6l-6 6'],
};

/** Crea un icono SVG decorativo (oculto para lectores de pantalla). */
export function icon(name, size = 16) {
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon');
  for (const d of PATHS[name]) {
    const path = document.createElementNS(SVG_NAMESPACE, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
