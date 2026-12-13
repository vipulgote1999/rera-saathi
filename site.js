// Mounts the assistant inside the page. Loaded by index.html as a module.
// Before the one irreversible action (sealing a receipt) it shows its own
// confirmation dialog; everything else uses the runtime's dialogs.
import { App } from "./js/app.js";
import { runChecks } from "./js/check-engine.js";

export class AssistantMount {
  static GREETING =
    "I can check a MahaRERA project for you: completion extensions, overdue or near possession dates, and status notes — with the evidence shown on this page. Tell me a project name, locality, or registration number (try P52100080148).";

  static DIALOGS = {
    seal_receipt: {
      title: "Seal this check as a receipt?",
      sentence: "We will bind the exact findings below into a SHA-256 hash-chained receipt kept only in this tab. Nothing is sent anywhere.",
      confirm: "Seal the receipt",
      decline: "Don't seal",
    },
  };

  static async start() {
    // Defer the runtime download until the assistant section approaches the
    // viewport (or a short fallback fires): zero-key visitors who never
    // scroll here should not pay for the agent runtime's JS up front.
    const section = document.querySelector("#assistant");
    if (section && typeof IntersectionObserver !== "undefined") {
      const status = document.querySelector("#assistant-status");
      if (status) status.textContent = "Assistant connects when you reach this section. The check workbench above works without it.";
      await new Promise((resolve) => {
        let done = false;
        const finish = () => { if (!done) { done = true; observer.disconnect(); resolve(); } };
        const observer = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) finish();
        }, { rootMargin: "700px" });
        observer.observe(section);
        setTimeout(finish, 3000);
      });
    }
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = async (info) => {
        const decision = await AssistantMount.defaultConsent(info);
        document.querySelector("#ns-input")?.focus();
        return decision;
      };
      const needsKey = AssistantMount.needsKey(booted.engine);
      if (status) {
        status.textContent = needsKey
          ? "Assistant needs your AI provider key. Add it in AI model settings below — the check workbench above works without one."
          : "Assistant connected to this page.";
      }
      if (!needsKey) AssistantMount.greet();
      return booted.engine;
    } catch (error) {
      if (status) status.textContent = "The assistant could not load. You can still use the page directly.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  static needsKey(engine) {
    return !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) first.textContent = AssistantMount.GREETING;
  }

  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    const own = items.length === 1 && items[0].origin === pageOrigin;
    let confirmed;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) throw new Error(content.refusal);
      confirmed = await new Promise((resolve) => AssistantMount.openDialog(content, resolve));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    document.querySelector("#ns-input")?.focus();
    return confirmed;
  }

  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  static reviewDetails(action, args) {
    if (action !== "seal_receipt") return {};
    const project = App.page.allProjects().find((p) => p.regNo === args.regNo);
    if (!project) return { refusal: `No project ${args.regNo} on this page. Run its check first.` };
    const findings = runChecks(project, new Date().toISOString().slice(0, 10));
    if (findings.length === 0) return { refusal: "This check has no findings to seal." };
    return {
      Project: `${project.name} (${project.regNo})`,
      Findings: findings.map((f) => f.title).join("; "),
      "Sealed on": new Date().toISOString().slice(0, 10),
    };
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = "Technical details";
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    if (Object.keys(content.details).length) {
      const list = document.createElement("dl");
      for (const [label, value] of Object.entries(content.details)) {
        const term = document.createElement("dt");
        term.textContent = label;
        const desc = document.createElement("dd");
        desc.textContent = String(value);
        list.append(term, desc);
      }
      dialog.append(heading, sentence, list, exact);
    } else {
      exact.open = true;
      dialog.append(heading, sentence, exact);
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", () => dialog.close("confirm"));
    const declineButton = document.createElement("button");
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", () => dialog.close("decline"));
    dialog.addEventListener("close", () => {
      const value = dialog.returnValue === "confirm";
      dialog.remove();
      resolve(value);
    });
    dialog.append(confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }
}

// Boot only in a browser.
if (typeof window !== "undefined") {
  await AssistantMount.start();
}
