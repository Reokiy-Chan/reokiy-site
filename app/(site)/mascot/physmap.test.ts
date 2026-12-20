import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { curveAt, jointBase, dragForStep, u2g, capsuleEnds, isPbJson, FALLBACK_RULES, type PbChain, type PbCollider } from './physmap.ts'

const near = (a: number, b: number, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`)
const chain = (o: Partial<PbChain> = {}): PbChain => ({ name: 'c', root: 'r', endpoint: null, pull: 0.2, spring: 0.2, stiffness: 0.2, gravity: 0.1, gravityFalloff: 0, radius: 0.03, radiusCurve: null, limitType: 'Angle', maxAngleX: 60, colliders: [], bones: [], ...o })
const col = (o: Partial<PbCollider>): PbCollider => ({ id: 'x', bone: 'b', shape: 'capsule', radius: 0.05, height: 0.3, position: [0, 0, 0], rotation: [0, 0, 0, 1], ...o })

test('curveAt', () => {
  assert.equal(curveAt(null, 0.3), 1)
  near(curveAt([[0, 1], [1, 0]], 0.25), 0.75)
  assert.equal(curveAt([[0, 2], [1, 4]], -1), 2)
  assert.equal(curveAt([[0, 2], [1, 4]], 2), 4)
})

test('jointBase long hair reference', () => {
  const b = jointBase(chain(), 0, 1)
  near(b.stiffness, 1.1)
  near(b.drag, 0.57)
  near(b.gravityPower, 0.12)
  assert.equal(b.gravitySign, 1)
  near(b.hitRadius, 0.03)
  near(b.maxAngle, Math.PI / 3)
})

test('jointBase signs, limits and clamps', () => {
  const neg = jointBase(chain({ gravity: -0.2 }), 0, 1)
  assert.equal(neg.gravitySign, -1)
  assert.ok(neg.gravityPower > 0)
  near(jointBase(chain({ limitType: 'Polar', maxAngleX: 20, maxAngleZ: 50 }), 0, 1).maxAngle, (50 * Math.PI) / 180)
  assert.equal(jointBase(chain({ limitType: 'None' }), 0, 1).maxAngle, 0)
  assert.equal(jointBase(chain({ pull: 1, stiffness: 1 }), 0, 1).stiffness, 4)
  assert.equal(jointBase(chain({ spring: 1 }), 0, 1).drag, 0.05)
})

test('dragForStep is framerate independent', () => {
  near(dragForStep(0.4, 1 / 60), 0.4)
  near(dragForStep(0.4, 1 / 30), 0.64)
  near(dragForStep(0.99, 1 / 60), 0.95)
})

test('Unity -> glTF conversion', () => {
  assert.deepEqual(u2g([1, 2, 3]), [-1, 2, 3])
  const c1 = capsuleEnds(col({ position: [0.1, 0, 0] }))
  near(c1.a[0], -0.1); near(c1.a[1], -0.1); near(c1.a[2], 0)
  near(c1.b[0], -0.1); near(c1.b[1], 0.1); near(c1.b[2], 0)
  const c2 = capsuleEnds(col({ rotation: [0, 0, 0.7071068, 0.7071068] }))
  near(c2.a[0], -0.1, 1e-5); near(c2.a[1], 0, 1e-5)
  near(c2.b[0], 0.1, 1e-5); near(c2.b[1], 0, 1e-5)
  const c3 = capsuleEnds(col({ height: 0.05, position: [0.2, 0.1, 0] }))
  assert.deepEqual(c3.a, c3.b)
  near(c3.a[0], -0.2); near(c3.a[1], 0.1)
})

test('isPbJson', () => {
  assert.equal(isPbJson(JSON.parse(readFileSync('docs/mascot-physbones-example.json', 'utf8'))), true)
  assert.equal(isPbJson({ version: 2, chains: [], colliders: [] }), false)
})

test('fallback rules match the real node names', () => {
  const hit = (n: string) => FALLBACK_RULES.some((r) => r.re.test(n))
  for (const n of ['backroot$91400b1c-8cac-45be-9c41-24687617197a', 'side root L$fdf2470c-e923-4e1e-8144-1cd6b285d9b1', 'side root low R$29c8a689-7316-4636-a541-e62441c45eed', 'flont root$6d6630e3-d078-4a84-8014-cdc65cdd7393', 'ring root$a277a63a-65cc-46b0-b62d-1d8ca70f50b7', 'Head_ribbon_root$694068fc-9842-438f-8c1b-2b336c344261', 'Ribbon_root$8f1be475-ac39-4ff9-8b0c-539891082d2e', 'ear.001.L']) assert.ok(hit(n), n)
  for (const n of ['ring root.001', 'Ribbon_root.001', 'ear.002.L', 'Shoes ribbon.L', 'Wing_L.000']) assert.ok(!hit(n), n)
})
