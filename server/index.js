import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './config.js';
import { createContainer } from './container.js';
import { createApp } from './http/create-app.js';

const config = loadConfig();

if (!existsSync(join(config.potreeDir, 'build', 'potree', 'potree.js'))) {
  console.error('Potree no está instalado. Ejecuta primero: npm run setup');
  process.exit(1);
}

const container = await createContainer(config);
const app = createApp({ ...container, config });

const server = app.listen(config.port, config.host, () => {
  console.log(`Gestor de anotaciones en http://${config.host}:${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => {
    container.close();
    process.exit(0);
  }));
}
