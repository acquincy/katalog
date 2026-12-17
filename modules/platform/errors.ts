/** Shared error types. */

/** Thrown by contract placeholders until the owning work package implements them. */
export class NotImplementedError extends Error {
  constructor(
    readonly feature: string,
    readonly ownerWp: string,
  ) {
    super(`${feature} is not implemented yet (owner: ${ownerWp})`);
    this.name = 'NotImplementedError';
  }
}
