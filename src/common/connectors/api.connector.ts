import { configEnv } from "~/@config/env";
import { EMediaType, createHttpClient } from "~/@core/network";
import { BusinessException, ValidateException } from "~/@systems/exceptions";

const { LOG_URL, PROJECT_NAME, SOURCE_CODE, ENVIRONMENT } = configEnv();

export const optionalApiConnector = createHttpClient({
  baseURL: "",
  timeout: 2 * 60 * 1000,
  beforeRequest: (config) => {
    return config;
  },
  handleError: (err) => {
    return err;
  },
  handleResponse: async (res) => {
    return res.data;
  },
});

export const geoApiConnector = createHttpClient({
  baseURL: "https://provinces.open-api.vn",
  timeout: 2 * 60 * 1000,
  beforeRequest: (config) => {
    config.headers["Content-Type"] = EMediaType.APPLICATION_JSON;
    config.headers["Accept"] = EMediaType.APPLICATION_JSON;
    return config;
  },
  handleError: (err) => {
    return err;
  },
  handleResponse: async (res) => {
    return res.data;
  },
});

export const bugLogConnector = createHttpClient({
  baseURL: LOG_URL.trim(),
  timeout: 2 * 60 * 1000,
  beforeRequest: (config) => {
    config.headers["Content-Type"] = EMediaType.APPLICATION_JSON;
    config.headers["Accept"] = EMediaType.APPLICATION_JSON;
    return config;
  },
  handleError: (err) => {
    return err;
  },
  handleResponse: async (res) => {
    return res.data;
  },
});

export const createBotLog = async (err: any) => {
  try {
    let message =
      err?.message ||
      "Server đang update hoặc mất kết nối, vui lòng thử lại sau.";

    let jsonRequest: any = {};

    let errorBody: any = err;
    let nameBug = "ERROR_SYNC_DATA_ODOO";
    let statusCode = 500;
    let path = "";

    // Handle Axios Error
    if (err.isAxiosError || err.response || err.config) {
      const response = err.response;
      const config = err.config || err.request; // config is better, request is fallback

      if (response) {
        statusCode = response.status || 500;
        errorBody = response.data || response;
        message = response.data?.message || response.statusText || message;
      }

      if (config) {
        path = config.url || "";
        jsonRequest = {
          method: config.method,
          url: config.url,
          baseURL: config.baseURL,
          headers: config.headers,
          data: config.data,
          params: config.params,
        };
      }
    } else if (
      err instanceof BusinessException ||
      err.name === "BusinessException"
    ) {
      errorBody = err;
      nameBug = "BusinessException";
      message = err.message;
      statusCode = 400; // Assuming BusinessException is 400
    } else if (
      err instanceof ValidateException ||
      err.name === "ValidateException"
    ) {
      errorBody = err;
      nameBug = "ValidateException";
      message = err.message;
      statusCode = 400;
    } else {
      // Generic Error
      message = err.message || message;
      statusCode = err.status || 500;
    }

    // Ensure errorBody is an object
    if (typeof errorBody !== "object" || errorBody === null) {
      errorBody = { message: errorBody };
    }

    const obj = {
      project: PROJECT_NAME,
      source: SOURCE_CODE,
      environments: ENVIRONMENT,
      error: errorBody,
      request: jsonRequest,
      message: message,
      statusCode: statusCode,
      timestamp: new Date().toISOString(),
      path: path,
      name: nameBug,
    };

    // Bỏ qua tạo log nếu statusCode không cần thông báo
    if (
      statusCode === 404 ||
      statusCode === 400 ||
      statusCode === 401 ||
      errorBody?.httpCode === 404 ||
      errorBody?.httpCode === 400 ||
      errorBody?.httpCode === 401
    ) {
      return;
    }

    const url = LOG_URL as string;
    if (ENVIRONMENT !== "LOCAL") {
      bugLogConnector
        .post(url, obj)
        .then((rs) => {
          console.log("Log sent successfully");
          console.log(rs);
        })
        .catch((error) => {
          console.error("Error sending log:", error);
        });
    }
  } catch (error) {
    console.error("Error in createBotLog:", error);
  }
};
