/** Errores de dominio. La capa HTTP los traduce a códigos de estado; el dominio no conoce HTTP. */
export class DomainError extends Error {
  constructor(message, details = undefined) {
    super(message);
    this.name = this.constructor.name;
    this.details = details;
  }
}

export class ValidationError extends DomainError {}
export class NotFoundError extends DomainError {}
export class ConflictError extends DomainError {}
