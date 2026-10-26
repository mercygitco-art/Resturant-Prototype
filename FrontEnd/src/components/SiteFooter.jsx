import React from "react";

export function SiteFooter() {
  // The Staff link scrolls to the AdminDashboard section rendered by App.
  return (
    <footer>
      <div className="wrap">
        <span>Sorrel · 14 Orchard Lane · hello@sorrel.example</span>
        <span>
          Demo page — details are placeholders · <a href="#admin">Staff</a>
        </span>
      </div>
    </footer>
  );
}
