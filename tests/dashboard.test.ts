import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiUrl } from './support.ts';

const password = 'concert passphrase';

function postCredentials(endpoint: 'register' | 'login', email: string, secret = password) {
  return fetch(`${apiUrl}/api/auth/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: secret }),
  });
}

test('a registered user can log in and receive a bearer token', async () => {
  const email = 'listener@example.test';
  assert.equal((await postCredentials('register', email)).status, 201);
  const response = await postCredentials('login', '  Listener@Example.Test  ');
  assert.equal(response.status, 200);
  const { token } = await response.json();
  assert.equal(typeof token, 'string');
  assert.ok(token.length >= 32);
});

for (const scenario of ['wrong password', 'unknown account'] as const) {
  test(`login rejects invalid credentials (${scenario})`, async () => {
    const email = scenario === 'wrong password' ? 'known@example.test' : 'unknown@example.test';
    if (scenario === 'wrong password') assert.equal((await postCredentials('register', email)).status, 201);
    const response = await postCredentials('login', email, 'incorrect password');
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'Invalid email or password.' });
  });
}
