import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { layoutFor, displayMode, fitFrame, installDisplay, onLayout } from '../src/display.js';

test('existing or invalid preferences default to Auto', () => {
  for (const value of [null, undefined, '', 'cover', {}, 1]) assert.equal(displayMode(value), 'Auto');
  for (const value of ['Auto', 'Original', 'Immersive']) assert.equal(displayMode(value), value);
});

test('switching modes and fullscreen repeatedly restores the same game and input coordinates', () => {
  const events = new EventEmitter();
  const classes = new Map();
  const wrap = { clientWidth: 360, clientHeight: 800, classList: { toggle: (k,v) => classes.set(k,v) } };
  const screen = { width: 1080, height: 1440 };
  const interaction = { resolution: 1 };
  const renderer = { resolution: 1, plugins: { interaction }, resize(width, height) { Object.assign(screen, { width, height }); } };
  const frame = new EventEmitter();
  const point = () => ({ set(x, y = x) { Object.assign(this, { x, y }); } });
  frame.position = point();
  frame.scale = point();
  const stage = { position: point() };
  const settings = { displayMode: 'Auto' };
  globalThis.window = { addEventListener: events.on.bind(events) };
  globalThis.document = { ...window, querySelector: () => wrap };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '0px' });
  try {
    const update = installDisplay({ renderer, screen, stage }, settings);
    onLayout(frame, l => fitFrame(frame, l));
    assert.equal(screen.height, 2400);
    assert.equal(stage.position.y + frame.position.y, 240);
    wrap.clientWidth = 2400;
    events.emit('resize');
    assert.equal(classes.get('extended'), true);
    settings.displayMode = 'Immersive';
    update();
    assert.equal(screen.width, 4320);
    assert.equal(interaction.resolution, renderer.resolution);
    assert.equal(classes.get('extended'), false);
    wrap.clientWidth = 360;
    events.emit('fullscreenchange');
    assert.equal(settings.displayMode, 'Immersive');
    assert.equal(interaction.resolution, 1);
    assert.equal(frame.scale.x, 1);
    frame.emit('destroyed');
    settings.displayMode = 'Original';
    update();
    assert.equal(frame.scale.x, 1, 'detached frames must no longer receive layout updates');
    assert.deepEqual(screen, { width: 1080, height: 1440 });
    assert.equal(stage.position.y, 0);
    assert.equal(classes.get('fill'), false);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.getComputedStyle;
  }
});

test('Original preserves the recording coordinates, including after rotation', () => {
  for (const [w, h] of [[360, 800], [768, 1024], [1920, 1080]]) {
    const l = layoutFor('Original', w, h, { top: 50 });
    assert.deepEqual([l.width, l.height, l.offsetX, l.offsetY, l.scale, l.extended], [1080, 1440, 0, 0, .75, false]);
  }
});

test('Auto keeps a 3:4 desktop stage with scenery at the sides', () => {
  const l = layoutFor('Auto', 1920, 1080);
  assert.deepEqual([l.width, l.height, l.extended], [1080, 1440, true]);
  assert.equal(layoutFor('Auto', 1080, 2400).height, 2400);
  assert.equal(layoutFor('Immersive', 1920, 1080).width, 2560);
});

test('portrait and immersive layouts keep the controls inside safe edges and bound GPU size', () => {
  for (const [w,h] of [[320,568], [390,844], [1080,2400], [360,900], [768,1024], [1280,720], [3440,1440], [1200,100], [100,1200]]) {
    const l = layoutFor('Immersive', w, h, { left: 12, right: 8, top: 40, bottom: 15 });
    assert.ok(Math.abs(l.width / l.height - w / h) < .01);
    assert.ok(l.width * l.resolution <= 3840 && l.height * l.resolution <= 3840);
    assert.ok(l.x - 540 * l.scale >= 12 * l.width / w - l.offsetX - .001);
    assert.ok(l.y - 960 * l.scale >= 40 * l.height / h - l.offsetY - .001);
    assert.ok(l.x + 540 * l.scale <= l.width * (1 - 8 / w) - l.offsetX + .001);
    assert.ok(l.y + 960 * l.scale <= l.height * (1 - 15 / h) - l.offsetY + .001);
  }
});
