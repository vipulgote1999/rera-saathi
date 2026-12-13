import { ReraPage } from "./rera-page.js";

/**
 * Starts the page. index.html loads this module.
 *
 * App.page is the running page. The assistant's actions and its confirmation
 * dialog use it too, so manual UI and agent share one set of rules.
 */
export class App {
  /** The running page, set when this module loads. */
  static page = null;

  /**
   * Create the page and connect it to the document.
   * @param {Document} doc the page's document
   * @return {ReraPage} the running page
   */
  static start(doc) {
    const page = new ReraPage(doc);
    page.start();
    return page;
  }
}

if (typeof document !== "undefined") {
  App.page = App.start(document);
}
