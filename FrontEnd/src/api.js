const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.PROD ? "" : "http://localhost:5080");

// Shared HTTP boundary for public and staff UI calls; production uses the same-origin Caddy API proxy.
export async function apiRequest(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    signal: options.signal || AbortSignal.timeout(5000),
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  let result = null;
  if (response.status !== 204) {
    const contentType = response.headers.get("content-type") || "";
    result = contentType.includes("json")
      ? await response.json()
      : await response.text();
  }

  if (!response.ok) {
    const message =
      result && typeof result === "object" ? result.title : result;
    const error = new Error(message || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }

  return result;
}
