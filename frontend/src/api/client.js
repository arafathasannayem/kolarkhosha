export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseResponse(response) {
  if (response.status === 204) return null;

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    let message = "Something went wrong. Please try again.";
    if (data && typeof data.detail === "string") message = data.detail;
    else if (Array.isArray(data?.detail) && data.detail[0]?.msg) message = data.detail[0].msg;
    throw new ApiError(message, response.status);
  }

  return data;
}

export async function api(path, { method = "GET", body, signal } = {}) {
  const options = {
    method,
    credentials: "include",
    headers: {},
    signal,
  };

  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError("Unable to reach the server. Please check your connection and try again.", 0);
  }

  return parseResponse(response);
}

export async function apiUpload(path, file, options = {}) {
  const formData = new FormData();
  formData.append("file", file);

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method: "POST",
      credentials: "include",
      body: formData,
      signal: options.signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError("Unable to reach the server. Please check your connection and try again.", 0);
  }

  return parseResponse(response);
}

export const apiGet = (path, options) => api(path, options);
export const apiPost = (path, body, options) => api(path, { ...options, method: "POST", body });
export const apiPatch = (path, body, options) => api(path, { ...options, method: "PATCH", body });
export const apiDelete = (path, options) => api(path, { ...options, method: "DELETE" });
