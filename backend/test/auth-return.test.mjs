import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeReturnTarget, authReturnContext } from '../src/auth-return.ts';

test('canonicalizes allowed destinations while preserving query strings and fragments', () => {
  for (const path of ['/account', '/account#account', '/account#favorites', '/', '/#home', '/#explore', '/#observatories', '/observatories/la-silla', '/observatories/la-silla/', '/account/#favorites', '/account?view=all#favorites', '/?view=all#observatories', '/observatories/foo?view=all#sources']) {
    const url=new URL(path,'https://local.invalid');
    const pathname=url.pathname==='/'?'/':url.pathname.replace(/\/$/,'')+'/';
    assert.equal(safeReturnTarget(path), pathname+url.search+url.hash);
  }
});

test('rejects redirect escapes, ambiguous paths and unsupported destinations', () => {
  for (const value of [undefined, null, {}, ['/#explore'], 'https://evil.example', '//evil.example', '/\\evil.example', '/%2f%2fevil.example', '/account#unknown', '/account\r\nLocation: https://evil.example', ' /account', '/observatories/../account', '/observatories/%2e%2e', '/observatories/' + 'a'.repeat(101)]) {
    assert.equal(safeReturnTarget(value), '/account/');
  }
});

test('retains a bounded desired-add intent independently of return destination', () => {
  assert.deepEqual(authReturnContext('/account#favorites', '42'), {
    returnTo: '/account/#favorites', pendingFavorite: { observatoryId: 42, desired: 'add' },
  });
  assert.deepEqual(authReturnContext('//evil.example', '2147483647'), {
    returnTo: '/account/', pendingFavorite: { observatoryId: 2147483647, desired: 'add' },
  });
  for (const id of [undefined, null, {}, ['1'], 1, '', '0', '-1', '01', '1.0', '1e2', '+1', ' 1', '2147483648', '999999999999999999']) {
    assert.equal(authReturnContext('/account#favorites', id).pendingFavorite, null);
  }
});
