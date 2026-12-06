
// src/api/httpPublic.js

const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");

/**
 * Normalizes an API endpoint URL.
 *
 * Guarantees:
 * 1. Exactly one leading slash.
 * 2. Exactly one trailing slash before query parameters.
 * 3. Removes accidental duplicate slashes in the pathname.
 * 4. Preserves query parameters.
 */
function normalizeApiUrl(url) {
  const [rawPath, query] = url.split("?", 2);

  let path = rawPath.replace(/\/+/g, "/");

  path = `/${path.replace(/^\/+/, "")}`;

  path = `${path.replace(/\/+$/, "")}/`;

  return query ? `${path}?${query}` : path;
}

/**
 * Public HTTP client.
 *
 * Supported response types:
 * - json (default)
 * - blob (images and other binary resources)
 */
export async function httpPublic(
  url,
  {
    method = "GET",
    body = null,
    headers = {},
    isFormData = false,
    responseType = "json",
  } = {},
) {
  // ---------------------------------------------------
  // HEADERS
  // ---------------------------------------------------

  const finalHeaders = {
    ...headers,
  };

  /**
   * Never manually set Content-Type for FormData.
   * Browser generates the multipart boundary.
   */
  if (body !== null && !isFormData && method !== "GET" && method !== "HEAD") {
    finalHeaders["Content-Type"] = "application/json";
  }

  // ---------------------------------------------------
  // REQUEST BODY
  // ---------------------------------------------------

  let requestBody;

  if (body !== null) {
    if (isFormData) {
      requestBody = body;
    } else if (method !== "GET" && method !== "HEAD") {
      requestBody = JSON.stringify(body);
    }
  }

  // ---------------------------------------------------
  // URL
  // ---------------------------------------------------

  const requestUrl = `${API_BASE}${normalizeApiUrl(url)}`;

  // ---------------------------------------------------
  // REQUEST
  // ---------------------------------------------------

  const response = await fetch(requestUrl, {
    method,
    headers: finalHeaders,
    body: requestBody,
  });

  // ---------------------------------------------------
  // NO CONTENT
  // ---------------------------------------------------

  if (response.status === 204 || response.status === 205) {
    return null;
  }

  // ---------------------------------------------------
  // ERROR HANDLING
  // ---------------------------------------------------

  if (!response.ok) {
    const errorText = await response.text();

    let errorData = null;

    if (errorText) {
      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = null;
      }
    }

    throw new Error(
      errorData?.detail ??
        errorData?.message ??
        errorText ??
        `Public request failed (${response.status})`,
    );
  }

  // ---------------------------------------------------
  // BINARY RESPONSE
  // ---------------------------------------------------

  if (responseType === "blob") {
    const blob = await response.blob();

    if (!blob.size) {
      throw new Error("Server returned an empty binary response.");
    }

    return blob;
  }

  // ---------------------------------------------------
  // JSON RESPONSE (DEFAULT)
  // ---------------------------------------------------

  if (responseType !== "json") {
    throw new Error(`Unsupported response type: ${responseType}`);
  }

  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Server returned an invalid JSON response.");
  }
}
