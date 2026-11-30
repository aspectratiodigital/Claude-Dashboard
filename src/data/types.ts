// Shared data contract between the local API (server/) and every concept.
// The server builds these from GitHub, your local Claude Code sessions and
// the site auditor; the demo generator (demo.ts) produces the same shape.

export type Status = 'live' | 'building' | 'deploying' | 'attention' | 'broken' | 'quiet'

export interface Commit {
  sha: string
  message: string
  author: string
  date: string
  url: string
  /** made by Claude (co-author trailer, session link or claude/ branch) */
  claude: boolean
  sessionUrl?: string
}

export interface Pull {
  number: number
  title: string
  branch: string
  author: string
  draft: boolean
  state: 'open' | 'merged' | 'closed'
  updated: string
  url: string
  claude: boolean
  threadUrl?: string
  sessionUrl?: string
  checks: 'pass' | 'fail' | 'running' | 'none'
  reviewRequested: boolean
  headSha?: string
  /** when the PR's latest commit was made (its last push) */
  pushed?: string
}

export interface Issue {
  number: number
  title: string
  labels: string[]
  author: string
  created: string
  url: string
  bug: boolean
}

export type RunState = 'queued' | 'running' | 'success' | 'failure' | 'cancelled' | 'skipped'

export interface Run {
  id: number
  name: string
  branch: string
  event: string
  status: RunState
  started: string
  durationS: number | null
  url: string
  sha: string
}

export type DeployState = 'queued' | 'pending' | 'in_progress' | 'success' | 'failure' | 'error' | 'inactive'

export interface Deployment {
  id: number
  environment: string
  state: DeployState
  url: string | null
  logUrl: string | null
  created: string
  ref: string
  production: boolean
}

export interface Thread {
  id: string
  title: string
  /** where the thread lives: a claude.ai session, a local Claude Code session, or just a PR */
  source: 'claude-web' | 'claude-local' | 'pr'
  status: 'working' | 'open' | 'merged' | 'closed' | 'idle'
  updated: string
  /** when its latest commit was pushed; threads are sorted on this, newest first */
  pushed?: string
  branch?: string
  /** opens the thread in Claude */
  url?: string
  prUrl?: string
  prNumber?: number
  commits: number
  summary?: string
  /** for local sessions: `claude --resume <id>` */
  resume?: string
}

/** What one thread's push changed, fetched on demand when you open it. */
export interface Change {
  /** a short plain-English description of what the push does to the site */
  summary: string
  /** who wrote the summary: Claude Code on this computer, or taken from the PR / commits */
  by: 'claude' | 'pr'
  /** the PR description, with Claude's attribution lines taken out */
  body: string | null
  commits: { sha: string; message: string; date: string; url: string }[]
  files: { path: string; status: 'added' | 'modified' | 'removed' | 'renamed'; additions: number; deletions: number }[]
  additions: number
  deletions: number
  url: string | null
}

export type Category = 'performance' | 'accessibility' | 'bestPractices' | 'seo'

export interface Check {
  id: string
  category: Category
  label: string
  pass: boolean
  detail?: string
}

/** Optional Lighthouse scores from Google PageSpeed Insights (free API key). */
export interface Psi {
  strategy: 'mobile' | 'desktop'
  scores: Record<Category, number>
  lcp: number
  cls: number
  tbt: number
  fcp: number
  at: string
}

export interface Page {
  path: string
  /** where we learned about it */
  source: 'sitemap' | 'repo' | 'nav'
  file?: string
  title?: string
  description?: string
  /** tag checks, filled in when the page is inspected */
  checks?: Check[]
  code?: number
  ms?: number
  bytes?: number
  checked?: string
}

/** A free, lightweight health check: one request to the live site every few minutes. */
export interface Health {
  url: string | null
  checked: string | null
  up: boolean | null
  code: number | null
  /** time to download the page HTML, ms */
  ms: number | null
  bytes: number | null
  /** last ~48 checks, oldest first: response time in ms, or -1 for a failure */
  history: number[]
  uptimePct: number | null
  /** basic SEO tags on the home page, 0..100 */
  seoScore: number | null
  checks: Check[]
  themeColor: string | null
  psi: Psi | null
}

