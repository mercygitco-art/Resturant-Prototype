import React from "react";

export function AboutSection() {
  // Static restaurant information; opening hours here are presentation content, not booking availability.
  return (
    <section className="sec" id="about">
      <div className="wrap about">
        <div>
          <h2>Come hungry</h2>
          <p>
            Sorrel is a forty-seat dining room built around one open hearth. The
            menu changes with the farm deliveries, so no two weeks taste the
            same.
          </p>
          <p>
            Tell us about allergies when you book and the kitchen will plan
            around them.
          </p>
        </div>
        <ul className="facts">
          <li>
            <span>Tuesday – Thursday</span>
            <span>6pm – 10pm</span>
          </li>
          <li>
            <span>Friday – Saturday</span>
            <span>6pm – 11pm</span>
          </li>
          <li>
            <span>Sunday supper</span>
            <span>1pm – 8pm</span>
          </li>
          <li>
            <span>Monday</span>
            <span>Closed</span>
          </li>
          <li>
            <span>Address</span>
            <span>14 Orchard Lane</span>
          </li>
        </ul>
      </div>
    </section>
  );
}
