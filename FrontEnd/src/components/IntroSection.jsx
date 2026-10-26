import React from "react";

export function IntroSection() {
  // The IDs below are animation hooks consumed by initializeSiteAnimations in siteAnimations.js.
  return (
    <>
      <section className="rr-stage" id="rr-stage" aria-label="Sorrel introduction">
        <div className="rr-underlay" aria-hidden="true">
          <article className="rr-panel rr-panel-left">
            <div className="rr-panel-copy" id="rr-left">
              <h2>Fire</h2>
              <p>
                Oak and vine cuttings burn all day. Everything on the menu meets
                the flame first.
              </p>
            </div>
          </article>
          <article className="rr-panel rr-panel-right">
            <div className="rr-panel-copy" id="rr-right">
              <h2>Garden</h2>
              <p>
                Sorrel, fennel and wild garlic arrive from two farms within an
                hour of the kitchen.
              </p>
            </div>
          </article>
        </div>
        <div className="rr-finale" id="rr-finale" aria-hidden="true">
          <div className="rr-finale-image rr-finale-top" id="rr-top">
            <img src="/images/dish-pea-soup.jpg" alt="" />
          </div>
          <div className="rr-finale-image rr-finale-bottom" id="rr-bottom">
            <img src="/images/dish-beetroot.jpg" alt="" />
          </div>
          <h2 className="rr-final-title">
            <span className="rr-line-mask">
              <span className="rr-line">Cooked slowly.</span>
            </span>
            <span className="rr-line-mask">
              <span className="rr-line">Shared loudly.</span>
            </span>
          </h2>
        </div>
        <div className="rr-lead" id="rr-lead">
          <div
            className="ph ph-fire"
            role="img"
            aria-label="Embers glowing in a wood-fired oven"
          >
            <video
              src="/videos/sorrel-opening-hero.mp4"
              poster="/images/chef-flame.png"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-hidden="true"
            />
          </div>
          <div className="rr-vignette" />
          <h1>Dinner starts with fire</h1>
          <div className="rr-shade" id="rr-shade" />
          <div className="rr-flash" id="rr-flash" />
        </div>
        <div className="rr-cue" aria-hidden="true">
          <span>Scroll to reveal</span>
          <i />
        </div>
      </section>

      <section className="rr-closing">
        <p>
          Wood-fired plates, seasonal herbs and a long table waiting for you.
          Tuesday to Sunday, from six.
        </p>
      </section>
    </>
  );
}
