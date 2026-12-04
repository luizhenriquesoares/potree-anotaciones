/**
 * Devuelve solo los campos que cambiaron respecto al original. Enviar solo lo
 * modificado evita pisar sin necesidad lo que otra sesión haya editado.
 */
export function changedFields(original, fields) {
  const changes = {};
  for (const [key, value] of Object.entries(fields)) {
    if (JSON.stringify(original[key] ?? null) !== JSON.stringify(value ?? null)) changes[key] = value;
  }
  return changes;
}
