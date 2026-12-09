// Every error we return to the client goes through ApiError.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const invalid = (message, code = 'invalid_request') => new ApiError(400, code, message)
export const notFound = (message = 'Notepad not found.') => new ApiError(404, 'not_found', message)
export const limitReached = (message) => new ApiError(409, 'limit_reached', message)
