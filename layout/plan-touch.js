/* Keep a gesture started on the plan on the drawing surface, not the page. */
(() => {
  const surface = '[data-plan-touch]';
  const active = new Set();
  const owns = event => event.target?.closest?.(surface);
  const cancel = event => { if (event.cancelable) event.preventDefault(); };
  document.addEventListener('touchstart', event => {
    if (!owns(event)) return;
    for (const touch of event.changedTouches) active.add(touch.identifier);
  }, {capture:true, passive:true});
  document.addEventListener('touchmove', event => {
    if (owns(event) || Array.from(event.changedTouches).some(touch => active.has(touch.identifier))) cancel(event);
  }, {capture:true, passive:false});
  function finished(event) {
    for (const touch of event.changedTouches) active.delete(touch.identifier);
  }
  for (const type of ['touchend','touchcancel']) {
    document.addEventListener(type, finished, {capture:true, passive:true});
  }
  // WebKit sends these separately from touch/pointer events, sometimes to
  // the document rather than the canvas when a second finger comes down.
  for (const type of ['gesturestart','gesturechange','gestureend']) {
    document.addEventListener(type, event => {
      if (active.size || owns(event)) cancel(event);
    }, {capture:true, passive:false});
  }
  window.addEventListener('blur', () => active.clear());
  window.addEventListener('pagehide', () => active.clear());
})();
