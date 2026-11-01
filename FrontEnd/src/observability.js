const observabilityEndpoint = import.meta.env.VITE_OBSERVABILITY_ENDPOINT;

function getAllowedEndpoint() {
  if (!observabilityEndpoint) return null;

  let endpoint;
  try {
    endpoint = new URL(observabilityEndpoint, window.location.origin);
  } catch (error) {
    console.error("Observability endpoint is not a valid URL.", error);
    return null;
  }
  if (endpoint.origin !== window.location.origin) {
    console.error("Observability endpoint must use the current origin.");
    return null;
  }
  return endpoint.href;
}

function sendEvent(endpoint, event) {
  const payload = JSON.stringify({
    ...event,
    timestamp: new Date().toISOString(),
    path: window.location.pathname,
  });

  if (!endpoint) {
    if (event.type === "error") console.error("Client error captured.", event);
    else console.info("Client performance metric.", event);
    return;
  }

  const body = new Blob([payload], { type: "application/json" });
  if (navigator.sendBeacon?.(endpoint, body)) return;
  fetch(endpoint, {
    method: "POST",
    body: payload,
    headers: { "Content-Type": "application/json" },
    keepalive: true,
  }).catch((error) => {
    console.error("Could not send client observability event.", error);
  });
}

function errorEvent(type, value) {
  const error = value instanceof Error ? value : new Error(String(value));
  return {
    type: "error",
    source: type,
    name: error.name.slice(0, 100),
    message: error.message.slice(0, 500),
  };
}

export function reportClientError(source, error) {
  sendEvent(getAllowedEndpoint(), errorEvent(source, error));
}

export function initializeClientMonitoring() {
  const endpoint = getAllowedEndpoint();
  const handleError = (event) => {
    sendEvent(
      endpoint,
      errorEvent("window", event.error || event.message || "Unknown browser error"),
    );
  };
  const handleRejection = (event) => {
    sendEvent(endpoint, errorEvent("unhandled-rejection", event.reason));
  };
  const metrics = { largestContentfulPaint: 0, cumulativeLayoutShift: 0, longTaskCount: 0 };
  const observers = [];

  for (const [type, handler] of [
    ["error", handleError],
    ["unhandledrejection", handleRejection],
  ]) {
    window.addEventListener(type, handler);
  }

  const observe = (type, callback) => {
    if (typeof PerformanceObserver === "undefined") return;
    if (!PerformanceObserver.supportedEntryTypes?.includes(type)) return;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) callback(entry);
    });
    observer.observe({ type, buffered: true });
    observers.push(observer);
  };

  observe("largest-contentful-paint", (entry) => {
    metrics.largestContentfulPaint = Math.round(entry.startTime);
  });
  observe("layout-shift", (entry) => {
    if (!entry.hadRecentInput) metrics.cumulativeLayoutShift += entry.value;
  });
  observe("longtask", () => {
    metrics.longTaskCount += 1;
  });

  const reportMetrics = () => {
    const navigation = performance.getEntriesByType("navigation")[0];
    sendEvent(endpoint, {
      type: "performance",
      pageLoadMs: Math.round(navigation?.loadEventEnd || 0),
      largestContentfulPaintMs: metrics.largestContentfulPaint,
      cumulativeLayoutShift: Number(metrics.cumulativeLayoutShift.toFixed(4)),
      longTaskCount: metrics.longTaskCount,
    });
  };
  window.addEventListener("pagehide", reportMetrics, { once: true });

  return () => {
    window.removeEventListener("error", handleError);
    window.removeEventListener("unhandledrejection", handleRejection);
    window.removeEventListener("pagehide", reportMetrics);
    observers.forEach((observer) => observer.disconnect());
  };
}
