export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function required(value, name) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ApiError(400, `${name} is required`);
  }
  return value.trim();
}

export function oneOf(value, allowed, name) {
  if (!allowed.includes(value)) throw new ApiError(400, `Invalid ${name}`);
  return value;
}
