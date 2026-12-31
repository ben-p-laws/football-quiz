// Run: node --experimental-strip-types --no-warnings --import ./scripts/test-resolve.mjs lib/daily-run/run.test.ts
export {}
// Daily Run logic: run order, next step, name sharing, popout rule
const S = './steps.ts', N = './name.ts', P = './popout.ts'
const { RUN_STEPS, nextStep, runPosition } = (await import(S)) as typeof import('./steps')
const { RUN_NAME_KEYS, resolveRunName, fillEmptyName } = (await import(N)) as typeof import('./name')
const { POPOUT_KEY, shouldShowPopout } = (await import(P)) as typeof import('./popout')
type Id = import('./steps').RunStepId

let fail = 0, pass = 0
function ok(cond: boolean, name: string) { if (cond) pass++; else { fail++; console.log(`FAIL ${name}`) } }
const set = (...ids: Id[]) => new Set<Id>(ids)

ok(RUN_STEPS.length === 8, '8 steps')
ok(RUN_STEPS.map(s => s.id).join() === 'pin,drive,putt,chip,goalmap,club,p10,fpl', 'step order')
ok(RUN_STEPS[0].label === 'Closest to the pin' && RUN_STEPS[0].href === '/football-golf?daily=pin&run=1', 'pin copy')
ok(RUN_STEPS[5].label === 'Ultimate Club' && RUN_STEPS[5].href === '/minimise?play=daily&run=1', 'club copy')
ok(RUN_STEPS[6].label === 'Perfect Player' && RUN_STEPS[7].href === '/fpl-draft?play=daily&run=1', 'p10/fpl copy')
ok(nextStep(set()) === 'pin', 'empty -> pin')
ok(nextStep(set('pin', 'drive', 'putt', 'chip', 'goalmap')) === 'club', 'five done -> club')
ok(nextStep(set('goalmap', 'putt')) === 'pin', 'out of order -> pin')
ok(nextStep(set('goalmap', 'putt', 'pin', 'drive')) === 'chip', 'skips putt')
ok(nextStep(set(...RUN_STEPS.map(s => s.id))) === null, 'all done -> null')
ok(runPosition('club') === 6 && runPosition('pin') === 1 && runPosition('fpl') === 8, 'positions')

ok(RUN_NAME_KEYS.join() === 'golf_username,topbins_goal_map_username,topbins_minimise_username,perfect10_name,fpl_draft_name', 'name keys')
{
  const store: Record<string, string> = { golf_username: 'Ben', perfect10_name: 'BenL' }
  const get = (k: string) => store[k] ?? null
  const put = (k: string, v: string) => { store[k] = v }
  ok(resolveRunName(get) === 'Ben', 'resolve first name')
  fillEmptyName('perfect10_name', get, put)
  ok(store.perfect10_name === 'BenL', 'fill never overwrites')
  fillEmptyName('fpl_draft_name', get, put)
  ok(store.fpl_draft_name === 'Ben', 'fill empty key')
  store.topbins_minimise_username = '   '
  fillEmptyName('topbins_minimise_username', get, put)
  ok(store.topbins_minimise_username === 'Ben', 'fill whitespace key')
}
{
  const get = (k: string) => (k === 'golf_username' ? '   ' : k === 'fpl_draft_name' ? '' : null)
  ok(resolveRunName(get) === null, 'blank names -> null')
  let called = false
  fillEmptyName('perfect10_name', get, () => { called = true })
  ok(!called, 'no name, no write')
  ok(resolveRunName(k => (k === 'perfect10_name' ? '  Zed ' : null)) === 'Zed', 'trimmed')
}

ok(POPOUT_KEY === 'topbins_run_dismissed', 'popout key')
const base = { today: '2027-01-02', dismissedOn: '2027-01-01', allDone: false, inRun: false, inGame: false }
ok(shouldShowPopout(base), 'popout shows')
ok(shouldShowPopout({ ...base, dismissedOn: null }), 'popout shows when never dismissed')
ok(!shouldShowPopout({ ...base, dismissedOn: '2027-01-02' }), 'dismissed today')
ok(!shouldShowPopout({ ...base, allDone: true }), 'all done')
ok(!shouldShowPopout({ ...base, inRun: true }), 'in run')
ok(!shouldShowPopout({ ...base, inGame: true }), 'in game')

console.log(`${pass} passed, ${fail} failed`)
if (fail) process.exit(1)
