const unavailable = () =>
  Response.json(
    { title: "This frontend demo has no connected restaurant API." },
    { status: 503 },
  );

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (
      pathname === "/api" ||
      pathname.startsWith("/api/") ||
      pathname === "/health" ||
      pathname.startsWith("/health/")
    ) {
      return unavailable();
    }

    return env.ASSETS.fetch(request);
  },
};
