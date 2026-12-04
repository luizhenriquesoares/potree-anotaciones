import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const MEGABYTE = 1024 * 1024;

/**
 * Escenas disponibles en el visor. Cada anotación pertenece a una escena (sceneId).
 * Las nubes de ejemplo vienen con la release de Potree (ver scripts/setup-potree.mjs).
 */
const SCENES = [
  {
    id: 'lion_takanawa',
    name: 'León de Takanawa',
    pointCloudUrl: '/potree/pointclouds/lion_takanawa/cloud.js',
  },
  {
    id: 'vol_total',
    name: 'Sorvilier (Suiza)',
    pointCloudUrl: '/potree/pointclouds/vol_total/cloud.js',
  },
];

export function loadConfig(env = process.env) {
  const dataDir = resolve(env.DATA_DIR ?? join(projectRoot, 'data'));
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '127.0.0.1',
    databaseFile: join(dataDir, 'annotations.db'),
    filesDir: join(dataDir, 'files'),
    potreeDir: join(projectRoot, 'vendor', 'potree'),
    publicDir: join(projectRoot, 'public'),
    scenes: SCENES,
    uploads: {
      tempDir: join(dataDir, 'tmp'),
      maxFileSizeBytes: Number(env.MAX_FILE_SIZE_MB ?? 25) * MEGABYTE,
      maxFilesPerRequest: 10,
    },
  };
}
