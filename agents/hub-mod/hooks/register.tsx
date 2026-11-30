import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Agent, AgentStatus, Approval, ChatLine, HubInfo, QueueItem, TaskRow } from '../types'

// Agent Hub for the TopBins agent team (fork of agent-deck 0.1.0, same Agent contract and UI).
// Local only: everything comes from files in the top-bins repo.
//   agents/config.json                 which agents exist, names, roles
//   agents/<id>/status.json            status, task, progress, updatedAt
//   agents/<id>/log/feed.jsonl         activity feed, one {who,text,at} per line
//   agents/<id>/proposals/*.md         approvals: files whose "status:" line is "proposed"
// Approve / Reject rewrite that status line. Run starts the agent as a background subagent;
// the hub notifies only when an agent leaves proposals or gets blocked.

const PANE = 'agent-deck'
const TITLE = 'Agents'
const POLL_MS = 15_000
const STALE_MS = 20 * 60_000
const FALLBACK_REPO_DIR = '/Users/benlaws/Documents/top-bins'

// Bump the shape tag when Agent's fields change: it drops what an older version stored.
const agents = atom({ plugin: 'agent-deck', key: 'agents' } as const, [] as Agent[], { shape: 'agents-topbins-local-5' })
const selected = atom({ plugin: 'agent-deck', key: 'selected' } as const, null as string | null)
const openApproval = atom({ plugin: 'agent-deck', key: 'openApproval' } as const, null as string | null)
const info = atom({ plugin: 'agent-deck', key: 'info' } as const, { syncedAt: 0, error: null, repoDir: null } as HubInfo, { shape: 'info-local-1' })

const STATUS: Record<AgentStatus, { label: string; color: string; dot: string }> = {
  running: { label: 'Running', color: 'success', dot: '●' },
  'needs-approval': { label: 'Needs approval', color: 'warning', dot: '▲' },
  waiting: { label: 'Waiting', color: 'suggestion', dot: '◐' },
  blocked: { label: 'Blocked', color: 'error', dot: '■' },
  done: { label: 'Done', color: 'inactive', dot: '✓' },
}

const ago = (at: number, now: number) => {
  if (!at) return 'never'
  const s = Math.max(0, Math.round((now - at) / 1000))
  if (s < 10) return 'just now'
  if (s < 60) return `${s}s ago`
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  if (s < 86400 * 2) return `${Math.round(s / 3600)}h ago`
  return `${Math.round(s / 86400)}d ago`
}

type Config = { agents: Record<string, { name: string; role: string; enabled?: boolean; reviewUrl?: string }> }

// The card's one-line task: no task or proposal numbers, branch names, counts in brackets or second clauses.
const shortTask = (t: string) => {
  const x = t
    .replace(/^([a-z-]+ )?(task )?\d{3}( done| built)?:\s*/i, '')
    .replace(/,?\s*proposal \d{3}/gi, '')
    .replace(/ on agent\/[^\s,]+/g, '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s\d{3}\b/g, '')
    .split(/;\s/)[0]!
    .replace(/[,:\s]+$/, '')
    .trim()
  return x ? x[0]!.toUpperCase() + x.slice(1) : t
}

// Apple system colours, one per agent: identity, not status (status is the badge and ring).
const AGENT_COLOR: Record<string, string> = {
  'ux-tester': '#0A84FF', 'ui-reviewer': '#AF52DE', 'game-designer': '#FF2D55',
  builder: '#FF9F0A', pm: '#5E5CE6', 'social-video': '#30B0C7',
}
const lighten = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  const mix = (v: number) => Math.round(v + (255 - v) * 0.28)
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => mix(v).toString(16).padStart(2, '0')).join('')}`
}
const initials = (name: string) => {
  const w = name.split(/\s+/).filter(Boolean)
  return (w.length > 1 ? w.map(x => x[0]).join('') : name.slice(0, 2)).slice(0, 2).toUpperCase().replace(/[<>&]/g, '')
}
const dotSvg = (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4.5" fill="${c}"/></svg>`

const STATUS_LINE = /^status:\s*(\S+)\s*$/m

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type $T = any

async function readText($: $T, path: string): Promise<string | null> {
  try { return await $.fs.read(path) } catch { return null }
}

