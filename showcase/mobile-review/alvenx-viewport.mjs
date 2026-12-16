// Safari on iPad can identify as desktop Safari. Keep the fast scroll path
// everywhere except the very top, where only the first move may be cancelable.
function guardTopEdge() {
  let enabled = false;
  let start;
  const passive = { capture: true, passive: true };
  const clear = () => { start = undefined; };
  const atTop = () => window.scrollY <= 0 && (window.visualViewport?.scale ?? 1) === 1;

  function begin(event) {
    clear();
    if (event.touches.length !== 1 || !atTop()) return;
    const { clientX, clientY, identifier } = event.touches[0];
    start = { clientX, clientY, identifier, checked: false };
  }

  function ownsGesture(event) {
    if (window.getSelection()?.isCollapsed === false) return true;
    for (const node of event.composedPath()) {
      if (node === document.body || node === document.documentElement) break;
      if (!(node instanceof HTMLElement)) continue;
      if (node.isContentEditable || node.matches(
        'input, textarea, select, [role="slider"], [role="switch"], .glass-hit, .budding-contact-hit, .text-lens-hit'
      )) return true;
      if (node.scrollHeight > node.clientHeight && /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY)) return true;
    }
    return false;
  }

  function move(event) {
    if (!start || !event.cancelable || event.touches.length !== 1 || !atTop()) return clear();
    const point = event.touches[0];
    const dy = point.clientY - start.clientY;
    const dx = point.clientX - start.clientX;
    if (point.identifier !== start.identifier || dy <= Math.abs(dx)) return clear();
    if (!start.checked && ownsGesture(event)) return clear();
    start.checked = true;
    event.preventDefault();
  }

  function update() {
    const next = window.scrollY <= 0;
    if (enabled === next) return;
    enabled = next;
    clear();
    if (enabled) {
      window.addEventListener('touchstart', begin, passive);
      window.addEventListener('touchmove', move, { capture: true, passive: false });
      window.addEventListener('touchend', clear, passive);
      window.addEventListener('touchcancel', clear, passive);
    } else {
      window.removeEventListener('touchstart', begin, true);
      window.removeEventListener('touchmove', move, true);
      window.removeEventListener('touchend', clear, true);
      window.removeEventListener('touchcancel', clear, true);
    }
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('pageshow', update);
  update();
}

if (typeof window !== 'undefined' && navigator.maxTouchPoints > 0 &&
    (/iP(ad|hone|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel')) {
  guardTopEdge();
}
