export const KEY_HEADER = {
  AUTHORIZATION: 'authorization',
  LANG: 'x-lang',
  REFRESH_TOKEN: 'x-refresh-token',
  /** Correlation id — client có thể gửi; server luôn trả lại trên response */
  REQUEST_ID: 'x-request-id',
  /** Partner / public API authentication */
  API_KEY: 'x-api-key',
  /** Safe retry for write APIs — same key returns cached response */
  IDEMPOTENCY_KEY: 'idempotency-key',
};

/** Attribute key trên RequestContext cho correlation */
export const REQUEST_ID_ATTR = 'requestId';
