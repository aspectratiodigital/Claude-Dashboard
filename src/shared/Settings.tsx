import { useEffect, useState } from 'react'
import { useData } from '../data/store'
import { FONTS, useApp, type Quality, type Theme } from '../store'
import { detectTier, resolveTier, TIERS } from './quality'
import { Icon } from './icons'
import { syncNow, useHistory } from './claude'
import { relTime } from '../data/derive'
import type { Connections } from '../data/studio-api'

// Settings: connect GitHub, per-project URLs and ports, theme, font, rendering quality.
// Secrets go to the local API, which keeps them in .jarvis/settings.json on
// this computer (that folder is gitignored).

interface Remote {
  owner: string
  github: 'token' | 'gh' | 'none'
  login: string | null
  hasToken: boolean
  psi: boolean
  projects: Record<string, { name?: string; url?: string; previewUrl?: string; localPort?: number; folder?: string; hidden?: boolean }>
  syncDir: string
  syncing: boolean
  oneDrive: string | null
}

const PERMS = ['contents', 'metadata', 'pull_requests', 'issues', 'actions', 'deployments', 'statuses'].map((p) => `${p}=read`).join('&')
/** what Claude in the app needs to push, open pull requests and re-run builds, like Claude on the web */
const WRITE_PERMS = [...['contents', 'pull_requests', 'issues', 'actions', 'workflows'].map((p) => `${p}=write`), ...['metadata', 'deployments', 'statuses'].map((p) => `${p}=read`)].join('&')

interface ExportInfo {
  id: string
  name: string
  url?: string
  exportedAt: string
  threads: number
  open: number
  repos: string[]
  sites: string[]
}

