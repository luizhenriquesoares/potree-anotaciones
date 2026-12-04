import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from '../server/config.js';
import { createContainer } from '../server/container.js';
import { createApp } from '../server/http/create-app.js';

/** Arranca la API sobre un directorio de datos temporal y un puerto libre. */
export async function startTestServer() {
  const dataDir = mkdtempSync(join(tmpdir(), 'anotaciones-test-'));
  const config = { ...loadConfig({ DATA_DIR: dataDir, MAX_FILE_SIZE_MB: '1' }), potreeDir: null, publicDir: null };
  const container = await createContainer(config);
  const silentLogger = { error: () => {} };
  const app = createApp({ ...container, config, logger: silentLogger });
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  return {
    baseUrl,
    async stop() {
      await new Promise((resolve) => server.close(resolve));
      container.close();
      rmSync(dataDir, { recursive: true, force: true });
    },
  };
}

export const PNG_1x1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
