import { createRoot } from 'react-dom/client'
import { useState as state, useEffect, useRef } from 'react'
import { Button } from './components/button'
import { Badge } from './components/badge'
import { Input } from './components/input'
import { Switch } from './components/switch'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from './components/dialog'
import { cn } from './utils'
import {
  Link2,
  Copy,
  Layers,
  Server,
  FlaskConical,
  Workflow,
  ArrowUpCircle,
  LockKeyhole,
  LogOut,
  Eye,
  EyeOff,
  Sun,
  Moon,
  ArrowRight,
  ArrowUpRight,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  CheckCircle2,
  LoaderCircle,
  GitBranch,
  CloudUpload,
  ShieldCheck,
  TriangleAlert,
  Clock3,
  ChevronRight,
  Globe2,
  FileJson,
  Upload,
  Info,
  History,
  Route,
} from 'lucide-react'

const presets = ['Online', 'Online_Mini', 'Online_NoAuto', 'Online_AdblockPlus', 'Online_Full']
const preset = (x) =>
  'https://raw.githubusercontent.com/ACL4SSR/ACL4SSR/master/Clash/config/ACL4SSR_' + x + '.ini'
const nav = [
  ['供应商', Server],
  ['分流规则', Route],
  ['系统升级', ArrowUpCircle],
  ['实验室', FlaskConical],
  ['授权设置', LockKeyhole],
  ['订阅地址', Link2],
]
const stages = ['waiting', 'start', 'converting', 'validating', 'published']
const labels = ['排队', '获取规则', '转换', '校验', '已发布']
const repoRE = /^[\w-]+\/[\w.-]+$/
const spinner = <LoaderCircle className="size-4 animate-spin" />
const subtle = 'text-muted-foreground text-[13px]'
const card = 'rounded-xl border bg-background shadow-xs'
const icon = 'flex items-center gap-2'
const strip = (s) => s?.slice(0, 10) || '—'
const cell = 'flex items-center justify-between gap-3 flex-wrap'
const theme = () =>
  localStorage.getItem('appearance') ||
  (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
function Logo() {
  return (
    <div className="flex items-center gap-2.5 text-base font-semibold tracking-tight">
      <span className="grid size-8 place-items-center rounded-[9px] bg-[#684cdf] text-white shadow-sm">
        <Layers size={20} />
      </span>
      Clash Config Hub
    </div>
  )
}
function Icon({ title, children, ...props }) {
  return (
    <Button type="button" title={title} aria-label={title} variant="ghost" size="icon" {...props}>
      {children}
    </Button>
  )
}
function Field({ title, children, tip }) {
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium">{title}</span>
      {children}
      {tip && <p className="text-xs">{tip}</p>}
    </div>
  )
}
function Secret({ label, ...props }) {
  const [show, set] = state(false)
  return (
    <div className="relative">
      <Input
        aria-label={label}
        type={show ? 'text' : 'password'}
        spellCheck={false}
        autoComplete="off"
        className="pr-11"
        {...props}
      />
      <Icon
        className="absolute top-0.5 right-1 text-muted-foreground"
        title={(show ? '隐藏' : '显示') + label}
        onClick={() => set(!show)}
      >
        {show ? <EyeOff /> : <Eye />}
      </Icon>
    </div>
  )
}
function Ext({ href, children }) {
  return (
    <a
      className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline"
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      {children}
      <ArrowUpRight size={14} />
    </a>
  )
}
function Message({ text }) {
  return text ? (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg bg-destructive/8 p-3 text-sm text-destructive"
    >
      <TriangleAlert size={16} className="mt-0.5" />
      {text}
    </div>
  ) : null
}
function Modal({ title, desc, close, children, busy, error, submit, action, danger = false }) {
  return (
    <Dialog open onOpenChange={(v) => !v && !busy && close()}>
      <DialogContent showCloseButton={!busy}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{desc}</DialogDescription>
        <form
          className="grid min-w-0 grid-cols-1 gap-4"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault()
            if (!busy) submit()
          }}
        >
          <fieldset className="grid min-w-0 grid-cols-1 gap-4" disabled={busy}>
            {children}
          </fieldset>
          <Message text={error} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={close} disabled={busy}>
              取消
            </Button>
            <Button type="submit" disabled={busy} variant={danger ? 'destructive' : 'default'}>
              {busy && spinner}
              {action}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
