import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_METRICS,
  StatsCounterController,
  createStatsStore,
  formatMetricValue,
  parseStatsConfig,
  validateStatsConfig,
} from '../src/main.js';
import { VERSION } from '../src/protect.esm.js';

test('ProtectJS v3.1.0 bundle loads cleanly', () => {
  assert.equal(VERSION, '3.1.0');
});

test('validateStatsConfig accepts valid metrics and rejects invalid payloads', () => {
  const valid = validateStatsConfig({ metrics: DEFAULT_METRICS, durationMs: 1200 });
  assert.equal(valid.ok, true);
  assert.equal(valid.data.metrics.length, 3);

  const invalid = validateStatsConfig({
    metrics: [{ id: 'unknown-metric', label: '', start: -5, target: 10 }],
    durationMs: 999999,
  });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.issues.length > 0);
});

test('parseStatsConfig falls back safely on invalid boundary input', () => {
  const fallback = parseStatsConfig({ metrics: 'invalid', durationMs: -10 });
  assert.equal(fallback.metrics.length, 3);
  assert.equal(fallback.durationMs, 1200);
});

test('createStatsStore enforces reactive store types and computed completion', () => {
  const { store, progress, isComplete } = createStatsStore();

  assert.equal(store.get('companies'), 10);
  assert.equal(store.get('templates'), 314);
  assert.equal(store.get('queries'), 12);
  assert.equal(isComplete.get(), false);

  const events = [];
  const unsub = store.subscribe('companies', (next, prev) => events.push({ prev, next }));
  store.set('companies', 5);
  assert.deepEqual(events, [{ prev: 10, next: 5 }]);
  unsub();

  assert.throws(() => store.set('status', 'not-a-valid-status'), TypeError);

  progress.set(1);
  assert.equal(isComplete.get(), true);
  isComplete.dispose();
});

test('StatsCounterController enforces __Protect__ fast-mode guards and animates cleanly', () => {
  const controller = new StatsCounterController();

  // Private __ vault must not be accessible externally
  assert.throws(() => controller.__metrics, ReferenceError);
  assert.throws(() => controller.__store, ReferenceError);

  // Invalid ratio violates range(0, 1) contract
  assert.throws(() => controller.applyProgress({ ratio: 2.5 }), TypeError);

  const startSnap = controller.applyProgress({ ratio: 0 });
  assert.equal(startSnap.companies, 0);
  assert.equal(startSnap.templates, 0);
  assert.equal(startSnap.queries, 0);
  assert.equal(startSnap.status, 'animating');

  const midSnap = controller.applyProgress({ ratio: 0.5 });
  assert.ok(midSnap.templates > 0 && midSnap.templates < 314);

  const endSnap = controller.completeImmediately();
  assert.equal(endSnap.companies, 10);
  assert.equal(endSnap.templates, 314);
  assert.equal(endSnap.queries, 12);
  assert.equal(endSnap.status, 'complete');
  assert.equal(endSnap.reducedMotion, true);
  assert.equal(controller.getCompletionSignal().get(), true);

  assert.equal(formatMetricValue(10, 'K+'), '10K+');
  assert.equal(formatMetricValue(314, ''), '314');
  assert.equal(formatMetricValue(12, 'M+'), '12M+');
  controller.getCompletionSignal().dispose();
});
