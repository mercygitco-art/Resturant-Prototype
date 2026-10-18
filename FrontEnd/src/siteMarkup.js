import originalPage from "./site.html?raw";

function requiredMarkup(documentTemplate, selector, description) {
  const element = documentTemplate.querySelector(selector);
  if (!element) {
    throw new Error(`Could not find ${description} (${selector}) in the site markup.`);
  }

  return element.outerHTML;
}

export function getMarkupTemplate() {
  const documentTemplate = new DOMParser().parseFromString(originalPage, "text/html");
  const main = documentTemplate.querySelector("main");
  if (!main) {
    throw new Error("Could not find the main content in the site markup.");
  }

  return {
    chrome: [
      requiredMarkup(documentTemplate, ".bar", "scroll progress bar"),
      requiredMarkup(documentTemplate, ".cur", "custom cursor"),
      requiredMarkup(documentTemplate, ".nav", "navigation"),
    ],
    intro: [
      requiredMarkup(documentTemplate, ".rr-stage", "hero section"),
      requiredMarkup(documentTemplate, ".rr-closing", "closing statement"),
    ],
    dishes: [
      requiredMarkup(documentTemplate, ".mq", "marquee"),
      requiredMarkup(documentTemplate, ".gal", "dish gallery"),
      requiredMarkup(documentTemplate, "#plate3d", "3D dish viewer"),
    ],
    menu: requiredMarkup(documentTemplate, "#menu", "menu section"),
    about: requiredMarkup(documentTemplate, "#about", "restaurant information"),
    ask: requiredMarkup(documentTemplate, "#ask", "kitchen concierge"),
    reservation: requiredMarkup(documentTemplate, "#reserve", "reservation form"),
    dialog: requiredMarkup(documentTemplate, "#dlg", "dish details dialog"),
    footer: requiredMarkup(documentTemplate, "footer", "footer"),
  };
}

export function getPageStyles() {
  const documentTemplate = new DOMParser().parseFromString(originalPage, "text/html");
  const style = documentTemplate.head.querySelector("style");
  if (!style) {
    throw new Error("Could not find the site stylesheet.");
  }

  return style.textContent;
}

export function getPageTitle() {
  const documentTemplate = new DOMParser().parseFromString(originalPage, "text/html");
  return documentTemplate.title;
}

export function getScripts() {
  const documentTemplate = new DOMParser().parseFromString(originalPage, "text/html");
  const scripts = Array.from(documentTemplate.body.querySelectorAll("script"));

  return {
    externalScripts: scripts
      .filter((script) => script.hasAttribute("src"))
      .map((script) => script.getAttribute("src")),
    inlineScripts: scripts
      .filter((script) => !script.hasAttribute("src"))
      .map((script) => script.textContent),
  };
}
