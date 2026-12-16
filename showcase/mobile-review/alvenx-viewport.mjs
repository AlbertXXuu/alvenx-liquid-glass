// Own the top pull only on touch iOS, including desktop-mode iPad.
// Keep Safari's scroll path free of non-passive listeners below the top.
function installPullRefresh() {
  const threshold = 96;
  const passive = { capture: true, passive: true };
  const atTop = () => window.scrollY <= 0 && (window.visualViewport?.scale ?? 1) === 1;
  let enabled = false;
  let start, view;
  let refreshing = false;

  const policy = document.createElement('style');
  policy.dataset.axPullPolicy = '';
  policy.textContent = 'html{overscroll-behavior-y:none}';
  document.head.append(policy);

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

  function show() {
    const header = document.querySelector('.ax-product-header');
    const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Moving the shell would also translate the fixed header and its backdrop.
    const content = document.querySelectorAll(
      '.site-shell > .page-frame > :is(section,article,footer), .lab > main > section, .lab > footer,' +
      'body > main:not(.site-shell), body > .page-frame > main, body > .page-frame > main + footer'
    );
    const blocks = reduced ? [] : [...content].filter(node => {
      const box = node.getBoundingClientRect();
      return box.height && box.top < innerHeight && box.bottom > 0;
    }).map(node => ({ node, original: node.style.translate }));
    const ring = document.createElement('div');
    ring.dataset.axPull = 'pulling';
    ring.setAttribute('role', 'progressbar');
    ring.setAttribute('aria-label', document.documentElement.lang.startsWith('zh') ? '下拉刷新' : 'Pull to refresh');
    ring.style.cssText = 'position:fixed;pointer-events:none;left:50%;margin-left:-13px;z-index:101;' +
      'width:26px;height:26px;opacity:0;color:#4f46e5;top:' + (top + 9) + 'px';
    if (reduced) {
      // With no content travel, keep progress on the clear lower rim of the bar.
      ring.style.cssText += ';width:64px;height:3px;margin-left:-32px;border-radius:2px;' +
        'top:' + Math.max(6, top - 4) + 'px;background:currentColor';
    } else ring.innerHTML = '<svg viewBox="0 0 26 26" width="26" height="26" fill="none" aria-hidden="true">' +
      '<circle cx="13" cy="13" r="9" stroke="currentColor" stroke-opacity=".14" stroke-width="2"/>' +
      '<g stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M20 7.35A9 9 0 1 0 22 13" stroke-dasharray="50 60"/><path d="M20 2.8V7.6H15.2"/></g></svg>';
    document.body.append(ring);
    return { blocks, ring, reduced, arc: ring.querySelector('path'), arrow: ring.querySelector('path:last-child') };
  }

  function draw() {
    view.frame = 0;
    const { ring, arc, arrow, blocks } = view;
    const progress = Math.min(1, start.distance / threshold);
    // About 42px of travel at release, with a soft asymptote even on a full-screen pull.
    const distance = 60 * (1 - Math.exp(-start.distance / 80));
    for (const { node } of blocks) node.style.translate = '0 ' + distance + 'px';
    if (view.reduced) {
      ring.style.opacity = progress === 1 ? '1' : '.6';
      ring.style.scale = progress + ' 1';
    } else {
      ring.style.opacity = String(Math.min(1, Math.max(0, (distance - 16) / 16)));
      ring.style.translate = '0 ' + Math.min(0, distance - 36) + 'px';
      arc.style.strokeDashoffset = String(50 * (1 - progress));
      arrow.style.opacity = String(Math.max(0, (progress - .82) / .18));
    }
    ring.dataset.axPull = progress === 1 ? 'ready' : 'pulling';
    ring.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  }

  function cancel() {
    start = undefined;
    if (!view) return;
    const { blocks, ring, frame, reduced } = view;
    view = undefined;
    if (frame) cancelAnimationFrame(frame);
    const settle = { duration: 290, easing: 'cubic-bezier(.22,1,.36,1)' };
    for (const { node, original } of blocks) {
      const from = node.style.translate;
      node.style.translate = original;
      if (from && !reduced) node.animate([{ translate: from }, { translate: original || '0 0' }], settle);
    }
    ring.remove();
  }

  function begin(event) {
    if (refreshing) return;
    cancel();
    if (event.touches.length !== 1 || !atTop()) return;
    const { clientX, clientY, identifier } = event.touches[0];
    start = { clientX, clientY, identifier, distance: 0 };
  }

  function move(event) {
    if (!start || refreshing) return;
    if (!event.cancelable || event.touches.length !== 1 || !atTop()) return cancel();
    const point = event.touches[0];
    const dy = point.clientY - start.clientY;
    const dx = point.clientX - start.clientX;
    if (point.identifier !== start.identifier || dy <= Math.abs(dx)) return cancel();
    if (!view && ownsGesture(event)) return cancel();
    event.preventDefault();
    if (!view) view = show();
    start.distance = dy;
    if (!view.frame) view.frame = requestAnimationFrame(draw);
  }

  function end(event) {
    if (!view || refreshing) return;
    const last = event.changedTouches[0];
    if (!event.isTrusted || event.touches.length || !atTop() || last?.identifier !== start.identifier ||
        Math.min(last.clientY - start.clientY, start.distance) < threshold) return cancel();
    refreshing = true;
    if (view.frame) cancelAnimationFrame(view.frame);
    draw();
    view.ring.dataset.axPull = 'refreshing';
    view.ring.removeAttribute('aria-valuenow');
    if (!view.reduced) view.ring.animate([{rotate:'0deg'}, {rotate:'360deg'}], {duration:780,iterations:Infinity});
    // Restore the page if the browser cancels navigation (e.g. an unsaved form).
    window.setTimeout(reset, 5000);
    window.location.reload();
  }

  function reset() {
    refreshing = false;
    cancel();
  }

  function update() {
    const next = window.scrollY <= 0;
    if (enabled === next) return;
    enabled = next;
    cancel();
    if (enabled) {
      window.addEventListener('touchstart', begin, passive);
      window.addEventListener('touchmove', move, { capture: true, passive: false });
      window.addEventListener('touchend', end, passive);
      window.addEventListener('touchcancel', cancel, passive);
    } else {
      window.removeEventListener('touchstart', begin, true);
      window.removeEventListener('touchmove', move, true);
      window.removeEventListener('touchend', end, true);
      window.removeEventListener('touchcancel', cancel, true);
    }
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', update);
  update();
}

if (typeof window !== 'undefined' && navigator.maxTouchPoints > 0 &&
    (/iP(ad|hone|od)/.test(navigator.userAgent) || navigator.platform === 'MacIntel')) {
  installPullRefresh();
}
