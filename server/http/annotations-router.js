import { Router } from 'express';
import { presentAnnotation, presentAttachment } from './presenters.js';

/** Rutas REST de anotaciones y de la subida de adjuntos a una anotación. */
export function createAnnotationsRouter({ annotationService, attachmentService, uploadMiddleware }) {
  const router = Router();

  router.get('/', (req, res) => {
    res.json(annotationService.list(req.query.sceneId).map(presentAnnotation));
  });

  router.post('/', (req, res) => {
    const annotation = annotationService.create(req.body);
    res.status(201).location(`/api/annotations/${annotation.id}`).json(presentAnnotation(annotation));
  });

  router.get('/:id', (req, res) => {
    res.json(presentAnnotation(annotationService.get(req.params.id)));
  });

  router.patch('/:id', (req, res) => {
    res.json(presentAnnotation(annotationService.update(req.params.id, req.body)));
  });

  router.delete('/:id', async (req, res) => {
    await annotationService.delete(req.params.id);
    res.status(204).end();
  });

  router.post('/:id/attachments', uploadMiddleware, async (req, res) => {
    const uploads = (req.files ?? []).map((file) => ({
      tempPath: file.path,
      originalName: file.originalname,
      sizeBytes: file.size,
    }));
    const created = await attachmentService.addAll(req.params.id, uploads);
    res.status(201).json(created.map(presentAttachment));
  });

  return router;
}
