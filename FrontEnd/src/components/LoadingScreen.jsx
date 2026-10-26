import React, { useEffect, useState } from "react";

export function LoadingScreen() {
  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    // Respect reduced-motion preferences and clear both timers when SiteChrome unmounts.
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const startExit = window.setTimeout(
      () => setExiting(true),
      reducedMotion ? 0 : 1000,
    );
    const remove = window.setTimeout(
      () => setVisible(false),
      reducedMotion ? 0 : 1600,
    );
    return () => {
      window.clearTimeout(startExit);
      window.clearTimeout(remove);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`pre loader-screen${exiting ? " loader-exit" : ""}`}
      id="pre"
      aria-hidden="true"
    >
      <img className="loader-underlay" src="/images/chef-flame.png" alt="" />
      <div className="loader-doors" aria-hidden="true">
        <div className="loader-panel loader-panel-left">
          <img src="/images/chef-flame.png" alt="" />
        </div>
        <div className="loader-panel loader-panel-right">
          <img src="/images/chef-flame.png" alt="" />
        </div>
      </div>

      <div className="loader-content">
        <header className="loader-header">
          <div className="loader-wordmark">
            <b>Sorrel</b>
          </div>
          <span className="loader-edition">Wood-fired kitchen</span>
        </header>

        <div className="loader-center">
          <span className="loader-kicker">Seasonal plates · Live fire</span>
          <h1 className="loader-title">
            From our kitchen
            <br />
            to your <em>table.</em>
          </h1>
          <p className="loader-caption">Gather around.</p>
        </div>

        <footer className="loader-footer">
          <span className="loader-status">Preparing your table</span>
          <span className="loader-progress" aria-hidden="true">
            <i />
          </span>
          <span className="loader-counter" id="pre-n">
            0
          </span>
        </footer>
      </div>
    </div>
  );
}
