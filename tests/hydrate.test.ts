import { describe, expect, it } from 'vitest';
import { loadOnce, runWithStore } from '@/lib/data/store';

/**
 * A layout and its page render concurrently, and both hydrate. These pin down
 * the guarantee that makes that safe: one fetch per collection per request,
 * and nobody reads a collection before its fetch has finished.
 */
describe('loadOnce', () => {
  it('makes a second caller wait for a load that is still in flight', async () => {
    await runWithStore(async () => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      let fetches = 0;
      const load = async () => {
        fetches++;
        await gate;
      };

      const layout = loadOnce(['people', 'mentorships'], load);
      let pageReady = false;
      const page = loadOnce(['people'], load).then(() => {
        pageReady = true;
      });

      // Let every pending microtask run: the page must still be waiting.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(pageReady).toBe(false);

      release();
      await Promise.all([layout, page]);
      expect(pageReady).toBe(true);
      expect(fetches).toBe(2); // people once, mentorships once
    });
  });

  it('reports a shared load failing to every caller that depends on it', async () => {
    await runWithStore(async () => {
      const failing = async () => {
        throw new Error('connection reset');
      };
      const [first] = await loadOnce(['people'], failing);
      const [second] = await loadOnce(['people'], async () => {});
      expect(first?.status).toBe('rejected');
      expect(second?.status).toBe('rejected');
    });
  });

  it('remembers nothing outside a request, so scripts always read fresh', async () => {
    let fetches = 0;
    const load = async () => {
      fetches++;
    };
    await loadOnce(['people'], load);
    await loadOnce(['people'], load);
    expect(fetches).toBe(2);
  });
});
