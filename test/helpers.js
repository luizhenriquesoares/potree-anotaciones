import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from '../server/config.js';
import { createContainer } from '../server/container.js';
import { createApp } from '../server/http/create-app.js';

export const silentLogger = { error: () => {}, warn: () => {} };

export function createTempDataDir() {
  return mkdtempSync(join(tmpdir(), 'anotaciones-test-'));
}

/**
 * Arranca la API sobre un puerto libre. Por defecto usa un directorio de datos
 * temporal que se borra al parar; con `dataDir` reutiliza uno existente y lo conserva.
 */
export async function startTestServer({ dataDir: existingDataDir } = {}) {
  const dataDir = existingDataDir ?? createTempDataDir();
  const config = { ...loadConfig({ DATA_DIR: dataDir, MAX_FILE_SIZE_MB: '1' }), potreeDir: null, publicDir: null };
  const container = await createContainer(config, { logger: silentLogger });
  const app = createApp({ ...container, config, logger: silentLogger });
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  return {
    baseUrl,
    dataDir,
    async stop() {
      await new Promise((resolve) => server.close(resolve));
      container.close();
      if (!existingDataDir) rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

export const PNG_1x1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
