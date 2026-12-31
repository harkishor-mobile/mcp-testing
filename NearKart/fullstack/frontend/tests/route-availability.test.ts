import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { implementedRoutes, isRouteAvailable } from '@/lib/route-availability';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '../src/app');

function findPageRoutes(): string[] {
  return readdirSync(appDir, { recursive: true, encoding: 'utf8' })
    .map((file) => file.split(/[\\/]/))
    .filter((parts) => parts.at(-1) === 'page.tsx')
    .map((parts) => `/${parts.slice(0, -1).filter((part) => !/^\(.+\)$/.test(part)).join('/')}`)
    .sort();
}

describe('route availability', () => {
  it('lists exactly the pages that exist in src/app', () => {
    assert.deepEqual([...implementedRoutes].sort(), findPageRoutes());
  });

  it('ignores query strings and hashes', () => {
    assert.equal(isRouteAvailable('/?a=1'), true);
    assert.equal(isRouteAvailable('/#top'), true);
    assert.equal(isRouteAvailable('/login?next=%2F', ['/login']), true);
  });

  it('matches dynamic segments without matching parents or children', () => {
    const available = ['/businesses/[slug]'];
    assert.equal(isRouteAvailable('/businesses/zen-spa', available), true);
    assert.equal(isRouteAvailable('/businesses', available), false);
    assert.equal(isRouteAvailable('/businesses/', available), false);
    assert.equal(isRouteAvailable('/businesses/zen-spa/reviews', available), false);
  });
});