async function findRepoDir($: $T, cwd: string | undefined): Promise<string> {
  for (const dir of [cwd, FALLBACK_REPO_DIR].filter(Boolean) as string[]) {
    if (await readText($, `${dir}/agents/config.json`)) return dir
  }
  throw new Error('agents/config.json not found (open Claude Code in the top-bins repo)')
}

// The newest Claude Code binary the VS Code extension ships (the one on PATH may be too old for --bg).
async function claudeBin($: $T): Promise<string> {
  const home = (await $.process.run(['/usr/bin/printenv', 'HOME'])).stdout.trim()
  const ext = `${home}/.vscode/extensions`
  try {
    const vers = ((await $.fs.list(ext)) as { name: string }[])
      .map(e => ({ name: e.name, m: e.name.match(/^anthropic\.claude-code-(\d+)\.(\d+)\.(\d+)-/) }))
      .filter(x => x.m)
      .map(x => ({ name: x.name, v: x.m!.slice(1, 4).map(Number) }))
      .sort((x, y) => y.v[0]! - x.v[0]! || y.v[1]! - x.v[1]! || y.v[2]! - x.v[2]!)
    for (const { name } of vers) {
      const bin = `${ext}/${name}/resources/native-binary/claude`
      if (await $.fs.stat(bin).then(() => true, () => false)) return bin
    }
  } catch { /* fall through */ }
  return 'claude'
}

function parseFeed(text: string | null): ChatLine[] {
  if (!text) return []
  const lines: ChatLine[] = []
  for (const raw of text.split('\n')) {
    if (!raw.trim()) continue
    try {
      const l = JSON.parse(raw)
      const t = String(l.text ?? '')
      lines.push({ who: l.who === 'you' ? 'you' : 'agent', text: t.length > 400 ? `${t.slice(0, 400)}…` : t, at: Number(l.at) || 0 })
    } catch { /* skip a bad line */ }
  }
  return lines.slice(-8)
}

