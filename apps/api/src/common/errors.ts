import { HttpException, HttpStatus } from '@nestjs/common';

/** All intentional API errors carry a stable machine-readable code. */
export class ApiException extends HttpException {
  constructor(status: HttpStatus, readonly code: string, message: string, readonly details?: unknown) {
    super({ code, message, details }, status);
  }
}

export const Errors = {
  unauthenticated: (msg = 'Authentication required') => new ApiException(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', msg),
  invalidCredentials: () => new ApiException(HttpStatus.UNAUTHORIZED, 'INVALID_CREDENTIALS', 'Email or password is incorrect'),
  accountLocked: () => new ApiException(HttpStatus.LOCKED, 'ACCOUNT_LOCKED', 'Too many failed attempts. Try again later or reset your password.'),
  reauthRequired: () => new ApiException(HttpStatus.UNAUTHORIZED, 'REAUTH_REQUIRED', 'Confirm your identity to continue'),
  forbidden: (msg = 'You do not have permission to perform this action') => new ApiException(HttpStatus.FORBIDDEN, 'FORBIDDEN', msg),
  csrf: () => new ApiException(HttpStatus.FORBIDDEN, 'CSRF_INVALID', 'Missing or invalid CSRF token'),
  notFound: (what = 'Resource') => new ApiException(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} not found`),
  conflict: (code: string, msg: string) => new ApiException(HttpStatus.CONFLICT, code, msg),
  validation: (details: unknown) => new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, 'VALIDATION_FAILED', 'Request validation failed', details),
  badRequest: (code: string, msg: string) => new ApiException(HttpStatus.BAD_REQUEST, code, msg),
};
