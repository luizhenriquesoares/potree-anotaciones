/**
 * Persistencia de anotaciones en SQLite. Solo traduce entre filas y objetos;
 * las reglas (validación, concurrencia) viven en la capa de aplicación.
 */
export class SqliteAnnotationRepository {
  #statements;

  constructor(db) {
    this.#statements = {
      listByScene: db.prepare('SELECT * FROM annotations WHERE scene_id = ? ORDER BY created_at, id'),
      findById: db.prepare('SELECT * FROM annotations WHERE id = ?'),
      insert: db.prepare(`
        INSERT INTO annotations (id, scene_id, name, description, position_x, position_y, position_z,
                                 camera_json, version, created_at, updated_at)
        VALUES (:id, :sceneId, :name, :description, :x, :y, :z, :cameraJson, 1, :now, :now)`),
      update: db.prepare(`
        UPDATE annotations
           SET name = :name, description = :description,
               position_x = :x, position_y = :y, position_z = :z,
               camera_json = :cameraJson, version = version + 1, updated_at = :now
         WHERE id = :id AND version = :version`),
      delete: db.prepare('DELETE FROM annotations WHERE id = ?'),
    };
  }

  listByScene(sceneId) {
    return this.#statements.listByScene.all(sceneId).map(toAnnotation);
  }

  findById(id) {
    const row = this.#statements.findById.get(id);
    return row ? toAnnotation(row) : null;
  }

  insert(annotation) {
    this.#statements.insert.run({
      id: annotation.id,
      sceneId: annotation.sceneId,
      ...toColumns(annotation),
      now: annotation.createdAt,
    });
  }

  /** @returns {boolean} false si la versión ya no coincide (otro cliente editó antes). */
  updateIfVersionMatches(annotation, expectedVersion, now) {
    const { changes } = this.#statements.update.run({
      id: annotation.id,
      version: expectedVersion,
      ...toColumns(annotation),
      now,
    });
    return changes === 1;
  }

  delete(id) {
    return this.#statements.delete.run(id).changes === 1;
  }
}

function toColumns(annotation) {
  return {
    name: annotation.name,
    description: annotation.description,
    x: annotation.position.x,
    y: annotation.position.y,
    z: annotation.position.z,
    cameraJson: annotation.camera ? JSON.stringify(annotation.camera) : null,
  };
}

function toAnnotation(row) {
  return {
    id: row.id,
    sceneId: row.scene_id,
    name: row.name,
    description: row.description,
    position: { x: row.position_x, y: row.position_y, z: row.position_z },
    camera: row.camera_json ? JSON.parse(row.camera_json) : null,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
