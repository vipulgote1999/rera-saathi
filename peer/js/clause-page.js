// The Clause Desk page: a browsable clause library plus the App.page object
// that site-actions.js exposes to any calling site's runtime.
import { CLAUSES, listClauses, explainClause, clauseIdFromSearch } from "./clause-data.js";
import { initI18n } from "./i18n.js";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export class ClausePage {
  constructor(doc) {
    this.doc = doc;
  }

  start() {
    initI18n(this.doc);
    const box = this.doc.querySelector("#clause-list");
    if (box) {
      box.innerHTML = CLAUSES.map(
        (c) => `<article class="clause">
          <h3 id="clause-${c.id}">${c.title}</h3>
          <p>${c.plainWords}</p>
          <p><strong>Watch for:</strong> ${c.watchFor}</p>
          <p class="muted">${c.sourceNote}</p>
        </article>`,
      ).join("");
    }
    // Shareable deep link: ?clause=<id> scrolls to and highlights that clause.
    const linked = clauseIdFromSearch(this.doc.location?.search ?? "");
    if (linked) {
      const node = this.doc.querySelector(`#clause-${linked}`);
      node?.classList.add("highlight");
      node?.scrollIntoView({ block: "start" });
    }
    const q = this.doc.querySelector("#clause-search");
    q?.addEventListener("input", () => {
      const needle = q.value.toLowerCase();
      this.doc.querySelectorAll(".clause").forEach((node) => {
        node.style.display = node.textContent.toLowerCase().includes(needle) ? "" : "none";
      });
    });
    return this;
  }

  getClauseLibrary() {
    return {
      ok: true,
      today: todayISO(),
      note: "General information about common agreement clauses. Not legal advice.",
      clauses: listClauses(),
    };
  }

  explainClauseAction(topic) {
    return explainClause(topic);
  }
}
