export interface BundleOptions {
  bundlePath: string;
  reportPath: string;
}

const DEFAULT_BUNDLE = 'dist/runtime/worker.mjs';
const DEFAULT_REPORT = 'docs/release-oracle/release-bundle-blackbox.json';

function resolveFromRoot(root: string, value: string): string {
  const combined = value.startsWith('/') ? value : `${root.replace(/\/+$/, '')}/${value}`;
  const segments: string[] = [];
  for (const segment of combined.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') segments.pop();
    else segments.push(segment);
  }
  return `/${segments.join('/')}`;
}

export function parseBundleOptions(args: readonly string[], root: string): BundleOptions {
  const supplied = new Map<string, string>();
  for (let index = 0; index < args.length; index++) {
    const argument = args[index]!;
    if (!argument.startsWith('--')) throw new Error(`Unexpected positional argument: ${argument}`);

    const equalsAt = argument.indexOf('=');
    const name = equalsAt < 0 ? argument : argument.slice(0, equalsAt);
    if (name !== '--bundle' && name !== '--report') throw new Error(`Unknown option: ${name}`);
    if (supplied.has(name)) throw new Error(`Duplicate option: ${name}`);

    let value: string | undefined;
    if (equalsAt >= 0) {
      value = argument.slice(equalsAt + 1);
    } else {
      value = args[index + 1];
      if (value === undefined || value.startsWith('--')) throw new Error(`Missing value for ${name}`);
      index++;
    }
    if (!value) throw new Error(`Missing value for ${name}`);
    supplied.set(name, value);
  }

  return {
    bundlePath: resolveFromRoot(root, supplied.get('--bundle') ?? DEFAULT_BUNDLE),
    reportPath: resolveFromRoot(root, supplied.get('--report') ?? DEFAULT_REPORT),
  };
}
