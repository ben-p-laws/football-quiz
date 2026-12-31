// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/daily-run/device.test.ts
export {}
// Shared device id for the server-backed dailies
const D = './device.ts'
const { DEVICE_KEY, newDeviceId, deviceId } = (await import(D)) as typeof import('./device')

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }
const API = /^[a-z0-9-]{8,64}$/i

ok(DEVICE_KEY === 'topbins_device_id', 'storage key')
const a = newDeviceId()
ok(a.length === 16 && /^[a-z0-9]+$/.test(a), '16 lowercase chars')
ok(API.test(a), 'passes the API check')
ok(newDeviceId() !== a, 'random each time')
ok(newDeviceId(new Uint8Array(16)) === 'a'.repeat(16), 'byte 0 -> a')
ok(newDeviceId(new Uint8Array(16).fill(35)) === '9'.repeat(16), 'byte 35 -> 9')

// localStorage stand-in
const store = new Map<string, string>()
;(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v) },
}
const first = deviceId()
ok(API.test(first) && store.get(DEVICE_KEY) === first, 'created and saved')
ok(deviceId() === first, 'stable once created')
store.set(DEVICE_KEY, 'bad id!')
const fixed = deviceId()
ok(fixed !== 'bad id!' && API.test(fixed), 'replaces an invalid saved id')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
