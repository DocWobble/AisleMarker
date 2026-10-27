import { describe, expect, it } from 'vitest';
import { parseBundleOptions } from '../scripts/bundle-options.ts';

describe('parseBundleOptions', () => {
  it('preserves the legacy bundle and report defaults', () => {
    expect(parseBundleOptions([], '/workspace/repo')).toEqual({
      bundlePath: '/workspace/repo/dist/runtime/worker.mjs',
      reportPath: '/workspace/repo/docs/release-oracle/release-bundle-blackbox.json',
    });
  });

  it('resolves relative paths against the repository root', () => {
    expect(parseBundleOptions(['--bundle', 'out/v4/worker.mjs', '--report', 'docs/v4/evidence/t08.json'], '/workspace/repo'))
      .toEqual({
        bundlePath: '/workspace/repo/out/v4/worker.mjs',
        reportPath: '/workspace/repo/docs/v4/evidence/t08.json',
      });
  });

  it('preserves absolute paths', () => {
    expect(parseBundleOptions(['--bundle=/tmp/v4-worker.mjs', '--report', '/tmp/t08-report.json'], '/workspace/repo'))
      .toEqual({ bundlePath: '/tmp/v4-worker.mjs', reportPath: '/tmp/t08-report.json' });
  });

  it.each([
    ['unknown option', ['--unknown', 'value']],
    ['positional argument', ['value']],
    ['duplicate bundle option', ['--bundle', 'one.mjs', '--bundle', 'two.mjs']],
    ['duplicate report option', ['--report', 'one.json', '--report', 'two.json']],
    ['missing bundle value', ['--bundle']],
    ['missing report value', ['--report']],
    ['empty bundle value', ['--bundle=']],
    ['missing bundle before next option', ['--bundle', '--report', 'report.json']],
  ])('rejects %s', (_case, args) => {
    expect(() => parseBundleOptions(args, '/workspace/repo')).toThrow();
  });
});
