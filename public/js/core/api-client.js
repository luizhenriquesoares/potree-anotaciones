/** Error de la API con el estado HTTP y el cuerpo JSON de la respuesta. */
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Error HTTP ${status}`);
    this.status = status;
    this.details = body?.details;
  }

  get isConflict() {
    return this.status === 409;
  }
}

/** Cliente HTTP de la API REST. Única pieza del cliente que conoce las URLs del servidor. */
export class AnnotationApi {
  #baseUrl;

  constructor(baseUrl = '/api') {
    this.#baseUrl = baseUrl;
  }

  getConfig() {
    return this.#request('/config');
  }

  list(sceneId) {
    return this.#request(`/annotations?sceneId=${encodeURIComponent(sceneId)}`);
  }

  get(id) {
    return this.#request(`/annotations/${encodeURIComponent(id)}`);
  }

  create(data) {
    return this.#request('/annotations', { method: 'POST', json: data });
  }

  update(id, version, changes) {
    return this.#request(`/annotations/${encodeURIComponent(id)}`, { method: 'PATCH', json: { ...changes, version } });
  }

  remove(id) {
    return this.#request(`/annotations/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  uploadAttachments(annotationId, files) {
    const form = new FormData();
    for (const file of files) form.append('files', file, file.name);
    return this.#request(`/annotations/${encodeURIComponent(annotationId)}/attachments`, { method: 'POST', body: form });
  }

  removeAttachment(attachmentId) {
    return this.#request(`/attachments/${encodeURIComponent(attachmentId)}`, { method: 'DELETE' });
  }

  async #request(path, { method = 'GET', json, body } = {}) {
    const init = { method, headers: {} };
    if (json !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(json);
    } else if (body !== undefined) {
      init.body = body;
    }
    const response = await fetch(`${this.#baseUrl}${path}`, init);
    if (response.status === 204) return null;
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(response.status, payload);
    return payload;
  }
}
