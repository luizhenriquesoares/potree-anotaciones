import express from 'express';
import { DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH } from '../domain/annotation-validator.js';
import { createAnnotationsRouter } from './annotations-router.js';
import { createAttachmentsRouter } from './attachments-router.js';
import { createErrorHandler } from './error-handler.js';
import { presentAnnotation } from './presenters.js';
import { createUploadMiddleware } from './upload-middleware.js';

/**
 * Construye la aplicación Express a partir de dependencias ya creadas.
 * No abre bases de datos ni lee variables de entorno: eso es tarea del
 * punto de composición (server/index.js), lo que permite testearla aislada.
 */
export function createApp({ annotationService, attachmentService, config, logger = console }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/config', (req, res) => res.json({
    scenes: config.scenes,
    limits: {
      nameMaxLength: NAME_MAX_LENGTH,
      descriptionMaxLength: DESCRIPTION_MAX_LENGTH,
      maxFileSizeBytes: config.uploads.maxFileSizeBytes,
      maxFilesPerRequest: config.uploads.maxFilesPerRequest,
    },
  }));
  app.use('/api/annotations', createAnnotationsRouter({
    annotationService,
    attachmentService,
    uploadMiddleware: createUploadMiddleware(config.uploads),
  }));
  app.use('/api/attachments', createAttachmentsRouter({ attachmentService }));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

  if (config.potreeDir) app.use('/potree', express.static(config.potreeDir, { fallthrough: false }));
  if (config.publicDir) app.use(express.static(config.publicDir));

  app.use(createErrorHandler({ logger, presentDetails: presentConflictDetails }));
  return app;
}

function presentConflictDetails(details) {
  return details?.current ? { current: presentAnnotation(details.current) } : details;
}
