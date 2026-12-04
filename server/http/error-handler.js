import multer from 'multer';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js';

const STATUS_BY_ERROR = new Map([
  [ValidationError, 400],
  [NotFoundError, 404],
  [ConflictError, 409],
]);

/** Traduce errores de dominio y de subida a respuestas HTTP con cuerpo JSON uniforme. */
export function createErrorHandler({ logger = console, presentDetails = (details) => details } = {}) {
  // Express reconoce el middleware de error por su aridad (4 parámetros).
  // eslint-disable-next-line no-unused-vars
  return (error, req, res, next) => {
    if (error instanceof multer.MulterError) {
      return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: uploadMessage(error) });
    }
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido.' });
    }
    const status = [...STATUS_BY_ERROR].find(([ErrorType]) => error instanceof ErrorType)?.[1];
    if (status) {
      return res.status(status).json({ error: error.message, details: presentDetails(error.details) });
    }
    logger.error(error);
    return res.status(500).json({ error: 'Error interno del servidor.' });
  };
}

function uploadMessage(error) {
  switch (error.code) {
    case 'LIMIT_FILE_SIZE': return 'El fichero supera el tamaño máximo permitido.';
    case 'LIMIT_FILE_COUNT': return 'Demasiados ficheros en una sola subida.';
    default: return `Subida no válida: ${error.message}`;
  }
}
