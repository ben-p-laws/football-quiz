export type AgentStatus = 'running' | 'needs-approval' | 'waiting' | 'blocked' | 'done'

export type ChatLine = { who: 'you' | 'agent' | 'tool'; text: string; at: number }

// For the TopBins team, an approval is a proposal file whose status line is "proposed":
// id = file name in agents/<agent>/proposals/, action = its title, detail = number · severity · type · area.
// body = the proposal's text below its header lines, shown when Ben opens the item.
export type Approval = { id: string; action: string; detail: string; body: string }

// A row of the agent's tasks.md table: done, ready, or anything else Ben wrote there.
export type TaskRow = { num: string; title: string; status: string; done: boolean }

// What the agent will do on its next runs: pending tasks, or for the Builder the approved proposals by severity.
export type QueueItem = { title: string; detail: string }

export type Agent = {
  id: string
  name: string
  role: string
  status: AgentStatus
  task: string
  progress: number
  updatedAt: number
  approvals: Approval[]
  // Set in config.json: proposals are reviewed on this page, not with the hub's buttons.
  reviewUrl?: string
  tasks: TaskRow[]
  upNext: QueueItem[]
  runs: string[]
  // Newest log/updates/*.md, else newest log/runs/*.md: what the agent last reported.
  report: { name: string; text: string } | null
  chat: ChatLine[]
}

export type HubInfo = { syncedAt: number; error: string | null; repoDir: string | null }

declare module 'claude-code' {
  interface PluginState {
    'agent-deck': {
      agents: Shaped<Agent[]>
      selected: string | null
      // Which Needs-you item is open in full: `<agent id>/<file>`.
      openApproval: string | null
      info: Shaped<HubInfo>
    }
  }
}
