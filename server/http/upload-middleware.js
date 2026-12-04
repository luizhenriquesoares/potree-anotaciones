import multer from 'multer';

/** Middleware de subida multipart: escribe en una carpeta temporal y aplica límites. */
export function createUploadMiddleware({ tempDir, maxFileSizeBytes, maxFilesPerRequest }) {
  return multer({
    dest: tempDir,
    defParamCharset: 'utf8',
    limits: { fileSize: maxFileSizeBytes, files: maxFilesPerRequest },
  }).array('files', maxFilesPerRequest);
}
