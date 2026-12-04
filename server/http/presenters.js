/** Convierte entidades en la forma pública de la API (sin detalles internos como storageKey). */
export function presentAnnotation(annotation) {
  return { ...annotation, attachments: annotation.attachments.map(presentAttachment) };
}

export function presentAttachment({ storageKey, ...attachment }) {
  return { ...attachment, url: `/api/attachments/${attachment.id}/content` };
}
