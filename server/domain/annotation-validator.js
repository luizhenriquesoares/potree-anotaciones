import { ValidationError } from './errors.js';

export const NAME_MAX_LENGTH = 120;
export const DESCRIPTION_MAX_LENGTH = 5000;
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const SCENE_ID_PATTERN = /^[a-z0-9_-]{1,64}$/;

/**
 * Valida y normaliza la entrada de una anotación.
 * Funciones puras: reciben datos sin confiar en ellos y devuelven un objeto limpio
 * o lanzan ValidationError con la lista de campos inválidos.
 */
export function validateNewAnnotation(input) {
  const errors = {};
  const data = {
    sceneId: readSceneId(input?.sceneId, errors),
    name: readName(input?.name, errors),
    description: readDescription(input?.description, errors),
    position: readVector(input?.position, 'position', errors),
    camera: readCamera(input?.camera, errors),
  };
  throwIfAny(errors);
  return data;
}

export function validateAnnotationPatch(input) {
  const errors = {};
  const patch = {};
  if (!Number.isInteger(input?.version) || input.version < 1) {
    errors.version = 'Obligatorio: entero positivo con la versión que se está editando.';
  }
  if (input?.name !== undefined) patch.name = readName(input.name, errors);
  if (input?.description !== undefined) patch.description = readDescription(input.description, errors);
  if (input?.position !== undefined) patch.position = readVector(input.position, 'position', errors);
  if (input?.camera !== undefined) patch.camera = readCamera(input.camera, errors);
  throwIfAny(errors);
  return { version: input.version, patch };
}

export function validateSceneId(value) {
  const errors = {};
  const sceneId = readSceneId(value, errors);
  throwIfAny(errors);
  return sceneId;
}

function readSceneId(value, errors) {
  if (typeof value !== 'string' || !SCENE_ID_PATTERN.test(value)) {
    errors.sceneId = 'Obligatorio: minúsculas, dígitos, "_" o "-" (máx. 64).';
    return undefined;
  }
  return value;
}

function readName(value, errors) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (CONTROL_CHARACTERS.test(name)) {
    errors.name = 'El nombre no puede contener caracteres de control.';
  } else if (name.length === 0) {
    errors.name = 'El nombre es obligatorio.';
  } else if (name.length > NAME_MAX_LENGTH) {
    errors.name = `El nombre admite como máximo ${NAME_MAX_LENGTH} caracteres.`;
  }
  return name;
}

function readDescription(value, errors) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    errors.description = 'La descripción debe ser texto.';
    return '';
  }
  const description = value.trim();
  if (description.length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `La descripción admite como máximo ${DESCRIPTION_MAX_LENGTH} caracteres.`;
  }
  return description;
}

function readVector(value, field, errors) {
  const isValid = value && ['x', 'y', 'z'].every((axis) => Number.isFinite(value[axis]));
  if (!isValid) {
    errors[field] = 'Obligatorio: objeto {x, y, z} con números finitos.';
    return undefined;
  }
  return { x: value.x, y: value.y, z: value.z };
}

function readCamera(value, errors) {
  if (value === undefined || value === null) return null;
  const position = readVector(value.position, 'camera.position', errors);
  const target = readVector(value.target, 'camera.target', errors);
  return { position, target };
}

function throwIfAny(errors) {
  if (Object.keys(errors).length > 0) {
    throw new ValidationError('Datos de anotación no válidos.', errors);
  }
}
