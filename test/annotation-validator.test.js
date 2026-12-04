import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateAnnotationPatch, validateNewAnnotation } from '../server/domain/annotation-validator.js';
import { ValidationError } from '../server/domain/errors.js';

describe('validador de anotaciones', () => {
  const base = { sceneId: 'demo', name: '  Pilar  ', position: { x: 0, y: 0, z: 0 } };

  it('normaliza el nombre y rellena valores opcionales', () => {
    const result = validateNewAnnotation(base);
    assert.equal(result.name, 'Pilar');
    assert.equal(result.description, '');
    assert.equal(result.camera, null);
  });

  it('rechaza posiciones no finitas', () => {
    assert.throws(() => validateNewAnnotation({ ...base, position: { x: NaN, y: 0, z: 0 } }), ValidationError);
  });

  it('rechaza nombres demasiado largos', () => {
    assert.throws(() => validateNewAnnotation({ ...base, name: 'x'.repeat(121) }), ValidationError);
  });

  it('exige versión al editar y solo incluye los campos enviados', () => {
    assert.throws(() => validateAnnotationPatch({ name: 'a' }), ValidationError);
    assert.deepEqual(validateAnnotationPatch({ version: 3, name: 'a' }), { version: 3, patch: { name: 'a' } });
  });
});
