// Story animations and save thumbnails use the recording's coordinate system.
// Expand the renderer around that rectangle, keeping (540, 720) at its centre.
export const W = 1080, H = 1440;
export const MODES = ['Auto', 'Original', 'Immersive'];
export const displayMode = value => MODES.includes(value) ? value : 'Auto';

export function layoutFor(value, w, h, insets = {}) {
  const mode = displayMode(value);
  const extended = mode === 'Auto' && w / h > W / H;
  const fill = mode !== 'Original' && !extended;
  const width = fill ? Math.max(W, Math.round(H * w / h)) : W;
  const height = fill ? Math.max(H, Math.round(W * h / w)) : H;
  const offsetX = (width - W) / 2, offsetY = (height - H) / 2;
  const edge = (side, ratio) => fill ? (insets[side] || 0) * ratio : 0;
  const left = edge('left', width / w), right = edge('right', width / w);
  const top = edge('top', height / h), bottom = edge('bottom', height / h);
  const safeW = Math.max(1, width - left - right), safeH = Math.max(1, height - top - bottom);
  const scale = Math.min(1, safeW / 1080, safeH / 1920);
  return {
    mode, extended, fill, width, height, offsetX, offsetY, scale, safeW, safeH,
    extraY: Math.max(0, (safeH / scale - 1920) / 2),
    extraX: mode === 'Immersive' ? Math.max(0, (safeW / scale - 1440) / 2) : 0,
    x: (W + left - right) / 2, y: (H + top - bottom) / 2,
    // Cap the drawing buffer on ultrawide monitors without changing hit coordinates.
    resolution: Math.min(1, 3840 / Math.max(width, height)),
  };
}

let layout = layoutFor('Original', W, H);
const listeners = new Set();
export function onLayout(view, update) {
  listeners.add(update);
  view.once('destroyed', () => listeners.delete(update));
  update(layout);
}

export function fitFrame(view, l, scale = l.scale) {
  view.scale.set(scale);
  view.position.set(l.x - 540 * scale, l.y - 960 * scale);
}

export function fillScreen(view) {
  onLayout(view, l => {
    view.position.set(-l.offsetX, -l.offsetY);
    view.width = l.width;
    view.height = l.height;
  });
  return view;
}

export function installDisplay(app, settings) {
  const wrap = document.querySelector('#stage-wrap');
  const update = () => {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    if (!w || !h) return;
    const css = getComputedStyle(wrap);
    const inset = side => parseFloat(css.getPropertyValue('--safe-' + side)) || 0;
    layout = layoutFor(settings.displayMode, w, h, {
      top: inset('top'), bottom: inset('bottom'), left: inset('left'), right: inset('right'),
    });
    const { width, height, offsetX, offsetY, resolution } = layout;
    wrap.classList.toggle('fill', layout.fill);
    wrap.classList.toggle('extended', layout.extended);
    if (app.screen.width !== width || app.screen.height !== height || app.renderer.resolution !== resolution) {
      app.renderer.resolution = resolution;
      app.renderer.plugins.interaction.resolution = resolution;
      app.renderer.resize(width, height);
    }
    app.stage.position.set(offsetX, offsetY);
    for (const apply of listeners) apply(layout);
  };
  window.addEventListener('resize', update);
  document.addEventListener('fullscreenchange', update);
  update();
  return update;
}

// Only Auto's desktop surround uses this image. Keep dialogue and models out of the blur.
export function backdrop(url) {
  const wrap = document.querySelector('#stage-wrap');
  wrap.style.setProperty('--scenery', url ? 'url(' + JSON.stringify(url) + ')' : 'none');
}
