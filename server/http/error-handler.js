import multer from 'multer';
import { ConflictError, NotFoundError, ValidationError } from '../domain/errors.js';

const STATUS_BY_ERROR = new Map([
  [ValidationError, 400],
  [NotFoundError, 404],
  [ConflictError, 409],
]);

const CLIENT_ERROR_MESSAGES = {
  400: 'La petición no es válida (revisa el JSON y la URL).',
  404: 'Recurso no encontrado.',
  413: 'El cuerpo de la petición es demasiado grande.',
  415: 'Formato de contenido no admitido.',
};

function isClientError(error) {
  return Number.isInteger(error.status) && error.status >= 400 && error.status < 500;
}

/** Traduce errores de dominio y de subida a respuestas HTTP con cuerpo JSON uniforme. */
export function createErrorHandler({ logger = console, presentDetails = (details) => details } = {}) {
  // Express reconoce el middleware de error por su aridad (4 parámetros).
  return (error, req, res, next) => {
    if (error instanceof multer.MulterError) {
      return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: uploadMessage(error) });
    }
    if (res.headersSent) return next(error); // la respuesta ya empezó: solo queda cortar la conexión
    if (isClientError(error)) {
      // Errores 4xx de Express y sus middlewares (JSON mal formado o demasiado grande, URL inválida, estático inexistente…).
      return res.status(error.status).json({ error: CLIENT_ERROR_MESSAGES[error.status] ?? 'Petición no válida.' });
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
