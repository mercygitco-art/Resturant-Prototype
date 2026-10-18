import React, { useEffect, useMemo, useState } from "react";
import {
  getMarkupTemplate,
  getPageStyles,
  getPageTitle,
  getScripts,
} from "./siteMarkup.js";
import { SiteChrome } from "./components/SiteChrome.jsx";
import { IntroSection } from "./components/IntroSection.jsx";
import { DishExperience } from "./components/DishExperience.jsx";
import { MenuSection } from "./components/MenuSection.jsx";
import { AboutSection } from "./components/AboutSection.jsx";
import { AskKitchen } from "./components/AskKitchen.jsx";
import { ReservationSection } from "./components/ReservationSection.jsx";
import { DishDialog } from "./components/DishDialog.jsx";
import { SiteFooter } from "./components/SiteFooter.jsx";

function loadExternalScript(source) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = source;
    script.async = false;
    script.onload = () => resolve(script);
    script.onerror = () =>
      reject(new Error(`Could not load required script: ${source}`));
    document.head.appendChild(script);
  });
}

export default function App() {
  const [runtimeError, setRuntimeError] = useState("");
  const markup = useMemo(() => getMarkupTemplate(), []);

  useEffect(() => {
    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    const style = document.createElement("style");
    style.dataset.sorrelStyles = "true";
    style.textContent = `${getPageStyles()}\n.react-markup-region{display:contents}`;
    document.head.appendChild(style);

    const previousTitle = document.title;
    document.title = getPageTitle();

    const { externalScripts, inlineScripts } = getScripts();
    let cancelled = false;

    async function initializeSite() {
      try {
        for (const source of externalScripts) {
          await loadExternalScript(source);
        }

        if (cancelled) return;

        inlineScripts.forEach((source) => {
          const script = document.createElement("script");
          script.textContent = source;
          document.body.appendChild(script);
        });
      } catch (error) {
        if (cancelled) return;

        console.error("Sorrel site initialization failed.", error);
        setRuntimeError(
          "Some interactive features could not load. Check your internet connection and refresh to try again.",
        );
      }
    }

    initializeSite();

    return () => {
      cancelled = true;
      style.remove();
      document.title = previousTitle;
    };
  }, []);

  return (
    <>
      <SiteChrome markup={markup.chrome} />
      <main id="top">
        <IntroSection markup={markup.intro} />
        <DishExperience markup={markup.dishes} />
        <MenuSection markup={markup.menu} />
        <AboutSection markup={markup.about} />
        <AskKitchen markup={markup.ask} />
        <ReservationSection markup={markup.reservation} />
      </main>
      <DishDialog markup={markup.dialog} />
      <SiteFooter markup={markup.footer} />
      {runtimeError && (
        <p className="site-runtime-error" role="alert">
          {runtimeError}
        </p>
      )}
    </>
  );
}
