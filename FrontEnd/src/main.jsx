import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";

window.SORREL_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5080";

createRoot(document.getElementById("root")).render(<App />);