async function readProposals($: $T, repoDir: string, id: string): Promise<Approval[]> {
  let entries: { name: string; kind: string }[] = []
  try { entries = await $.fs.list(`${repoDir}/agents/${id}/proposals`) } catch { return [] }
  const out: Approval[] = []
  for (const e of entries.filter(e => e.kind === 'file' && e.name.endsWith('.md')).sort((a, b) => a.name.localeCompare(b.name))) {
    const text = await readText($, `${repoDir}/agents/${id}/proposals/${e.name}`)
    if (!text || text.match(STATUS_LINE)?.[1] !== 'proposed') continue
    const title = text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? e.name
    const field = (k: string) => text.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1]?.trim()
    const detail = [e.name.replace(/\.md$/, ''), field('severity'), field('type'), field('area')].filter(Boolean).join(' · ')
    // Everything after the title and its key: value lines, without an empty Updates section.
    const body = text
      .replace(/^#\s+.+\n/m, '')
      .replace(/^(status|severity|type|area|source):.*\n/gm, '')
      .replace(/\n## Updates\s*$/, '')
      .trim()
    out.push({ id: e.name, action: title, detail, body: body.length > 8000 ? `${body.slice(0, 8000)}\n\n…` : body })
  }
  return out
}

function parseTasks(text: string | null): TaskRow[] {
  if (!text) return []
  const rows: TaskRow[] = []
  for (const ln of text.split('\n')) {
    const m = ln.match(/^\|\s*(\d{3})\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*$/)
    if (!m) continue
    const title = m[2]!.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    rows.push({ num: m[1]!, title, status: m[3]!, done: /^done/i.test(m[3]!) })
  }
  return rows
}

const SEVERITY = ['P0', 'P1', 'P2', 'P3']

// Every approved proposal across the team, most severe first: the Builder's queue.
async function readApproved($: $T, repoDir: string, ids: string[]): Promise<QueueItem[]> {
  const found: { sev: number; name: string; item: QueueItem }[] = []
  for (const id of ids) {
    let entries: { name: string; kind: string }[] = []
    try { entries = await $.fs.list(`${repoDir}/agents/${id}/proposals`) } catch { continue }
    for (const e of entries.filter(e => e.kind === 'file' && e.name.endsWith('.md'))) {
      const text = await readText($, `${repoDir}/agents/${id}/proposals/${e.name}`)
      if (!text || text.match(STATUS_LINE)?.[1] !== 'approved') continue
      const sev = text.match(/^severity:\s*(\S+)/m)?.[1] ?? 'P3'
      const title = text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? e.name
      found.push({ sev: SEVERITY.indexOf(sev) < 0 ? 9 : SEVERITY.indexOf(sev), name: `${id}/${e.name}`, item: { title, detail: `${sev} · ${id}/${e.name.replace(/\.md$/, '')}` } })
    }
  }
  return found.sort((a, b) => a.sev - b.sev || a.name.localeCompare(b.name)).map(f => f.item)
}

async function readRuns($: $T, repoDir: string, id: string): Promise<string[]> {
  try {
    const entries: { name: string; kind: string }[] = await $.fs.list(`${repoDir}/agents/${id}/log/runs`)
    return entries.filter(e => e.kind === 'file' && /^\d{4}-\d{2}-\d{2}-\d{4}\.md$/.test(e.name)).map(e => e.name.replace(/\.md$/, '')).sort().reverse().slice(0, 5)
  } catch { return [] }
}

async function readReport($: $T, repoDir: string, id: string): Promise<{ name: string; text: string } | null> {
  for (const dir of ['log/updates', 'log/runs']) {
    try {
      const entries: { name: string; kind: string }[] = await $.fs.list(`${repoDir}/agents/${id}/${dir}`)
      const newest = entries.filter(e => e.kind === 'file' && e.name.endsWith('.md')).map(e => e.name).sort().pop()
      if (!newest) continue
      const text = (await readText($, `${repoDir}/agents/${id}/${dir}/${newest}`)) ?? ''
      if (text.trim()) return { name: `${dir}/${newest}`, text: text.length > 12000 ? `${text.slice(0, 12000)}\n\n…` : text }
    } catch { /* no such folder */ }
  }
  return null
}

async function sync($: $T, cwd?: string) {
  try {
    const repoDir = (await read($, info)).repoDir ?? (await findRepoDir($, cwd))
    const config = JSON.parse((await readText($, `${repoDir}/agents/config.json`)) ?? '{}') as Config

    const list: Agent[] = []
    for (const [id, a] of Object.entries(config.agents ?? {})) {
      if (a.enabled === false) continue
      let status: AgentStatus = 'waiting'
      let task = 'No status yet'
      let progress = 0
      let updatedAt = 0
      const raw = await readText($, `${repoDir}/agents/${id}/status.json`)
      if (raw) {
        try {
          const s = JSON.parse(raw)
          if (s.status in STATUS) status = s.status
          task = String(s.task ?? task)
          progress = Math.max(0, Math.min(1, Number(s.progress) || 0))
          updatedAt = Number(s.updatedAt) || 0
        } catch { task = 'status.json unreadable' }
      }
      const approvals = await readProposals($, repoDir, id)
      if (approvals.length > 0 && (status === 'done' || status === 'waiting')) status = 'needs-approval'
      const chat = parseFeed(await readText($, `${repoDir}/agents/${id}/log/feed.jsonl`))
      if (!updatedAt) updatedAt = chat[chat.length - 1]?.at ?? 0
      const tasks = parseTasks(await readText($, `${repoDir}/agents/${id}/tasks.md`))
      const upNext: QueueItem[] = id === 'builder'
        ? await readApproved($, repoDir, Object.keys(config.agents ?? {}))
        : tasks.filter(t => !t.done).map(t => ({ title: `${t.num} ${t.title}`, detail: t.status }))
      const runs = await readRuns($, repoDir, id)
      const report = await readReport($, repoDir, id)
      list.push({ id, name: a.name, role: a.role, status, task, progress, updatedAt, approvals, chat, tasks, upNext, runs, report, ...(a.reviewUrl ? { reviewUrl: a.reviewUrl } : {}) })
    }

    // Agents run in the background: tell Ben only when one needs him.
    const prev = await read($, agents)
    if (prev.length > 0) {
      for (const a of list) {
        const p = prev.find(x => x.id === a.id)
        const newApprovals = a.approvals.length > (p?.approvals.length ?? 0)
        const turnedBlocked = a.status === 'blocked' && p?.status !== 'blocked'
        if (newApprovals || turnedBlocked) {
          const text = turnedBlocked ? `Blocked: ${a.task}` : `${a.approvals.length} proposal(s) to approve`
          void $.ui.notify(text, { title: a.name })
          $.ui.toast(`${a.name}: ${text}`)
        }
      }
    }

    await update($, agents, () => list)
    await update($, info, () => ({ syncedAt: Date.now(), error: null, repoDir }))
  } catch (err) {
    await update($, info, i => ({ ...i, syncedAt: Date.now(), error: String(err instanceof Error ? err.message : err) }))
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'agent-deck', description: 'Open the TopBins agent hub' })
    // Open the hub beside the chat in every session in this repo; /agent-deck reopens it.
    void $.ui.open({ id: PANE, title: TITLE })
    void sync($, e.cwd)
    $.clock.every(POLL_MS, () => sync($))
    return next(e)
  })

  on('command.run', { command: 'agent-deck' }, async $ => {
    void sync($)
    await $.ui.open({ id: PANE, title: TITLE })
    return { text: 'Agent hub opened.' }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input, Link, Progress, Markdown } = $.ui.resolve(e)
    // Svg is in every table but the terminal's; `visual` below keeps it off there.
    const Svg = ($.ui.resolve(e) as $T).Svg
    const list = await read($, agents)
    const sel = await read($, selected)
    const openId = await read($, openApproval)
    const hub = await read($, info)
    const now = Date.now()
    const needs = list.reduce((n, a) => n + a.approvals.length, 0)
    const running = list.filter(a => a.status === 'running').length
    const blocked = list.filter(a => a.status === 'blocked').length

    const repoDir = hub.repoDir ?? FALLBACK_REPO_DIR
    const appendFeed = async (agentId: string, line: ChatLine) => {
      const path = `${repoDir}/agents/${agentId}/log/feed.jsonl`
      const prev = (await readText($, path)) ?? ''
      await $.fs.write(path, `${prev}${prev && !prev.endsWith('\n') ? '\n' : ''}${JSON.stringify(line)}\n`)
    }

    const setStatus = async (agentId: string, file: string, to: 'approved' | 'rejected') => {
      const path = `${repoDir}/agents/${agentId}/proposals/${file}`
      try {
        const text = await $.fs.read(path)
        if (text.match(STATUS_LINE)?.[1] !== 'proposed') { $.ui.toast(`${file} is no longer proposed`); void sync($); return }
        await $.fs.write(path, text.replace(STATUS_LINE, `status: ${to}`))
        const t = Date.now()
        const title = text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? file
        await appendFeed(agentId, { who: 'you', text: `${to === 'approved' ? 'Approved' : 'Rejected'}: ${title}`, at: t })
        $.ui.toast(`${title}: ${to}`)
        await sync($)
      } catch (err) {
        $.ui.toast(`Couldn't update ${file}: ${String(err instanceof Error ? err.message : err)}`)
      }
    }

    // A separate background Claude session (`claude --bg`): nothing lands in this chat.
    // Progress shows here via status.json and the feed; `claude agents` lists runs, `claude attach <id>` opens one.
    const basePrompt = (a: Agent) => `You are the ${a.name} agent, running in the background. Read agents/shared/rules.md and agents/${a.id}/agent.md, then run the first task in agents/${a.id}/tasks.md that isn't done, keeping agents/${a.id}/status.json and agents/${a.id}/log/feed.jsonl updated as you go. Ben is not watching this run. If you need his input, write the question in your feed, set status.json to needs-approval or blocked with the question as the task, and stop. Your final answer is a 2-line summary.`

    const resumeNote = (a: Agent) => ` RESUME: your previous run stopped part-way (the Mac may have slept or a prompt went unanswered). Do not start over. Before anything else, read agents/${a.id}/status.json (it said: "${a.task.replace(/"/g, "'")}"), the end of agents/${a.id}/log/feed.jsonl, your newest report in agents/${a.id}/log/, and for code work any existing branch and worktree under ../top-bins-worktrees/ (git status, git log). Carry on from the last finished step, reuse what is already there, and say in your feed what you picked up.`

    const launch = async (a: Agent, prompt: string, verb: string) => {
      try {
        const bin = await claudeBin($)
        const r = await $.process.run([bin, '--bg', '--permission-mode', 'auto', '--name', `${a.id}-run`, prompt], { cwd: repoDir, timeoutMs: 60_000 })
        const out = `${r.stdout}\n${r.stderr}`.trim()
        if (r.exitCode !== 0) { $.ui.toast(`Couldn't start ${a.name}: ${out.split('\n')[0]}`); return }
        await appendFeed(a.id, { who: 'agent', text: `${verb} in the background. ${out.split('\n').pop()}`, at: Date.now() })
        $.ui.toast(`${a.name} ${verb.toLowerCase()} in the background`)
        await sync($)
      } catch (err) {
        $.ui.toast(`Couldn't start ${a.name}: ${String(err instanceof Error ? err.message : err)}`)
      }
    }

    const runNow = async (a: Agent) => {
      if (a.status === 'running') { $.ui.toast(`${a.name} is already running`); return }
      await launch(a, basePrompt(a), 'Started')
    }

    // Resume: stop any of this agent's background sessions still open (stuck on a prompt, or
    // frozen when the laptop slept), then start a run told to pick up where the last one stopped.
    const resume = async (a: Agent) => {
      try {
        const bin = await claudeBin($)
        const r = await $.process.run([bin, 'agents', '--json'], { cwd: repoDir, timeoutMs: 30_000 })
        const sessions = JSON.parse(r.stdout || '[]') as { name?: string; status?: string; sessionId?: string; kind?: string }[]
        for (const x of sessions) {
          // `claude stop` takes the short id (first 8 characters), not the full session id.
          if (x.kind === 'background' && x.name === `${a.id}-run` && x.sessionId && (x.status === 'busy' || x.status === 'waiting')) {
            await $.process.run([bin, 'stop', x.sessionId.slice(0, 8)], { cwd: repoDir, timeoutMs: 30_000 })
          }
        }
      } catch { /* no list: start the resume run anyway */ }
      await launch(a, basePrompt(a) + resumeNote(a), 'Resumed')
    }

    // A note goes in the agent's feed; the agent reads "you" lines at the start of its next run.
    const send = async (agentId: string, text: string) => {
      if (!text.trim()) return
      try {
        await appendFeed(agentId, { who: 'you', text: text.trim(), at: Date.now() })
        await sync($)
      } catch (err) {
        $.ui.toast(`Couldn't save the note: ${String(err instanceof Error ? err.message : err)}`)
      }
    }

    const st = (a: Agent) => STATUS[a.status]
    const visual = e.surface !== 'terminal' // the terminal can't draw Svg; it gets the same layout in text
    // Running with no update for 20 minutes, or blocked: likely stuck (laptop slept, a prompt waiting).
    const stuck = (a: Agent) => a.status === 'blocked' || (a.status === 'running' && a.updatedAt > 0 && now - a.updatedAt > STALE_MS)
    const attention = (a: Agent) => a.approvals.length + (stuck(a) ? 1 : 0)

    // Avatar: the agent's own colour, a progress ring while it runs, a red count badge when it needs you.
    const avatar = (a: Agent, size: number) => {
      const c = AGENT_COLOR[a.id] ?? '#8E8E93'
      const n = attention(a)
      const running = a.status === 'running'
      const r = running ? 16.5 : 20
      const arc = 2 * Math.PI * 22
      const badge = n > 0
        ? `<circle cx="39" cy="9" r="8.5" fill="#FF3B30"/><text x="39" y="9.6" fill="#fff" font-size="${n > 9 ? 8.5 : 10.5}" font-weight="700" text-anchor="middle" dominant-baseline="middle" font-family="-apple-system,BlinkMacSystemFont,system-ui,sans-serif">${a.approvals.length === 0 ? '!' : n}</text>`
        : ''
      const ring = running
        ? `<circle cx="24" cy="24" r="22" fill="none" stroke="${c}" stroke-opacity=".22" stroke-width="3"/><circle cx="24" cy="24" r="22" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${Math.max(0.04, a.progress) * arc} ${arc}" transform="rotate(-90 24 24)"/>`
        : ''
      const dim = a.status === 'done' || a.status === 'waiting' ? ' opacity=".55"' : ''
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lighten(c)}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>${ring}<g${dim}><circle cx="24" cy="24" r="${r}" fill="url(#g)"/><text x="24" y="25" fill="#fff" font-size="${running ? 12.5 : 14}" font-weight="600" text-anchor="middle" dominant-baseline="middle" letter-spacing="-.3" font-family="-apple-system,BlinkMacSystemFont,system-ui,sans-serif">${initials(a.name)}</text></g>${badge}</svg>`
      return visual
        ? <Svg source={svg} alt={`${a.name}: ${st(a).label}`} width={size} height={size} />
        : <Text color={st(a).color}>{st(a).dot}</Text>
    }

    const statusWord = (a: Agent) => {
      if (attention(a) > 0) return <Text color="error" size="caption" weight="semibold">{a.status === 'blocked' ? 'Blocked' : a.approvals.length ? 'Needs you' : 'May be stuck'}</Text>
      if (a.status === 'running') return <Text color="success" size="caption" weight="semibold">{Math.round(a.progress * 100)}%</Text>
      return <Text dimColor size="caption">{a.status === 'done' ? 'Done' : 'Idle'}</Text>
    }

    // Inset grouped list: quiet header, one rounded group.
    const group = (title: string, body: $T, note?: string) => (
      <Box flexDirection="column" gap={0}>
        <Box flexDirection="row" justifyContent="space-between" paddingX={1}>
          <Text size="footnote" weight="semibold" dimColor>{title}</Text>
          {note ? <Text size="footnote" dimColor>{note}</Text> : null}
        </Box>
        <Box flexDirection="column" gap={0} borderStyle="round" borderDimColor paddingX={1} paddingY={visual ? 1 : 0}>
          {body}
        </Box>
      </Box>
    )

    const footer = (
      <Box flexDirection="row" justifyContent="space-between" alignItems="center" paddingX={1}>
        {hub.error
          ? <Text color="error" size="caption" wrap="truncate-end">Sync failed: {hub.error}</Text>
          : <Text dimColor size="caption">Updated {ago(hub.syncedAt, now)}</Text>}
        <Button key="refresh" plain dimColor onPress={() => sync($)}>Refresh</Button>
      </Box>
    )

    const approvalRows = (a: Agent) => a.approvals.map((ap, i) => {
      const k = `${a.id}/${ap.id}`
      const open = openId === k
      return (
        <Box flexDirection="column" gap={0} marginTop={i === 0 ? 0 : 1}>
          <Button key={`more-${a.id}-${ap.id}`} plain onPress={() => update($, openApproval, v => (v === k ? null : k))}>
            <Text weight="semibold" wrap={open ? 'wrap' : 'truncate-end'}>{ap.action}</Text>
          </Button>
          <Text dimColor size="caption" wrap={open ? 'wrap' : 'truncate-end'}>{ap.detail}{open ? '' : '  ·  Tap to read'}</Text>
          {open && ap.body && (
            <Box flexDirection="column" marginTop={1} paddingX={1} borderStyle="single" borderDimColor>
              <Markdown text={ap.body} />
            </Box>
          )}
          <Box flexDirection="row" gap={1} marginTop={1}>
            <Button key={`ok-${a.id}-${ap.id}`} variant="primary" onPress={() => setStatus(a.id, ap.id, 'approved')}>Approve</Button>
            <Button key={`no-${a.id}-${ap.id}`} onPress={() => setStatus(a.id, ap.id, 'rejected')}>Reject</Button>
          </Box>
        </Box>
      )
    })

    // Agents with a review page (config.json reviewUrl) are approved there, not with the hub's buttons.
    const reviewLink = (a: Agent) => (
      <Box flexDirection="column" gap={0}>
        <Text weight="semibold">{a.approvals.length} {a.approvals.length === 1 ? 'pitch' : 'pitches'} waiting for your decision</Text>
        <Text dimColor size="footnote">Approve or decline each one on the review page.</Text>
        <Box flexDirection="row" marginTop={1}>
          <Link href={a.reviewUrl!}>Ready for review ↗</Link>
        </Box>
      </Box>
    )

    // ---------- Detail: one agent, like an app's detail screen ----------
    const agent = list.find(a => a.id === sel)
    if (agent) {
      const s = st(agent)
      const pending = agent.tasks.filter(t => !t.done)
      const done = agent.tasks.filter(t => t.done)
      const reportKey = `${agent.id}/report`
      const reportOpen = openId === reportKey
      const preview = (agent.report?.text ?? '').replace(/^#.*\n/gm, '').replace(/\n{2,}/g, '\n').trim().split('\n').slice(0, 3).join(' ').slice(0, 260)
      return (
        <Box flexDirection="column" gap={2} padding={1}>
          <Button key="back" plain onPress={() => update($, selected, () => null)}>‹ Agents</Button>

          <Box flexDirection="row" gap={2} alignItems="center" paddingX={1}>
            {avatar(agent, 56)}
            <Box flexDirection="column" gap={0} flexShrink={1}>
              <Text size="title" weight="bold">{agent.name}</Text>
              <Text dimColor size="footnote">{agent.role}</Text>
              <Box flexDirection="row" gap={1} marginTop={0}>{statusWord(agent)}<Text dimColor size="caption">· {ago(agent.updatedAt, now)}</Text></Box>
            </Box>
          </Box>

          {group('Now', (
            <Box flexDirection="column" gap={1}>
              <Text>{agent.task}</Text>
              {(agent.status === 'running' || agent.progress > 0) && <Progress label={shortTask(agent.task) || agent.name} value={agent.progress} color={AGENT_COLOR[agent.id] ?? s.color} />}
              {stuck(agent) && <Text color="warning" size="footnote">No update for {ago(agent.updatedAt, now).replace(' ago', '')}. It may be stuck: Resume picks up where it stopped.</Text>}
              <Box flexDirection="row" gap={1}>
                {agent.status !== 'running' && <Button key={`run-${agent.id}`} variant={stuck(agent) ? undefined : 'primary'} onPress={() => runNow(agent)}>Run now</Button>}
                <Button key={`resume-${agent.id}`} variant={stuck(agent) ? 'primary' : undefined} onPress={() => resume(agent)}>Resume</Button>
              </Box>
            </Box>
          ))}

          {agent.approvals.length > 0
            ? group('Needs you', agent.reviewUrl ? reviewLink(agent) : approvalRows(agent), String(agent.approvals.length))
            : agent.status === 'blocked'
              ? group('Needs you', <Text>{agent.task}</Text>)
              : <Text dimColor size="footnote">  ✓  Nothing needs you</Text>}

          {agent.report && group('Latest update', (
            <Box flexDirection="column" gap={1}>
              {reportOpen ? <Markdown text={agent.report.text} /> : <Text size="footnote">{preview}{preview.length >= 260 ? '…' : ''}</Text>}
              <Box flexDirection="row" justifyContent="space-between">
                <Text dimColor size="caption">{agent.report.name}</Text>
                <Button key={`report-${agent.id}`} plain onPress={() => update($, openApproval, v => (v === reportKey ? null : reportKey))}>{reportOpen ? 'Show less' : 'Read full update'}</Button>
              </Box>
            </Box>
          ))}

          {agent.upNext.length > 0 && group(agent.id === 'builder' ? 'Up next · most severe first' : 'Up next', (
            <Box flexDirection="column" gap={0}>
              {agent.upNext.slice(0, 6).map((q, i) => (
                <Box key={`next-${agent.id}-${i}`} flexDirection="column" gap={0} marginTop={i === 0 ? 0 : 1}>
                  <Text wrap="truncate-end">{q.title}</Text>
                  <Text dimColor size="caption" wrap="truncate-end">{q.detail}</Text>
                </Box>
              ))}
              {agent.upNext.length > 6 && <Text dimColor size="caption">and {agent.upNext.length - 6} more</Text>}
            </Box>
          ), String(agent.upNext.length))}

          {agent.tasks.length > 0 && group('Tasks', (
            <Box flexDirection="column" gap={0}>
              {pending.map(t => <Text wrap="truncate-end"><Text color="suggestion">○</Text>  {t.title} <Text dimColor>· {t.status}</Text></Text>)}
              {done.map(t => <Text dimColor wrap="truncate-end"><Text color="success">✓</Text>  {t.title} · {t.status}</Text>)}
            </Box>
          ), `${done.length} of ${agent.tasks.length} done`)}

          {group('Activity', (
            <Box flexDirection="column" gap={1}>
              {agent.chat.length === 0 && <Text dimColor size="footnote">No activity yet.</Text>}
              {agent.chat.slice().reverse().slice(0, 5).map(c => (
                <Box flexDirection="column" gap={0}>
                  <Text size="caption" weight="semibold" color={c.who === 'you' ? 'suggestion' : undefined} dimColor={c.who !== 'you'}>
                    {c.who === 'you' ? 'You' : agent.name}  <Text dimColor weight="regular">{ago(c.at, now)}</Text>
                  </Text>
                  <Text size="footnote">{c.text}</Text>
                </Box>
              ))}
            </Box>
          ), agent.runs.length ? `${agent.runs.length} recent runs` : undefined)}

          <Input key={`msg-${agent.id}`} placeholder={`Message ${agent.name} for its next run…`} submitLabel="Send" onSubmit={(v: string) => send(agent.id, v)} />
          {footer}
        </Box>
      )
    }

    // ---------- Home: the headline, what needs you, then the team ----------
    const open = (a: Agent, k?: string) => { void update($, selected, () => a.id); if (k) void update($, openApproval, () => k) }
    const asks = list.flatMap(a => [
      ...(a.reviewUrl
        ? (a.approvals.length ? [{ a, key: `inbox-${a.id}-review`, title: `${a.approvals.length} ${a.approvals.length === 1 ? 'pitch' : 'pitches'} to review`, k: undefined as string | undefined }] : [])
        : a.approvals.map(ap => ({ a, key: `inbox-${a.id}-${ap.id}`, title: ap.action, k: `${a.id}/${ap.id}` as string | undefined }))),
      ...(stuck(a) ? [{ a, key: `inbox-${a.id}-stuck`, title: a.status === 'blocked' ? `Blocked: ${shortTask(a.task)}` : `May be stuck: no update for ${ago(a.updatedAt, now).replace(' ago', '')}`, k: undefined as string | undefined }] : []),
    ])
    const total = asks.length
    const headline = total === 0 ? 'All caught up' : `${total} ${total === 1 ? 'thing needs' : 'things need'} you`
    const sub = [running ? `${running} working` : null, `${list.length - running} idle`].filter(Boolean).join('  ·  ')
    const order = (a: Agent) => (attention(a) > 0 ? 0 : a.status === 'running' ? 1 : 2)
    const team = list.slice().sort((x, y) => order(x) - order(y))

    const teamRow = (a: Agent, i: number) => (
      <Box key={`card-${a.id}`} flexDirection="row" gap={1} alignItems="center" marginTop={i === 0 || !visual ? 0 : 1} hover={{ backgroundColor: 'subtle' }}>
        {avatar(a, 36)}
        <Box flexDirection="column" gap={0} flexGrow={1} flexShrink={1}>
          <Box flexDirection="row" justifyContent="space-between" alignItems="center" gap={1}>
            <Button key={`open-${a.id}`} plain onPress={() => update($, selected, () => a.id)}>
              <Text weight="semibold">{a.name}</Text>
            </Button>
            <Box flexDirection="row" gap={1} alignItems="center">{statusWord(a)}<Text dimColor>›</Text></Box>
          </Box>
          <Text dimColor size="footnote" wrap="truncate-end">{shortTask(a.task)}</Text>
        </Box>
      </Box>
    )

    return (
      <Box flexDirection="column" gap={2} padding={1}>
        <Box flexDirection="column" gap={0} paddingX={1}>
          <Text size="title" weight="bold" color={total > 0 ? 'error' : undefined}>{headline}</Text>
          <Text dimColor size="footnote">{sub}</Text>
        </Box>
        {list.length === 0 && <Text dimColor size="footnote">{hub.error ? 'Could not load agents.' : 'Loading agents…'}</Text>}

        {total > 0 && group('Needs you', asks.slice(0, 6).map((q, i) => (
          <Box key={`ask-${q.key}`} flexDirection="row" gap={1} alignItems="center" marginTop={i === 0 || !visual ? 0 : 1} hover={{ backgroundColor: 'subtle' }}>
            {visual ? <Svg source={dotSvg(AGENT_COLOR[q.a.id] ?? '#8E8E93')} alt="" width={10} height={10} /> : <Text color="error">●</Text>}
            <Box flexDirection="column" gap={0} flexGrow={1} flexShrink={1}>
              {q.a.reviewUrl && !q.k
                ? <Link href={q.a.reviewUrl}>{q.title} ↗</Link>
                : <Button key={q.key} plain onPress={() => open(q.a, q.k)}><Text wrap="truncate-end">{q.title}</Text></Button>}
              <Text dimColor size="caption">{q.a.name}</Text>
            </Box>
          </Box>
        )), asks.length > 6 ? `${asks.length - 6} more` : undefined)}

        {group('Team', team.map(teamRow))}
        {footer}
      </Box>
    )
  })
}
