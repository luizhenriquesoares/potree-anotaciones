import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectFileType } from '../server/domain/file-type.js';
import { PNG_1x1 } from './helpers.js';

describe('detección de tipo de fichero', () => {
  it('reconoce PNG y JPEG por su firma', () => {
    assert.deepEqual(detectFileType(PNG_1x1), { kind: 'image', mimeType: 'image/png' });
    assert.equal(detectFileType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])).mimeType, 'image/jpeg');
  });

  it('trata SVG y texto como fichero genérico', () => {
    assert.equal(detectFileType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">')).kind, 'file');
    assert.equal(detectFileType(Buffer.from('')).kind, 'file');
  });
});
