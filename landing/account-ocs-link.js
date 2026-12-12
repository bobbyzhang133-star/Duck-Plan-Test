(function (window) {
  "use strict";

  const statePattern = /^[A-Za-z0-9_-]{43}$/;
  const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
  const unavailable = { available: false, linked: false, canConfirm: false, ocsOrigin: null };
  const markup = `
    <section class="connection-card" aria-labelledby="ocs-link-heading">
      <header class="connection-card-heading">
        <span class="connection-card-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M10 13.5a4 4 0 0 0 5.7 0l3.3-3.3a4 4 0 0 0-5.7-5.7l-1.6 1.6m.3 4.4a4 4 0 0 0-5.7 0L3 13.8a4 4 0 0 0 5.7 5.7l1.6-1.6"/></svg></span>
        <div><h2 id="ocs-link-heading">OCS Learning</h2><p id="ocs-link-status" role="status"></p></div>
      </header>
      <div class="settings-actions account-provider-actions">
        <button id="ocs-link-start" type="button" class="secondary-button connection-primary" data-button-icon="link" hidden>Link OCS account</button>
        <button id="ocs-link-confirm" type="button" class="secondary-button connection-primary" data-button-icon="check" hidden>Confirm connection</button>
        <button id="ocs-link-unlink" type="button" class="connection-text-button" hidden>Unlink OCS account</button>
        <button id="ocs-link-retry" type="button" class="secondary-button" hidden>Retry</button>
      </div>
      <p class="connection-feedback" role="alert" hidden></p>
    </section>`;

  function takeReturnState() {
    const url = new URL(window.location.href);
    const prefix = "#settings?";
    if (!url.hash.startsWith(prefix)) return null;
    const params = new URLSearchParams(url.hash.slice(prefix.length));
    const states = params.getAll("ocs-link");
    const proofs = params.getAll("ocs-proof");
    if (!states.length && !proofs.length) return null;
    url.hash = "settings";
    window.history.replaceState(window.history.state, "", url);
    const valid = states.length === 1 && proofs.length === 1 && statePattern.test(states[0]) && statePattern.test(proofs[0]);
    return valid ? { state: states[0], proof: proofs[0] } : {};
  }

  let initialHandoff = takeReturnState();

  function apiBase(config) {
    if (!config) return null;
    try {
      const url = new URL(config, window.location.href);
      if (url.origin === window.location.origin && !url.username && !url.password && !url.search && !url.hash) {
        return url.pathname.replace(/\/+$/, "");
      }
    } catch { /* Linking requires the site's own API. */ }
    return null;
  }

  function ocsOrigin(value) {
    try {
      const url = new URL(value);
      const allowed = url.protocol === "https:" || (url.protocol === "http:" && localHosts.has(url.hostname));
      if (allowed && url.origin === value) return url.origin;
    } catch { /* A malformed configuration cannot authorize a redirect. */ }
    return null;
  }

  function startDestination(value, origin) {
    try {
      const url = new URL(value);
      const params = [...url.searchParams];
      if (url.origin === origin && !url.username && !url.password && !url.hash && url.pathname === "/account/duckplan"
        && params.length === 1 && params[0][0] === "state" && statePattern.test(params[0][1])) return url.href;
    } catch { /* Fail closed if the response has no valid destination. */ }
    return null;
  }

  function create({ root, store, setupButtons, apiUrl = window.DUCKPLAN_CLOUD?.apiUrl }) {
    if (!root || !store) return;
    const base = apiBase(apiUrl);
    const inSettings = () => window.document.body.dataset.view === "settings";
    const account = () => store.mode === "cloud" ? store.user?.id || null : null;
    let owner = account();
    let handoff = initialHandoff?.state ? initialHandoff : null;
    let returned = Boolean(initialHandoff);
    initialHandoff = null;
    let focusReturn = Boolean(handoff);
    let pending = null;
    let snapshot = null;
    let statusError = "";
    let stopReturnFocus = null;
    let feedback = returned && !handoff ? "This connection request is invalid. Start again from DuckPlan." : "";

    root.innerHTML = markup;
    setupButtons?.(root);
    const summary = root.querySelector("#ocs-link-status");
    const error = root.querySelector("[role=alert]");
    const buttons = Object.fromEntries(["start", "confirm", "unlink", "retry"].map(action => [action, root.querySelector("#ocs-link-" + action)]));
    const inFlightText = { refresh: "Checking connection…", start: "Opening OCS Learning…", confirm: "Confirming connection…", unlink: "Unlinking account…" };

    function render() {
      root.hidden = !owner && !returned;
      summary.textContent = !base ? "OCS linking is unavailable on this DuckPlan server."
        : !owner ? "Sign in to the DuckPlan account that started the connection."
        : pending ? inFlightText[pending.action]
        : statusError ? "Couldn’t check the OCS connection."
        : !snapshot?.available ? "OCS linking is unavailable on this DuckPlan server."
        : snapshot.linked ? "Your OCS account is linked."
        : snapshot.canConfirm ? "OCS approved the request. Confirm to link the accounts."
        : "Link your DuckPlan and OCS Learning accounts.";
      error.textContent = statusError || feedback;
      error.hidden = !error.textContent;
      const primary = statusError ? "retry" : snapshot?.linked ? "unlink" : snapshot?.canConfirm ? "confirm" : "start";
      const shown = pending && pending.action !== "refresh" ? pending.action : owner && base && (statusError || snapshot?.available) ? primary : null;
      for (const [action, button] of Object.entries(buttons)) {
        button.hidden = action !== shown;
        if (pending) button.setAttribute("aria-disabled", "true");
        else button.removeAttribute("aria-disabled");
        if (pending?.action === action) button.setAttribute("aria-busy", "true");
        else button.removeAttribute("aria-busy");
      }
    }

    async function request(action, link, signal) {
      const actionPath = { refresh: "", start: "/start", confirm: "/confirm", unlink: "" };
      const check = action === "refresh" && link;
      const json = check || action === "confirm";
      const method = check ? "POST" : { refresh: "GET", start: "POST", confirm: "POST", unlink: "DELETE" }[action];
      const url = new URL(base + "/ocs-link" + (check ? "/check" : actionPath[action]), window.location.href);
      const response = await window.fetch(url, {
        method, credentials: "same-origin", cache: "no-store", redirect: "error", signal,
        headers: json ? { Accept: "application/json", "Content-Type": "application/json" } : { Accept: "application/json" },
        body: json ? JSON.stringify(link) : undefined,
      });
      if (action === "refresh" && [404, 405].includes(response.status)) return unavailable;
      if (!response.ok) {
        const problem = new Error("Connection request failed.");
        problem.status = response.status;
        throw problem;
      }
      return response.json();
    }

    function applyStatus(data) {
      if (typeof data?.available !== "boolean" || typeof data.linked !== "boolean" || typeof data.canConfirm !== "boolean") {
        throw new Error("Connection status was invalid.");
      }
      const origin = ocsOrigin(data.ocsOrigin);
      if (data.available && !origin) throw new Error("OCS origin was invalid.");
      snapshot = { available: data.available, linked: data.available && data.linked,
        canConfirm: data.available && !data.linked && data.canConfirm && Boolean(handoff), ocsOrigin: origin };
    }

    function revealConfirmation(button) {
      const center = () => root.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      center();
      button.focus({ preventScroll: true });
      if (!window.ResizeObserver) return;
      stopReturnFocus?.();
      const observeLayout = new ResizeObserver(() => {
        if (!inSettings() || button.hidden || window.document.activeElement !== button) {
          stopReturnFocus?.();
          return;
        }
        const bottomNav = window.document.querySelector(".phone-bottom-nav");
        const visibleBottom = bottomNav?.getClientRects().length ? bottomNav.getBoundingClientRect().top : window.innerHeight;
        const control = button.getBoundingClientRect();
        if (control.top < 0 || control.bottom > visibleBottom) center();
      });
      stopReturnFocus = () => {
        observeLayout.disconnect();
        button.removeEventListener("blur", stopReturnFocus);
        for (const event of ["pointerdown", "wheel", "keydown"]) window.removeEventListener(event, stopReturnFocus, true);
        stopReturnFocus = null;
      };
      // As account settings finish loading, late cards above this one can push the focused button below navigation.
      observeLayout.observe(root.parentElement);
      button.addEventListener("blur", stopReturnFocus);
      for (const event of ["pointerdown", "wheel", "keydown"]) window.addEventListener(event, stopReturnFocus, { capture: true, passive: true });
    }

    async function run(action) {
      if (!owner || !base || pending || !inSettings()) return;
      const before = owner;
      const focused = root.contains(window.document.activeElement);
      const controller = new AbortController();
      const flight = pending = { action, controller };
      const stillCurrent = () => pending === flight && account() === before;
      statusError = "";
      if (action !== "refresh") feedback = "";
      render();

      try {
        const data = await request(action, handoff, controller.signal);
        if (!stillCurrent()) return;
        if (action === "start") {
          const destination = startDestination(data?.url, snapshot?.ocsOrigin);
          if (!destination) throw new Error("OCS destination was invalid.");
          if (inSettings()) {
            window.location.assign(destination);
            flight.navigating = true;
          }
          return;
        }
        applyStatus(data);
        if (action === "confirm" || action === "unlink") {
          handoff = null;
          returned = false;
        } else if (snapshot.available && handoff && !snapshot.canConfirm) {
          if (!snapshot.linked) feedback = "This connection request is no longer active. Start again from DuckPlan.";
          handoff = null;
          returned = false;
        }
      } catch (problem) {
        if (!stillCurrent()) return;
        if (action === "refresh") statusError = problem.status === 401 ? "Your DuckPlan session expired. Sign in and try again."
          : "Check your connection and try again.";
        else if (action === "confirm" && [400, 403, 404, 409, 410, 422].includes(problem.status)) {
          handoff = null;
          returned = false;
          snapshot = { ...snapshot, canConfirm: false };
          feedback = "This connection could not be confirmed. Start again from DuckPlan.";
        } else feedback = { start: "Couldn’t open OCS Learning. Try again.", confirm: "Couldn’t confirm the connection. Try again.",
          unlink: "Couldn’t unlink this account. Try again." }[action];
      } finally {
        if (stillCurrent() && !flight.navigating) {
          pending = null;
          render();
          if (inSettings() && (focused || focusReturn && snapshot?.canConfirm)) {
            const next = Object.values(buttons).find(button => !button.hidden);
            if (next) {
              if (next === buttons.confirm) {
                focusReturn = false;
                revealConfirmation(next);
              } else next.focus({ preventScroll: true });
            }
          }
        }
      }
    }

    function refresh() {
      const current = account();
      if (current !== owner) {
        stopReturnFocus?.();
        pending?.controller.abort();
        pending = snapshot = null;
        statusError = "";
        if (owner) {
          handoff = null;
          returned = false;
          feedback = "";
        }
        owner = current;
        render();
      }
      return run("refresh");
    }

    function activate(event) {
      const button = event.target.closest("button");
      if (!button || pending || account() !== owner || !owner) return;
      if (button === buttons.retry) refresh();
      if (!snapshot?.available) return;
      if (button === buttons.start && !snapshot.linked && !snapshot.canConfirm) run("start");
      if (button === buttons.confirm && snapshot.canConfirm && handoff) run("confirm");
      if (button === buttons.unlink && snapshot.linked) run("unlink");
    }

    const unsubscribe = store.subscribe(({ reason }) => {
      if (owner !== account() || reason === "auth") refresh();
    });
    const view = new MutationObserver(() => { if (inSettings()) refresh(); });
    view.observe(window.document.body, { attributes: true, attributeFilter: ["data-view"] });
    const onRestore = event => {
      if (!event.persisted) return;
      if (pending?.navigating) pending = null;
      refresh();
    };
    window.addEventListener("pageshow", onRestore);
    root.addEventListener("click", activate);
    render();
    refresh();
    return { refresh, destroy() {
      stopReturnFocus?.();
      pending?.controller.abort();
      pending = null;
      unsubscribe();
      view.disconnect();
      window.removeEventListener("pageshow", onRestore);
      root.removeEventListener("click", activate);
    } };
  }

  window.DuckOcsLink = { create };
})(window);