export interface Quality {
  /** share of the last 20 finished CI runs that passed, 0..1 */
  ciPassRate: number | null
  avgBuildS: number | null
  openBugs: number
  openPRs: number
  staleBranches: number
  grade: 'A' | 'B' | 'C' | 'D' | 'F' | null
}

/** A Shopify store behind a site (usually headless: Hydrogen or the Storefront API). */
export interface Store {
  /** the store's myshopify.com domain */
  domain: string
  /** how the site talks to Shopify, from its code: 'Hydrogen', 'Storefront API', or null if set by hand */
  headless: string | null
  /** an Admin API token is saved on this computer and works */
  connected: boolean
  /** access is saved on this computer, so the store stays connected between launches (it may still be loading) */
  linked?: boolean
  error: string | null
  name: string | null
  currency: string | null
  adminUrl: string
  ordersToday: number
  salesToday: number
  /** sales per day over the last 7 days, oldest first */
  sales7: number[]
  orders: { id: string; name: string; total: number; at: string; status: string; url: string }[]
  lowStock: { title: string; qty: number; url: string }[]
  products: number | null
  checked: string | null
}

/** A product in a site's Shopify store, with its sales over the last 30 days. */
export interface StoreProduct {
  id: string
  title: string
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED' | string
  type: string
  image: string | null
  minPrice: number
  maxPrice: number
  /** total stock across variants, or null when Shopify doesn't track it */
  stock: number | null
  variants: number
  /** made with a bundles app (Shopify Bundles, or any app on Shopify's bundles API) */
  bundle: boolean
  /** units sold in the last 30 days, bundles included */
  sold: number
  /** of those, units that went out inside a bundle */
  inBundles: number
  revenue: number
  /** revenue per day over the last 30 days, oldest first */
  daily: number[]
  url: string
}

/** Every product in a store, for the products view. */
export interface StoreCatalog {
  currency: string
  products: StoreProduct[]
  /** orders read for the sales figures, and whether that stopped short of 30 days */
  orders: number
  partial: boolean
  checked: string
}

/** One product opened up: its options, each variant's stock and sales, and how it's bundled. */
export interface StoreProductDetail {
  id: string
  options: { name: string; values: string[] }[]
  variants: { id: string; title: string; options: Record<string, string>; sku: string | null; price: number; stock: number | null; sold: number }[]
  /** more variants than were read (bundles can have hundreds) */
  moreVariants: number
  /** what a bundle is made of */
  components: { id: string; title: string; qty: number; stock: number | null }[]
  /** bundles this product is part of */
  bundles: { id: string; title: string }[]
  description: string
  storeUrl: string | null
}

/** Whether a project is a website (floors are its pages) or an app (floors are its game modes or screens). */
export type ProjectKind = 'site' | 'app'

/** An image in the app's repo, served by the local API. `crop` picks one cell out of a sprite sheet. */
export interface AppImage {
  path: string
  label?: string
  crop?: { cols: number; rows: number; index: number }
}

/** One option on a floor: a skin, a card design, an image. `shot` is a query that opens it in the app's web build (the floor's live preview jumps there). */
export interface AppItem {
  id: string
  name: string
  note?: string
  swatch?: string
  images: AppImage[]
  shot?: string
}

export interface AppGallery {
  id: string
  name: string
  note?: string
  items: AppItem[]
}

/** A floor of an app's building: the home screen, or a game mode / screen. */
export interface AppFloor {
  id: string
  name: string
  note?: string
  /** the query that opens this floor in the app's web build ('' for the home screen); missing when the build has no link for it */
  link?: string
  galleries: AppGallery[]
}

/** An app skin the live preview can switch to. */
export interface AppSkin {
  id: string
  name: string
  note?: string
  swatch?: string
}

