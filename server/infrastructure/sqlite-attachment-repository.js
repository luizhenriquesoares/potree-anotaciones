/** Persistencia de los metadatos de adjuntos. El contenido binario vive en FileStorage. */
const COLUMNS = 'id, annotation_id, kind, original_name, mime_type, size_bytes, storage_key, created_at';
const QUALIFIED_COLUMNS = COLUMNS.split(', ').map((column) => `att.${column}`).join(', ');

export class SqliteAttachmentRepository {
  #statements;

  constructor(db) {
    this.#statements = {
      listByAnnotation: db.prepare(`SELECT ${COLUMNS} FROM attachments WHERE annotation_id = ? ORDER BY created_at, id`),
      listByScene: db.prepare(`
        SELECT ${QUALIFIED_COLUMNS} FROM attachments att
          JOIN annotations ann ON ann.id = att.annotation_id
         WHERE ann.scene_id = ?
         ORDER BY att.created_at, att.id`),
      findById: db.prepare(`SELECT ${COLUMNS} FROM attachments WHERE id = ?`),
      insert: db.prepare(`
        INSERT INTO attachments (${COLUMNS})
        VALUES (:id, :annotationId, :kind, :originalName, :mimeType, :sizeBytes, :storageKey, :createdAt)`),
      delete: db.prepare('DELETE FROM attachments WHERE id = ?'),
    };
  }

  listByAnnotation(annotationId) {
    return this.#statements.listByAnnotation.all(annotationId).map(toAttachment);
  }

  listByScene(sceneId) {
    return this.#statements.listByScene.all(sceneId).map(toAttachment);
  }

  findById(id) {
    const row = this.#statements.findById.get(id);
    return row ? toAttachment(row) : null;
  }

  insert(attachment) {
    this.#statements.insert.run({ ...attachment });
  }

  delete(id) {
    return this.#statements.delete.run(id).changes === 1;
  }
}

function toAttachment(row) {
  return {
    id: row.id,
    annotationId: row.annotation_id,
    kind: row.kind,
    originalName: row.original_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    storageKey: row.storage_key,
    createdAt: row.created_at,
  };
}
