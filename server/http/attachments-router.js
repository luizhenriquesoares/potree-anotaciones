import { Router } from 'express';

/**
 * Descarga y borrado de adjuntos.
 * Las imágenes (tipo verificado por sus bytes) se sirven en línea para poder verlas;
 * el resto siempre como descarga y con un tipo genérico, para que el navegador
 * nunca ejecute un HTML o un script subido como adjunto.
 */
export function createAttachmentsRouter({ attachmentService }) {
  const router = Router();

  router.get('/:id/content', (req, res, next) => {
    const { attachment, stream } = attachmentService.openContent(req.params.id);
    const disposition = attachment.kind === 'image' ? 'inline' : 'attachment';
    // Las cabeceras se envían cuando el fichero se ha abierto: si falta en disco,
    // el error llega limpio al manejador y no se cachea una respuesta de error.
    stream.once('open', () => {
      res.set({
        'Content-Type': attachment.mimeType,
        'Content-Length': String(attachment.sizeBytes),
        'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, max-age=31536000, immutable',
      });
      stream.pipe(res);
    });
    stream.once('error', next);
  });

  router.delete('/:id', async (req, res) => {
    await attachmentService.delete(req.params.id);
    res.status(204).end();
  });

  return router;
}
