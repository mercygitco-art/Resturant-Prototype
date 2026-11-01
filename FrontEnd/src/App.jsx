import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api.js";
import { initializeSiteAnimations } from "./siteAnimations.js";
import { initializeClientMonitoring, reportClientError } from "./observability.js";
import { sampleMenu } from "./sampleMenu.js";
import { usePickupOrder } from "./usePickupOrder.js";
import { SiteChrome } from "./components/SiteChrome.jsx";
import { IntroSection } from "./components/IntroSection.jsx";
import { DishExperience } from "./components/DishExperience.jsx";
import { MenuSection } from "./components/MenuSection.jsx";
import { AboutSection } from "./components/AboutSection.jsx";
import { AskKitchen } from "./components/AskKitchen.jsx";
import { ReservationSection } from "./components/ReservationSection.jsx";
import { SiteFooter } from "./components/SiteFooter.jsx";
import { AdminDashboard } from "./components/AdminDashboard.jsx";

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

// Composes the page sections and owns menu data shared by the dish, menu, and ordering views.
export default function App() {
  const [menuItems, setMenuItems] = useState(sampleMenu);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState("");
  const [menuRequest, setMenuRequest] = useState(0);
  const pickupOrder = usePickupOrder(menuItems, menuLoading, menuError);

  const loadMenu = useCallback(async () => {
    setMenuLoading(true);
    setMenuError("");

    try {
      // The public menu endpoint is the source of truth; sample data is display-only when it is unavailable.
      const items = await apiRequest("/api/menu");
      setMenuItems(items);
    } catch (error) {
      console.error("Could not load the menu from the restaurant service.", error);
      setMenuItems(sampleMenu);
      setMenuError(error.message || "The menu could not be loaded.");
    } finally {
      setMenuLoading(false);
    }
  }, [menuRequest]);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  useEffect(() => {
    const stopMonitoring = initializeClientMonitoring();
    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    const previousTitle = document.title;
    document.title = "Sorrel — Wood-fired kitchen";
    let cancelled = false;
    let cleanupAnimations = () => {};
    const animationScripts = import.meta.env.VITE_ENABLE_ENHANCED_ANIMATIONS === "true"
      ? [
          "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js",
          "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js",
          "https://cdn.jsdelivr.net/npm/lenis@1.1.14/dist/lenis.min.js",
        ]
      : [];

    // Optional CDN animation libraries enhance IntroSection/siteAnimations without blocking core page content.
    async function initializeSite() {
      for (const source of animationScripts) {
        try {
          await loadExternalScript(source);
        } catch (error) {
          reportClientError("animation-script", error);
          console.warn(
            `Optional animation script could not be loaded: ${source}`,
            error,
          );
        }
      }

      if (cancelled) return;
      cleanupAnimations = initializeSiteAnimations();
    }

    initializeSite();

    return () => {
      cancelled = true;
      stopMonitoring();
      cleanupAnimations();
      document.title = previousTitle;
    };
  }, []);

  return (
    <>
      <SiteChrome />
      <main id="top">
        <IntroSection />
        <DishExperience
          items={menuItems}
          loading={menuLoading}
          error={menuError}
          orderingAvailable={!menuLoading && !menuError}
          onAdd={pickupOrder.addItem}
          onOpenCart={() => pickupOrder.setCartOpen(true)}
        />
        <MenuSection
          items={menuItems}
          loading={menuLoading}
          error={menuError}
          onRetry={() => setMenuRequest((request) => request + 1)}
          pickupOrder={pickupOrder}
        />
        <AboutSection />
        <AskKitchen items={menuItems} />
        <ReservationSection />
        <AdminDashboard />
      </main>
      <SiteFooter />
    </>
  );
}