/** An app's floors and what's on them, read from its code (or its blueprint.app.json). */
export interface AppMap {
  /** the commit it was read at */
  sha: string
  /** the app's folder in the repo ('' for the root) */
  root: string
  source: 'manifest' | 'code'
  /** how the map was built; an older one is read again */
  version?: number
  /** the app's skins, and the query parameter that picks one (null when the web build has none) */
  skins?: { param: string | null; items: AppSkin[] }
  floors: AppFloor[]
  checked: string
}

export interface Project {
  id: string
  name: string
  repo: string
  description: string
  private: boolean
  language: string | null
  framework: string
  host: string | null
  defaultBranch: string
  url: string | null
  previewUrl: string | null
  localPort: number | null
  claudeProjectUrl: string | null
  status: Status
  reason: string
  pushedAt: string
  accent: string
  /** commits per day over the last 14 days, oldest first */
  activity: number[]
  commitsWeek: number
  branches: string[]
  commits: Commit[]
  pulls: Pull[]
  issues: Issue[]
  runs: Run[]
  deployments: Deployment[]
  threads: Thread[]
  pages: Page[]
  health: Health
  quality: Quality
  /** the Shopify store this site sells through, if any */
  store: Store | null
  /** website or app: set on the building, else guessed from the code */
  kind?: ProjectKind
  /** an app's floors, when it is an app */
  app?: AppMap | null
}

export type NoteKind =
  | 'build'
  | 'build-ok'
  | 'build-fail'
  | 'deploying'
  | 'deployed'
  | 'deploy-fail'
  | 'issue'
  | 'pr'
  | 'merged'
  | 'review'
  | 'push'
  | 'claude'
  | 'down'
  | 'up'
  | 'perf'
  | 'order'
  | 'stock'

export type NoteLevel = 'info' | 'progress' | 'success' | 'warning' | 'critical'

export interface Note {
  id: string
  projectId: string
  kind: NoteKind
  level: NoteLevel
  title: string
  body: string
  url?: string
  at: string
  read: boolean
  /** test notifications fired from the notification centre */
  test?: boolean
}

export interface Setup {
  github: 'token' | 'gh' | 'none'
  owner: string
  login: string | null
  psi: boolean
  claudeSessions: number
}

export interface Snapshot {
  mode: 'live' | 'demo'
  projects: Project[]
  notes: Note[]
  setup: Setup
  updated: string
  rate: { remaining: number; limit: number; reset: number } | null
  errors: string[]
}

// --- Studio (the visual site builder) -----------------------------------------------------

/** how a site is built, which decides how Studio previews it */
export type StudioKind = 'static' | 'generated' | 'astro' | 'shopify' | 'app' | 'unknown'

export interface StudioPage {
  path: string
  title: string | null
}

export interface StudioSite {
  projectId: string
  repo: string
  branch: string
  kind: StudioKind
  status: 'idle' | 'syncing' | 'installing' | 'building' | 'starting' | 'ready' | 'working' | 'unsupported' | 'error'
  /** what it's doing, or why it can't */
  message: string
  /** the preview server on 127.0.0.1 */
  port: number | null
  /** the commit the local copy is on */
  sha: string | null
  commit: string | null
  committed: string | null
  /** files changed in Studio's copy and not yet published */
  changed: string[]
  /** what those changes are, in plain words, one line per edit */
  notes: string[]
  pages: StudioPage[]
  /** whether the site has a robots.txt and a sitemap */
  seo: StudioSeoSite | null
  /** pages with saved edits waiting to go live, for the checks and before-and-after shots */
  touched: string[]
  /** how new photos are made web-ready: the site's own image script, Astro's image pipeline, or plain files */
  pipeline: 'script' | 'astro' | 'files'
  /** a push live booked for later */
  schedule: { at: string; by: string } | null
  /** how long the last open took, ms (when Studio could skip the build, it's quick) */
  openedMs: number | null
  /** the outcome of the last save, Claude request, publish or discard */
  last: StudioResult | null
}

export interface StudioResult {
  kind: 'save' | 'claude' | 'publish' | 'discard' | 'revert' | 'content' | 'photos' | 'deploy'
  ok: boolean
  /** what happened, in plain words (Claude's own summary for Claude's work) */
  text: string
  at: string
  /** a heading other than the kind's own (a draft, say, isn't “Published”) */
  title?: string
  /** the commit on GitHub, or the page to open a pull request for a draft */
  url?: string
  /** edits that couldn't be placed in the source */
  failed?: string[]
}

