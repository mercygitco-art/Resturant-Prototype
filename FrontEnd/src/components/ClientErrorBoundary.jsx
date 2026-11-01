import React from "react";
import { reportClientError } from "../observability.js";

export class ClientErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    reportClientError("react-render", error);
    console.error("A rendering error was caught by the application boundary.", errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="wrap" role="alert">
          <h1>Something went wrong</h1>
          <p>Try refreshing the page. If the problem continues, contact the restaurant.</p>
        </main>
      );
    }

    return this.props.children;
  }
}
