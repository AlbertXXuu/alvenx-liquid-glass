// Own the top pull only on touch iOS, including desktop-mode iPad.
// Keep Safari's scroll path free of non-passive listeners below the top.
function installPullRefresh() {
  const threshold = 96;
  const passive = { capture: true, passive: true };
  const atTop = () => window.scrollY <= 0 && (window.visualViewport?.scale ?? 1) === 1;
  let enabled = false;
  let start, view, unlockTimer;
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
    const height = Math.max(1, innerHeight);
    const blocks = reduced ? [] : [...content].filter(node => {
      const box = node.getBoundingClientRect();
      return box.height && box.top < height + 12 && box.bottom > 0;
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
    return { blocks, ring, height, reduced, arc: ring.querySelector('path'), arrow: ring.querySelector('path:last-child') };
  }

  function paint(offset, visibility = 1) {
    view.offset = offset;
    for (const { node } of view.blocks) node.style.translate = '0 ' + offset + 'px';
    if (view.reduced) return;
    const { ring } = view;
    const reveal = Math.min(1, Math.max(0, (offset - 16) / 16));
    ring.style.opacity = String(visibility * reveal);
    ring.style.translate = '0 ' + (offset < 36 ? offset - 36 : (offset - 36) * .38) + 'px';
  }

  function draw() {
    view.frame = 0;
    const { ring, arc, arrow, height } = view;
    const progress = Math.min(1, start.distance / threshold);
    // Keep refresh intent in finger pixels, independent of resistance or a re-grab.
    const pull = start.base + start.distance - start.anchor;
    paint(.64 * pull / (1 + .86 * Math.abs(pull) / height));
    if (view.reduced) {
      ring.style.opacity = progress === 1 ? '1' : '.6';
      ring.style.scale = progress + ' 1';
    } else {
      arc.style.strokeDashoffset = String(50 * (1 - progress));
      arrow.style.opacity = String(Math.max(0, (progress - .82) / .18));
    }
    ring.dataset.axPull = progress === 1 ? 'ready' : 'pulling';
    ring.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  }

  function stopMotion() {
    cancelAnimationFrame(view.frame);
    clearTimeout(view.timeout);
    view.frame = 0;
    view.returning = false;
  }

  function restore() {
    if (!view) return;
    stopMotion();
    for (const { node, original } of view.blocks) node.style.translate = original;
    view.ring.remove();
    view = undefined;
  }

  // Cubic Bézier with x controls 1/3, 2/3 so time is the curve parameter.
  // Both shoulders have horizontal tangents at every change of direction.
  function cubic(t, first = 0) {
    return 3 * first * t * (1 - t) ** 2 + t * t * (3 - 2 * t);
  }

  function settle(reload = false) {
    start = undefined;
    if (!view || view.returning) return;
    cancelAnimationFrame(view.frame);
    const current = view;
    const from = current.offset ?? 0;
    current.returning = true;
    refreshing = reload;
    if (reload) {
      current.ring.dataset.axPull = 'refreshing';
      current.ring.removeAttribute('aria-valuenow');
    }
    const finish = () => {
      if (view !== current || !current.returning) return;
      restore();
      if (!reload || document.hidden || !atTop()) {
        refreshing = false;
        return;
      }
      // A cancelled navigation (for example an unsaved form) releases the lock.
      unlockTimer = window.setTimeout(reset, 5000);
      window.location.reload();
    };
    if (current.reduced || Math.abs(from) < .2) return finish();

    const limit = Math.min(innerWidth, current.height) < 600 ? 5 : 10;
    const peak = -Math.sign(from) * Math.min(limit, Math.abs(from) * .05);
    const echo = -.16 * peak;
    const duration = 420 + Math.min(80, Math.abs(from) * .36);
    const then = performance.now();
    const step = now => {
      if (view !== current || !current.returning) return;
      const t = Math.max(0, (now - then) / duration);
      if (t >= 1) return finish();
      const offset = t < .54 ? from + (peak - from) * cubic(t / .54, .16)
        : t < .81 ? peak + (echo - peak) * cubic((t - .54) / .27)
        : echo * (1 - cubic((t - .81) / .19));
      paint(offset, 1 - cubic(Math.min(1, t / .38)));
      current.frame = requestAnimationFrame(step);
    };
    current.frame = requestAnimationFrame(step);
    current.timeout = window.setTimeout(finish, duration + 150);
  }

  function begin(event) {
    if (refreshing) return;
    settle();
    if (event.touches.length !== 1 || !atTop()) return;
    const { clientX, clientY, identifier } = event.touches[0];
    start = { clientX, clientY, identifier, distance: 0, anchor: 0, base: 0 };
  }

  function move(event) {
    if (!start || refreshing) return;
    if (!event.cancelable || event.touches.length !== 1 || !atTop()) return settle();
    const point = event.touches[0];
    const dy = point.clientY - start.clientY;
    const dx = point.clientX - start.clientX;
    if (point.identifier !== start.identifier || dy <= Math.abs(dx)) return settle();
    if ((!view || view.returning) && ownsGesture(event)) return settle();
    event.preventDefault();
    if (!view) view = show();
    else if (view.returning) {
      // A tap leaves the bounce running. Only another pull takes it over.
      stopMotion();
      start.base = view.offset / (.64 - .86 * Math.abs(view.offset) / view.height);
      start.anchor = dy;
    }
    start.distance = dy;
    if (!view.frame) view.frame = requestAnimationFrame(draw);
  }

  function end(event) {
    if (!start || refreshing) return;
    if (!view || view.returning) return settle();
    const last = event.changedTouches[0];
    const distance = last ? Math.min(last.clientY - start.clientY, start.distance) : 0;
    const reload = event.isTrusted && !event.touches.length && atTop() && !document.hidden &&
      last?.identifier === start.identifier && distance >= threshold && distance > Math.abs(last.clientX - start.clientX);
    // A quick flick can end before its first animation frame.
    if (view.offset === undefined) {
      cancelAnimationFrame(view.frame);
      draw();
    }
    settle(reload);
  }

  function reset() {
    start = undefined;
    refreshing = false;
    clearTimeout(unlockTimer);
    restore();
  }

  function cancel() {
    if (refreshing) reset();
    else settle();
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  window.addEventListener('pagehide', reset);
  window.addEventListener('pageshow', update);
  update();
}

if (typeof window !== 'undefined' && navigator.maxTouchPoints > 0 &&
    !/iPhone|iPod/.test(navigator.userAgent) &&
    (/iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel')) {
  installPullRefresh();
}