/** One change made on the canvas, waiting to be saved into the site's source. */
export type StudioOp =
  /** `html` when bold, italic, links or line breaks were added; `everywhere` changes every copy of the words across the site */
  | (StudioOpBase & { kind: 'text'; before: string; after: string; html?: string; everywhere?: boolean })
  /** a new photo (`upload`), or one already in the site (`src`, from its photo library) */
  | (StudioOpBase & { kind: 'image'; before: string; upload?: string; src?: string; name: string; everywhere?: boolean })
  | (StudioOpBase & { kind: 'move'; dx: number; dy: number; width: number; snapped: string[] })
  | (StudioOpBase & { kind: 'order'; direction: 'earlier' | 'later'; sibling: string })
  | (StudioOpBase & { kind: 'link'; before: string; after: string })
  | (StudioOpBase & { kind: 'alt'; before: string; after: string })
  | (StudioOpBase & { kind: 'duplicate' })
  /** hidden everywhere, or only at screen sizes like the one it was hidden on */
  | (StudioOpBase & { kind: 'hide'; scope: 'everywhere' | 'this-size'; width: number })
  | (StudioOpBase & { kind: 'add-image'; upload?: string; src?: string; name: string; alt: string })
  /** the page's search and share details: its <title>, meta description, and social share image */
  | (StudioOpBase & { kind: 'meta'; field: StudioMetaField; before: string; after: string; upload?: string; name?: string })
  /** CSS on one element, for every screen size or only a range of widths (`media`) */
  | (StudioOpBase & { kind: 'style'; props: Record<string, string>; before: Record<string, string>; media: StudioMedia | null; width: number })
  /** an attribute set (after) or removed (after null): button style classes, placeholders, required, animations, video and embed addresses */
  | (StudioOpBase & { kind: 'attr'; name: string; before: string | null; after: string | null })
  /** a card or section copied from another page (or this one), pasted after the selected element */
  | (StudioOpBase & { kind: 'paste'; html: string; from: { page: string; selector: string; label: string; text: string } })
  | (StudioOpBase & { kind: 'table'; action: 'add-row' | 'remove-row' | 'add-col' | 'remove-col'; row: number; col: number })
  /** an element's background photo */
  | (StudioOpBase & { kind: 'bg'; before: string; upload?: string; src?: string; name: string })
  /** a video file swapped in, or a YouTube, Vimeo or Google Maps embed added after the element */
  | (StudioOpBase & { kind: 'video'; before: string; upload: string; name: string })
  | (StudioOpBase & { kind: 'embed'; url: string; src: string; provider: StudioEmbedProvider; title: string })
  /** a logo or icon swapped for an SVG, keeping the old one's size and colour */
  | (StudioOpBase & { kind: 'svg'; upload: string; name: string; inline: boolean; before: string; recolour: boolean; markup?: string })
  /** find and replace across the site's words */
  | (StudioOpBase & { kind: 'replace'; find: string; replace: string; matchCase: boolean; wholeWord: boolean; scope: 'site' | 'page' })
  /** one of the site's design tokens (a CSS custom property on :root), for the whole site */
  | (StudioOpBase & { kind: 'theme'; name: string; before: string; after: string })
  /**
   * the site's colours, for the whole site: `map` is every colour that changes
   * (#rrggbb → #rrggbb, see-through versions keep their see-through). `drop`,
   * `over` and `set` are how it was chosen: colours taken out (each goes to the
   * nearest one kept unless `over` says which), and colours given a new value.
   */
  | (StudioOpBase & { kind: 'palette'; map: Record<string, string>; drop: string[]; over: Record<string, string>; set: Record<string, string> })
  /** the site's fonts, for the whole site: each one swapped for another, sized to look the same */
  | (StudioOpBase & { kind: 'fonts'; swaps: StudioFontSwap[] })
  /** a change described in words, for Claude to make with the batch */
  | (StudioOpBase & { kind: 'ask'; prompt: string })

