import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withAuthError, redirectUri } from './discord'

test('auth errors ride on the return url and keep the rest', () => {
  assert.equal(withAuthError('/c?order#top', 'config'), '/c?order=&autherr=config#top')
  assert.equal(withAuthError('http://commissions.localhost:3475/', 'denied'), 'http://commissions.localhost:3475/?autherr=denied')
})

test('redirect uri follows the host unless overridden', () => {
  delete process.env.DISCORD_REDIRECT_URI
  assert.equal(redirectUri('http://localhost:3475'), 'http://localhost:3475/api/auth/discord/callback')
})
