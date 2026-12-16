/* Preset and custom choices for alert times relative to Work. */
(() => {
  "use strict";

  const MAX_MINUTES = window.DuckWorkAlerts.MAX_MINUTES_BEFORE;
  const presets = [
    [0, "At work start"], [5, "5 minutes before"], [10, "10 minutes before"],
    [15, "15 minutes before"], [20, "20 minutes before"], [30, "30 minutes before"],
  ];
  const longerPresets = [[60, "1 hour before"], [120, "2 hours before"], [1440, "1 day before"]];
  const units = [
    [1, "Minutes"], [60, "Hours"], [1440, "Days"], [10080, "Weeks"],
  ];
  let nextId = 0;

  function node(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value) element.textContent = value;
    return element;
  }

  function button(className, label) {
    const element = node("button", className, label);
    element.type = "button";
    return element;
  }

  function validOffset(value) {
    return Number.isSafeInteger(value) && value >= 0 && value <= MAX_MINUTES;
  }

  function create({ value, onApply, onExact, onClose, available = () => true, exactChoice, relative = true }) {
    const motion = window.DuckExpansionMotion;
    const initial = validOffset(value) ? value : null;
    const moreSelected = initial !== null && !presets.some(([offset]) => offset === initial);
    const id = `alert-offset-picker-${++nextId}`;
    const element = node("div", "alert-offset-picker");
    element.setAttribute("role", "group");
    element.setAttribute("aria-label", "Alert timing");
    const list = node("div", "alert-offset-presets");
    const more = node("div", "alert-offset-presets");
    more.hidden = true;
    const moreTrigger = button("alert-offset-option alert-offset-more", "More timing options");
    more.id = `${id}-more`;
    moreTrigger.setAttribute("aria-controls", more.id);
    moreTrigger.setAttribute("aria-pressed", String(moreSelected));
    const custom = node("div", "alert-offset-custom");
    const customTrigger = button("alert-offset-option", "Custom…");
    custom.id = `${id}-custom`;
    customTrigger.setAttribute("aria-controls", custom.id);
    customTrigger.setAttribute("aria-pressed", String(moreSelected && !longerPresets.some(([offset]) => offset === initial)));
    custom.hidden = true;
    let selectedButton = null;

    for (const [offset, name] of [...presets, ...longerPresets]) {
      if (!available(offset)) continue;
      const choice = button("alert-offset-option", name);
      choice.setAttribute("aria-pressed", String(offset === initial));
      if (offset === initial && !moreSelected) selectedButton = choice;
      choice.addEventListener("click", () => {
        if (available(offset)) onApply(offset);
        else choice.disabled = true;
      });
      (offset <= 30 ? list : more).append(choice);
    }

    const presetsBack = button("text-link alert-offset-action", "Back");
    const exact = button("alert-offset-option", "Exact date and time…");
    if (onExact) exact.addEventListener("click", onExact);
    list.append(moreTrigger);
    more.prepend(presetsBack);
    more.append(customTrigger, exact);

    const title = node("p", "alert-offset-title", "Custom timing");
    const amountLabel = node("label", "alert-offset-amount", "Amount");
    const amount = node("input");
    amount.type = "number";
    amount.min = "0";
    amount.step = "1";
    amount.inputMode = "numeric";
    const unitGroup = node("fieldset", "alert-offset-units");
    unitGroup.append(node("legend", "", "Before work starts"));
    const chosenUnit = [...units].reverse().find(([multiplier]) => initial > 0 && initial % multiplier === 0)?.[0] ?? 1;
    const error = node("p", "alert-offset-error");
    error.id = `${id}-error`;
    error.setAttribute("role", "alert");
    error.hidden = true;
    amount.setAttribute("aria-describedby", error.id);
    amountLabel.append(amount);

    for (const [multiplier, label] of units) {
      const option = node("label", "alert-offset-unit", label);
      const radio = node("input");
      radio.type = "radio";
      radio.name = `${id}-unit`;
      radio.value = String(multiplier);
      radio.checked = multiplier === chosenUnit;
      option.prepend(radio);
      unitGroup.append(option);
    }
    amount.value = initial === null ? "" : String(initial / chosenUnit);
    amount.max = String(MAX_MINUTES / chosenUnit);

    const actions = node("div", "alert-offset-actions");
    const back = button("text-link alert-offset-action", "Back");
    const done = button("text-link alert-offset-action alert-offset-done", "Done");
    actions.append(back, done);
    custom.append(title, amountLabel, unitGroup, error, actions);
    element.append(list, more, custom);

    function clearError() {
      amount.removeAttribute("aria-invalid");
      error.hidden = true;
      error.textContent = "";
    }

    function applyCustom() {
      const unit = unitGroup.querySelector("input:checked");
      const total = amount.valueAsNumber * Number(unit.value);
      const valid = Number.isSafeInteger(amount.valueAsNumber) && validOffset(total);
      if (!valid || !available(total)) {
        amount.setAttribute("aria-invalid", "true");
        error.textContent = valid ? "A notification is already set for that time."
          : `Enter a whole number from 0 to ${amount.max} ${unit.labels[0].textContent.toLowerCase()}.`;
        error.hidden = false;
        amount.focus({ preventScroll: true });
        error.scrollIntoView({ block: "nearest", inline: "nearest" });
        return;
      }
      onApply(total);
    }

    function showView(from, to, target) {
      motion.swapPanels(from, to, () => {
        from.hidden = true;
        to.hidden = to.inert = false;
      });
      target.focus({ preventScroll: true });
    }

    moreTrigger.addEventListener("click", () => showView(list, more, presetsBack));
    presetsBack.addEventListener("click", () => showView(more, list, moreTrigger));
    customTrigger.addEventListener("click", () => showView(more, custom, amount));
    back.addEventListener("click", () => showView(custom, more, customTrigger));
    done.addEventListener("click", applyCustom);
    let exactField;
    if (exactChoice) {
      const panel = node("div", "alert-offset-custom alert-offset-exact");
      const label = node("label", "alert-offset-exact-field", "Date and time");
      exactField = node("input");
      exactField.type = "datetime-local";
      exactField.value = exactChoice.value;
      const problem = node("p", "alert-offset-error");
      problem.id = `${id}-exact-error`;
      problem.setAttribute("role", "alert");
      problem.hidden = true;
      exactField.setAttribute("aria-describedby", problem.id);
      const actions = node("div", "alert-offset-actions");
      const back = button("text-link alert-offset-action", "Back");
      const apply = button("text-link alert-offset-action alert-offset-done", "Done");
      label.append(exactField);
      actions.append(back, apply);
      panel.append(label, problem, actions);
      panel.hidden = relative;
      if (relative) {
        exact.addEventListener("click", () => showView(more, panel, exactField));
        back.addEventListener("click", () => showView(panel, more, exact));
      } else {
        list.hidden = true;
        back.hidden = true;
      }
      function applyExact() {
        const message = exactChoice.error(exactField.value);
        if (message) exactField.setAttribute("aria-invalid", "true");
        else exactField.removeAttribute("aria-invalid");
        problem.textContent = message;
        problem.hidden = !message;
        if (message) exactField.focus({ preventScroll: true });
        else exactChoice.apply(exactField.value);
      }
      apply.addEventListener("click", applyExact);
      exactField.addEventListener("keydown", event => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        applyExact();
      });
      element.append(panel);
    }
    unitGroup.addEventListener("change", event => {
      amount.max = String(MAX_MINUTES / Number(event.target.value));
      clearError();
    });
    amount.addEventListener("input", clearError);
    amount.addEventListener("keydown", event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      applyCustom();
    });
    element.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      const pane = event.target.closest(".alert-offset-presets");
      if (!pane || !["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const choices = [...pane.querySelectorAll("button:not(:disabled)")];
      const current = choices.indexOf(event.target);
      const next = event.key === "Home" ? 0
        : event.key === "End" ? choices.length - 1
        : (current + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length;
      choices[next]?.focus();
    });

    const focusTarget = relative ? selectedButton || (moreSelected ? moreTrigger : list.firstElementChild) : exactField;
    return { element, revealTarget: focusTarget, focus() { focusTarget.focus({ preventScroll: true }); } };
  }

  window.DuckAlertOffsetPicker = Object.freeze({ create });
})();