/** a range of screen widths, in CSS pixels (either end open) */
export interface StudioMedia {
  min?: number
  max?: number
}

export type StudioEmbedProvider = 'youtube' | 'vimeo' | 'maps' | 'other'

export type StudioMetaField = 'title' | 'description' | 'og:title' | 'og:description' | 'og:image'

/** What Studio's overlay reads from a page for the SEO tab. */
export interface SeoReport {
  path: string
  url: string
  /** the HTTP status the page was served with (404 pages still render) */
  status: number
  title: string
  description: string | null
  canonical: string | null
  robots: string | null
  lang: string
  viewport: boolean
  favicon: boolean
  og: { title: string | null; description: string | null; image: string | null; url: string | null; type: string | null }
  twitter: string | null
  headings: { level: number; text: string }[]
  images: { total: number; missingAlt: { selector: string; src: string }[]; large: { src: string; kb: number }[] }
  words: number
  /** schema.org types found in JSON-LD */
  schema: string[]
  /** links to other pages of the site: `statuses` holds each one checked, `checked` once they all are */
  links: { internal: number; external: number; broken: { href: string; status: number }[]; statuses: Record<string, number>; checked: boolean }
  site: StudioSeoSite
  /** the business's name, phone numbers, emails, address and hours as the page gives them (for the local business check) */
  nap: { name: string | null; phones: string[]; emails: string[]; address: string | null; hours: string[]; schemaPhone: string | null }
  /** the first paragraph of the main content, and the page's words (cut short), for the target phrase check */
  lead: string
  text: string
}

/** Site-wide SEO facts Studio reads from the repo (an Astro sitemap only exists after a build). */
export interface StudioSeoSite {
  robots: boolean
  sitemap: boolean
}

export interface StudioOpBase {
  id: string
  /** the page it was made on */
  page: string
  selector: string
  /** "Heading 1 .hero-title" */
  label: string
  /** the element's text when the edit was made, to help find it in the source */
  text: string
  /** the edit that created the element (a duplicate or paste), so this one is placed with it */
  made?: string
}

/** what the overlay reports about the element you clicked in Select mode */
export interface StudioElement {
  selector: string
  tag: string
  label: string
  text: string
  image: { src: string; alt: string; width: number; height: number; svg: boolean; fit: string; position: string } | null
  href: string | null
  rect: { x: number; y: number; w: number; h: number }
  style: { font: string; color: string; background: string; padding: string; margin: string }
  /** computed values the Design section starts from */
  css: Record<string, string>
  classes: string[]
  children: number
  /** plain text you can edit in place */
  editable: boolean
  /** its place among its siblings, for moving it earlier or later */
  index: number
  siblings: number
  /** dragged or nudged away from where the site puts it */
  moved: boolean
  /** locked against changes on the canvas (it or a parent) */
  locked: boolean
  /** the edit made the element (pasted or duplicated), so its own edits go to Claude */
  made: string | null
  /** one of a run of matching items (list item, FAQ, card, slide), with where it sits in the run */
  item: { selector: string; label: string; index: number; count: number; kind: 'list' | 'faq' | 'card' | 'slide' | 'row' | 'item' } | null
  /** inside a table: the cell's row and column, and the table's size */
  table: { selector: string; row: number; col: number; rows: number; cols: number } | null
  /** a button or link styled as one */
  button: { classes: string; newTab: boolean } | null
  /** a form field, with its label */
  field: { type: string; label: string | null; labelSelector: string | null; placeholder: string | null; required: boolean; name: string } | null
  /** the form it's in, and its thank-you message when the page has one */
  form: { selector: string; thanks: { selector: string; text: string } | null } | null
  /** a background photo set in CSS */
  bg: string | null
  /** a video file, or an embedded YouTube, Vimeo or Maps frame */
  media: { kind: 'video' | 'embed'; src: string; provider: StudioEmbedProvider | null } | null
  /** an entrance animation the site gives it (data-reveal and the like) */
  animation: { attr: string; value: string } | null
  /** a grid or row of items, with how many columns it shows */
  layout: { display: 'grid' | 'flex'; columns: number; items: number } | null
}

