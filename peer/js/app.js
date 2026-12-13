import { ClausePage } from "./clause-page.js";

/**
 * Starts the Clause Desk page. App.page is shared with site-actions.js, so
 * this site's own page and any calling site's runtime use the same library.
 */
export class App {
  static page = null;

  static start(doc) {
    const page = new ClausePage(doc);
    page.start();
    return page;
  }
}

if (typeof document !== "undefined") {
  App.page = App.start(document);
}
