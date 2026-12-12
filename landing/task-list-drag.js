(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.DuckTaskListDrag = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const TASK_MIME = "application/x-duckplan-task-id";
  const SOURCE = "button[data-drag-task]";
  const DUE_POINTER_SOURCE = "button[data-due-pointer-drag][data-drag-task]";
  const DRAG_DISTANCE = 8;
  const CALENDAR = '.nav-item[data-view="calendar"], [data-go="calendar"]';

  function create({ window: win, document: doc = win.document, getTask, getOwner = () => "local", getPlacement, showPreview, showFreePreview, clearPreview, schedule, openCalendar, onStart }) {
    let active = null, pointer = null, hover = null, suppressed = null, destroyed = false;
    const now = () => win.performance?.now?.() ?? Date.now();
    const sameTask = (task, id) => task && String(task.id) === id;
    const hidePreview = () => { try { clearPreview?.(); } catch { /* Cleanup must also survive a failed preview callback. */ } };
    function clearHover() {
      if (hover?.timer != null) win.clearTimeout(hover.timer);
      hover = null;
    }
    function retire(current, dropped = false) {
      if (active !== current) return;
      active = null;
      if (pointer === current) pointer = null;
      current?.source.classList?.remove("is-drag-source");
      clearHover(); hidePreview();
      suppressed = { id: current.id, pointerId: current.pointerId, owner: current.owner, until: now() + 650 };
      if (current.pointerId !== undefined && current.source.hasPointerCapture?.(current.pointerId)) current.source.releasePointerCapture(current.pointerId);
      current.finish?.(dropped);
    }
    function cancel() {
      pointer = null;
      if (active) retire(active);
      else clearHover();
    }
    function currentTask(current) {
      if (!current || active !== current) return null;
      try {
        if (current.owner !== getOwner() || current.source.isConnected === false) { retire(current); return null; }
        const task = getTask(current.id, current.source);
        if (!sameTask(task, current.id)) { retire(current); return null; }
        return task;
      } catch { retire(current); return null; }
    }
    function transferTask(event, dropping = false) {
      const current = active;
      if (!current || current.pointerId !== undefined) return null;
      try {
        const transfer = event.dataTransfer;
        if (!Array.from(transfer?.types || []).includes(TASK_MIME)) { retire(current); return null; }
        // Browsers hide payload values during dragover. A drop must expose the
        // exact ID from this controller's own active drag, never an external ID.
        const id = transfer.getData(TASK_MIME);
        if ((dropping && id !== current.id) || (id && id !== current.id)) { retire(current); return null; }
      } catch { retire(current); return null; }
      const task = currentTask(current);
      return task ? { current, task } : null;
    }
    function setDropEffect(event, value) {
      try { event.dataTransfer.dropEffect = value; } catch { /* Some transports expose a readonly transfer. */ }
    }
    function trackCalendarHover(event, current) {
      const target = typeof openCalendar === "function" ? event.target.closest?.(CALENDAR) : null;
      if (!target) { clearHover(); return; }
      if (hover?.target === target && hover.current === current) return;
      clearHover();
      const pending = hover = { target, current, timer: null };
      pending.timer = win.setTimeout(() => {
        if (hover !== pending || !currentTask(current)) return;
        pending.timer = null;
        try { openCalendar(target); } catch { retire(current); }
      }, 400);
    }
    function start(event) {
      if (destroyed || event.defaultPrevented) return;
      if (active?.pointerId !== undefined) { event.preventDefault(); return; }
      if (active || hover) cancel();
      suppressed = null;
      const source = event.target.closest?.(SOURCE);
      if (!source) return;
      const id = String(source.dataset.dragTask || "");
      try {
        const task = id && getTask(id, source), owner = getOwner();
        if (!sameTask(task, id) || !event.dataTransfer?.setData) { event.preventDefault(); return; }
        event.dataTransfer.clearData?.();
        event.dataTransfer.setData(TASK_MIME, id);
        event.dataTransfer.effectAllowed = "move";
        const current = active = { id, owner, source };
        source.classList?.add("is-drag-source");
        showFreePreview?.(task, event, source);
        if (active === current) current.finish = onStart?.(source);
      } catch { event.preventDefault(); cancel(); }
    }
    function over(event) {
      const session = transferTask(event);
      if (!session) return;
      const { current, task } = session;
      try {
        trackCalendarHover(event, current);
        const placement = getPlacement(event, task, current.source);
        if (!currentTask(current)) return;
        if (!placement) {
          setDropEffect(event, "none");
          if (showFreePreview) showFreePreview(task, event, current.source);
          else hidePreview();
          return;
        }
        showPreview?.(task, placement, current.source);
        if (active !== current) return;
        event.preventDefault(); setDropEffect(event, "move");
      } catch { retire(current); }
    }
    function drop(event) {
      const session = transferTask(event, true);
      if (!session) return;
      const { current, task } = session;
      try {
        const placement = getPlacement(event, task, current.source);
        const latest = currentTask(current);
        if (!latest) return;
        if (!placement) { setDropEffect(event, "none"); retire(current); return; }
        event.preventDefault(); setDropEffect(event, "move");
        // Retire before calling host code: duplicate drops cannot write twice,
        // and a later rejection cannot clear a newer drag's preview or timer.
        finishDrop(current, latest, placement);
      } catch { retire(current); }
    }
    function finishDrop(current, task, placement) {
      retire(current, true);
      Promise.resolve(schedule(task, placement)).catch(() => {});
    }
    function pointerdown(event) {
      if (event.isPrimary === false) return;
      suppressed = null;
      if (destroyed || active || event.button !== 0 || event.defaultPrevented) return;
      const due = event.target.closest?.(DUE_POINTER_SOURCE);
      if (due && event.pointerType === "touch" && due.dataset.dayList !== "due" && !event.target.closest?.("[data-due-drag-handle]")) return;
      const source = due || (event.pointerType === "touch" && event.target.closest?.("button[data-tutorial-touch-drag][data-drag-task]"));
      if (!source) return;
      pointer = { source, id: String(source.dataset.dragTask), owner: getOwner(), pointerId: event.pointerId,
        x: event.clientX, y: event.clientY };
    }
    function pointerPlacement(event, task, source) {
      const { clientX, clientY } = event;
      const target = doc.elementFromPoint(clientX, clientY) || doc.documentElement;
      const hit = { clientX, clientY, target };
      return { hit, placement: getPlacement(hit, task, source) };
    }
    function pointermove(event) {
      const current = pointer;
      if (!current || current.pointerId !== event.pointerId) return;
      try {
        const { source, id } = current;
        if (!active) {
          if (Math.hypot(event.clientX - current.x, event.clientY - current.y) < DRAG_DISTANCE) return;
          if (source.isConnected === false || current.owner !== getOwner() || !sameTask(getTask(id, source), id)) { pointer = null; return; }
          active = current;
          source.classList?.add("is-drag-source");
          source.setPointerCapture?.(event.pointerId);
          current.finish = onStart?.(source);
        }
        const task = currentTask(current);
        if (!task) return;
        event.preventDefault();
        const { hit, placement } = pointerPlacement(event, task, source);
        if (placement) showPreview?.(task, placement, source);
        else if (showFreePreview) showFreePreview(task, hit, source);
        else hidePreview();
      } catch { cancel(); }
    }
    function pointerup(event) {
      const current = pointer;
      if (!current || current.pointerId !== event.pointerId) return;
      pointer = null;
      const task = currentTask(current);
      if (!task) return;
      event.preventDefault();
      try {
        const { placement } = pointerPlacement(event, task, current.source);
        if (placement) finishDrop(current, task, placement);
        else retire(current);
      } catch { retire(current); }
    }
    function pointercancel(event) {
      if (pointer?.pointerId === event.pointerId) cancel();
    }
    function lostpointercapture(event) {
      if (event.target === pointer?.source) pointercancel(event);
    }
    function leave(event) {
      if (!hover || !hover.target.contains?.(event.target)) return;
      if (!event.relatedTarget || !hover.target.contains(event.relatedTarget)) clearHover();
    }
    function click(event) {
      if (!suppressed) return;
      try {
        if (now() >= suppressed.until || getOwner() !== suppressed.owner) { suppressed = null; return; }
        // Keyboard activation remains available immediately after a drag.
        if (event.detail === 0) return;
        const fromPointerDrag = suppressed.pointerId !== undefined && event.pointerId === suppressed.pointerId;
        if (!fromPointerDrag && event.target.closest?.(SOURCE)?.dataset.dragTask !== suppressed.id) return;
        suppressed = null;
        event.preventDefault(); event.stopImmediatePropagation();
      } catch { suppressed = null; }
    }
    function keydown(event) {
      if (event.key !== "Escape") return;
      if (active?.pointerId !== undefined) { event.preventDefault(); event.stopImmediatePropagation(); }
      cancel();
    }
    const documentEvents = { dragstart: start, dragenter: over, dragover: over, drop, dragleave: leave, dragend: cancel, keydown,
      pointerdown, pointermove, pointerup, pointercancel, lostpointercapture };
    Object.entries(documentEvents).forEach(([name, handler]) => doc.addEventListener(name, handler));
    doc.addEventListener("click", click, true);
    win.addEventListener("blur", cancel); win.addEventListener("pagehide", cancel);
    return Object.freeze({ cancel, destroy() {
      if (destroyed) return;
      destroyed = true; cancel(); suppressed = null;
      Object.entries(documentEvents).forEach(([name, handler]) => doc.removeEventListener(name, handler));
      doc.removeEventListener("click", click, true);
      win.removeEventListener("blur", cancel); win.removeEventListener("pagehide", cancel);
    } });
  }

  return Object.freeze({ TASK_MIME, create });
});
