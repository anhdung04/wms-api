export const KEY_HEADER = {
  AUTHORIZATION: 'authorization',
  LANG: 'x-lang',
  REFRESH_TOKEN: 'x-refresh-token',
  /** Correlation id — client có thể gửi; server luôn trả lại trên response */
  REQUEST_ID: 'x-request-id',
};

/** Attribute key trên RequestContext cho correlation */
export const REQUEST_ID_ATTR = 'requestId';
