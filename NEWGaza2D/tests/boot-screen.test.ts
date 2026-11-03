import test from 'node:test';
import assert from 'node:assert/strict';
import { BootScreen } from '../src/boot-screen';

class ElementStub extends EventTarget {
  classes = new Set<string>();
  attributes = new Map<string, string>();
  classList = {
    add: (...names: string[]) => names.forEach(name => this.classes.add(name)),
    contains: (name: string) => this.classes.has(name),
    toggle: (name: string, force: boolean) => force ? this.classes.add(name) : this.classes.delete(name),
  };
  style = { transform: '' };
  textContent = '';
  hidden = true;
  removed = false;
  complete = false;
  onclick: (() => void) | null = null;
  className = '';
  children: unknown[] = [];
  listeners = new Set<EventListenerOrEventListenerObject>();
  override addEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
    if (listener) this.listeners.add(listener);
    super.addEventListener(type, listener);
  }
  override removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
    if (listener) this.listeners.delete(listener);
    super.removeEventListener(type, listener);
  }
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  replaceChildren(...children: unknown[]) { this.children = children; }
  remove() { this.removed = true; }
}

function fixture(imageCount = 0) {
  const doc = new ElementStub();
  const root = new ElementStub(), track = new ElementStub();
  const images = Array.from({ length: imageCount }, () => new ElementStub());
  const ids = new Map(['boot', 'boot-bar', 'boot-msg', 'boot-percent', 'boot-err']
    .map(id => [id, id === 'boot' ? root : new ElementStub()]));
  Object.assign(root, {
    querySelectorAll: () => images,
    querySelector: (selector: string) => selector === '.boot-track' ? track : null,
  });
  Object.assign(doc, {
    hidden: false,
    getElementById: (id: string) => ids.get(id) ?? null,
    createElement: () => new ElementStub(),
    createTextNode: (text: string) => text,
    defaultView: { location: { reload() {} } },
  });
  const screen = new BootScreen(doc as unknown as Document);
  return { doc, root, track, images, ids, screen };
}

test('opening artwork never gates readiness; finishing removes listeners and the entire overlay', () => {
  const f = fixture(3);
  assert.equal(f.root.classes.has('boot-art-ready'), false);
  f.screen.finish();
  assert.equal(f.root.removed, true);
  assert.equal(f.doc.listeners.size, 0);
  assert.equal(f.root.listeners.size, 0);
  for (const image of f.images) assert.equal(image.listeners.size, 0);
  f.images[0].dispatchEvent(new Event('load'));
  f.screen.finish();
  assert.equal(f.root.classes.has('boot-art-ready'), false);
});

test('failed decorative image settles alongside successful images without blocking the game', () => {
  const f = fixture(2);
  f.images[0].dispatchEvent(new Event('error'));
  assert.equal(f.root.classes.has('boot-art-ready'), false);
  f.images[1].dispatchEvent(new Event('load'));
  assert.equal(f.root.classes.has('boot-art-ready'), true);
  f.screen.finish();
  assert.equal(f.root.removed, true);
});

test('actual progress is bounded, monotonic, and exposed as text and accessible value', () => {
  const f = fixture();
  f.screen.progress(.37);
  assert.equal(f.ids.get('boot-percent')!.textContent, '37٪');
  assert.equal(f.track.attributes.get('aria-valuenow'), '37');
  assert.equal(f.ids.get('boot-bar')!.style.transform, 'scaleX(0.37)');
  f.screen.progress(.1);
  assert.equal(f.ids.get('boot-percent')!.textContent, '37٪');
  f.screen.progress(NaN);
  assert.equal(f.ids.get('boot-percent')!.textContent, '37٪');
  f.screen.progress(2);
  assert.equal(f.ids.get('boot-percent')!.textContent, '100٪');
  f.screen.dispose();
});

test('hiding the page pauses animation and repeated failures replace one retry instead of accumulating', () => {
  const f = fixture();
  f.doc.hidden = true;
  f.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.root.classes.has('boot-paused'), true);
  f.doc.hidden = false;
  f.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(f.root.classes.has('boot-paused'), false);
  f.screen.progress(.4);
  f.screen.error('asset error');
  f.screen.error('final error');
  assert.equal(f.root.classes.has('boot-error'), true);
  assert.equal(f.ids.get('boot-err')!.hidden, false);
  assert.equal(f.ids.get('boot-err')!.children.length, 3);
  assert.equal(f.ids.get('boot-err')!.children[0], 'final error');
  f.screen.progress(.9);
  assert.equal(f.ids.get('boot-percent')!.textContent, '40٪');
  f.screen.finish();
  assert.equal(f.root.removed, true);
});

test('repeated openings retain no document or image listeners from previous screens', () => {
  for (let i = 0; i < 25; i++) {
    const f = fixture(12);
    f.screen.finish();
    assert.equal(f.doc.listeners.size + f.root.listeners.size, 0);
    assert.equal(f.images.reduce((sum, image) => sum + image.listeners.size, 0), 0);
  }
});
