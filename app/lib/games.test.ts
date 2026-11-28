import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GAME_IDS, parseCodeGame, resolveGame } from './games.ts'

test('a code without a game is classic, unknown games are refused', () => {
  assert.equal(parseCodeGame(undefined), 'classic')
  assert.equal(parseCodeGame(''), 'classic')
  assert.equal(parseCodeGame('random'), 'random')
  for (const g of GAME_IDS) assert.equal(parseCodeGame(g), g)
  assert.equal(parseCodeGame('roulette'), null)
  assert.equal(parseCodeGame(7), null)
})

test('redeem resolves what really plays: random becomes one of the games, junk becomes classic', () => {
  for (let i = 0; i < 50; i++) assert.ok((GAME_IDS as readonly string[]).includes(resolveGame('random') as string))
  assert.equal(resolveGame(undefined), 'classic')
  assert.equal(resolveGame('classic'), 'classic')
  assert.equal(resolveGame('nope'), 'classic')
  assert.equal(resolveGame('tower'), 'tower')
})
