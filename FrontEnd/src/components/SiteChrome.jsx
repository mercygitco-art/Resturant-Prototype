import React, { useEffect, useState } from "react";
import { LoadingScreen } from "./LoadingScreen.jsx";

function getRestaurantStatus() {
  // This label is calculated in the visitor's browser from the display schedule; it is not an API health check.
  const hours = {
    0: [13, 20],
    2: [18, 22],
    3: [18, 22],
    4: [18, 22],
    5: [18, 23],
    6: [18, 23],
  };
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const now = new Date();
  const todayHours = hours[now.getDay()];
  const currentHour = now.getHours() + now.getMinutes() / 60;
  const formatHour = (hour) => `${hour > 12 ? hour - 12 : hour}${hour >= 12 ? "pm" : "am"}`;

  if (todayHours && currentHour >= todayHours[0] && currentHour < todayHours[1]) {
    return { text: `Open now until ${formatHour(todayHours[1])}`, open: true };
  }

  for (let offset = 0; offset < 8; offset += 1) {
    const day = (now.getDay() + offset) % 7;
    const nextHours = hours[day];
    if (nextHours && (offset > 0 || currentHour < nextHours[0])) {
      return {
        text: `Closed now. Opens ${offset ? dayNames[day] : "today"} ${formatHour(nextHours[0])}`,
        open: false,
      };
    }
  }

  return { text: "Closed", open: false };
}

function RestaurantStatus() {
  const [status, setStatus] = useState(getRestaurantStatus);

  useEffect(() => {
    const interval = window.setInterval(
      () => setStatus(getRestaurantStatus()),
      60_000,
    );
    return () => window.clearInterval(interval);
  }, []);

  return (
    <span className="st" data-on={status.open}>
      {status.text}
    </span>
  );
}

export function SiteChrome() {
  // Shared navigation links target section IDs in App; LoadingScreen is the page's opening overlay.
  return (
    <>
      <div className="bar" id="bar" />
      <div className="cur" id="cur" aria-hidden="true">
        <span>View</span>
      </div>
      <LoadingScreen />
      <header className="nav">
        <a className="logo" href="#top">
          Sorrel
        </a>
        <RestaurantStatus />
        <nav className="links" aria-label="Main">
          <a href="#dishes">Dishes</a>
          <a href="#menu">Menu</a>
          <a href="#about">Visit</a>
          <a className="res" href="#reserve">
            Reserve a table
          </a>
        </nav>
      </header>
    </>
  );
}
