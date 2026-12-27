import { createDOMXBrowser as createBrowser } from "../dist/diagnostics.js";
import { DOMNavigation as Navigation } from "../dist/browser-dom-navigation.js";
export * from "../dist/diagnostics.js";

// Legacy fixtures expose their already-visible article pool under getByRole.
// Add its CSS counterpart; keep their target/text/exclusion and wait behavior.
// Native visibility regressions use the actual locator, not this fixture helper.
function withArticles(tab) {
  const original = tab.playwright;
  const wrap = (target) =>
    new Proxy(target, {
      get(value, key) {
        if (key === "filter")
          return ({ visible, ...query }) =>
            Object.keys(query).length ? wrap(value.filter(query)) : wrap(value);
        const property = value[key];
        return typeof property === "function" ? property.bind(value) : property;
      },
    });
  return {
    ...tab,
    playwright: {
      ...original,
      locator: (selector) =>
        selector === "article"
          ? wrap(original.getByRole("article"))
          : original.locator(selector),
    },
  };
}
export function createDOMXBrowser(tab, ...args) {
  return createBrowser(withArticles(tab), ...args);
}
export class DOMNavigation extends Navigation {
  constructor(dependencies) {
    super({ ...dependencies, tab: withArticles(dependencies.tab) });
  }
}
