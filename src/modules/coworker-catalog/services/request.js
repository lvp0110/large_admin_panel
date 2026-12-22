/**
 * Same-origin request adapter for the ported ag_co_worker admin.
 * Returns the full JSON envelope, matching the original apiClient.request().
 */

import {
  dispatchUnauthorized,
  readCookie,
  refreshSession,
} from "../../../shared/api/session.ts";

const READ_TIMEOUT_MS = 15_000;
const WRITE_TIMEOUT_MS = 30_000;
const CATALOG_TTL_MS = 10_000;

const CATALOG_GET_PATHS = new Set([
  "/admin/materials",
  "/admin/materials/types",
  "/admin/materials/types/calculation-types",
  "/admin/commerce/regions",
  "/admin/constructions",
  "/admin/constructions/calculation-types",
  "/admin/constructions/params",
  "/admin/images/types",
  "/api/v2/constructions/types",
]);

const catalogCache = new Map();
const catalogInflight = new Map();

class ApiError extends Error {
  constructor(message, { status, body, url } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.url = url;
  }
}

export const getCsrfToken = async () => readCookie("csrf_token");

const catalogPath = (path) => String(path || "").split("?")[0];

const isCatalogGet = (path, method) =>
  method === "GET" && CATALOG_GET_PATHS.has(catalogPath(path));

const cloneBody = (body) => {
  if (body == null || typeof body !== "object") return body;
  if (typeof structuredClone === "function") return structuredClone(body);
  return JSON.parse(JSON.stringify(body));
};

const invalidateCatalogCache = () => {
  catalogCache.clear();
};

const parseResponse = async (response) => {
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  try {
    return await response.text();
  } catch {
    return null;
  }
};

const buildHeaders = (init) => {
  const headers = new Headers(init.headers || {});
  if (init.body !== undefined && !(init.body instanceof FormData)) {
    if (!headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
  }
  if (!headers.has("accept")) {
    headers.set("accept", "application/json");
  }
  const method = String(init.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && !headers.has("X-CSRF-Token")) {
    const csrf = readCookie("csrf_token");
    if (csrf) headers.set("X-CSRF-Token", csrf);
  }
  return headers;
};

const bindSignal = (parent, ms) => {
  const controller = new AbortController();
  let didTimeout = false;
  const timer = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, ms);
  const onAbort = () => controller.abort();
  if (parent) {
    if (parent.aborted) controller.abort();
    else parent.addEventListener("abort", onAbort);
  }
  return {
    signal: controller.signal,
    finish: () => {
      clearTimeout(timer);
      parent?.removeEventListener("abort", onAbort);
    },
    timedOut: () => didTimeout,
  };
};

const doFetch = async (path, init = {}) => {
  const body =
    init.body !== undefined &&
    typeof init.body !== "string" &&
    !(init.body instanceof FormData)
      ? JSON.stringify(init.body)
      : init.body;
  const method = String(init.method || "GET").toUpperCase();
  const timeoutMs = method === "GET" || method === "HEAD" ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS;
  const timed = bindSignal(init.signal, timeoutMs);
  try {
    return await fetch(path, {
      ...init,
      body,
      credentials: "include",
      headers: buildHeaders({ ...init, body }),
      signal: timed.signal,
    });
  } catch (error) {
    if (timed.timedOut()) {
      throw new ApiError(
        `Сервис не ответил за ${Math.round(timeoutMs / 1000)} секунд`,
        { status: 0, url: path }
      );
    }
    throw error;
  } finally {
    timed.finish();
  }
};

const fetchWithAuth = async (path, init = {}, options = {}) => {
  const response = await doFetch(path, init);

  if (response.status === 404 && options.allowNotFound) {
    return response;
  }

  if (response.status === 401) {
    if (!options.skipAuthRetry && (await refreshSession())) {
      return fetchWithAuth(path, init, { ...options, skipAuthRetry: true });
    }
    if (!options.silent401) dispatchUnauthorized();
    const body = await parseResponse(response);
    console.error("[api] 401", init.method || "GET", path, body);
    throw new ApiError(
      (body && typeof body === "object" && (body.error || body.message)) ||
        "Unauthorized",
      { status: 401, body, url: path }
    );
  }

  return response;
};

/** Текст ошибки с URL, статусом и телом ответа — для модалки / копирования. */
export const formatRequestError = (err) => {
  const lines = [];
  if (err?.message) lines.push(String(err.message));
  if (err?.url) lines.push(`URL: ${err.url}`);
  if (err?.status != null) lines.push(`HTTP ${err.status}`);
  if (err?.body !== undefined && err?.body !== null) {
    lines.push(
      typeof err.body === "string"
        ? err.body
        : JSON.stringify(err.body, null, 2)
    );
  }
  return lines.filter(Boolean).join("\n") || "Неизвестная ошибка";
};

const requestNetwork = async (path, init = {}, options = {}) => {
  const response = await fetchWithAuth(path, init, options);

  if (response.status === 404 && options.allowNotFound) {
    return null;
  }

  if (!response.ok) {
    const body = await parseResponse(response);
    const message =
      (body && typeof body === "object" && (body.error || body.message)) ||
      `HTTP ${response.status} ${response.statusText}`;
    console.error("[api]", init.method || "GET", path, response.status, body);
    throw new ApiError(message, { status: response.status, body, url: path });
  }

  return parseResponse(response);
};

export const request = async (path, init = {}, options = {}) => {
  const method = String(init.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    try {
      return await requestNetwork(path, init, options);
    } finally {
      invalidateCatalogCache();
    }
  }

  if (!isCatalogGet(path, method) || options.allowNotFound) {
    return requestNetwork(path, init, options);
  }

  const key = String(path);
  const cached = catalogCache.get(key);
  if (cached && cached.expires > Date.now()) {
    return cloneBody(cached.body);
  }

  if (catalogInflight.has(key)) {
    return cloneBody(await catalogInflight.get(key));
  }

  const pending = requestNetwork(path, init, options)
    .then((body) => {
      catalogCache.set(key, { body: cloneBody(body), expires: Date.now() + CATALOG_TTL_MS });
      return body;
    })
    .finally(() => {
      catalogInflight.delete(key);
    });
  catalogInflight.set(key, pending);
  return cloneBody(await pending);
};

export { ApiError };
