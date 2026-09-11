import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetErrorReportThrottle, reportError } from '@/lib/error-reporting';

describe('reportError', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    __resetErrorReportThrottle();
    fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    consoleErrorSpy.mockRestore();
  });

  it('always logs to the console, webhook or not', () => {
    reportError(new Error('boom'), { path: '/api/thing' });
    expect(consoleErrorSpy).toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts to ERROR_WEBHOOK_URL when configured', () => {
    vi.stubEnv('ERROR_WEBHOOK_URL', 'https://hooks.example.com/incoming');
    reportError(new Error('boom'), { path: '/api/thing', method: 'POST' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://hooks.example.com/incoming');
    expect(JSON.parse(init.body).text).toContain('boom');
    expect(JSON.parse(init.body).text).toContain('/api/thing');
  });

  it('never throws even if the webhook fetch rejects', () => {
    vi.stubEnv('ERROR_WEBHOOK_URL', 'https://hooks.example.com/incoming');
    fetchMock.mockRejectedValue(new Error('network down'));
    expect(() => reportError(new Error('boom'))).not.toThrow();
  });

  it('throttles rapid-fire webhook posts so a crash loop cannot flood it', () => {
    vi.stubEnv('ERROR_WEBHOOK_URL', 'https://hooks.example.com/incoming');
    reportError(new Error('first'));
    reportError(new Error('second'));
    reportError(new Error('third'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
