import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Almacén de ficheros en disco local. Cualquier otro almacén (p. ej. S3) solo
 * tendría que ofrecer los mismos métodos para sustituirlo.
 * Las claves son UUID generados aquí: el nombre original del usuario nunca
 * se usa como ruta, así que no hay path traversal posible.
 */
export class LocalFileStorage {
  #root;

  constructor(rootDir) {
    this.#root = rootDir;
  }

  async init() {
    await mkdir(this.#root, { recursive: true });
  }

  async readHeader(tempPath, length) {
    const handle = await open(tempPath, 'r');
    try {
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await handle.read(buffer, 0, length, 0);
      return buffer.subarray(0, bytesRead);
    } finally {
      await handle.close();
    }
  }

  /** Mueve un fichero temporal al almacén y devuelve su clave. */
  async adoptTempFile(tempPath) {
    const key = randomUUID();
    await rename(tempPath, this.#pathFor(key));
    return key;
  }

  openReadStream(key) {
    return createReadStream(this.#pathFor(key));
  }

  async remove(key) {
    await rm(this.#pathFor(key), { force: true });
  }

  async discardTempFile(tempPath) {
    await rm(tempPath, { force: true });
  }

  #pathFor(key) {
    return join(this.#root, key);
  }
}
