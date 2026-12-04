// Descarga la release oficial de Potree 1.8.2, verifica su hash y extrae
// solo lo necesario en vendor/potree. Potree se trata como dependencia:
// este script nunca modifica sus ficheros, solo los copia.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';

const POTREE_VERSION = '1.8.2';
const ZIP_URL = `https://github.com/potree/potree/releases/download/${POTREE_VERSION}/Potree_${POTREE_VERSION}.zip`;
const ZIP_SHA256 = 'c140a8bce0ce129de762fbc0fd3ba7c21120ffd36d423dd2755abb39f32aebe5';

// Prefijos dentro del zip que necesitamos: el build, sus librerías y dos nubes de ejemplo.
const ROOT = `Potree_${POTREE_VERSION}/`;
const KEEP = [
  'LICENSE',
  'build/',
  'libs/',
  'pointclouds/lion_takanawa/',
  'pointclouds/vol_total/',
];

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cacheDir = join(projectRoot, '.cache');
const vendorDir = join(projectRoot, 'vendor', 'potree');
const markerFile = join(vendorDir, '.version');

function sha256(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

async function getZip() {
  if (process.env.POTREE_ZIP) {
    console.log(`Usando zip local: ${process.env.POTREE_ZIP}`);
    return readFileSync(process.env.POTREE_ZIP);
  }
  const cached = join(cacheDir, `Potree_${POTREE_VERSION}.zip`);
  if (existsSync(cached)) {
    return readFileSync(cached);
  }
  console.log(`Descargando ${ZIP_URL} (~60 MB)...`);
  const response = await fetch(ZIP_URL);
  if (!response.ok) {
    throw new Error(`Descarga fallida: HTTP ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cached, buffer);
  return buffer;
}

async function main() {
  if (existsSync(markerFile) && readFileSync(markerFile, 'utf8').trim() === POTREE_VERSION) {
    console.log(`Potree ${POTREE_VERSION} ya está instalado en vendor/potree.`);
    return;
  }

  const buffer = await getZip();
  const actual = sha256(buffer);
  if (actual !== ZIP_SHA256) {
    throw new Error(`Hash inesperado del zip de Potree.\n  esperado: ${ZIP_SHA256}\n  obtenido: ${actual}`);
  }

  rmSync(vendorDir, { recursive: true, force: true });
  const zip = new AdmZip(buffer);
  let count = 0;
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory || !entry.entryName.startsWith(ROOT)) continue;
    const relative = entry.entryName.slice(ROOT.length);
    if (!KEEP.some((prefix) => relative === prefix || relative.startsWith(prefix))) continue;
    const target = resolve(vendorDir, relative);
    if (!target.startsWith(vendorDir)) continue; // defensa contra rutas tipo "../"
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, entry.getData());
    count++;
  }
  writeFileSync(markerFile, `${POTREE_VERSION}\n`);
  console.log(`Potree ${POTREE_VERSION} extraído en vendor/potree (${count} ficheros).`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
