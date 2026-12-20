import __Protect__, {
  arrayOf,
  compileValidator,
  createBoundary,
  createComputed,
  createReactiveStore,
  createSignal,
  defineContract,
  minLength,
  oneOf,
  optional,
  range,
  toPlain,
  validateBoundary,
} from './protect.esm.js';

export const STAT_IDS = Object.freeze(['companies', 'templates', 'queries']);

export const StatMetricSchema = defineContract({
  id: oneOf(STAT_IDS),
  label: minLength(1, 'non-empty label'),
  start: range(0, 1_000_000, 'start >= 0'),
  target: range(0, 1_000_000, 'target >= 0'),
  suffix: optional('string'),
});

export const StatsCollectionSchema = defineContract({
  metrics: arrayOf(StatMetricSchema),
  durationMs: range(0, 10_000, 'durationMs (0..10000)'),
});

export const DEFAULT_METRICS = Object.freeze([
  Object.freeze({ id: 'companies', label: 'Companies', start: 0, target: 10, suffix: 'K+' }),
  Object.freeze({ id: 'templates', label: 'Templates', start: 0, target: 314, suffix: '' }),
  Object.freeze({ id: 'queries', label: 'Queries', start: 0, target: 12, suffix: 'M+' }),
]);

export const formatMetricValue = (value, suffix = '') => `${Math.round(value)}${suffix}`;

export const validateStatsConfig = (input) =>
  validateBoundary(StatsCollectionSchema, input, 'StatsCollection');

export const parseStatsConfig = createBoundary(
  StatsCollectionSchema,
  (data) => data,
  {
    name: 'parseStatsConfig',
    onViolation: 'warn',
    fallback: { metrics: DEFAULT_METRICS, durationMs: 1200 },
  }
);

const asPredicate = (descriptor, label) => ({
  test: compileValidator(descriptor),
  label,
});

const metricValuePredicate = asPredicate(range(0, 1_000_000), 'number[0..1000000]');
const statusPredicate = asPredicate(oneOf(['idle', 'animating', 'complete']), 'idle | animating | complete');
const progressPredicate = asPredicate(range(0, 1), 'number[0..1]');

export function createStatsStore(initialConfig = { metrics: DEFAULT_METRICS, durationMs: 1200 }) {
  const validated = parseStatsConfig(initialConfig);
  const byId = Object.fromEntries(validated.metrics.map((item) => [item.id, item]));

  const store = createReactiveStore(
    {
      companies: byId.companies?.target ?? 10,
      templates: byId.templates?.target ?? 314,
      queries: byId.queries?.target ?? 12,
      status: 'idle',
      reducedMotion: false,
    },
    {
      companies: metricValuePredicate,
      templates: metricValuePredicate,
      queries: metricValuePredicate,
      status: statusPredicate,
      reducedMotion: 'boolean',
    },
    { name: 'StatsPreviewStore' }
  );

  const progress = createSignal(0, progressPredicate, { name: 'animationProgress' });
  const isComplete = createComputed(
    [progress],
    () => progress.get() >= 1,
    'boolean',
    { name: 'isComplete' }
  );

  return {
    config: validated,
    store,
    progress,
    isComplete,
  };
}

export const StatsCounterController = __Protect__(
  true,
  class StatsCounterController {
    constructor(config = { metrics: DEFAULT_METRICS, durationMs: 1200 }) {
      const state = createStatsStore(config);
      this.status = 'idle';
      this.__metrics = state.config.metrics;
      this.__durationMs = state.config.durationMs;
      this.__store = state.store;
      this.__progress = state.progress;
      this.__isComplete = state.isComplete;
      this.__rafId = null;

      this.__Interface__ = {
        applyProgress: {
          __boundary: true,
          ratio: range(0, 1, 'ratio (0..1)'),
          __return: 'object',
        },
        completeImmediately: {
          __boundary: true,
          __return: 'object',
        },
      };
    }

    getStore() {
      return this.__store;
    }

    getMetrics() {
      return this.__metrics;
    }

    getProgressSignal() {
      return this.__progress;
    }

    getCompletionSignal() {
      return this.__isComplete;
    }

    applyProgress({ ratio }) {
      const eased = 1 - Math.pow(1 - ratio, 3);
      this.__store.batch((s) => {
        for (const metric of this.__metrics) {
          const nextValue = Math.round(metric.start + (metric.target - metric.start) * eased);
          s.set(metric.id, nextValue);
        }
        const nextStatus = ratio >= 1 ? 'complete' : 'animating';
        s.set('status', nextStatus);
        this.status = nextStatus;
      });
      this.__progress.set(ratio);
      return this.__store.snapshot();
    }

    completeImmediately() {
      this.__store.set('reducedMotion', true);
      return this.applyProgress({ ratio: 1 });
    }

    startAnimation(scheduleFrame, cancelFrame, nowFn) {
      this.stop();

      if (this.__durationMs <= 0) {
        return this.completeImmediately();
      }

      const startTime = nowFn();
      const step = (timestamp) => {
        const elapsed = Math.max(0, timestamp - startTime);
        const ratio = Math.min(1, elapsed / this.__durationMs);
        this.applyProgress({ ratio });
        if (ratio < 1) {
          this.__rafId = scheduleFrame(step);
        } else {
          this.__rafId = null;
        }
      };

      this.__rafId = scheduleFrame(step);
      return this.__store.snapshot();
    }

    stop(cancelFrame = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : null) {
      if (this.__rafId !== null && typeof cancelFrame === 'function') {
        cancelFrame(this.__rafId);
      }
      this.__rafId = null;
    }

    snapshot() {
      return {
        ...toPlain(this),
        values: this.__store.snapshot(),
      };
    }
  },
  { mode: 'fast' }
);

export function mountStatsCard(doc = document, win = window) {
  const listEl = doc.querySelector('[data-stats-list]');
  if (!listEl) return null;

  const controller = new StatsCounterController({
    metrics: DEFAULT_METRICS,
    durationMs: 1100,
  });

  const store = controller.getStore();
  const metrics = controller.getMetrics();
  const metricNodes = new Map();

  for (const metric of metrics) {
    const valueEl = listEl.querySelector(`[data-stat-value="${metric.id}"]`);
    if (valueEl) {
      metricNodes.set(metric.id, { el: valueEl, suffix: metric.suffix ?? '' });
    }
  }

  const unsubscribe = store.subscribe((key, nextValue) => {
    const entry = metricNodes.get(key);
    if (entry) {
      entry.el.textContent = formatMetricValue(nextValue, entry.suffix);
    }
  });

  const prefersReducedMotion =
    typeof win.matchMedia === 'function' &&
    win.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReducedMotion || typeof win.requestAnimationFrame !== 'function') {
    controller.completeImmediately();
  } else {
    controller.applyProgress({ ratio: 0 });
    controller.startAnimation(
      (cb) => win.requestAnimationFrame(cb),
      (id) => win.cancelAnimationFrame(id),
      () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
    );
  }

  return {
    controller,
    destroy() {
      controller.stop((id) => win.cancelAnimationFrame?.(id));
      unsubscribe();
      controller.getCompletionSignal().dispose();
    },
  };
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mountStatsCard(document, window), {
      once: true,
    });
  } else {
    mountStatsCard(document, window);
  }
}
