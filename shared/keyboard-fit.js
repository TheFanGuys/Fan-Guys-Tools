/* Keep native inputs editable in the visible part of the screen on mobile. */
(() => {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement;
  const editable = 'textarea,input,[contenteditable="true"],[contenteditable="plaintext-only"]';
  const excluded = /^(button|checkbox|color|date|datetime-local|file|hidden|image|month|radio|range|reset|submit|time|week)$/;
  let activeSheet, frame, follow;
  let lastAttempt = '';
  function clearSheet() {
    if (activeSheet) activeSheet.removeAttribute('data-fg-keyboard-sheet');
    activeSheet = null;
  }
  function getField() {
    const el = document.activeElement;
    if (!el?.matches(editable) || el.disabled || el.readOnly || el.inputMode === 'none' ||
        (el.tagName === 'INPUT' && excluded.test(el.type))) return null;
    return el;
  }
  function sync() {
    frame = 0;
    const field = getField();
    const layout = root.clientHeight || innerHeight;
    const gap = layout - vv.height;
    if (!field || gap < 75 || Math.abs(vv.scale - 1) > .04) {
      root.classList.remove('fg-keyboard-open', 'fg-keyboard-document');
      for (const key of ['top','bottom','height']) root.style.removeProperty('--fg-kb-'+key);
      lastAttempt = '';
      clearSheet();
      return;
    }
    const top = Math.max(0, Math.round(vv.offsetTop));
    const bottom = Math.max(0, Math.round(gap - top));
    root.style.setProperty('--fg-kb-top', top + 'px');
    root.style.setProperty('--fg-kb-bottom', bottom + 'px');
    root.style.setProperty('--fg-kb-height', Math.floor(vv.height) + 'px');
    root.classList.add('fg-keyboard-open');

    let sheet = null, kind = null;
    for (let el = field.parentElement; el && el !== document.body; el = el.parentElement) {
      if (el === activeSheet) { sheet = el; kind = el.dataset.fgKeyboardSheet; break; }
      if (el.tagName === 'DIALOG' && el.open) { sheet = el; kind = 'dialog'; break; }
      const anchor = el.dataset.fgKeyboardAnchor ||
        (el.matches('#flow,#prEdit,.workspace-veil,.modal') ? 'inset' :
          el.style.position === 'fixed' && el.style.inset === '0px' ? 'inset' : null);
      if (anchor) { sheet = el; kind = anchor; break; }
    }
    if (sheet !== activeSheet) {
      clearSheet();
      if (sheet) {
        sheet.dataset.fgKeyboardSheet = kind;
        activeSheet = sheet;
      }
    }
    root.classList.toggle('fg-keyboard-document', !sheet);
    const rect = field.getBoundingClientRect();
    // Allow room for the keyboard's accessory row and the field label.
    if (rect.top >= top + 14 && rect.bottom <= top + vv.height - 26) {
      lastAttempt = '';
      return;
    }
    const key = [Math.round(rect.top), Math.round(rect.bottom), top, bottom].join(':');
    if (key !== lastAttempt) {
      lastAttempt = key;
      field.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
    }
  }
  function queue() { if (!frame) frame = requestAnimationFrame(sync); }
  function focusChange() {
    lastAttempt = '';
    queue();
    clearTimeout(follow);
    follow = setTimeout(queue, 360);
  }
  document.addEventListener('focusin', focusChange);
  document.addEventListener('focusout', focusChange);
  vv.addEventListener('resize', queue, {passive:true});
  vv.addEventListener('scroll', queue, {passive:true});
  window.addEventListener('resize', focusChange, {passive:true});
  window.addEventListener('pageshow', focusChange, {passive:true});
})();
