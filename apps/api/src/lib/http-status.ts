/** Codes HTTP nommés : aucun `401` ni `503` écrit en clair dans la logique. */
export const HTTP_STATUS = {
  noContent: 204,
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  tooManyRequests: 429,
  serverError: 500,
} as const;
