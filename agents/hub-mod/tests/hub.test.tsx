import { expect, test } from 'claude-code/testing'

const REPO = '/repo'
const PANE = {
  plugin: 'agent-deck',
  component: 'Pane',
  requestId: 'agent-deck',
  props: { title: 'Agents', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 60 }, view: {} },
} as const

const PROPOSAL = `# Golf: calibration check
status: proposed
severity: P1
type: tech
area: golf-solo

## Problem
x
`

function fakeRepo() {
  const files: Record<string, string> = {
    [`${REPO}/agents/config.json`]: JSON.stringify({ agents: {
      'ux-tester': { name: 'UX Tester', role: 'Plays the games' },
      builder: { name: 'Builder', role: 'Builds approved changes' },
    } }),
    [`${REPO}/agents/ux-tester/status.json`]: JSON.stringify({ status: 'running', task: 'Testing H2H turns', progress: 0.4, updatedAt: Date.now() }),
    [`${REPO}/agents/ux-tester/log/feed.jsonl`]: '{"who":"agent","text":"Starting H2H run","at":1}\n',
    [`${REPO}/agents/builder/status.json`]: JSON.stringify({ status: 'waiting', task: 'Waiting on approval', progress: 0, updatedAt: 1 }),
    [`${REPO}/agents/builder/proposals/001-golf-calibration-check.md`]: PROPOSAL,
  }
  return files
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function wire(on: any, files: Record<string, string>) {
  on('command.register', () => ({ value: { command: 'agent-deck' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('fs.read', (_: unknown, e: { path: string }) => {
    if (!(e.path in files)) throw new Error(`ENOENT ${e.path}`)
    return { value: files[e.path] }
  })
  on('fs.write', (_: unknown, e: { path: string; text: string }) => { files[e.path] = e.text; return { value: undefined } })
  on('fs.list', (_: unknown, e: { path: string }) => {
    const prefix = `${e.path}/`
    const names = Object.keys(files).filter(p => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
    if (names.length === 0) throw new Error(`ENOENT ${e.path}`)
    return { value: names.map(p => ({ name: p.slice(prefix.length), kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }
  })
}

test('the hub lists agents from local files and approves a proposal', async ($, on) => {
  const files = fakeRepo()
  wire(on, files)
  await $.session.start({ cwd: REPO, surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop', 'vscode'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /Testing H2H turns/ }))?.text).toContain('Testing H2H turns')
    expect((await ui.find({ type: 'Text', text: /need/ }))?.text).toBe('1 thing needs you')
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'open-builder' })
  expect((await ui.find({ type: 'Text', text: /Golf: calibration check/ }))?.text).toContain('calibration check')
  await ui.press({ key: 'ok-builder-001-golf-calibration-check.md' })
  expect(files[`${REPO}/agents/builder/proposals/001-golf-calibration-check.md`]).toContain('status: approved')
  expect(files[`${REPO}/agents/builder/log/feed.jsonl`]).toContain('Approved: Golf: calibration check')
  await ui.press({ key: 'back' })
  expect((await ui.find({ type: 'Text', text: /caught up/ }))?.text).toBe('All caught up')
  await ui.unmount()
})

test('Run starts a separate background session, not a prompt in the main chat', async ($, on) => {
  const files = fakeRepo()
  wire(on, files)
  const runs: string[][] = []
  const prompts: string[] = []
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    if (e.argv[0] === '/usr/bin/printenv') return { value: { exitCode: 0, stdout: '/home\n', stderr: '' } }
    runs.push(e.argv)
    return { value: { exitCode: 0, stdout: 'Started bg-123\n', stderr: '' } }
  })
  on('prompt.submit', (_: unknown, e: { text: string }) => { prompts.push(e.text); return { value: undefined } })
  await $.session.start({ cwd: REPO, surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ key: 'runcard-ux-tester' })).toBeUndefined() // already running: no Run
  await ui.press({ key: 'open-builder' })
  await ui.press({ key: 'run-builder' })
  expect(runs.length).toBe(1)
  expect(runs[0]).toContain('--bg')
  expect(runs[0].join(' ')).toContain('agents/builder/agent.md')
  expect(prompts.length).toBe(0)
  expect(files[`${REPO}/agents/builder/log/feed.jsonl`]).toContain('Started bg-123')
  await ui.unmount()
})

test('an agent with a reviewUrl shows Ready for review instead of Approve / Reject', async ($, on) => {
  const files = fakeRepo()
  const cfg = JSON.parse(files[`${REPO}/agents/config.json`])
  cfg.agents['game-designer'] = { name: 'Game Designer', role: 'Pitches games', reviewUrl: 'https://claude.ai/artifact/abc' }
  files[`${REPO}/agents/config.json`] = JSON.stringify(cfg)
  files[`${REPO}/agents/game-designer/status.json`] = JSON.stringify({ status: 'needs-approval', task: '4 pitches', progress: 1, updatedAt: 1 })
  files[`${REPO}/agents/game-designer/proposals/001-route-map.md`] = PROPOSAL.replace('Golf: calibration check', 'New game: Route Map')
  wire(on, files)
  await $.session.start({ cwd: REPO, surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(JSON.stringify(await ui.find({ type: 'Link', text: /pitch to review/ }))).toContain('https://claude.ai/artifact/abc')
  await ui.press({ key: 'open-game-designer' })
  const link = await ui.find({ type: 'Link', text: /Ready for review/ })
  expect(JSON.stringify(link)).toContain('https://claude.ai/artifact/abc')
  expect(await ui.find({ key: 'ok-game-designer-001-route-map.md' })).toBeFalsy()
  await ui.unmount()
})

test('Expand shows tasks, recent runs and the Builder queue by severity', async ($, on) => {
  const files = fakeRepo()
  files[`${REPO}/agents/builder/proposals/001-golf-calibration-check.md`] = PROPOSAL.replace('status: proposed', 'status: approved').replace('P1', 'P3')
  files[`${REPO}/agents/ux-tester/proposals/001-refresh.md`] = PROPOSAL.replace('status: proposed', 'status: approved').replace('P1', 'P0').replace('Golf: calibration check', 'H2H: refresh ends match')
  files[`${REPO}/agents/builder/tasks.md`] = '| # | Task | Status |\n|---|---|---|\n| 001 | [First build](tasks/001.md) | done 2026-11-27 |\n| 002 | [Second build](tasks/002.md) | ready |\n'
  files[`${REPO}/agents/builder/log/runs/2026-11-27-1544.md`] = 'x'
  wire(on, files)
  await $.session.start({ cwd: REPO, surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'open-builder' })
  const queue = await ui.findAll({ type: 'Text', text: /· (builder|ux-tester)\// })
  expect(queue.map(q => q.text)).toEqual(['P0 · ux-tester/001-refresh', 'P3 · builder/001-golf-calibration-check'])
  expect((await ui.find({ type: 'Text', text: /Second build/ }))?.text).toContain('ready')
  expect((await ui.find({ type: 'Text', text: /First build/ }))?.text).toContain('done')
  expect((await ui.find({ type: 'Text', text: /2026-11-27-1544/ }))).toBeTruthy()
  await ui.unmount()
})

test('cards show the task in short words', async ($, on) => {
  const files = fakeRepo()
  files[`${REPO}/agents/ux-tester/status.json`] = JSON.stringify({ status: 'running', task: 'Task 002: tab-close test and round 1 running; 2 lobby proposals drafted', progress: 0.5, updatedAt: 1 })
  files[`${REPO}/agents/builder/status.json`] = JSON.stringify({ status: 'running', task: 'ux-tester 001: built on agent/ux-tester-001-h2h-rejoin, running two-player rejoin test (3 of 6)', progress: 0.5, updatedAt: 1 })
  wire(on, files)
  await $.session.start({ cwd: REPO, surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /Tab-close/ }))?.text?.trim()).toBe('Tab-close test and round 1 running')
  expect((await ui.find({ type: 'Text', text: /rejoin test/ }))?.text?.trim()).toBe('Built, running two-player rejoin test')
  await ui.unmount()
})

test('clicking a Needs-you item shows the whole proposal', async ($, on) => {
  const files = fakeRepo()
  wire(on, files)
  await $.session.start({ cwd: REPO, surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'open-builder' })
  expect(await ui.find({ type: 'Markdown' })).toBeFalsy()
  await ui.press({ key: 'more-builder-001-golf-calibration-check.md' })
  expect(JSON.stringify(await ui.find({ type: 'Markdown' }))).toContain('## Problem')
  await ui.press({ key: 'more-builder-001-golf-calibration-check.md' })
  expect(await ui.find({ type: 'Markdown' })).toBeFalsy()
  await ui.unmount()
})

test('Resume stops a stuck session and starts one that picks up where it left off', async ($, on) => {
  const files = fakeRepo()
  files[`${REPO}/agents/ux-tester/status.json`] = JSON.stringify({ status: 'running', task: 'Task 002: round 1 running', progress: 0.4, updatedAt: Date.now() - 45 * 60_000 })
  wire(on, files)
  const runs: string[][] = []
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    if (e.argv[0] === '/usr/bin/printenv') return { value: { exitCode: 0, stdout: '/home\n', stderr: '' } }
    runs.push([...e.argv])
    if (e.argv[1] === 'agents') return { value: { exitCode: 0, stdout: JSON.stringify([
      { kind: 'background', name: 'ux-tester-run', status: 'waiting', sessionId: 'stuck111-aaaa-bbbb' },
      { kind: 'background', name: 'ux-tester-run', status: 'idle', sessionId: 'old22222-cccc' },
      { kind: 'background', name: 'ux-tester-run', sessionId: 'nostat33-dddd' },
      { kind: 'background', name: 'builder-run', status: 'busy', sessionId: 'other-3' },
    ]), stderr: '' } }
    return { value: { exitCode: 0, stdout: 'Started bg-9\n', stderr: '' } }
  })
  await $.session.start({ cwd: REPO, surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /May be stuck: no update/ }))?.text).toContain('45m')
  await ui.press({ key: 'open-ux-tester' })
  await ui.press({ key: 'resume-ux-tester' })
  const stops = runs.filter(r => r[1] === 'stop')
  expect(stops.map(r => r[2])).toEqual(['stuck111'])
  const start = runs.find(r => r.includes('--bg'))!
  expect(start.join(' ')).toContain('RESUME')
  expect(start.join(' ')).toContain('Task 002: round 1 running')
  expect(files[`${REPO}/agents/ux-tester/log/feed.jsonl`]).toContain('Resumed in the background')
  await ui.unmount()
})