/** One of the site's design tokens, read from its stylesheets. */
export interface StudioToken {
  name: string
  value: string
  kind: 'colour' | 'size' | 'font' | 'other'
}

/** What the overlay reads from the site's own styles: tokens, breakpoints, button styles, animations, fonts. */
export interface StudioDesign {
  tokens: StudioToken[]
  /** widths where the layout changes, from the site's @media rules, with how many rules use each */
  breakpoints: { width: number; kind: 'min' | 'max'; rules: number }[]
  /** button looks used on the site (class lists), with a sample's colours */
  buttons: { classes: string; label: string; background: string; color: string; border: string }[]
  /** entrance animations in use: attribute and the values seen */
  animations: { attr: string; values: string[] }[]
  /** font weights each family has loaded */
  fonts: { family: string; weights: number[] }[]
}

/** One colour the site's source uses (see-through versions of it counted with it). */
export interface StudioColour {
  /** #rrggbb */
  hex: string
  /** places in its styles and markup, plus uses of the design tokens set to it */
  uses: number
  /** of those places, how many are see-through (rgba, 8-digit hex) */
  seeThrough: number
  /** places in scripts and data files (charts, 3D scenes, generated markup) */
  scripts: number
  /** design tokens set to it (--brown, $ink) */
  tokens: string[]
  /** where it's written, most first */
  files: { file: string; count: number }[]
}

/** A font the site uses, from its source. */
export interface StudioFont {
  /** as the site's CSS names it ("KHD Serif") */
  family: string
  /** the typeface behind a site's own name for it ("Cormorant Garamond"), when that can be told */
  actual: string | null
  category: StudioFontCategory
  /** self-hosted in the repo, loaded from Google Fonts, or a font on the visitor's computer */
  source: 'site' | 'google' | 'system'
  /** places its name is used, plus uses of the tokens set to it */
  uses: number
  tokens: string[]
  /** weights its @font-face rules cover ("400", "100 900") */
  weights: string[]
  /** one fixed-weight file stretched over a range of weights (its rules say 100 900, the file is SemiBold): that weight */
  pinned: number | null
  italic: boolean
  /** its font files, relative to the repo */
  files: string[]
  /** its @font-face rules, with each file's address on the site (for drawing its name in it) */
  faces: { url: string; weight: string; style: string }[]
  /** a full font stack it's used in */
  stack: string
}

export type StudioFontCategory = 'serif' | 'sans-serif' | 'display' | 'handwriting' | 'monospace'

/** A family from Google Fonts, for swapping a site font. */
export interface GoogleFont {
  family: string
  category: StudioFontCategory
  /** serif or sans-serif, for display fonts: what its letters are like */
  stroke: 'serif' | 'sans-serif' | null
  /** static weights it comes in */
  weights: number[]
  /** the weights that also come in italic */
  italics: number[]
  /** a variable font's weight range */
  variable: { min: number; max: number } | null
}

/** A font file Studio fetched from Google Fonts (cached on this computer until saved into the site). */
export interface StudioFontFace {
  /** the cached file's name: served on the canvas at /__studio/font/<file> */
  file: string
  /** "400", or "100 900" for a variable font */
  weight: string
  /** the weight the file really is, when it's one weight set to cover a range (as the font it replaces was) */
  actual?: number
  style: 'normal' | 'italic'
  subset: string
  unicodeRange: string | null
}

/** One font swapped for another. */
export interface StudioFontSwap {
  /** the family as the site names it */
  from: string
  /** a family the site already has, or one from Google Fonts */
  to: string
  google: boolean
  /** the size the new font is shown at, so it looks the same size as the old one (1 = as it is) */
  scale: number
  /** true while `scale` is Studio's own match, not one picked by hand */
  auto: boolean
  category: StudioFontCategory
  /** the Google font's files */
  faces?: StudioFontFace[]
}

/** A node of the layers list. */
export interface StudioLayer {
  selector: string
  label: string
  text: string
  depth: number
  children: number
  hidden: boolean
}
