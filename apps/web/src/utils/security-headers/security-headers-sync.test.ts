import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { SECURITY_HEADERS } from '../../../worker/middleware/security-headers';

// Static assets never reach the Worker, so `public/_headers` repeats the Worker's values.
// (Runs in node: the workers pool has no real filesystem.)
const source = readFileSync(path.join(import.meta.dirname, '../../../public/_headers'), 'utf-8');
const [, block = ''] = source.split(/^\/\*\n/m);
const rule = block.split(/^\S/m)[0] ?? '';

describe('public/_headers ↔ SECURITY_HEADERS', () => {
  it.each(Object.entries(SECURITY_HEADERS))('declares %s identically for static assets', (name, value) => {
    expect(rule).toContain(`  ${name}: ${value}`);
  });
});
