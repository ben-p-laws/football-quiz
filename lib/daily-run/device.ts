// One device id shared by every server-backed daily (Ultimate Club, Perfect Player, FPL Draft).
// The server keys a day's attempt on it; it never leaves the server in board rows.
export const DEVICE_KEY = 'topbins_device_id'
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

/** A 16-character lowercase id from 16 random bytes (matches the API's /^[a-z0-9-]{8,64}$/i). */
export function newDeviceId(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(16))): string {
  return Array.from(bytes.slice(0, 16), b => ALPHABET[b % ALPHABET.length]).join('')
}

/** This browser's device id, created once and kept in localStorage. */
export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY)
  if (!id || !/^[a-z0-9-]{8,64}$/i.test(id)) { id = newDeviceId(); localStorage.setItem(DEVICE_KEY, id) }
  return id
}