function validate(rows, requireEnabled = true) {
  const ids = new Set(),
    paths = new Set()
  for (const r of rows) {
    if (!r.name || !/^[A-Za-z0-9][\w-]{0,62}$/.test(r.name) || r.name === 'constructor')
      throw Error('标识请使用字母、数字、短横线或下划线，以字母或数字开头。')
    const path = (r.path || './proxies/' + r.name + '.yaml').toLowerCase()
    if (ids.has(r.name.toLowerCase()) || paths.has(path))
      throw Error('标识或缓存路径重复，请检查 ' + r.name)
    if (!/^\.\/proxies\/[\w-]+\.yaml$/.test(path)) throw Error('缓存路径应为 ./proxies/名称.yaml')
    let url
    try {
      url = new URL(r.url)
    } catch {}
    if (!url || !/^https:\/\/[^/\s]+\/\S+$/.test(r.url) || url.username || url.password || url.hash)
      throw Error('请粘贴完整的 HTTPS 订阅链接。')
    for (const value of [r.surgeUrl, r.loonUrl]) {
      if (value == null || value === '') continue
      try {
        const u = new URL(value)
        if (!/^https:\/\//.test(value) || /[\s,"\\#]/.test(value) || u.username || u.password)
          throw Error()
      } catch {
        throw Error('Surge 和 Loon 请填写 HTTPS 地址，逗号等特殊字符需要编码。')
      }
    }
    if (r.interval != null && (!Number.isSafeInteger(r.interval) || r.interval < 1))
      throw Error('更新间隔必须为正整数。')
    ids.add(r.name.toLowerCase())
    paths.add(path)
  }
  if (requireEnabled && !rows.some((r) => r.enabled !== false)) throw Error('请至少启用一个供应商。')
}
function Edit({ item, save, close }) {
  const [r, set] = state(item.row),
    [error, err] = state('')
  const field = (key, label, placeholder = '', props = {}) => ({
    placeholder,
    'aria-label': label,
    value: r[key] ?? '',
    onChange: (e) => set({ ...r, [key]: e.target.value }),
    ...props,
  })
  return (
    <Modal
      title={item.add ? '添加供应商' : '编辑供应商'}
      desc="仅校验地址格式。完成编辑后，在列表页统一保存并发布。"
      error={error}
      close={close}
      action={item.add ? '添加到列表' : '完成编辑'}
      submit={() => {
        const x = { ...r }
        for (const k of [
          'url',
          'surgeUrl',
          'loonUrl',
          'name',
          'userAgent',
          'path',
          'interval',
          'prefix',
        ]) {
          if (typeof x[k] === 'string' && k !== 'prefix') x[k] = x[k].trim()
          if (x[k] === '') delete x[k]
        }
        if (x.interval != null) x.interval = Number(x.interval)
        try {
          save(x)
        } catch (e) {
          err(e.message)
        }
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field title="唯一标识">
          <Input {...field('name', '唯一标识', 'provider-01', { required: true, maxLength: 63 })} />
        </Field>
        <Field title="节点前缀">
          <Input {...field('prefix', '节点前缀', '[Primary] ', { maxLength: 64 })} />
        </Field>
      </div>
      <Field title="订阅地址">
        <Secret label="订阅地址" {...field('url', '订阅地址', 'https://…', { required: true })} />
      </Field>
      <div className={cell}>
        启用供应商
        <Switch
          checked={r.enabled !== false}
          aria-label="启用供应商"
          onCheckedChange={(enabled) => set({ ...r, enabled })}
        />
      </div>
      <details className="rounded-lg border p-3">
        <summary className="font-medium">高级设置</summary>
        <div className="mt-4 grid gap-3">
          <p className="text-xs">
            可选。Surge 和 Loon 默认使用主订阅地址。如果供应商要求专用格式，请在下方填写对应地址。保存时不拉取节点。
          </p>
          <Field title="Surge 专用地址（可选）">
            <Secret label="Surge 专用地址" {...field('surgeUrl', 'Surge 专用地址', '留空复用主订阅地址')} />
          </Field>
          <Field title="Loon 专用地址（可选）">
            <Secret label="Loon 专用地址" {...field('loonUrl', 'Loon 专用地址', '留空复用主订阅地址')} />
          </Field>
          <Field title="缓存路径">
            <Input {...field('path', '缓存路径', './proxies/' + (r.name || '名称') + '.yaml')} />
          </Field>
          <Field title="更新间隔（秒）">
            <Input {...field('interval', '更新间隔', '使用模板默认值', { type: 'number', min: 1 })} />
          </Field>
          <Field title="User-Agent（仅 Mihomo）">
            <Input {...field('userAgent', 'User-Agent', '使用模板默认值')} />
          </Field>
        </div>
      </details>
    </Modal>
  )
}
function App() {
  const [mode, setMode] = state(theme),
    [session, start] = state(undefined),
    [msg, notice] = state(''),
    [busy, work] = state(false)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark')
    localStorage.setItem('appearance', mode)
  }, [mode])
  const toggle = (
    <Icon title="切换主题" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>
      {mode === 'dark' ? <Sun /> : <Moon />}
    </Icon>
  )
  function expired() {
    start(null)
    notice('会话已结束，请重新登录。')
  }
  async function restore(password) {
    const api = client(expired)
    await api('session', password ? 'POST' : 'PUT', null, null, password)
    const data = await api('data')
    start({ api, data })
  }
  useEffect(() => {
    restore().catch((e) => {
      start(null)
      if (e.status !== 401) notice(e.message)
    })
    const signedOut = (e) => {
      if (e.key === 'hub-signout') expired()
    }
    const recheck = (e) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', recheck)
    window.addEventListener('storage', signedOut)
    return () => {
      window.removeEventListener('pageshow', recheck)
      window.removeEventListener('storage', signedOut)
    }
  }, [])
  async function login(e) {
    e.preventDefault()
    const token = e.target.elements.password.value.trim()
    if (!token || busy) return
    work(true)
    notice('')
    try {
      await restore(token)
    } catch (e) {
      notice(e.message)
    } finally {
      work(false)
    }
  }
  if (session === undefined) return <main className="grid min-h-dvh place-items-center">{spinner}</main>
  return session ? (
    <Dashboard
      {...session}
      toggle={toggle}
      logout={async (m) => {
        if (m) {
          notice(m)
          start(null)
          return
        }
        start(undefined)
        try {
          await session.api('session', 'DELETE')
          localStorage.setItem('hub-signout', String(Date.now()))
          notice('')
        } catch (e) {
          notice(e.status === 401 ? '会话已结束。' : '无法确认退出，请关闭浏览器并检查网络。')
        } finally {
          start(null)
        }
      }}
    />
  ) : (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-surface px-5 py-16">
      <div className="dots pointer-events-none absolute inset-0" />
      <div className="absolute top-5 right-6">{toggle}</div>
      <div className="relative w-full max-w-[398px]">
        <div className="mb-7 flex justify-center">
          <Logo />
        </div>
        <form onSubmit={login} className={cn(card, 'grid gap-5 p-7 shadow-lg shadow-black/4 sm:p-8')}>
          <div>
            <h1 className="mb-1.5 text-[23px]">登录管理后台</h1>
            <p>管理订阅来源、分流规则和系统版本。</p>
          </div>
          <Field title="管理员密码">
            <Secret
              label="管理员密码"
              name="password"
              autoComplete="current-password"
              placeholder="输入管理员密码"
              required
            />
          </Field>
          <Message text={msg} />
          <Button size="lg" type="submit" disabled={busy}>
            {busy ? (
              spinner
            ) : (
              <>
                登录
                <ArrowRight />
              </>
            )}
          </Button>
        </form>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs">
          <LockKeyhole size={13} />
          闲置 15 分钟后自动退出
        </p>
      </div>
    </main>
  )
}
function client(expired) {
  return async (path, method = 'GET', data, etag, password) => {
    const file = data instanceof File
    const r = await fetch('/admin/' + path, {
      method,
      redirect: 'error',
      cache: 'no-store',
      headers: {
        'X-Hub-Session': '1',
        ...(password ? { Authorization: 'Bearer ' + password } : {}),
        ...(etag ? { 'If-Match': etag } : {}),
        ...(data ? { 'Content-Type': 'application/json' } : {}),
      },
      body: data ? (file ? data : JSON.stringify(data)) : undefined,
    }).catch(() => {
      throw Error('网络连接失败，请刷新确认实际状态。')
    })
    if (r.status === 401) {
      if (path !== 'session') expired()
      throw Object.assign(Error('会话已结束，请重新登录。'), { status: 401 })
    }
    if (!r.ok)
      throw Error(
        {
          412: '请先配置 Worker 的 ACTIONS_TOKEN 和仓库名。',
          424: 'GitHub 授权不可用，请核对令牌是否失效、仓库所有者、Actions 权限和工作流状态。',
          502: 'GitHub 暂不可用，请先核对任务记录再重试。',
          400: '请检查仓库名称和公开 INI 地址。',
          403: '管理员密码无效或无操作权限。',
          409: '版本已变化或任务正在运行，请刷新后核对。',
          422: '校验失败，已保留上一版。',
          413: '文件过大。',
        }[r.status] || '请求未成功，请稍后刷新。',
      )
    return r.headers.get('content-type')?.includes('json') ? r.json() : r.text()
  }
}
function Links({ api, tell, run, busy }) {
  const [list, update] = state(null),
    [index, select] = state(0),
    [visible, reveal] = state(null),
    [problem, report] = state('')
  useEffect(() => {
    let mounted = true
    api('links', 'POST', { list: true })
      .then((data) => {
        if (mounted) update(data)
      })
      .catch((e) => {
        if (mounted) report(e.message)
      })
    return () => {
      mounted = false
    }
  }, [api])
  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(() => reveal(null), 30000)
    return () => clearTimeout(timer)
  }, [visible])
  if (problem) return <Message text={problem} />
  if (!list) return <p>正在读取文件列表…</p>
  if (!list.count) return <Message text="未配置有效的下载令牌，请检查 Worker 的 DOWNLOAD_TOKENS。" />
  async function access(file, copy) {
    const { url } = await api('links', 'POST', { index, file })
    if (copy) {
      try {
        await navigator.clipboard.writeText(url)
        tell('已复制 ' + file + ' 订阅地址。')
      } catch {
        throw Error('浏览器未允许复制，请点击查看后手动复制。')
      }
    } else reveal({ file, url })
  }
  return (
    <section className={cn(card, 'grid min-w-0 gap-5 p-5 sm:p-6')}>
      <h2 className={icon}>
        <Link2 size={18} />
        客户端订阅
      </h2>
      <p className="text-sm">
        持有链接的人可以下载配置。请勿公开分享或交给在线转换网站。查看后 30 秒自动隐藏。
      </p>
      {list.count > 1 && (
        <label>
          下载令牌{' '}
          <select
            className="rounded-md border bg-background p-2"
            value={index}
            onChange={(e) => {
              reveal(null)
              select(Number(e.target.value))
            }}
          >
            {Array.from({ length: list.count }, (_, n) => (
              <option key={n} value={n}>
                令牌 {n + 1}
              </option>
            ))}
          </select>
        </label>
      )}
      {list.files.map((file) => (
        <div key={file} className="grid min-w-0 gap-3 border-t pt-4">
          <div className={cell}>
            <div className="grid gap-1">
              <strong className="text-sm">{file}</strong>
              <p className="text-xs">
                {file === 'mihomo.yaml'
                  ? 'Clash Verge / ClashX Meta · 含供应商订阅'
                  : file === 'shadowrocket.conf'
                    ? 'Shadowrocket · 在配置页导入，节点由手机管理'
                    : (list.versions?.[file]?.dynamic ? '动态节点订阅' : '实验室快照') +
                      (list.versions?.[file]?.stale ? ' · 沿用旧规则' : '')}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => (visible?.file === file ? reveal(null) : run(() => access(file, false)))}
              >
                {visible?.file === file ? (
                  <>
                    <EyeOff />
                    隐藏
                  </>
                ) : (
                  <>
                    <Eye />
                    查看
                  </>
                )}
              </Button>
              <Button disabled={busy} onClick={() => run(() => access(file, true))}>
                <Copy />
                复制地址
              </Button>
            </div>
          </div>
          {visible?.file === file && (
            <Input
              aria-label={file + ' 订阅地址'}
              readOnly
              value={visible.url}
              onFocus={(e) => e.target.select()}
            />
          )}
        </div>
      ))}
      {list.files.length === 2 && (
        <p className="text-xs">
          尚无可用的 Surge 和 Loon 配置。请在「分流规则」中点击「生成并发布」，完成后重新打开订阅地址。若仍未显示，请检查公开列表校验结果和供应商地址格式。
        </p>
      )}
    </section>
  )
}
function Dashboard({ api, data, logout, toggle }) {
  const [tab, go] = state(0),
    [saved, record] = state(data),
    [rows, setRows] = state(data.providers),
    [modal, open] = state(null)
  const [hub, info] = state({}),
    [live, revision] = state(''),
    [repo, repository] = state(''),
    [url, source] = state(''),
    [pat, key] = state('')
  const [note, tell] = state(''),
    [error, fail] = state(''),
    [busy, work] = state(false),
    [watch, track] = state(null),
    [file, upload] = state(null)
  const active = useRef(true),
    poll = useRef(),
    monitor = useRef(),
    lock = useRef(false)
  const managed = hub.automation?.configured
  const credentials = [
    ['GitHub Actions', hub.automation?.github],
    ['Cloudflare', hub.automation?.deploy],
  ]
  const dirty = JSON.stringify(rows) !== JSON.stringify(saved.providers)
  const enabled = rows.filter((x) => x.enabled !== false).length
  const index = stages.indexOf(hub.job?.phase),
    running = index >= 0 && index < 4
  const clean = () => {
    active.current = false
    clearTimeout(poll.current)
    clearTimeout(monitor.current)
  }
  useEffect(() => {
    let timer
    const expire = () => {
      clean()
      logout('会话已结束，请重新登录。')
    }
    let last = Date.now(), lastActivity = last
    const reset = (event) => {
      const now = Date.now()
      if (now - lastActivity >= 900000) return expire()
      lastActivity = now
      if (event && now - last >= 30000) {
        last = now
        api('session', 'PUT').catch((e) => {
          if (e.status === 401) expire()
          else fail(e.message)
        })
      }
      clearTimeout(timer)
      timer = setTimeout(expire, 900000)
    }
    const events = ['keydown', 'pointerdown', 'input']
    for (const e of events) window.addEventListener(e, reset)
    reset()
    refresh(true).catch((e) => fail(e.message))
    return () => {
      clean()
      clearTimeout(timer)
      for (const e of events) window.removeEventListener(e, reset)
    }
  }, [])
  useEffect(() => {
    function warn(e) {
      if (dirty) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  useEffect(() => {
    const t = setTimeout(() => tell(''), 5000)
    return () => clearTimeout(t)
  }, [note])
  async function version() {
    const r = await fetch('/version', { cache: 'no-store' })
    if (!r.ok) throw Error('未能读取系统版本。')
    return r.text()
  }
  async function refresh(init = false) {
    clearTimeout(poll.current)
    const h = await api('hub')
    if (!active.current) return
    info(h)
    if (init) {
      repository(h.automation?.repo || h.repository || h.job?.repo || '')
      source(h.source || h.job?.url || preset('Online'))
      revision(await version())
    }
    if (active.current && stages.slice(0, 4).includes(h.job?.phase))
      poll.current = setTimeout(() => refresh().catch((e) => fail(e.message)), 3500)
  }
  function dialog(v) {
    fail('')
    tell('')
    open(v)
  }
  async function run(fn) {
    if (lock.current) return
    lock.current = true
    work(true)
    fail('')
    tell('')
    try {
      await fn()
    } catch (e) {
      fail(e.message || '操作失败，请检查网络。')
    } finally {
      lock.current = false
      work(false)
    }
  }
  async function save(method) {
    if (method === 'PUT') validate(rows)
    if (method !== 'GET')
      await api('data', method, method === 'PUT' ? { providers: rows } : null, saved.etag)
    const next = await api('data')
    record(next)
    setRows(next.providers)
    open(null)
    tell(
      method === 'PUT'
        ? '供应商已发布，请在客户端更新配置。'
        : method === 'POST'
          ? '已恢复上一版供应商。'
          : '已重新加载。',
    )
  }
  async function github(path, body) {
    if (!active.current) throw Error('请重新登录。')
    if (!/^[\w-]+\/[\w.-]+\//.test(path)) throw Error('请检查仓库名称。')
    const r = await fetch('https://api.github.com/repos/' + path.replace(/\/$/, ''), {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      cache: 'no-store',
      headers: {
        ...(pat ? { Authorization: 'Bearer ' + pat.trim() } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!r.ok) throw Error('GitHub ' + r.status + '，请检查仓库、Actions 启用状态与令牌权限。')
    return r.status === 204 ? null : r.json()
  }
  const commit = (name, branch) => github(name + '/commits/' + encodeURIComponent(branch))
  async function target() {
    if (managed) return api('actions', 'POST', { kind: 'target' })
    if (!repoRE.test(repo)) throw Error('请先填写 GitHub 仓库，例如 owner/repo。')
    const r = await github(repo + '/'),
      branch = r.default_branch
    if (!r.id || r.full_name !== repo) throw Error('请核对仓库所有者和名称。')
    return { r, branch, sha: (await commit(repo, branch)).sha }
  }
  async function inspect() {
    const { r, branch, sha } = await target()
    const owner = !!hub.upstream,
      up = hub.upstream || r.parent?.full_name,
      ref = hub.upstreamBranch || branch
    if (!repoRE.test(up)) throw Error('当前仓库没有可同步的上游。')
    const comparison = managed ? await api('actions', 'POST', { kind: 'inspect', sha, branch }) : null
    const next = comparison?.next ?? (await commit(up, ref)).sha
    const current = await version()
    revision(current)
    if (next === current && (owner || sha === next)) {
      tell('当前已是最新版本。')
      return
    }
    if (!owner && sha === next) throw Error('仓库已同步，请在 Actions 中运行 setup 完成部署。')
    const from = owner ? current : sha
    if (!/^[a-f0-9]{40}$/.test(from)) throw Error('未识别部署版本，请在 Actions 中核对。')
    if (comparison && comparison.from !== from) throw Error('部署版本已变化，请刷新页面。')
    const cmp = comparison ?? (await github(up + '/compare/' + from + '...' + next))
    if (cmp.status !== 'ahead') throw Error('提交历史存在分叉，请到 GitHub 核对。')
    const manual =
      !owner &&
      (cmp.files.length >= 300 ||
        cmp.files.some((x) =>
          [x.filename, x.previous_filename].some((n) => n?.startsWith('.github/workflows/')),
        ))
    dialog({ kind: 'sync', up, ref, from, next, manual, branch, sha, count: cmp.total_commits })
  }
  async function startJob() {
    const sync = modal.kind === 'sync'
    if (!managed && !pat.trim()) throw Error('请输入此仓库的 GitHub Actions 令牌。')
    const { r, branch, sha } = await target()
    let task
    if (sync) {
      if (
        sha !== modal.sha ||
        branch !== modal.branch ||
        (!managed && (await commit(modal.up, modal.ref)).sha !== modal.next)
      )
        throw Error('上游已更新，请关闭后重新检查。')
      task = modal.next
    } else {
      let u
      try {
        u = new URL(url)
      } catch {}
      if (!u || u.protocol !== 'https:' || u.username || u.password || u.search || u.hash)
        throw Error('请输入不含凭据或查询参数的公开 HTTPS 链接。')
      task = (await api('hub', 'POST', { repo, branch, sha, id: String(r.id), url })).task
    }
    try {
      if (managed) await api('actions', 'POST', { kind: sync ? 'sync' : 'build', task, sha, branch })
      else
        await github(repo + '/actions/workflows/hub.yml/dispatches', {
          ref: branch,
          inputs: { operation: sync ? 'sync' : 'build', task, worker: location.origin },
        })
    } catch (e) {
      if (!sync) await api('hub', 'POST', { cancel: task }).catch(() => {})
      throw e
    }
    open(null)
    key('')
    if (!sync) {
      await refresh()
      return
    }
    track(task)
    let times = 0
    async function wait() {
      if (!active.current) return
      try {
        const v = await version()
        if (v === task) {
          revision(v)
          track(null)
          tell('部署已生效 ' + strip(v))
          return
        }
      } catch {}
      if (++times >= 96) {
        track(null)
        fail(
          '尚未确认部署结果，请查看 GitHub Actions 记录。若 Cloudflare 授权失效，请更新仓库部署密钥。',
        )
        return
      }
      if (active.current) monitor.current = setTimeout(wait, 5000)
    }
    wait()
  }
  const change = (i) => {
    go(i)
    fail('')
    tell('')
  }
  const handle = (kind) =>
    dirty ? dialog({ kind }) : kind === 'reload' ? run(() => save('GET')) : logout()
  const navButtons = nav.map(([label, I], i) => (
    <button
      key={label}
      aria-current={tab === i ? 'page' : undefined}
      onClick={() => change(i)}
      className={cn(
        'flex min-w-0 flex-col items-center gap-1 rounded-lg px-1 py-2 text-xs lg:flex-row lg:gap-2.5 lg:px-3 lg:py-2.5 lg:text-sm font-medium transition-colors hover:bg-muted',
        tab === i ? 'bg-tint text-brand hover:bg-tint' : 'text-muted-foreground',
      )}
    >
      <I size={17} />
      {label}
      {i === 0 && dirty && <span className="hidden size-1.5 rounded-full bg-brand lg:block" />}
    </button>
  ))
  const repoInput = (
    <Field
      title="GitHub Actions 仓库"
      tip={
        hub.automation?.repo || hub.repository
          ? '此仓库负责处理发布和部署任务。'
          : '填写你自己的 Fork，格式为 owner/repo。'
      }
    >
      <Input
        aria-label="GitHub Actions 仓库"
        readOnly={!!hub.automation?.repo || !!hub.repository}
        value={repo}
        onChange={(e) => repository(e.target.value.trim())}
        placeholder="owner/repo"
      />
    </Field>
  )
  const log = repoRE.test(repo) && <Ext href={'https://github.com/' + repo + '/actions'}>运行记录</Ext>
  const footer = (
    <div className="flex items-center gap-2">
      <span className="grid size-8 place-items-center rounded-full border bg-background">
        <ShieldCheck size={16} />
      </span>
      <div className="flex-1">
        <strong className="text-[13px] font-medium">管理员</strong>
        <div className="font-mono text-xs text-muted-foreground">{strip(live)}</div>
      </div>
      <Icon title="退出登录" onClick={() => handle('exit')}>
        <LogOut />
      </Icon>
    </div>
  )
  const add = (
    <Button onClick={() => dialog({ kind: 'edit', add: true, row: { enabled: true }, i: rows.length })}>
      <Plus />
      添加供应商
    </Button>
  )
  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 hidden w-[232px] flex-col border-r bg-surface px-4 py-5 lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        <div className="mt-10 mb-2 px-3 text-xs font-medium tracking-wide text-muted-foreground">
          配置管理
        </div>
        <nav className="grid gap-1">
          {navButtons.slice(0, 2)}
          <div className="mt-6 mb-1 px-3 text-xs font-medium tracking-wide text-muted-foreground">
            系统
          </div>
          {navButtons.slice(2)}
        </nav>
        <div className="mt-auto border-t px-1 pt-4">{footer}</div>
      </aside>
      <div className="lg:pl-[232px]">
        <header className="border-b">
          <div className="flex h-16 items-center justify-between px-4 sm:px-8">
            <div className="lg:hidden">
              <Logo />
            </div>
            <div className="hidden items-center gap-2 text-[13px] lg:flex">
              <span className="text-muted-foreground">{tab < 2 ? '配置管理' : '系统'}</span>
              <ChevronRight size={14} className="text-muted-foreground" />
              {nav[tab][0]}
            </div>
            <div className={icon}>
              {repoRE.test(repo) && (
                <a
                  className="hidden items-center gap-2 text-[13px] text-muted-foreground hover:text-foreground sm:flex"
                  href={'https://github.com/' + repo + '/actions'}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Workflow size={16} />
                  GitHub Actions
                  <ArrowUpRight size={14} />
                </a>
              )}
              <div className="mx-2 hidden h-4 w-px bg-border sm:block" />
              {toggle}
              <Icon className="lg:hidden" title="退出登录" onClick={() => handle('exit')}>
                <LogOut />
              </Icon>
            </div>
          </div>
          <nav className="grid grid-cols-3 sm:grid-cols-6 px-2 pb-2 lg:hidden">{navButtons}</nav>
        </header>
        <main className="mx-auto grid grid-cols-1 max-w-[1100px] gap-6 px-4 py-7 sm:px-8 sm:py-10 xl:px-12">
          <div className={cell}>
            <div className="grid gap-1.5">
              <h1>{nav[tab][0]}</h1>
              <p className="text-[13px]">
                {
                  [
                    '管理 Mihomo 使用的订阅来源与节点前缀。',
                    '从公开 INI 生成 Mihomo 和 Shadowrocket 配置。',
                    '检查上游版本，审核变更后再部署。',
                    '使用本地导出的配置快照，支持四种额外客户端。',
                    '检查 GitHub 连接，管理生成和部署授权。',
                    '复制成品配置链接，导入对应客户端。',
                  ][tab]
                }
              </p>
            </div>
            {tab === 0 && add}
          </div>
          {note && (
            <div className="flex gap-2 rounded-lg bg-tint p-3 text-brand" role="status">
              <CheckCircle2 size={18} />
              {note}
            </div>
          )}
          {!modal && error && <Message text={error} />}
          {credentials.map(
            ([label, item]) =>
              item?.warning != null && (
                <div
                  role="alert"
                  key={label}
                  className="rounded-lg border border-amber-500 bg-amber-500/10 p-3 text-sm"
                >
                  {label} 令牌{item.days ? '将在 ' + item.days + ' 天内到期' : '已到期'}。
                  <button className="underline" onClick={() => change(4)}>
                    查看授权设置
                  </button>
                </div>
              ),
          )}
          {tab === 5 && <Links api={api} run={run} busy={busy} tell={tell} />}
          {tab === 4 && (
            <section className={cn(card, 'grid gap-5 p-5 sm:p-6')}>
              <div className={cell}>
                <h2 className={icon}>
                  <Workflow size={18} />
                  GitHub Actions
                </h2>
                <Badge variant="secondary">{managed ? '已配置' : '临时授权'}</Badge>
              </div>
              <p className="text-sm">
                {managed
                  ? repo + ' · 生成规则和确认升级时由 Worker 调度。'
                  : '在 Worker 设置中添加 ACTIONS_REPO（所有者/仓库名）和加密的 ACTIONS_TOKEN。未设置时每次手动输入令牌。'}
              </p>
              {managed && (
                <Button
                  className="w-fit"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api('actions', 'POST', { kind: 'test' })
                      tell('连接正常，已核对仓库所有者和工作流状态，未触发任务。')
                    })
                  }
                >
                  测试连接
                </Button>
              )}
              {credentials.map(([label, item], i) => (
                <div className="grid gap-2 border-t pt-4 text-sm" key={label}>
                  <div className={cell}>
                    <strong>{label} 令牌</strong>
                    <span>
                      {item?.unlimited
                        ? '无固定到期日'
                        : item
                          ? new Date(item.at).toLocaleString() + ' 到期'
                          : '未记录到期时间'}
                    </span>
                  </div>
                  <p>
                    {i
                      ? '仅用于部署。更换密钥后请同步更新仓库的 CLOUDFLARE_API_TOKEN。'
                      : '仅授权目标仓库的 Actions 读写及 Metadata 只读。更换后更新 Worker 的 ACTIONS_TOKEN。'}
                  </p>
                  <div className="flex flex-wrap gap-4">
                    <Ext
                      href={
                        i
                          ? 'https://dash.cloudflare.com/profile/api-tokens'
                          : 'https://github.com/settings/personal-access-tokens'
                      }
                    >
                      管理令牌
                    </Ext>
                    {i === 1 && repoRE.test(repo) && (
                      <Ext href={'https://github.com/' + repo + '/settings/secrets/actions'}>
                        仓库密钥
                      </Ext>
                    )}
                  </div>
                </div>
              ))}
              <p className="text-xs">
                到期时间按 Worker 中的 ACTIONS_TOKEN_EXPIRES 和 DEPLOY_TOKEN_EXPIRES 显示。无固定到期日填
                none，有限期填 UTC 时间。到期前 30、7、1 天内提醒。令牌仍可能被撤销，GitHub
                连续一年未使用可能失效。测试连接只检查 GitHub，Cloudflare 授权在部署时验证。
              </p>
            </section>
          )}
          {tab === 0 && (
            <>
              <section className={cn(card, 'overflow-hidden')}>
                <div className="flex items-center justify-between px-4 py-3 sm:px-6">
                  <div className={icon}>
                    <h2>订阅来源</h2>
                    <Badge variant="secondary">
                      {enabled} / {rows.length} 已启用
                    </Badge>
                  </div>
                  <div className={icon}>
                    <Icon title="重新加载" disabled={busy} onClick={() => handle('reload')}>
                      <RefreshCw />
                    </Icon>
                  </div>
                </div>
                <div className="hidden grid-cols-[minmax(140px,1.45fr)_1fr_1fr_60px_78px] gap-3 border-y bg-surface px-6 py-3 text-xs font-medium text-muted-foreground md:grid">
                  <span>供应商标识</span>
                  <span>节点前缀</span>
                  <span>更新间隔</span>
                  <span>启用</span>
                  <span className="text-right">操作</span>
                </div>
                {!rows.length && (
                  <div className="grid justify-items-center gap-3 px-5 py-14">
                    <Globe2 size={32} className="text-brand" />
                    <h2>尚未添加供应商</h2>
                    <p>添加第一个 HTTPS 订阅地址后即可发布。</p>
                  </div>
                )}
                <fieldset disabled={busy} className="min-w-0 divide-y">
                  {rows.map((x, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-[1fr_auto_auto] items-center gap-2 px-4 py-4 hover:bg-surface sm:px-6 md:grid-cols-[minmax(140px,1.45fr)_1fr_1fr_60px_78px] md:gap-3 md:py-5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            'hidden size-9 shrink-0 place-items-center rounded-xl sm:grid',
                            x.enabled === false
                              ? 'bg-muted text-muted-foreground'
                              : 'bg-tint text-brand',
                          )}
                        >
                          <Server size={17} />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-medium" title={x.name}>
                            {x.name}
                          </div>
                          <span className="text-xs tracking-[2px] text-muted-foreground">••••••••</span>
                        </div>
                      </div>
                      <div className="col-span-3 row-start-2 flex items-center gap-4 text-xs text-muted-foreground md:contents">
                        <span className="min-w-0 truncate font-mono text-[13px]">
                          {x.prefix || '无前缀'}
                        </span>
                        <span className={cn(icon, subtle)}>
                          <Clock3 size={14} />
                          {x.interval
                            ? x.interval % 3600 === 0
                              ? x.interval / 3600 + ' 小时'
                              : x.interval + ' 秒'
                            : '跟随模板'}
                        </span>
                      </div>
                      <Switch
                        aria-label={'启用 ' + x.name}
                        checked={x.enabled !== false}
                        onCheckedChange={(enabled) =>
                          setRows(rows.map((r, j) => (i === j ? { ...r, enabled } : r)))
                        }
                      />
                      <div className="flex justify-end text-muted-foreground">
                        <Icon
                          title={'编辑 ' + x.name}
                          onClick={() => dialog({ kind: 'edit', i, row: x })}
                        >
                          <Pencil />
                        </Icon>
                        <Icon
                          title={'删除 ' + x.name}
                          className="hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => dialog({ kind: 'delete', i, row: x })}
                        >
                          <Trash2 />
                        </Icon>
                      </div>
                    </div>
                  ))}
                </fieldset>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-surface px-4 py-4 sm:px-6">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!saved.previous || busy}
                    onClick={() => dialog({ kind: 'undo' })}
                  >
                    <History />
                    恢复上一版
                  </Button>
                  <div className={icon}>
                    {dirty && (
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() => {
                          setRows(saved.providers)
                          fail('')
                        }}
                      >
                        撤销更改
                      </Button>
                    )}
                    <Button disabled={!dirty || busy} onClick={() => run(() => save('PUT'))}>
                      {busy ? spinner : <CloudUpload />}保存并发布
                    </Button>
                  </div>
                </div>
              </section>
              <div className="flex items-start gap-2 text-[13px] text-muted-foreground">
                <Info size={16} className="mt-0.5" />
                保存时不会访问供应商。保存后请在客户端更新远程配置，再刷新节点。
              </div>
            </>
          )}
          {tab === 1 && (
            <>
              <section className={cn(card, 'grid gap-5 p-5 sm:p-6')}>
                <div className={cell}>
                  <h2 className={icon}>
                    <Workflow size={18} />
                    发布状态
                  </h2>
                  {hub.nativeError && (
                    <p role="alert">Surge / Loon 公开列表校验失败，保留上次有效版本。请查看运行记录。</p>
                  )}
                  {hub.job?.run && repoRE.test(hub.job.repo) ? (
                    <Ext href={'https://github.com/' + hub.job.repo + '/actions/runs/' + hub.job.run}>
                      查看任务
                    </Ext>
                  ) : (
                    log
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    className={cn(
                      'border-0',
                      running
                        ? 'bg-tint text-brand'
                        : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
                    )}
                  >
                    {running ? spinner : <CheckCircle2 />}
                    {running ? labels[index] : '当前生效'}
                  </Badge>
                  <code className={subtle}>{strip(hub.version)}</code>
                  <Icon title="刷新发布状态" className="ml-auto" onClick={() => run(() => refresh())}>
                    <RefreshCw />
                  </Icon>
                </div>
                {(running || index === 4) && (
                  <ol className="grid grid-cols-5 gap-1 text-center text-xs">
                    {labels.map((l, i) => (
                      <li
                        key={l}
                        className={cn(
                          'border-t-[3px] pt-2',
                          i <= index ? 'border-brand text-brand' : 'text-muted-foreground',
                        )}
                      >
                        {l}
                      </li>
                    ))}
                  </ol>
                )}
                {['failed', 'timeout'].includes(hub.job?.phase) && (
                  <Message
                    text={
                      '上次生成' + (hub.job.phase === 'timeout' ? '超时' : '失败') + '，已保留原配置。'
                    }
                  />
                )}
                <div className={cell}>
                  <p className="text-xs">
                    此处显示后台任务状态。仓库推送触发的任务请查看 GitHub Actions。
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!hub.previous || running || busy}
                    onClick={() => dialog({ kind: 'restore' })}
                  >
                    <History />
                    恢复上一版规则
                  </Button>
                </div>
              </section>
              <section className={cn(card, 'grid min-w-0 gap-5 p-5 sm:p-6')}>
                <h2>规则来源</h2>
                <Field title="公开 INI 地址" tip="使用可直接下载的 HTTPS 链接，不要填写供应商订阅地址。">
                  <Input
                    aria-label="公开 INI 地址"
                    value={url}
                    onChange={(e) => source(e.target.value)}
                    placeholder="https://…/rules.ini"
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={subtle}>ACL4SSR 预设</span>
                  {presets.map((x) => (
                    <Button
                      key={x}
                      variant={url === preset(x) ? 'secondary' : 'outline'}
                      size="sm"
                      onClick={() => source(preset(x))}
                    >
                      {x.replace('Online_', '')}
                    </Button>
                  ))}
                </div>
                {repoInput}
                <div className={cell}>
                  <p className="max-w-lg text-xs">
                    {hub.repository
                      ? '提交个人 INI 后会自动发布。手动生成不会改写仓库文件，下一次推送可能覆盖本次结果。'
                      : '发布不会修改供应商，更新后请在客户端重新下载配置。'}
                  </p>
                  <Button
                    disabled={!repo || !url || busy || running}
                    onClick={() => dialog({ kind: 'build' })}
                  >
                    <Workflow />
                    生成并发布
                  </Button>
                </div>
              </section>
            </>
          )}
          {tab === 2 && (
            <section className={cn(card, 'grid min-w-0 gap-5 p-5 sm:p-6')}>
              <div className={cell}>
                <h2 className={icon}>
                  <Layers size={18} />
                  Clash Config Hub
                </h2>
                <Badge variant="secondary">
                  <GitBranch />
                  当前版本 {strip(live)}
                </Badge>
              </div>
              {repoInput}
              {hub.upstream && (
                <p className="text-sm">
                  上游仓库　<Ext href={'https://github.com/' + hub.upstream}>{hub.upstream}</Ext>
                </p>
              )}
              <div className="flex items-start gap-3 rounded-lg bg-surface p-4 text-[13px]">
                <ShieldCheck size={18} className="mt-0.5 text-brand" />
                <p>
                  检查更新只读取提交记录。确认后将部署新代码，保留私有 R2
                  中的供应商、模板和历史版本。请先审查变更。
                </p>
              </div>
              <div className={cell}>
                {log}
                <Button disabled={!!watch || !repo || busy} onClick={() => run(inspect)}>
                  {busy || watch ? spinner : <RefreshCw />}
                  {watch ? '等待部署 ' + strip(watch) : '检查更新'}
                </Button>
              </div>
            </section>
          )}
          {tab === 3 && (
            <section className={cn(card, 'grid min-w-0 gap-5 p-5 sm:p-6')}>
              <div className={cell}>
                <h2>客户端快照</h2>
                <Badge variant="secondary">实验性</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                {['Surge', 'Loon', 'Quantumult X', 'sing-box'].map((x) => (
                  <Badge key={x} variant="outline">
                    {x}
                  </Badge>
                ))}
              </div>
              <p>
                上传由本地转换器生成的 *.upload.json。快照包含私密节点信息，不会随供应商或规则自动更新。
              </p>
              <label className="grid cursor-pointer justify-items-center gap-2 rounded-xl border border-dashed bg-surface px-3 py-9 text-center focus-within:ring-2 focus-within:ring-ring">
                <FileJson className="text-brand" />
                <strong>{file ? file.name : '选择 *.upload.json'}</strong>
                <span className={subtle}>JSON 文件，最大 16 MB</span>
                <input
                  key={file ? 'picked' : 'empty'}
                  className="sr-only"
                  type="file"
                  accept=".json"
                  onChange={(e) => upload(e.target.files[0])}
                />
              </label>
              <Button
                disabled={busy || !file}
                className="justify-self-end"
                onClick={() => dialog({ kind: 'upload' })}
              >
                <Upload />
                校验并上传
              </Button>
            </section>
          )}
        </main>
      </div>
      {modal?.kind === 'edit' && (
        <Edit
          item={modal}
          close={() => dialog(null)}
          save={(r) => {
            const list = rows.slice()
            list[modal.i] = r
            validate(list, false)
            setRows(list)
            dialog(null)
          }}
        />
      )}
      {modal &&
        modal.kind !== 'edit' &&
        (() => {
          const { kind, manual } = modal
          const [title, desc, action, fn] = {
            delete: [
              '删除供应商？',
              '将从草稿移除 ' + modal.row?.name + '，保存并发布后生效。',
              '移除',
              () => setRows(rows.filter((_, i) => i !== modal.i)),
            ],
            undo: [
              '恢复上一版供应商？',
              '将立即发布上一版供应商并丢弃未保存的更改。分流规则保持不变。',
              '恢复并发布',
              () => save('POST'),
            ],
            reload: [
              '放弃更改并重新加载？',
              '未发布的供应商更改将丢失。',
              '重新加载',
              () => save('GET'),
            ],
            exit: ['放弃更改并退出？', '未发布的供应商更改将丢失。', '退出', () => logout()],
            restore: [
              '恢复上一版规则？',
              '将立即切换规则版本，供应商列表保持不变。',
              '恢复规则',
              async () => {
                await api('hub', 'POST', { rollback: true })
                await refresh(true)
                tell('已恢复上一版规则。')
              },
            ],
            upload: [
              '上传私人快照？',
              '确认文件来自可信设备，且与当前模板匹配。',
              '上传快照',
              async () => {
                if (file.size > 16000000) throw Error('文件超过 16 MB。')
                await api('exports', 'PUT', file)
                upload(null)
                tell('客户端快照已发布。')
              },
            ],
            build: [
              '生成并发布规则',
              '通过 GitHub Actions 校验并转换公开规则。转换成功后才会替换当前模板。',
              '生成并发布',
              startJob,
            ],
            sync: manual
              ? [
                  '请在 GitHub 核对更新',
                  '涉及工作流变更或变更过多，请在 GitHub 同步后运行 setup 部署。',
                  '知道了',
                  () => {},
                ]
              : [
                  '确认升级系统？',
                  '本次包含 ' + modal.count + ' 个提交。确认后自动部署，不会重新获取订阅。',
                  '确认并部署',
                  startJob,
                ],
          }[kind]
          return (
            <Modal
              title={title}
              desc={desc}
              action={action}
              danger={['delete', 'exit', 'undo', 'restore'].includes(kind)}
              busy={busy}
              error={error}
              close={() => {
                key('')
                dialog(null)
              }}
              submit={() =>
                run(async () => {
                  await fn()
                  open(null)
                })
              }
            >
              {kind === 'sync' && (
                <div className="grid gap-2 rounded-lg border p-3">
                  <code>
                    {strip(modal.from)} → {strip(modal.next)}
                  </code>
                  <Ext
                    href={
                      'https://github.com/' + modal.up + '/compare/' + modal.from + '...' + modal.next
                    }
                  >
                    查看上游变更
                  </Ext>
                </div>
              )}
              {kind === 'build' && (
                <code className="break-all rounded-lg bg-surface p-3 text-xs">{url}</code>
              )}
              {(kind === 'build' || kind === 'sync') && !manual && !managed && (
                <>
                  <Field
                    title="GitHub Actions 令牌"
                    tip={'仅发送到 GitHub。请授予 ' + repo + ' 的 Actions 读写权限，其他仓库无需授权。'}
                  >
                    <Secret
                      required
                      label="GitHub Actions 令牌"
                      placeholder="github_pat_…"
                      value={pat}
                      onChange={(e) => key(e.target.value)}
                    />
                  </Field>
                  <Ext href="https://github.com/settings/personal-access-tokens/new?name=clash-config-hub&actions=write">
                    创建细粒度令牌
                  </Ext>
                </>
              )}
            </Modal>
          )
        })()}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
