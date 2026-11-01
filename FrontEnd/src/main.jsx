import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { ClientErrorBoundary } from "./components/ClientErrorBoundary.jsx";
import "./site.css";

// Mount the React application into the root element declared by index.html.
createRoot(document.getElementById("root")).render(
  <ClientErrorBoundary>
    <App />
  </ClientErrorBoundary>,
);
