/**
 * Detecta el tipo real de un fichero por sus primeros bytes ("magic numbers").
 * No se confía en la extensión ni en el Content-Type que envía el navegador.
 * Solo los formatos raster de esta lista se tratan como imagen; SVG queda fuera
 * a propósito porque puede contener scripts.
 */
const IMAGE_SIGNATURES = [
  { mimeType: 'image/png', matches: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  { mimeType: 'image/jpeg', matches: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  { mimeType: 'image/gif', matches: (b) => ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a' },
  { mimeType: 'image/webp', matches: (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP' },
];

export const SIGNATURE_BYTES = 16;

/** @returns {{kind: 'image'|'file', mimeType: string|null}} */
export function detectFileType(headerBytes) {
  const signature = IMAGE_SIGNATURES.find(({ matches }) => matches(headerBytes));
  return signature ? { kind: 'image', mimeType: signature.mimeType } : { kind: 'file', mimeType: null };
}

function startsWith(buffer, bytes) {
  return buffer.length >= bytes.length && bytes.every((byte, index) => buffer[index] === byte);
}

function ascii(buffer, start, end) {
  return buffer.length >= end ? buffer.toString('latin1', start, end) : '';
}