/** Threads from your Claude projects: what's been exported, and importing an export by hand. */
function ProjectThreads({ flash }: { flash: (m: string) => void }) {
  const [list, setList] = useState<ExportInfo[] | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () =>
    fetch('./api/history/exports')
      .then((r) => r.json())
      .then((r: { exports: ExportInfo[] }) => setList(r.exports))
      .catch(() => setList([]))
  useEffect(() => void load(), [])
  // the site chats fetch their earlier threads again next time
  const changed = () => useHistory.setState({ lists: {} })
  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const r = await fetch('./api/history/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: file })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) flash(j.error ?? 'Could not import that file')
      else flash(`Imported ${j.threads} thread${j.threads === 1 ? '' : 's'} from ${j.name}`)
    } finally {
      setBusy(false)
      changed()
      load()
    }
  }
  const remove = async (x: ExportInfo) => {
    if (!window.confirm(`Remove the ${x.name} threads from the app? They stay in Claude.`)) return
    await fetch('./api/history/remove', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: x.id }) }).catch(() => {})
    changed()
    load()
  }
  return (
    <section>
      <h3>
        <Icon.claude size={16} /> Threads from your Claude projects
      </h3>
      <p className="settings-note">
        claude.ai doesn't let apps read project threads, so Claude exports them for you. In a site's Claude project, say <b>export threads to Blueprint</b>. Every thread, open or resolved, then shows in that site's Claude chat under Earlier. Say it again whenever you want them brought up to date. Claude Code sessions you ran on this computer show there on their own.
      </p>
      {list?.length ? (
        <ul className="settings-exports">
          {list.map((x) => (
            <li key={x.id}>
              <div>
                <b>{x.url ? <a href={x.url} target="_blank" rel="noreferrer">{x.name}</a> : x.name}</b>
                <small>
                  {x.threads} thread{x.threads === 1 ? '' : 's'}, {x.open} open · exported {relTime(x.exportedAt)} · {x.sites.length ? `shows under ${x.sites.join(', ')}` : 'matches no site, so it shows under All projects'}
                </small>
              </div>
              <button className="settings-btn ghost" onClick={() => remove(x)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        list && <p className="settings-status">No project exports yet.</p>
      )}
      <div className="settings-row">
        <label className="settings-btn ghost" aria-disabled={busy}>
          {busy ? 'Importing…' : 'Import an export file'}
          <input type="file" accept=".json,application/json" hidden onChange={(e) => pick(e.target.files?.[0]).then(() => (e.target.value = ''))} />
        </label>
      </div>
    </section>
  )
}

const THEMES: [Theme, string, string][] = [
  ['blueprint', 'Blueprint', 'Drafting blue with yellow marks'],
  ['light', 'Light', 'Off-white with near-black lines'],
  ['dark', 'Dark', 'Off-black with soft white lines'],
]

export function tokenLink(owner: string, write = false) {
  const what = write ? 'Read and write access for the Aspect Ratio Digital dashboard and its Claude' : 'Read-only access for the Aspect Ratio Digital dashboard'
  const q = `name=${write ? 'Blueprint+and+Claude' : 'Jarvis+Dashboard'}&description=${encodeURIComponent(what)}&target_name=${encodeURIComponent(owner)}&expires_in=366&${write ? WRITE_PERMS : PERMS}`
  return `https://github.com/settings/personal-access-tokens/new?${q}`
}

export function Settings() {
  const open = useApp((s) => s.settingsOpen)
  const setOpen = useApp((s) => s.setSettings)
  const theme = useApp((s) => s.theme)
  const setTheme = useApp((s) => s.setTheme)
  const font = useApp((s) => s.font)
  const setFont = useApp((s) => s.setFont)
  const cars = useApp((s) => s.cars)
  const setCars = useApp((s) => s.setCars)
  const quality = useApp((s) => s.quality)
  const setQuality = useApp((s) => s.setQuality)
  const showFps = useApp((s) => s.showFps)
  const toggleFps = useApp((s) => s.toggleFps)
  const { api, mode, projects, setup, rate, errors } = useData()
  const save = useData((s) => s.saveSettings)
  const refresh = useData((s) => s.refresh)
  const [remote, setRemote] = useState<Remote | null>(null)
  const [token, setToken] = useState('')
  const [owner, setOwner] = useState('')
  const [psi, setPsi] = useState('')
  const [rows, setRows] = useState<Remote['projects']>({})
  const [sync, setSync] = useState('')
  const [saved, setSaved] = useState('')

  useEffect(() => {
    if (!open || !api) return
    fetch('./api/settings')
      .then((r) => r.json())
      .then((r: Remote) => {
        setRemote(r)
        setOwner(r.owner)
        setRows(r.projects ?? {})
        setSync(r.syncDir ?? '')
      })
      .catch(() => {})
  }, [open, api, setup?.github])

  const loadRemote = () =>
    fetch('./api/settings')
      .then((r) => r.json())
      .then((r: Remote) => setRemote(r))
      .catch(() => {})

  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, setOpen])

  if (!open) return null
  const gpu = detectTier()
  const tier = resolveTier(quality)
  const repoName = (repo: string) => repo.split('/')[1]
  const flash = (m: string) => {
    setSaved(m)
    window.setTimeout(() => setSaved(''), 2500)
  }

  const saveGithub = async () => {
    const ok = await save({ githubToken: token, owner })
    setToken('')
    flash(ok ? 'Saved. Loading your projects…' : 'Could not reach the local API')
  }
  const saveProjects = async () => {
    const ok = await save({ projects: rows })
    flash(ok ? 'Project settings saved' : 'Could not reach the local API')
  }
  const saveSync = async (dir: string) => {
    setSync(dir)
    const ok = await save({ syncDir: dir })
    await loadRemote()
    syncNow()
    flash(!ok ? 'Could not reach the local API' : dir ? 'Sync folder saved' : 'Sync turned off')
  }
  const row = (name: string) => rows[name] ?? {}
  const setRow = (name: string, patch: Remote['projects'][string]) => setRows((r) => ({ ...r, [name]: { ...r[name], ...patch } }))

  return (
    <div className="modal-scrim" onMouseDown={() => setOpen(false)}>
      <div className="modal settings" role="dialog" aria-label="Settings" onMouseDown={(e) => e.stopPropagation()}>
        <header>
          <h2>Settings</h2>
          {saved && <span className="settings-saved">{saved}</span>}
          <button className="modal-x" onClick={() => setOpen(false)} aria-label="Close">
            <Icon.close size={16} />
          </button>
        </header>

        <div className="settings-body">
          <section>
            <h3>
              <Icon.github size={16} /> Your projects
            </h3>
            {!api ? (
              <p className="settings-note">
                The local API isn't running, so you're seeing demo data. Start the dashboard with <code>npm run dev</code> (or <code>npm start</code>) and open it at <code>http://localhost:5173</code>.
              </p>
            ) : (
              <>
                <p className="settings-status" data-ok={setup?.github !== 'none'}>
                  {setup?.github === 'none'
                    ? 'Not connected: showing demo projects.'
                    : `Connected as ${setup?.login ?? 'you'}${setup?.github === 'gh' ? ' through the GitHub CLI' : ''}. ${projects.length} project${projects.length === 1 ? '' : 's'} from ${setup?.owner}.`}
                  {rate && mode === 'live' ? ` API budget ${rate.remaining.toLocaleString()} of ${rate.limit.toLocaleString()}.` : ''}
                </p>
                {errors.map((e) => (
                  <p key={e} className="settings-error">
                    {e}
                  </p>
                ))}
                <p className="settings-note">
                  claude.ai doesn't offer an API for Projects yet, so the dashboard reads the GitHub repos your projects work in. It picks out Claude's branches and pull requests, links each thread back to its Claude project, and adds any Claude Code sessions on this computer.
                </p>
                <ol className="settings-steps">
                  <li>
                    <a href={tokenLink(owner || setup?.owner || 'aspectratiodigital')} target="_blank" rel="noreferrer">
                      Create a read-only GitHub token <Icon.external size={12} />
                    </a>{' '}
                    (the permissions are filled in for you). For Claude in the app to push, open pull requests and re-run builds the way Claude on the web does,{' '}
                    <a href={tokenLink(owner || setup?.owner || 'aspectratiodigital', true)} target="_blank" rel="noreferrer">
                      create a read-and-write token <Icon.external size={12} />
                    </a>{' '}
                    instead.
                  </li>
                  <li>
                    Under <b>Repository access</b>, choose <b>All repositories</b>, then generate it.
                  </li>
                  <li>Paste it here. It stays on this computer.</li>
                </ol>
                <div className="settings-row">
                  <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder={remote?.hasToken ? 'Token saved. Paste a new one to replace it' : 'github_pat_…'} aria-label="GitHub token" />
                  <input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="GitHub owner" aria-label="GitHub owner" className="settings-owner" />
                  <button className="settings-btn" onClick={saveGithub} disabled={!token && owner === remote?.owner}>
                    Connect
                  </button>
                </div>
                <p className="settings-note">Signed in to the GitHub CLI? Run <code>gh auth login</code> once and the dashboard uses it, no token needed.</p>
              </>
            )}
          </section>

          {api && mode === 'live' && projects.length > 0 && (
            <section>
              <h3>
                <Icon.layers size={16} /> Project links
              </h3>
              <p className="settings-note">Found automatically from each repo's website field, its deploys and its framework. Override anything here.</p>
              <div className="settings-table">
                <div className="settings-th">
                  <span>Project</span>
                  <span>Live URL</span>
                  <span>Preview URL</span>
                  <span>Local port</span>
                  <span>Folder</span>
                  <span>Show</span>
                </div>
                {projects.map((p) => {
                  const name = repoName(p.repo)
                  const r = row(name)
                  return (
                    <div key={p.id} className="settings-tr">
                      <span title={p.repo}>
                        <i style={{ background: p.accent }} />
                        {p.name}
                      </span>
                      <input value={r.url ?? ''} placeholder={p.url ?? 'https://'} onChange={(e) => setRow(name, { url: e.target.value })} aria-label={`${p.name} live URL`} />
                      <input value={r.previewUrl ?? ''} placeholder={p.previewUrl ?? 'https://'} onChange={(e) => setRow(name, { previewUrl: e.target.value })} aria-label={`${p.name} preview URL`} />
                      <input
                        value={r.localPort ?? ''}
                        placeholder={p.localPort ? String(p.localPort) : '–'}
                        inputMode="numeric"
                        onChange={(e) => setRow(name, { localPort: e.target.value ? Number(e.target.value.replace(/\D/g, '')) : undefined })}
                        aria-label={`${p.name} local port`}
                      />
                      <input value={r.folder ?? ''} placeholder={'D:\\...'} onChange={(e) => setRow(name, { folder: e.target.value || undefined })} aria-label={`${p.name} folder on this computer`} title="Where this project lives on this computer, for the Claude bar" />
                      <input type="checkbox" checked={!r.hidden} onChange={(e) => setRow(name, { hidden: !e.target.checked })} aria-label={`Show ${p.name}`} />
                    </div>
                  )
                })}
              </div>
              <div className="settings-actions">
                <button className="settings-btn" onClick={saveProjects}>
                  Save project links
                </button>
                <button className="settings-btn ghost" onClick={refresh}>
                  <Icon.refresh size={14} /> Refresh now
                </button>
              </div>
            </section>
          )}

          {api && remote && (
            <section>
              <h3>
                <Icon.refresh size={16} /> Sync between computers
              </h3>
              <p className="settings-note">
                Point both computers at the same folder in OneDrive and they share your Claude threads, theme, model and site links. Your GitHub token and project folders stay on each computer. It uses well under a megabyte.
              </p>
              <p className="settings-status" data-ok={remote.syncing}>
                {remote.syncing ? `Syncing through ${remote.syncDir}` : remote.syncDir ? `Can't reach ${remote.syncDir}. Is OneDrive signed in?` : 'Off: chats and settings stay on this computer.'}
              </p>
              <div className="settings-row">
                <input value={sync} onChange={(e) => setSync(e.target.value)} placeholder={remote.oneDrive ?? 'C:\\Users\\you\\OneDrive\\ARD Blueprint'} aria-label="Sync folder" />
                {remote.oneDrive && sync !== remote.oneDrive && (
                  <button className="settings-btn ghost" onClick={() => saveSync(remote.oneDrive!)}>
                    Use OneDrive
                  </button>
                )}
                <button className="settings-btn" onClick={() => saveSync(sync.trim())} disabled={sync.trim() === remote.syncDir}>
                  Save
                </button>
                {remote.syncDir && (
                  <button className="settings-btn ghost" onClick={() => saveSync('')}>
                    Turn off
                  </button>
                )}
              </div>
            </section>
          )}

          {api && <ProjectThreads flash={flash} />}

          <section>
            <h3>
              <Icon.layers size={16} /> Appearance
            </h3>
            <div className="settings-quality settings-theme" role="radiogroup" aria-label="Theme">
              {THEMES.map(([t, label, note]) => (
                <button key={t} role="radio" aria-checked={theme === t} onClick={() => setTheme(t)} data-swatch={t}>
                  <i aria-hidden />
                  <b>{label}</b>
                  <small>{note}</small>
                </button>
              ))}
            </div>
            <div className="settings-quality settings-font" role="radiogroup" aria-label="Font">
              {FONTS.map((f) => (
                <button key={f.id} role="radio" aria-checked={font === f.id} onClick={() => setFont(f.id)}>
                  <b style={{ fontFamily: f.display }}>{f.label}</b>
                  <small style={{ fontFamily: f.text }}>{f.note}</small>
                </button>
              ))}
            </div>
            <label className="settings-check">
              <input type="checkbox" checked={cars} onChange={(e) => setCars(e.target.checked)} /> Moving cars on the roads
            </label>
          </section>

          <section>
            <h3>
              <Icon.speed size={16} /> Performance
            </h3>
            <div className="settings-quality" role="radiogroup" aria-label="Rendering quality">
              {(['auto', 'high', 'balanced', 'battery'] as Quality[]).map((q) => (
                <button key={q} role="radio" aria-checked={quality === q} onClick={() => setQuality(q)}>
                  <b>{q === 'auto' ? `Auto (${TIERS[gpu.tier].label})` : TIERS[q].label}</b>
                  <small>
                    {q === 'auto'
                      ? gpu.gpu
                        ? gpu.gpu.replace(/^ANGLE \(|\)$/g, '').slice(0, 48)
                        : 'Picks from your graphics chip'
                      : q === 'high'
                        ? 'Full resolution and effects'
                        : q === 'balanced'
                          ? 'Best for laptops'
                          : 'Lowest power use'}
                  </small>
                </button>
              ))}
            </div>
            <label className="settings-check">
              <input type="checkbox" checked={showFps} onChange={toggleFps} /> Show frame rate (F)
            </label>
            <p className="settings-note">
              Running at {TIERS[tier].label.toLowerCase()}. Scenes pause behind fullscreen previews and drop to 30fps after 20 seconds without input on laptop settings.
            </p>
          </section>

          {api && (
            <section>
              <h3>
                <Icon.pulse size={16} /> Site checks
              </h3>
              <p className="settings-note">
                Every few minutes the dashboard loads each live site once to time it and read its SEO tags. That's free and needs nothing. For full Lighthouse scores, paste a free PageSpeed Insights key (optional).
              </p>
              <div className="settings-row">
                <input type="password" value={psi} onChange={(e) => setPsi(e.target.value)} placeholder={remote?.psi ? 'Key saved' : 'Optional PageSpeed API key'} aria-label="PageSpeed key" />
                <button
                  className="settings-btn"
                  disabled={!psi}
                  onClick={async () => {
                    const ok = await save({ psiKey: psi })
                    setPsi('')
                    flash(ok ? 'Key saved' : 'Could not reach the local API')
                  }}
                >
                  Save
                </button>
              </div>
            </section>
          )}

          {api && <StudioConnections flash={flash} />}
        </div>
      </div>
    </div>
  )
}

/**
 * Studio's connections: stock photo keys, and the Google service account behind
 * Search Console and Analytics. Kept on this computer; the browser only learns
 * whether each is set. Each site's own Google ids and Krystal cPanel are set in
 * Studio itself (Checks → Traffic, and Publish → Deploy status).
 */
function StudioConnections({ flash }: { flash: (m: string) => void }) {
  const [conn, setConn] = useState<Connections | null>(null)
  const [unsplash, setUnsplash] = useState('')
  const [pexels, setPexels] = useState('')
  const [google, setGoogle] = useState('')
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    fetch('./api/studio/connections')
      .then((r) => r.json())
      .then(setConn)
      .catch(() => {})
  }, [])
  const save = async (patch: Record<string, unknown>, ok: string) => {
    setError(null)
    try {
      const r = await fetch('./api/studio/connections', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error ?? 'Could not save')
      setConn((c) => ({ ...c, ...d }))
      flash(ok)
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    }
  }
  if (!conn) return null
  return (
    <section>
      <h3>
        <Icon.studio size={16} /> Studio
      </h3>
      <p className="settings-note">Stock photos come from Openverse with no key. Free keys add Unsplash and Pexels to the photo search.</p>
      <div className="settings-row">
        <input type="password" value={unsplash} onChange={(e) => setUnsplash(e.target.value)} placeholder={conn.unsplash ? 'Unsplash key saved' : 'Unsplash access key (optional)'} aria-label="Unsplash access key" autoComplete="off" />
        <button className="settings-btn" disabled={!unsplash.trim()} onClick={async () => (await save({ unsplashKey: unsplash }, 'Unsplash key saved')) && setUnsplash('')}>
          Save
        </button>
        {conn.unsplash && (
          <button className="settings-btn ghost" onClick={() => save({ unsplashKey: '' }, 'Unsplash key removed')}>
            Remove
          </button>
        )}
      </div>
      <div className="settings-row">
        <input type="password" value={pexels} onChange={(e) => setPexels(e.target.value)} placeholder={conn.pexels ? 'Pexels key saved' : 'Pexels API key (optional)'} aria-label="Pexels API key" autoComplete="off" />
        <button className="settings-btn" disabled={!pexels.trim()} onClick={async () => (await save({ pexelsKey: pexels }, 'Pexels key saved')) && setPexels('')}>
          Save
        </button>
        {conn.pexels && (
          <button className="settings-btn ghost" onClick={() => save({ pexelsKey: '' }, 'Pexels key removed')}>
            Remove
          </button>
        )}
      </div>
      <p className="settings-note">
        Search Console and Analytics in Studio’s Checks tab use a Google Cloud service account. Make one with a JSON key, turn on the Search Console API, Analytics Data API and Analytics Admin API, then add its email as a user in each site’s Search Console and Analytics.
      </p>
      {conn.google ? (
        <div className="settings-row">
          <p className="settings-status" data-ok>
            Connected as {conn.google}
          </p>
          <button className="settings-btn ghost" onClick={() => save({ google: null }, 'Google disconnected')}>
            Disconnect
          </button>
        </div>
      ) : (
        <div className="settings-row settings-row-top">
          <textarea value={google} onChange={(e) => setGoogle(e.target.value)} rows={3} placeholder="Paste the service account key file ({ … })" aria-label="Google service account key" spellCheck={false} />
          <button className="settings-btn" disabled={!google.trim()} onClick={async () => (await save({ google }, 'Google connected')) && setGoogle('')}>
            Connect
          </button>
        </div>
      )}
      {error && <p className="settings-error">{error}</p>}
      <p className="settings-note">Each site’s Krystal cPanel connects in Studio under Publish → Deploy status.</p>
    </section>
  )
}
