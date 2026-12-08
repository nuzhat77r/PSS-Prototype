import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { activityLogsApi, cabinsApi, rbdsApi } from '@/api/endpoints'
import type { Allocation, OfferTemplate } from '@/api/types'
import { fieldErrors } from '@/utils/apiErrors'
import { offerHooks, OFFER_ENTITY, useSaveAllocation, useTemplate } from './hooks'
import { ACTION_COL_W, type Col, formatHeader, fromAllocation, headerWidth, int, NESTING, normRbd, OPTION_CHIPS, pctOf, RBD_COLS, toAllocation, type ColSec, type UiCabin, type UiGroup, type UiRbd } from './settingsModel'
import './ot-common.css'
import './ot-settings.css'
import './ot-overrides.css'

export function OfferSettingsPage() {
  const { id } = useParams()
  const q = useTemplate(id)
  if (q.isLoading) return <div className="state-box"><i className="fa-solid fa-spinner fa-spin" />Loading template…</div>
  if (q.error || !q.data) return <div className="state-box error"><i className="fa-solid fa-triangle-exclamation" />{q.error?.message ?? 'Template not found'} <Link to="/aircraft/offer-templates">Back to templates</Link></div>
  return <Editor template={q.data} />
}

type Editing = { kind: 'cabin' | 'group' | 'rbd'; index: number; isNew: boolean; original: unknown } | null
type Toast = { id: number; msg: string; type: 'success' | 'error' | 'warn' | 'info' }
const ECON = 'Y'
const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o))
const esc = (s: unknown) => String(s ?? '')
const today = () => new Date().toISOString().slice(0, 10)
const normPct = (v: string) => { const n = parseFloat(String(v).replace('%', '')); return isNaN(n) ? '0.00%' : n.toFixed(2) + '%' }

function Editor({ template }: { template: OfferTemplate }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const P = { source: params.get('source') ?? '', fromPreview: params.get('fromPreview') === 'true', flight: params.get('flightNumber') ?? '', route: params.get('route') ?? '', dateRange: params.get('dateRange') ?? '', opDays: params.get('operatingDays') ?? '' }
  const saveAlloc = useSaveAllocation()
  const saveMeta = offerHooks.useSave()
  const cabinsQ = useQuery({ queryKey: ['aircraft-cabins', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => cabinsApi.list({ status: 'active', pageSize: 1000 }) })
  const rbdsQ = useQuery({ queryKey: ['rbd', 'list', { status: 'active', pageSize: 1000 }], queryFn: () => rbdsApi.list({ status: 'active', pageSize: 1000 }) })
  const cabinNames = useMemo(() => new Map((cabinsQ.data?.items ?? []).map((c) => [c.code, `${c.code} - ${c.name}`])), [cabinsQ.data])
  const cabinOrder = useMemo(() => [...(cabinsQ.data?.items ?? [])].sort((a, b) => (a.position ?? 999) - (b.position ?? 999)).map((c) => c.code), [cabinsQ.data])
  const rbdCodes = useMemo(() => (rbdsQ.data?.items ?? []).map((r) => r.code).sort(), [rbdsQ.data])
  const cabinLabel = (code: string) => cabinNames.get(code) ?? code

  const init = useMemo(() => fromAllocation(template.allocation), [template.allocation])
  const [cabins, setCabins] = useState<UiCabin[]>(init.cabins)
  const [groups, setGroups] = useState<UiGroup[]>(init.groups)
  const [rbds, setRbds] = useState<UiRbd[]>(init.rbds)
  const [eco, setEco] = useState<Allocation['allEconomy'] | undefined>(template.allocation.allEconomy)
  const [editing, setEditing] = useState<Editing>(null)
  const [draft, setDraft] = useState<Record<string, string | boolean>>({})
  const [bad, setBad] = useState<Set<string>>(new Set())
  const [selCabin, setSelCabin] = useState(init.cabins[0]?.cabin ?? '')
  const [selGroup, setSelGroup] = useState<string | null>(null) // group key
  const [selRbd, setSelRbd] = useState<number | null>(null)
  const [ui, setUi] = useState<Record<string, boolean | string>>(() => { try { return { num: true, pct: false, ob: false, wl: false, con: false, sim: false, gds: false, editMode: '#', ...JSON.parse(localStorage.getItem(`offerTemplate_${template.id}_ui`) ?? '{}') } } catch { return { num: true, pct: false, ob: false, wl: false, con: false, sim: false, gds: false, editMode: '#' } } })
  const [meta, setMeta] = useState({ name: template.name, category: template.category, status: template.status })
  const [metaSaved, setMetaSaved] = useState({ name: template.name, category: template.category, status: template.status })
  const [toasts, setToasts] = useState<Toast[]>([])
  const [dlg, setDlg] = useState<{ title: string; body: ReactNode; ok: string; tone: 'primary' | 'danger' | 'warn'; icon: string; resolve: (v: boolean) => void } | null>(null)
  const [ecoOpen, setEcoOpen] = useState(false)
  const [ecoForm, setEcoForm] = useState({ start: today(), end: '', err: '' })
  const [logOpen, setLogOpen] = useState(false)
  const editMode = ui.editMode as '%' | '#'
  const gdsAllowed = P.source === 'flightList'

  const toast = (msg: string, type: Toast['type'] = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, msg, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === 'error' ? 6000 : 3800)
  }
  const confirmDialog = (o: { title: string; body: ReactNode; ok?: string; tone?: 'primary' | 'danger' | 'warn'; icon?: string }) =>
    new Promise<boolean>((resolve) => setDlg({ title: o.title, body: o.body, ok: o.ok ?? 'Confirm', tone: o.tone ?? 'primary', icon: o.icon ?? 'fa-circle-question', resolve }))
  const settle = (v: boolean) => { dlg?.resolve(v); setDlg(null) }
  const persistUi = (n: Record<string, boolean | string>) => { setUi(n); try { localStorage.setItem(`offerTemplate_${template.id}_ui`, JSON.stringify(n)) } catch { /* ignore */ } }

  /* ---------- selectors / rules ---------- */
  const cabinOf = (n: string) => cabins.find((c) => c.cabin === n)
  const capOf = (n: string) => int(cabinOf(n)?.capacity)
  const groupsOf = (n: string, gs = groups) => gs.filter((g) => g.cabinRef === n)
  const isFirstGroup = (g: UiGroup) => groupsOf(g.cabinRef)[0] === g
  const groupFor = (r: { cabin: string; group: string }) => (r.group === '' ? null : groups.find((g) => g.cabinRef === r.cabin && g.group === r.group) ?? null)
  const ecoActive = !!eco
  const isLocked = (c: UiCabin) => ecoActive && c.cabin !== ECON
  const obPool = (n: string) => int(cabinOf(n)?.overbook)
  const obRemaining = (except: UiRbd | null, n: string) => Math.max(0, obPool(n) - rbds.reduce((s, r) => s + (r !== except && r.cabin === n ? int(r.overbookOffer) : 0), 0))
  const maxOffer = (cabin: string, group: string, except: UiRbd | null) => {
    const g = groupFor({ cabin, group })
    if (!g) return Infinity
    const used = rbds.reduce((s, x) => s + (x !== except && x.cabin === cabin && x.group === group ? int(x.offerInput) : 0), 0)
    return Math.max(0, int(g.offerNumber) + obPool(cabin) - used)
  }
  function recalcFirstGroup(cabinName: string, gs: UiGroup[], cs: UiCabin[]) {
    const list = gs.filter((g) => g.cabinRef === cabinName)
    if (!list.length) return
    const cap = int(cs.find((c) => c.cabin === cabinName)?.capacity)
    const first = Math.max(0, cap - list.slice(1).reduce((s, g) => s + int(g.offerNumber), 0))
    Object.assign(list[0], { offerNumber: String(first), offer: String(first) })
    list.forEach((g) => { g.offerPercent = pctOf(int(g.offerNumber), cap) })
  }
  function resequence(gs: UiGroup[], rs: UiRbd[]) {
    const remap = new Map<string, string>()
    new Set(gs.map((g) => g.cabinRef)).forEach((cab) => gs.filter((g) => g.cabinRef === cab).forEach((g, i) => remap.set(cab + '|' + g.group, String(i + 1))))
    rs.forEach((r) => { const k = r.cabin + '|' + r.group; if (r.group !== '' && remap.has(k)) r.group = remap.get(k)! })
    new Set(gs.map((g) => g.cabinRef)).forEach((cab) => gs.filter((g) => g.cabinRef === cab).forEach((g, i) => { g.group = String(i + 1) }))
  }
  const visibleRbds = () => {
    const g = selGroup ? groups.find((x) => x.key === selGroup) : null
    if (g) return rbds.filter((r) => r.cabin === g.cabinRef && r.group === g.group)
    if (selCabin) return rbds.filter((r) => r.cabin === selCabin)
    return []
  }
  const visibleGroups = () => (selCabin ? groupsOf(selCabin) : groups.slice())
  const busy = (msg?: string) => { if (editing) { toast(msg ?? 'Finish editing the current row first.', 'warn'); return true } return false }
  const metaDirty = () => meta.name !== metaSaved.name || meta.category !== metaSaved.category || meta.status !== metaSaved.status

  /** Sends the allocation to the server; on refusal the previous rows come back. */
  const commit = (c: UiCabin[], g: UiGroup[], r: UiRbd[], e: Allocation['allEconomy'] | undefined, note: string, action: 'create' | 'update' | 'delete' | 'status', ok?: string) => {
    const prev = { cabins, groups, rbds, eco }
    const out = toAllocation(c, g, r, e)
    if ('error' in out) { toast(out.error, 'error'); return false }
    setCabins(c); setGroups(g); setRbds(r); setEco(e)
    saveAlloc.mutate({ id: template.id, allocation: out.allocation, log: { logNote: note, logAction: action } }, {
      onSuccess: (t) => { if (t.note) toast(t.note, 'warn'); else if (ok) toast(ok, 'success') },
      onError: (err) => {
        setCabins(prev.cabins); setGroups(prev.groups); setRbds(prev.rbds); setEco(prev.eco)
        const fe = fieldErrors(err)
        toast(fe ? [...new Set(Object.values(fe))].slice(0, 4).join('\n') : err.message, 'error')
      },
    })
    return true
  }

  /* ---------- editing helpers ---------- */
  const setD = (k: string, v: string | boolean) => setDraft((d) => ({ ...d, [k]: v }))
  const validateDraft = (fields: { k: string; t: 'int' | 'pct'; l: string }[]) => {
    const badSet = new Set<string>(), msgs: string[] = []
    fields.forEach(({ k, t, l }) => {
      const v = String(draft[k] ?? '').trim()
      if (t === 'int' && v !== '' && !/^\d+$/.test(v)) { badSet.add(k); msgs.push(`${l} must be a whole number`) }
      if (t === 'pct' && v !== '' && !/^\d+(\.\d+)?%?$/.test(v)) { badSet.add(k); msgs.push(`${l} must be a percentage`) }
    })
    setBad(badSet)
    if (msgs.length) toast([...new Set(msgs)].join('\n'), 'error')
    return !msgs.length
  }
  const startEdit = (kind: 'cabin' | 'group' | 'rbd', index: number, isNew: boolean, row: unknown) => { setEditing({ kind, index, isNew, original: isNew ? null : clone(row) }); setDraft(clone(row as Record<string, string | boolean>)); setBad(new Set()) }

  /* cabins */
  const addCabin = () => {
    if (busy()) return
    const free = cabinOrder.find((c) => !cabins.some((x) => x.cabin === c))
    if (!free) { toast('All cabin types are already added.', 'warn'); return }
    const row: UiCabin = { cabin: free, capacity: '0', ignoreLeg: false, overbook: '0', waitingList: '0', bookedSeats: '0' }
    setCabins([...cabins, row]); startEdit('cabin', cabins.length, true, row)
  }
  const saveCabin = (i: number) => {
    if (!validateDraft([{ k: 'capacity', t: 'int', l: 'Capacity' }, { k: 'overbook', t: 'int', l: 'Overbook offer' }])) return
    const c = cabins[i], old = c.cabin, name = String(draft.cabin)
    if (cabins.some((x, k) => k !== i && x.cabin === name)) { toast(`${cabinLabel(name)} already exists in this template.`, 'error'); return }
    const wasNew = editing!.isNew
    const nc = cabins.map((x, k) => (k === i ? { ...x, cabin: name, capacity: String(int(draft.capacity)), ignoreLeg: !!draft.ignoreLeg, overbook: String(int(draft.overbook)) } : x))
    const ng = clone(groups).map((g: UiGroup) => (g.cabinRef === old ? { ...g, cabinRef: name } : g))
    const nr = clone(rbds).map((r: UiRbd) => (r.cabin === old ? { ...r, cabin: name } : r))
    recalcFirstGroup(name, ng, nc)
    const ok = commit(nc, ng, nr, eco, `${wasNew ? 'added' : 'updated'} cabin "${cabinLabel(name)}" (capacity ${int(draft.capacity)}, overbook ${int(draft.overbook)})`, wasNew ? 'create' : 'update', `Cabin ${wasNew ? 'added' : 'updated'}.`)
    if (!ok) return
    setEditing(null)
    if (selCabin === old || wasNew || !selCabin) setSelCabin(name)
  }
  const cancelCabin = (i: number) => { if (editing!.isNew) setCabins(cabins.filter((_, k) => k !== i)); setEditing(null) }
  const deleteCabin = async (i: number) => {
    const c = cabins[i], gs = groupsOf(c.cabin).length, rs = rbds.filter((r) => r.cabin === c.cabin).length
    if (gs || rs) { toast(`Cannot delete "${cabinLabel(c.cabin)}".\nDelete its ${gs ? gs + ' group(s)' : ''}${gs && rs ? ' and ' : ''}${rs ? rs + ' RBD(s)' : ''} first.`, 'error'); return }
    if (!(await confirmDialog({ title: 'Delete cabin', body: <>Delete cabin <b>{cabinLabel(c.cabin)}</b>? This cannot be undone.</>, ok: 'Delete', tone: 'danger', icon: 'fa-trash' }))) return
    setEditing(null)
    const nc = cabins.filter((_, k) => k !== i)
    if (commit(nc, groups, rbds, eco, `deleted cabin "${cabinLabel(c.cabin)}"`, 'delete', 'Cabin deleted.') && selCabin === c.cabin) { setSelCabin(nc[0]?.cabin ?? ''); setSelGroup(null); setSelRbd(null) }
  }

  /* groups */
  const addGroup = () => {
    if (busy()) return
    const cab = selCabin || cabins[0]?.cabin
    if (!cab) { toast('Please add a cabin first.', 'warn'); return }
    setSelCabin(cab)
    const used = new Set(groups.map((g) => g.key))
    let n = groupsOf(cab).length + 1
    while (used.has(`${cab}-${n}`)) n++
    const g: UiGroup = { key: `${cab}-${n}`, group: String(groupsOf(cab).length + 1), name: 'New Group', offerPercent: '0.00%', offerNumber: '0', mode: '%', offer: '0', nestingType: 'No Nesting', transferSeats: '0', transferMinutes: '0', transferAvailable: false, cabinRef: cab }
    const ng = [...groups, g]
    if (groupsOf(cab, ng)[0] === g) recalcFirstGroup(cab, ng, cabins)
    setGroups(ng); setSelGroup(g.key); startEdit('group', ng.length - 1, true, g)
  }
  const saveGroup = (i: number) => {
    if (!validateDraft([{ k: 'offerNumber', t: 'int', l: 'Group offer' }, { k: 'offerPercent', t: 'pct', l: 'Offer input %' }, { k: 'transferSeats', t: 'int', l: 'Transfer seats' }, { k: 'transferMinutes', t: 'int', l: 'Transfer minutes' }])) return
    const g = groups[i], cab = g.cabinRef, cap = capOf(cab), first = isFirstGroup(g), wasNew = editing!.isNew
    let n = int(draft.offerNumber)
    if (!first) {
      if (editMode === '%') n = Math.round((cap * (parseFloat(String(draft.offerPercent)) || 0)) / 100)
      const others = groupsOf(cab).filter((x) => x !== g && !isFirstGroup(x)).reduce((s, x) => s + int(x.offerNumber), 0)
      if (cap > 0 && others + n > cap) { toast(`Group offers cannot exceed the cabin capacity.\nYou can allocate at most ${Math.max(0, cap - others)} seats to this group.`, 'error'); setBad(new Set(['offerNumber'])); return }
    }
    const ng = clone(groups)
    Object.assign(ng[i], { name: String(draft.name).trim() || `Group ${g.group}`, mode: draft.mode, nestingType: draft.nestingType, transferSeats: String(int(draft.transferSeats)), transferMinutes: String(int(draft.transferMinutes)), transferAvailable: !!draft.transferAvailable, offerNumber: String(n), offer: String(n), offerPercent: pctOf(n, cap) })
    recalcFirstGroup(cab, ng, cabins)
    if (!commit(cabins, ng, rbds, eco, `${wasNew ? 'added' : 'updated'} group ${g.group} "${ng[i].name}" in ${cabinLabel(cab)} (offer ${ng[i].offerNumber})`, wasNew ? 'create' : 'update', `Group ${wasNew ? 'added' : 'updated'}.`)) return
    setEditing(null)
  }
  const cancelGroup = (i: number) => {
    if (editing!.isNew) { const ng = clone(groups); const [rm] = ng.splice(i, 1); if (selGroup === rm.key) setSelGroup(null); const nr = clone(rbds); resequence(ng, nr); setGroups(ng); setRbds(nr) }
    setEditing(null)
  }
  const deleteGroup = async (i: number) => {
    const g = groups[i], rs = rbds.filter((r) => r.cabin === g.cabinRef && r.group === g.group).length
    if (rs) { toast(`Cannot delete Group ${g.group}.\nDelete its ${rs} RBD(s) first.`, 'error'); return }
    if (!(await confirmDialog({ title: 'Delete group', body: <>Delete <b>Group {g.group} – {g.name}</b>? Remaining groups are renumbered.</>, ok: 'Delete', tone: 'danger', icon: 'fa-trash' }))) return
    setEditing(null)
    const ng = clone(groups); ng.splice(i, 1)
    const nr = clone(rbds); resequence(ng, nr); recalcFirstGroup(g.cabinRef, ng, cabins)
    if (commit(cabins, ng, nr, eco, `deleted group ${g.group} "${g.name}" from ${cabinLabel(g.cabinRef)}`, 'delete', 'Group deleted.') && selGroup === g.key) setSelGroup(null)
  }

  /* RBDs */
  const addRbd = () => {
    if (busy()) return
    let cab: string, grp: string
    const sg = selGroup ? groups.find((g) => g.key === selGroup) : null
    if (sg) { cab = sg.cabinRef; grp = sg.group } else if (selCabin) { cab = selCabin; grp = groupsOf(selCabin)[0]?.group ?? '' } else { toast('Select a cabin (or a group) first.', 'warn'); return }
    const usedAll = new Set(rbds.map((r) => String(r.rbd)))
    const r = normRbd({ cabin: cab, group: grp, nestingLevel: String(rbds.filter((x) => x.cabin === cab && x.group === grp).length + 1), rbd: rbdCodes.find((c) => !usedAll.has(c)) ?? rbdCodes[0] ?? 'A' })
    setRbds([...rbds, r]); setSelRbd(rbds.length); startEdit('rbd', rbds.length, true, r)
  }
  const saveRbd = (i: number) => {
    const fields: { k: string; t: 'int' | 'pct'; l: string }[] = []
    RBD_COLS.forEach((c) => { if (c.t === 'int' || c.t === 'pct' || c.t === 'offerNum' || c.t === 'offerPct' || c.t === 'obOffer') if (draft[c.k] !== undefined && (c.sec === 'core' || ui[c.sec])) fields.push({ k: c.k, t: c.t === 'pct' || c.t === 'offerPct' ? 'pct' : 'int', l: c.l }) })
    if (!validateDraft(fields)) return
    const r = rbds[i], wasNew = editing!.isNew
    const d = { ...r, ...draft } as UiRbd
    const g = groupFor(d), grpOffer = g ? int(g.offerNumber) : 0
    let offer = int(d.offerInput)
    if (editMode === '%' && g && draft.offerPercent !== undefined) offer = Math.round((grpOffer * (parseFloat(String(draft.offerPercent)) || 0)) / 100)
    const maxAllowed = maxOffer(d.cabin, d.group, r)
    if (offer > maxAllowed) { toast(`RBD offer cannot exceed ${maxAllowed}.\n(group offer + cabin overbook pool, minus the other RBDs)`, 'error'); setBad(new Set(['offerInput'])); return }
    const ob = int(d.overbookOffer), obMax = obRemaining(r, d.cabin)
    if (ob > obMax) { toast(`Overbook offer cannot exceed ${obMax} (remaining cabin overbook pool).`, 'error'); setBad(new Set(['overbookOffer'])); return }
    if (rbds.some((x, k) => k !== i && x.cabin === d.cabin && x.group === d.group && x.rbd === d.rbd)) { toast(`RBD ${d.rbd} already exists in this group.`, 'error'); setBad(new Set(['rbd'])); return }
    if (rbds.some((x, k) => k !== i && x.rbd === d.rbd)) { toast(`RBD ${d.rbd} is already used in another cabin of this template.`, 'error'); setBad(new Set(['rbd'])); return }
    if (!groupFor(d)) { toast('Select a group for this RBD.', 'error'); setBad(new Set(['group'])); return }
    d.offerInput = String(offer); d.offerPercent = pctOf(offer, grpOffer)
    ;['overbookPercent', 'wlPercent', 'minPercent', 'maxPercent'].forEach((k) => { d[k] = normPct(String(d[k])) })
    Object.keys(d).forEach((k) => { if (typeof d[k] === 'string' && !['partnersLastPublication', 'statusCodeForPartners'].includes(k)) d[k] = String(d[k]).trim() })
    const nr = rbds.map((x, k) => (k === i ? d : x))
    if (!commit(cabins, groups, nr, eco, `${wasNew ? 'added' : 'updated'} RBD ${d.rbd} in ${cabinLabel(d.cabin)}${d.group ? ' / Group ' + d.group : ''} (offer ${d.offerInput})`, wasNew ? 'create' : 'update', `RBD ${wasNew ? 'added' : 'updated'}.`)) return
    setEditing(null); setSelCabin(d.cabin); setSelGroup(groupFor(d)?.key ?? selGroup)
  }
  const cancelRbd = (i: number) => { if (editing!.isNew) { setRbds(rbds.filter((_, k) => k !== i)); setSelRbd(null) } setEditing(null) }
  const deleteRbd = async (i: number) => {
    const r = rbds[i]
    if (!(await confirmDialog({ title: 'Delete RBD', body: <>Delete RBD <b>{esc(r.rbd)}</b> from {cabinLabel(r.cabin)}{r.group ? ' / Group ' + r.group : ''}?</>, ok: 'Delete', tone: 'danger', icon: 'fa-trash' }))) return
    setEditing(null); setSelRbd(null)
    commit(cabins, groups, rbds.filter((_, k) => k !== i), eco, `deleted RBD ${r.rbd} from ${cabinLabel(r.cabin)}${r.group ? ' / Group ' + r.group : ''}`, 'delete', 'RBD deleted.')
  }
  const moveRbd = (dir: number) => {
    if (editing) return
    const vis = visibleRbds(); if (!vis.length) return
    const cur = selRbd !== null ? rbds[selRbd] : null
    if (!cur || !vis.includes(cur)) { setSelRbd(rbds.indexOf(vis[0])); return }
    const other = vis[vis.indexOf(cur) + dir]; if (!other) return
    const nr = [...rbds]; const a = rbds.indexOf(cur), b = rbds.indexOf(other)
    ;[nr[a], nr[b]] = [nr[b], nr[a]]
    setSelRbd(b)
    commit(cabins, groups, nr, eco, `moved RBD ${cur.rbd} ${dir < 0 ? 'up' : 'down'}`, 'update')
  }

  /* ---------- row events ---------- */
  const actions = {
    cabin: { edit: (i: number) => startEdit('cabin', i, false, cabins[i]), save: saveCabin, cancel: cancelCabin, del: deleteCabin },
    group: { edit: (i: number) => { setSelGroup(groups[i].key); startEdit('group', i, false, groups[i]) }, save: saveGroup, cancel: cancelGroup, del: deleteGroup },
    rbd: { edit: (i: number) => { setSelRbd(i); startEdit('rbd', i, false, rbds[i]) }, save: saveRbd, cancel: cancelRbd, del: deleteRbd },
  }
  const act = (kind: 'cabin' | 'group' | 'rbd', a: 'edit' | 'save' | 'cancel' | 'del', i: number) => (e: React.MouseEvent) => { e.stopPropagation(); if (a === 'edit' && editing) { toast('Finish editing the current row first.', 'warn'); return } actions[kind][a](i) }
  const rowKeys = (kind: 'cabin' | 'group' | 'rbd', i: number) => (e: React.KeyboardEvent) => {
    if (!editing || editing.kind !== kind || editing.index !== i) return
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); actions[kind].save(i) } else if (e.key === 'Escape') { e.preventDefault(); actions[kind].cancel(i) }
  }
  const rowBtns = (kind: 'cabin' | 'group' | 'rbd', i: number, ed: boolean, disabled?: boolean) => (
    <div className="rowbtns">
      {ed ? (
        <>
          <button className="ib save" title="Save (Enter)" onClick={act(kind, 'save', i)}><i className="fa-solid fa-check" /></button>
          <button className="ib cancel" title="Cancel (Esc)" onClick={act(kind, 'cancel', i)}><i className="fa-solid fa-xmark" /></button>
          <button className="ib del" title="Delete" onClick={act(kind, 'del', i)}><i className="fa-solid fa-trash" /></button>
        </>
      ) : (
        <>
          <button className="ib edit" title="Edit" disabled={!!editing || disabled} onClick={act(kind, 'edit', i)}><i className="fa-solid fa-pen" /></button>
          <button className="ib del" title="Delete" disabled={!!editing || disabled} onClick={act(kind, 'del', i)}><i className="fa-solid fa-trash" /></button>
        </>
      )}
    </div>
  )

  /* ---------- derived numbers ---------- */
  const totalCap = cabins.reduce((s, c) => s + int(c.capacity), 0)
  const alloc = groups.reduce((s, g) => s + int(g.offerNumber), 0)
  const ap = totalCap ? Math.round((alloc / totalCap) * 100) : 0
  const obTotal = cabins.reduce((s, c) => s + int(c.overbook), 0)
  const obUsed = rbds.reduce((s, r) => s + int(r.overbookOffer), 0)
  const kpi = (c: string, ico: string, val: ReactNode, lbl: string, sub: ReactNode) => (
    <div className="kpi" style={{ ['--c' as string]: c }} key={lbl}><div className="ico"><i className={`fa-solid ${ico}`} /></div><div style={{ flex: 1, minWidth: 0 }}><div className="top"><span className="val">{val}</span><span className="lbl">{lbl}</span></div><div className="sub">{sub}</div></div></div>
  )
  const cabinAllocation = (c: UiCabin) => { const cap = int(c.capacity), al = groupsOf(c.cabin).reduce((s, g) => s + int(g.offerNumber), 0), p = cap ? Math.round((al / cap) * 100) : 0; return cap ? <b style={{ fontWeight: 700, ...(p > 100 ? { color: 'var(--danger)' } : {}) }}>{p}%</b> : <>—</> }

  /* ---------- All Economy ---------- */
  const declareEco = () => {
    const { start, end } = ecoForm
    if (!start || !end) { setEcoForm({ ...ecoForm, err: 'Start and end dates are required.' }); return }
    if (end < start) { setEcoForm({ ...ecoForm, err: 'The end date cannot be before the start date.' }); return }
    if (end < today()) { setEcoForm({ ...ecoForm, err: 'The end date cannot be in the past.' }); return }
    const snapshot = { cabins: toAllocation(cabins, groups, rbds).hasOwnProperty('allocation') ? (toAllocation(cabins, groups, rbds) as { allocation: Allocation }).allocation.cabins : [], groups: [] as Allocation['groups'], rbds: [] as Allocation['rbds'] }
    const full = toAllocation(cabins, groups, rbds)
    if ('error' in full) { setEcoForm({ ...ecoForm, err: full.error }); return }
    snapshot.cabins = full.allocation.cabins; snapshot.groups = full.allocation.groups; snapshot.rbds = full.allocation.rbds
    const nc = clone(cabins), ng = clone(groups), nr = clone(rbds)
    const y = nc.find((c) => c.cabin === ECON)!
    y.capacity = String(nc.reduce((s, c) => s + int(c.capacity), 0))
    nc.forEach((c) => { if (c.cabin !== ECON) c.capacity = '0' })
    const order = [...ng.filter((g) => g.cabinRef === ECON), ...ng.filter((g) => g.cabinRef !== ECON)]
    const map = new Map(order.map((g, k) => [g.cabinRef + '|' + g.group, String(k + 1)]))
    nr.forEach((r) => { const k = r.cabin + '|' + r.group; if (r.group !== '' && map.has(k)) r.group = map.get(k)!; r.cabin = ECON })
    order.forEach((g, k) => { g.group = String(k + 1); g.cabinRef = ECON })
    recalcFirstGroup(ECON, order, nc)
    if (!commit(nc, order, nr, { start, end, declaredAt: new Date().toISOString(), snapshot }, `declared All Economy ${start} → ${end}`, 'update', 'All Economy declared. Other cabins are locked and merged into Y - Economy.')) return
    setSelCabin(ECON); setSelGroup(null); setSelRbd(null); setEcoOpen(false)
  }
  const revokeEco = async () => {
    if (!eco) return
    if (!(await confirmDialog({ title: 'Revoke All Economy', body: <>Restore the cabins, groups and RBDs that existed before All Economy was declared?<div className="note"><i className="fa-solid fa-triangle-exclamation" /><span>Changes made to Y - Economy during the period are replaced by the earlier setup.</span></div></>, ok: 'Revoke', tone: 'warn', icon: 'fa-rotate-left' }))) return
    const restored = fromAllocation({ ...eco.snapshot })
    if (commit(restored.cabins, restored.groups, restored.rbds, undefined, 'All Economy revoked – previous configuration restored', 'update', 'All Economy revoked – previous configuration restored.')) { setSelCabin(restored.cabins[0]?.cabin ?? ''); setSelGroup(null); setSelRbd(null) }
  }

  /* ---------- save / reset ---------- */
  const doSave = async () => {
    if (editing) { toast('Finish editing before saving.', 'warn'); return }
    if (!meta.name.trim()) { toast('Template name cannot be empty.', 'error'); return }
    if (!(await confirmDialog({ title: 'Save changes', body: <>Save all changes to this template?<div className="note"><i className="fa-solid fa-circle-info" /><span>{cabins.length} cabin(s), {groups.length} group(s) and {rbds.length} RBD(s){metaDirty() ? ', plus updated template details' : ''} will be saved.</span></div></>, ok: 'Save', icon: 'fa-cloud-arrow-up' }))) return
    const out = toAllocation(cabins, groups, rbds, eco)
    if ('error' in out) { toast(out.error, 'error'); return }
    saveAlloc.mutate({ id: template.id, allocation: out.allocation, log: { logNote: `saved ${cabins.length} cabin(s), ${groups.length} group(s), ${rbds.length} RBD(s)`, logAction: 'update' } }, {
      onSuccess: () => {
        if (metaDirty()) {
          saveMeta.mutate({ id: template.id, input: { name: meta.name.trim(), category: meta.category.trim(), status: meta.status, period: template.period, days: template.days } }, {
            onSuccess: () => { setMetaSaved({ ...meta }); toast('Settings and template details saved.', 'success') }, onError: (e) => toast(e.message, 'error'),
          })
        } else toast('Settings saved.', 'success')
      },
      onError: (e) => { const fe = fieldErrors(e); toast(fe ? [...new Set(Object.values(fe))].slice(0, 4).join('\n') : e.message, 'error') },
    })
  }
  const doReset = async () => {
    if (!(await confirmDialog({ title: 'Reset changes', body: <>Reset this template? <b>All cabins, groups and RBDs will be removed.</b> This cannot be undone.</>, ok: 'Reset', tone: 'danger', icon: 'fa-rotate-left' }))) return
    if (commit([], [], [], undefined, 'reset – all cabins, groups and RBDs removed', 'delete', 'Template settings were reset.')) { setEditing(null); setSelCabin(''); setSelGroup(null); setSelRbd(null) }
  }
  const goBack = async () => {
    if (editing || metaDirty()) { if (!(await confirmDialog({ title: 'Discard unsaved changes?', body: 'You have unsaved changes on this page. Leave anyway?', ok: 'Leave page', tone: 'warn', icon: 'fa-triangle-exclamation' }))) return }
    window.close()
    setTimeout(() => navigate(P.source === 'flightSchedule' ? '/flights/schedules' : P.source === 'flightList' || P.source === 'editFlightList' ? '/flights/list' : '/aircraft/offer-templates'), 150)
  }

  /* ---------- RBD table ---------- */
  const activeCols = RBD_COLS.filter((c) => c.sec === 'core' || ui[c.sec])
  const visRbds = visibleRbds()
  const selGroupObj = selGroup ? groups.find((g) => g.key === selGroup) : null
  const modeSel = (k: string, val: string, w = 58) => <select className="sel" style={{ width: w }} value={val} onChange={(e) => setD(k, e.target.value)}>{['%', '#'].map((o) => <option key={o}>{o}</option>)}</select>
  const inp = (k: string, w: number, label: string, t: 'int' | 'pct' | 'text' = 'text', extra: { readOnly?: boolean; max?: number; title?: string } = {}) => (
    <input className={`in${bad.has(k) ? ' is-invalid' : ''}`} style={{ width: w }} value={String(draft[k] ?? '')} readOnly={extra.readOnly} title={extra.title} inputMode={t === 'int' ? 'numeric' : t === 'pct' ? 'decimal' : undefined} data-l={label}
      onChange={(e) => { const v = e.target.value; setBad((b) => { const n = new Set(b); n.delete(k); return n }); onRbdInput(k, v) }} />
  )
  const onRbdInput = (k: string, v: string) => {
    if (!editing) return
    if (editing.kind === 'rbd') {
      const r = rbds[editing.index]
      const g = groupFor({ cabin: String(draft.cabin ?? r.cabin), group: String(draft.group ?? r.group) }), go = g ? int(g.offerNumber) : 0
      setDraft((d) => {
        const n = { ...d, [k]: v }
        if (k === 'offerInput') n.offerPercent = pctOf(int(v), go)
        if (k === 'offerPercent' && editMode === '%') n.offerInput = String(Math.round((go * (parseFloat(v) || 0)) / 100))
        return n
      })
    } else if (editing.kind === 'group') {
      const g = groups[editing.index], cap = capOf(g.cabinRef)
      setDraft((d) => {
        const n = { ...d, [k]: v }
        if (k === 'offerNumber') { n.offerPercent = pctOf(int(v), cap); n.offer = String(int(v)) }
        if (k === 'offerPercent' && editMode === '%') { const x = Math.round((cap * (parseFloat(v) || 0)) / 100); n.offerNumber = String(x); n.offer = String(x) }
        return n
      })
    } else setD(k, v)
  }
  function rbdCell(c: Col, r: UiRbd, i: number, ed: boolean): ReactNode {
    const v = (ed ? draft[c.k] : r[c.k]) as string | boolean, w = c.w ?? 70
    switch (c.t) {
      case 'action': return rowBtns('rbd', i, ed)
      case 'cabin':
        if (!ed) return cabinLabel(String(v))
        return <select className="sel" style={{ width: 150 }} value={String(v)} onChange={(e) => { setDraft((d) => ({ ...d, cabin: e.target.value, group: groupsOf(e.target.value)[0]?.group ?? '' })) }}>{(ecoActive ? [ECON] : cabinOrder).map((o) => <option key={o} value={o}>{cabinLabel(o)}</option>)}</select>
      case 'group': {
        if (!ed) return v ? esc(v) : <span className="no">—</span>
        const gl = groupsOf(String(draft.cabin)); const opts = gl.length ? gl.map((g) => g.group) : ['']
        if (!opts.includes(String(v))) opts.push(String(v))
        return <select className={`sel${bad.has('group') ? ' is-invalid' : ''}`} style={{ width: 64 }} value={String(v)} onChange={(e) => setDraft((d) => { const g = groupFor({ cabin: String(d.cabin), group: e.target.value }); const go = g ? int(g.offerNumber) : 0; return { ...d, group: e.target.value, offerPercent: pctOf(int(d.offerInput), go) } })}>{opts.map((o) => <option key={o} value={o}>{o || '—'}</option>)}</select>
      }
      case 'rbd': return ed ? <select className={`sel${bad.has('rbd') ? ' is-invalid' : ''}`} style={{ width: 58 }} value={String(v)} onChange={(e) => setD('rbd', e.target.value)}>{(rbdCodes.includes(String(v)) ? rbdCodes : [String(v), ...rbdCodes]).map((o) => <option key={o}>{o}</option>)}</select> : <span className="bdg">{esc(v)}</span>
      case 'bool': return <input type="checkbox" checked={!!v} disabled={!ed} aria-label={c.l} onChange={(e) => setD(c.k, e.target.checked)} />
      case 'mode': return ed ? modeSel(c.k, String(v || '%')) : <span className="bdg">{esc(v || '%')}</span>
      case 'offerPct': {
        const g = ed ? groupFor({ cabin: String(draft.cabin), group: String(draft.group) }) : groupFor(r), p = ed ? String(draft.offerPercent) : pctOf(int(r.offerInput), g ? int(g.offerNumber) : 0)
        if (!ed) return p
        return inp('offerPercent', 76, 'Offer input %', 'pct', { readOnly: editMode === '#' || !g, title: 'Calculated from Offer Input # / group offer' })
      }
      case 'offerNum': {
        if (!ed) return <span className="mono">{esc(v)}</span>
        const max = maxOffer(String(draft.cabin), String(draft.group), r), ro = editMode === '%' && !!groupFor({ cabin: String(draft.cabin), group: String(draft.group) })
        return <>{inp('offerInput', 70, 'Offer input', 'int', { readOnly: ro })}{max !== Infinity && <span className="hintline">max {max}</span>}</>
      }
      case 'obOffer': {
        const rem = obRemaining(r, ed ? String(draft.cabin) : r.cabin), tot = obPool(ed ? String(draft.cabin) : r.cabin)
        if (!ed) return int(v) > 0 ? <span className="pill-ob">{int(v)}</span> : <>0</>
        return <>{inp('overbookOffer', 70, 'Overbook offer', 'int')}<span className="hintline">pool {rem}/{tot}</span></>
      }
      case 'pct': return ed ? inp(c.k, w, c.l, 'pct') : <>{esc(v)}</>
      case 'int': return ed ? inp(c.k, w, c.l, 'int') : c.cls ? <span className={c.cls}>{esc(v === '' ? '0' : v)}</span> : <>{esc(v === '' ? '0' : v)}</>
      default: {
        if (ed) return inp(c.k, w, c.l)
        if (c.fmt === 'partners') return <>{esc(v).split(/ (?=1U:)/).map((s, k) => <Fragment key={k}>{k > 0 && <br />}{k > 0 ? s : s}</Fragment>)}</>
        if (c.fmt === 'stamp') { const [a, ...b] = esc(v).split(' '); return <>{a}{b.length > 0 && <><br />{b.join(' ')}</>}</> }
        return c.cls ? <span className={c.cls}>{esc(v)}</span> : <>{esc(v)}</>
      }
    }
  }

  const toggleOption = (k: ColSec) => {
    if (busy('Finish editing before changing the visible columns.')) return
    const primary = editMode === '#' ? 'num' : 'pct'
    if ((k === 'num' || k === 'pct') && ui[k] && k === primary) { toast(`“${k === 'num' ? 'Offer in #' : 'Offer in %'}” is required while the edit mode is ${editMode}.`, 'warn'); return }
    persistUi({ ...ui, [k]: !ui[k] })
  }
  const setMode = (m: '%' | '#') => { if (editing) return; const n: Record<string, boolean | string> = { ...ui, editMode: m }; if (m === '#') n.num = true; else n.pct = true; persistUi(n); toast(m === '#' ? 'Edit mode #: type seat counts — percentages are calculated.' : 'Edit mode %: type percentages — seat counts are calculated.', 'info') }
  const dockState = editing ? ['editing', 'Editing a row — press Enter to save or Esc to cancel'] : metaDirty() ? ['dirty', 'Template details have unsaved changes'] : ['', 'All changes saved']
  const usedAll = cabins.length >= cabinOrder.length && cabinOrder.length > 0

  return (
    <div className="ot-page ot-settings">
      <div className="ot-inner">
        <div className="page">
          <section className="card hero">
            <div className="hero-top">
              <nav className="crumbs" aria-label="Breadcrumb"><Link to="/aircraft/offer-templates">Offer Templates</Link><i className="fa-solid fa-chevron-right" /><span>{meta.name || 'Settings'}</span></nav>
              <div className="hero-actions">
                {P.fromPreview && P.source !== 'flightSchedule' && <button className="btn btn-accent" disabled={ecoActive} title={ecoActive ? 'All Economy is already active' : ''} onClick={() => { if (busy()) return; if (!cabins.length) { toast('Please add at least one cabin before declaring All Economy.', 'warn'); return } if (!cabinOf(ECON)) { toast(`${cabinLabel(ECON)} cabin not found. Please add it first.`, 'warn'); return } setEcoForm({ start: today(), end: '', err: '' }); setEcoOpen(true) }}><i className="fa-solid fa-plane-circle-check" /> All Economy</button>}
                <button className="btn btn-ghost" onClick={() => setLogOpen(true)}><i className="fa-solid fa-clock-rotate-left" /> Activity Logs</button>
                <button className="btn btn-ghost" onClick={goBack}><i className="fa-solid fa-arrow-left" /> Back to Template</button>
              </div>
            </div>
            <div className="hero-title">
              <div className="hero-icon"><i className="fa-solid fa-sliders" /></div>
              <div><h1>{P.fromPreview ? 'Edit Offers' : 'Edit Offer Template'}</h1><p>Define cabins, offer groups and RBD allocations for this template.</p></div>
              <div className={`meta-inline${metaDirty() ? ' dirty' : ''}`}>
                <div className="field"><label htmlFor="templateIdField">Template ID</label><input className="in" id="templateIdField" readOnly tabIndex={-1} value={template.id} style={{ fontWeight: 700, textAlign: 'center' }} /></div>
                <div className="field"><label htmlFor="templateName">Template Name</label><input className="in" id="templateName" maxLength={120} autoComplete="off" value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} /></div>
                <div className="field"><label htmlFor="templateCategory">Category</label><input className="in" id="templateCategory" maxLength={80} autoComplete="off" placeholder="e.g. Eid Flight, Seasonal" value={meta.category} onChange={(e) => setMeta({ ...meta, category: e.target.value })} /></div>
                <div className="field"><label>Status</label>
                  <div className="seg" role="group" aria-label="Status">
                    <button type="button" className={`good${meta.status === 'active' ? ' on' : ''}`} onClick={() => setMeta({ ...meta, status: 'active' })}><i className="fa-solid fa-circle-check" /> Active</button>
                    <button type="button" className={`bad${meta.status === 'inactive' ? ' on' : ''}`} onClick={() => setMeta({ ...meta, status: 'inactive' })}><i className="fa-solid fa-circle-pause" /> Not Active</button>
                  </div>
                </div>
              </div>
            </div>
            {P.fromPreview && (
              <div className="flight-info">
                <div className="fi-item"><i className="fa-solid fa-plane" /><div><small>Flight</small><b>{P.flight || '—'}</b></div></div>
                <div className="fi-item"><i className="fa-solid fa-route" /><div><small>Route</small><b>{P.route || '—'}</b></div></div>
                <div className="fi-item"><i className="fa-solid fa-calendar-days" /><div><small>Date Range</small><b>{P.dateRange || '—'}</b></div></div>
                <div className="fi-item"><i className="fa-solid fa-sun" /><div><small>Operating Days</small><b>{P.opDays || '—'}</b></div></div>
              </div>
            )}
            <div className="kpis" aria-live="polite">
              {kpi('var(--primary)', 'fa-couch', cabins.length, 'Cabins', cabins.length ? cabins.map((c) => c.cabin).join(' · ') : 'None added yet')}
              {kpi('#0ea5e9', 'fa-people-group', totalCap.toLocaleString(), 'Total capacity', 'seats across all cabins')}
              {kpi('#8b5cf6', 'fa-layer-group', groups.length, 'Offer groups', cabins.length ? `${(groups.length / cabins.length).toFixed(1)} per cabin` : '—')}
              {kpi('#0d9488', 'fa-ticket', rbds.length, 'RBDs', `${new Set(rbds.map((r) => r.rbd)).size} distinct classes`)}
              {kpi('var(--success)', 'fa-chart-pie', ap + '%', 'Offer allocation', `${alloc.toLocaleString()} of ${totalCap.toLocaleString()} seats · overbook ${obUsed}/${obTotal}`)}
            </div>
          </section>

          {eco && (
            <div className="banner">
              <i className="fa-solid fa-plane-circle-check big" />
              <div><b>All Economy is active</b><p>{eco.start} → {eco.end} · all other cabins are locked and merged into {cabinLabel(ECON)}. The previous setup returns automatically after the end date.</p></div>
              <button className="btn btn-accent btn-sm" onClick={revokeEco}><i className="fa-solid fa-rotate-left" /> Revoke</button>
            </div>
          )}

          <section className="card" id="cabinsCard">
            <div className="step-h"><div className="step-no">1</div><div className="grow"><h2>Cabins</h2></div><div className="tools"><button className="btn btn-primary" disabled={ecoActive || usedAll} title={ecoActive ? 'Disabled while All Economy is active' : usedAll ? 'All cabin types are already added' : ''} onClick={addCabin}><i className="fa-solid fa-plus" /> Add cabin</button></div></div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Action</th><th className="l">Cabin</th><th>Capacity</th><th>Ignore For<br />Limit To Leg</th><th>Overbook<br />Offer</th><th>WL<br />Offer</th><th>Booked Seats<br />for Simulation</th><th>Offer<br />Allocation</th></tr></thead>
                <tbody>
                  {!cabins.length && <tr><td colSpan={8} style={{ padding: 0 }}><div className="empty"><div className="ei"><i className="fa-solid fa-couch" /></div><b>No cabins yet</b><p>Add your first cabin to start building this offer template.</p></div></td></tr>}
                  {cabins.map((c, i) => {
                    const ed = editing?.kind === 'cabin' && editing.index === i, lock = isLocked(c)
                    const cls = [ed ? 'edit' : '', !ed && selCabin === c.cabin ? 'sel' : '', lock ? 'locked' : ''].join(' ')
                    const click = () => { if (ed) return; if (busy('Finish editing before switching cabins.')) return; setSelCabin(c.cabin); setSelGroup(null); setSelRbd(null) }
                    if (ed) {
                      const used = cabins.filter((_, k) => k !== i).map((x) => x.cabin)
                      return (
                        <tr key={i} className={cls} onKeyDown={rowKeys('cabin', i)}>
                          <td>{rowBtns('cabin', i, true)}</td>
                          <td className="l"><select className="sel" disabled={lock} value={String(draft.cabin)} onChange={(e) => setD('cabin', e.target.value)}>{cabinOrder.map((o) => <option key={o} value={o} disabled={used.includes(o)}>{cabinLabel(o)}</option>)}</select></td>
                          <td>{inp('capacity', 90, 'Capacity', 'int')}</td>
                          <td><input type="checkbox" checked={!!draft.ignoreLeg} disabled={lock} onChange={(e) => setD('ignoreLeg', e.target.checked)} /></td>
                          <td>{inp('overbook', 90, 'Overbook offer', 'int')}</td>
                          <td>{esc(c.waitingList)}</td><td>{esc(c.bookedSeats)}</td><td>{cabinAllocation(c)}</td>
                        </tr>
                      )
                    }
                    return (
                      <tr key={i} className={cls} onClick={click}>
                        <td>{rowBtns('cabin', i, false, lock)}</td>
                        <td className="l"><b>{cabinLabel(c.cabin)}</b>{lock && <> <i className="fa-solid fa-lock" style={{ color: 'var(--faint)', fontSize: 11 }} title="Locked by All Economy" /></>}</td>
                        <td className="mono">{int(c.capacity).toLocaleString()}</td>
                        <td><input type="checkbox" checked={c.ignoreLeg} disabled readOnly /></td>
                        <td>{int(c.overbook)}</td><td>{int(c.waitingList)}</td><td>{int(c.bookedSeats)}</td><td>{cabinAllocation(c)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card" id="groupsCard">
            <div className="step-h">
              <div className="step-no">2</div>
              <div className="grow"><h2>Groups {selCabin && <span className="chip primary" style={{ marginLeft: 6 }}><i className="fa-solid fa-couch" /> {cabinLabel(selCabin)}</span>}</h2></div>
              <div className="tools">
                <span className="lbl" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.5px' }}>Edit mode</span>
                <div className="seg" role="group" aria-label="Edit mode">
                  <button type="button" className={editMode === '%' ? 'on' : ''} disabled={!!editing} title="Type percentages – seat counts are calculated" onClick={() => setMode('%')}>%</button>
                  <button type="button" className={editMode === '#' ? 'on' : ''} disabled={!!editing} title="Type seat counts – percentages are calculated" onClick={() => setMode('#')}>#</button>
                </div>
                <button className="btn btn-primary" disabled={!cabins.length} onClick={addGroup}><i className="fa-solid fa-plus" /> Add Group</button>
              </div>
            </div>
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>Action</th><th>Group</th><th className="l">Name</th><th>Offer<br />input %</th><th>Offer<br />input #</th><th>Mode</th><th>Offer</th><th>Nesting<br />Type</th><th>Transfer Seats to<br />Nesting Group</th><th>Transfer Seats X<br />Minutes Before<br />Flight</th><th>Transfer Available<br />Seats (from closed<br />PRBDs)</th></tr></thead>
                <tbody>
                  {!cabins.length && <tr><td colSpan={11} style={{ padding: 0 }}><div className="empty"><div className="ei"><i className="fa-solid fa-layer-group" /></div><b>Add a cabin first</b><p>Groups are created inside a cabin.</p></div></td></tr>}
                  {!!cabins.length && !visibleGroups().length && <tr><td colSpan={11} style={{ padding: 0 }}><div className="empty"><div className="ei"><i className="fa-solid fa-layer-group" /></div><b>No groups in this cabin</b><p>Click “Add Group” to split the capacity into offer groups.</p></div></td></tr>}
                  {!!cabins.length && visibleGroups().map((g) => {
                    const i = groups.indexOf(g), ed = editing?.kind === 'group' && editing.index === i, first = isFirstGroup(g)
                    const cls = [ed ? 'edit' : '', g.key === selGroup ? 'sel' : ''].join(' ')
                    if (ed) {
                      const roPct = first || editMode === '#', roNum = first || editMode === '%'
                      return (
                        <tr key={g.key} className={cls} onKeyDown={rowKeys('group', i)}>
                          <td>{rowBtns('group', i, true)}</td>
                          <td><span className="grpnum">{g.group}</span></td>
                          <td className="l"><input className="in" style={{ width: 150 }} maxLength={60} value={String(draft.name)} onChange={(e) => setD('name', e.target.value)} /></td>
                          <td>{inp('offerPercent', 84, 'Offer input %', 'pct', { readOnly: roPct })}{first && <span className="hintline">balances automatically</span>}</td>
                          <td>{inp('offerNumber', 84, 'Group offer', 'int', { readOnly: roNum })}</td>
                          <td>{modeSel('mode', String(draft.mode))}</td>
                          <td><input className="in" readOnly style={{ width: 70 }} value={String(draft.offer)} /></td>
                          <td><select className="sel" style={{ width: 140 }} value={String(draft.nestingType)} onChange={(e) => setD('nestingType', e.target.value)}>{NESTING.map((o) => <option key={o}>{o}</option>)}</select></td>
                          <td>{inp('transferSeats', 70, 'Transfer seats', 'int')}</td>
                          <td>{inp('transferMinutes', 70, 'Transfer minutes', 'int')}</td>
                          <td><input type="checkbox" checked={!!draft.transferAvailable} onChange={(e) => setD('transferAvailable', e.target.checked)} /></td>
                        </tr>
                      )
                    }
                    return (
                      <tr key={g.key} className={cls} onClick={() => { if (busy('Finish editing before selecting another group.')) return; setSelGroup(selGroup === g.key ? null : g.key); setSelRbd(null) }}>
                        <td>{rowBtns('group', i, false)}</td>
                        <td><span className="grpnum">{g.group}</span></td><td className="l"><b>{g.name}</b></td>
                        <td>{g.offerPercent || '0.00%'}</td><td className="mono">{int(g.offerNumber)}</td><td><span className="bdg">{g.mode || '%'}</span></td><td>{int(g.offer)}</td>
                        <td>{g.nestingType || 'No Nesting'}</td><td>{int(g.transferSeats)}</td><td>{int(g.transferMinutes)}</td>
                        <td><input type="checkbox" checked={g.transferAvailable} disabled readOnly aria-label="Transfer Available Seats" /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card" id="rbdCard">
            <div className="step-h">
              <div className="step-no">3</div>
              <div className="grow"><h2>RBDs {selCabin && <span className="chip primary" style={{ marginLeft: 6 }}><i className="fa-solid fa-couch" /> {selCabin}{selGroupObj ? ' · Group ' + selGroupObj.group : ' · all groups'}</span>}</h2></div>
              <div className="tools"><button className="btn btn-primary" disabled={!(selGroup || selCabin)} onClick={addRbd}><i className="fa-solid fa-plus" /> Add RBD</button></div>
            </div>
            <div className="opts" role="group" aria-label="Visible RBD columns">
              {OPTION_CHIPS.filter((o) => o.k !== 'gds' || gdsAllowed).map((o) => (
                <span key={o.k} className={`opt${ui[o.k] ? ' on' : ''}`} role="checkbox" aria-checked={!!ui[o.k]} tabIndex={0} onClick={() => toggleOption(o.k)} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggleOption(o.k) } }}><span className="tick"><i className="fa-solid fa-check" /></span>{o.l}</span>
              ))}
              <span className="opt fixed" title="Always enabled"><span className="tick" style={{ background: 'var(--faint)', borderColor: 'var(--faint)', color: '#fff' }}><i className="fa-solid fa-lock" /></span>Allow Offer to Exceed Capacity</span>
            </div>
            <div className="tbl-wrap tall rbd-wrap">
              <table className="tbl">
                <thead>
                  <tr>{activeCols.map((c) => { const f = formatHeader(c.l); const w = c.t === 'action' ? ACTION_COL_W : c.t === 'cabin' ? '167px' : headerWidth(f); return <th key={c.k} className={c.t === 'cabin' ? 'l' : ''} title={c.l} style={{ ...(c.t === 'action' ? { width: w, maxWidth: w } : {}), minWidth: w }} dangerouslySetInnerHTML={{ __html: f }} /> })}</tr>
                </thead>
                <tbody>
                  {!selCabin && <tr><td colSpan={activeCols.length} style={{ padding: 0 }}><div className="empty"><div className="ei"><i className="fa-solid fa-hand-pointer" /></div><b>Select a cabin</b><p>Pick a cabin above to view its RBDs.</p></div></td></tr>}
                  {selCabin && !visRbds.length && <tr><td colSpan={activeCols.length} style={{ padding: 0 }}><div className="empty"><div className="ei"><i className="fa-solid fa-ticket" /></div><b>{selGroupObj ? 'No RBDs in Group ' + selGroupObj.group : 'No RBDs in this cabin yet'}</b><p>{selGroupObj ? 'Click “Add RBD” to create one.' : 'Select a group, or click “Add RBD” to add one to the cabin.'}</p></div></td></tr>}
                  {selCabin && visRbds.map((r) => {
                    const i = rbds.indexOf(r), ed = editing?.kind === 'rbd' && editing.index === i
                    return (
                      <tr key={i} className={`${ed ? 'edit' : ''} ${selRbd === i ? 'sel' : ''}`} onKeyDown={rowKeys('rbd', i)} onClick={(e) => { if (ed || (e.target as HTMLElement).closest('input,select,button,label,a')) return; if (busy('Finish editing before selecting another RBD.')) return; setSelRbd(i) }}>
                        {activeCols.map((c) => <td key={c.k} className={c.t === 'cabin' ? 'l' : ''}>{rbdCell(c, r, i, ed)}</td>)}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <div className="dock">
            <div className={`state ${dockState[0]}`}><span className="dot" /><span>{dockState[1]}</span></div>
            <div className="sp" />
            <button className="btn btn-up" title="Move the selected RBD up" disabled={!visRbds.length || (selRbd !== null && visRbds[0] === rbds[selRbd]) || !!editing} onClick={() => moveRbd(-1)}><i className="fa-solid fa-arrow-up" /> Up</button>
            <button className="btn btn-down" title="Move the selected RBD down" disabled={!visRbds.length || (selRbd !== null && visRbds[visRbds.length - 1] === rbds[selRbd]) || !!editing} onClick={() => moveRbd(1)}><i className="fa-solid fa-arrow-down" /> Down</button>
            <button className="btn btn-ghost" onClick={doReset}><i className="fa-solid fa-rotate-left" /> Reset</button>
            <button className="btn btn-primary" disabled={saveAlloc.isPending} onClick={doSave}><i className="fa-solid fa-floppy-disk" /> Save changes</button>
          </div>
        </div>
      </div>

      {dlg && (
        <div className="modal open" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && settle(false)}>
          <div className="dialog">
            <div className={`dlg-h${dlg.tone === 'danger' ? ' danger' : dlg.tone === 'warn' ? ' warn' : ''}`}><div className="di"><i className={`fa-solid ${dlg.icon}`} /></div><div><h3>{dlg.title}</h3></div></div>
            <div className="dlg-b">{dlg.body}</div>
            <div className="dlg-f"><button className="btn btn-ghost" onClick={() => settle(false)}>Cancel</button><button className={`btn ${dlg.tone === 'danger' ? 'btn-danger' : 'btn-primary'}`} onClick={() => settle(true)}>{dlg.ok}</button></div>
          </div>
        </div>
      )}

      {ecoOpen && (
        <div className="modal open" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && setEcoOpen(false)}>
          <div className="dialog">
            <div className="dlg-h warn"><div className="di"><i className="fa-solid fa-plane-circle-check" /></div><div><h3>Declare All Economy</h3><p>Temporary single-cabin configuration</p></div><button className="x" aria-label="Close" onClick={() => setEcoOpen(false)}><i className="fa-solid fa-xmark" /></button></div>
            <div className="dlg-b">
              <b>Confirm All Economy declaration</b>
              <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 13 }}>All other cabins are merged into <b>{cabinLabel(ECON)}</b> and locked. When the period ends — or when you revoke it — the previous configuration is restored automatically.</p>
              <div className="grid2">
                <div className="field"><label htmlFor="ecoStart">Start date *</label><input className="in" type="date" id="ecoStart" min={today()} value={ecoForm.start} onChange={(e) => setEcoForm({ ...ecoForm, start: e.target.value })} /></div>
                <div className="field"><label htmlFor="ecoEnd">End date *</label><input className="in" type="date" id="ecoEnd" min={today()} value={ecoForm.end} onChange={(e) => setEcoForm({ ...ecoForm, end: e.target.value })} /></div>
              </div>
              <div className="err">{ecoForm.err}</div>
              <div className="note"><i className="fa-solid fa-triangle-exclamation" /><span>This changes capacities, groups and RBDs for this template.</span></div>
            </div>
            <div className="dlg-f"><button className="btn btn-ghost" onClick={() => setEcoOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={declareEco}><i className="fa-solid fa-check" /> Confirm</button></div>
          </div>
        </div>
      )}

      {logOpen && <LogModal templateId={template.id} onClose={() => setLogOpen(false)} />}

      <div className="ot-toasts" id="toasts" aria-live="polite">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.type}`}><i className={`fa-solid ${({ success: 'fa-circle-check', error: 'fa-circle-xmark', warn: 'fa-triangle-exclamation', info: 'fa-circle-info' })[t.type]}`} /><div>{t.msg.split('\n').map((l, k) => <Fragment key={k}>{k > 0 && <br />}{l}</Fragment>)}</div></div>)}
      </div>
    </div>
  )
}

const catOf = (a: string) => (a === 'create' ? 'add' : a === 'delete' ? 'del' : 'edit')
const TAGS: Record<string, [string, string]> = { add: ['add', 'fa-plus-circle'], edit: ['edit', 'fa-pen-to-square'], del: ['del', 'fa-trash-can'] }
const ACTION_TEXT: Record<string, string> = { create: 'Creation', update: 'Modification', status: 'Status Change', delete: 'Deletion' }
const ago = (d: Date) => { const m = Math.floor((Date.now() - d.getTime()) / 60000); if (m < 1) return 'Just now'; if (m < 60) return m + 'm ago'; const h = Math.floor(m / 60); return h < 24 ? h + 'h ago' : Math.floor(h / 24) + 'd ago' }

function LogModal({ templateId, onClose }: { templateId: number; onClose: () => void }) {
  const [filter, setFilter] = useState('all')
  const [scope, setScope] = useState<'this' | 'all'>('this')
  const [term, setTerm] = useState('')
  const q = useQuery({ queryKey: ['activity-logs', OFFER_ENTITY, '', scope === 'this' ? String(templateId) : 'all'], queryFn: () => activityLogsApi.list(OFFER_ENTITY, '', scope === 'this' ? String(templateId) : undefined) })
  const rows = (q.data ?? []).filter((l) => (filter === 'all' || catOf(l.action) === filter) && (!term.trim() || `${ACTION_TEXT[l.action]} ${l.details} ${l.user}`.toLowerCase().includes(term.trim().toLowerCase()))).slice(0, 200)
  const last = rows[0]
  return (
    <div className="modal open" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog wide">
        <div className="dlg-h"><div className="di"><i className="fa-solid fa-clock-rotate-left" /></div><div><h3>Activity Logs</h3><p>Audit trail of template changes</p></div><button className="x" aria-label="Close" onClick={onClose}><i className="fa-solid fa-xmark" /></button></div>
        <div className="log-stats">
          <span>Showing <b>{rows.length}</b> of <b>{rows.length}</b> events</span>
          <span>Last activity: <b>{last ? new Date(last.timestamp).toLocaleString('en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: true }) : '—'}</b></span>
          <span>Most recent action: <b>{last ? ACTION_TEXT[last.action] : '—'}</b></span>
        </div>
        <div className="log-tools">
          <div className="seg">{[['all', 'All'], ['add', 'Added'], ['edit', 'Edited'], ['del', 'Deleted']].map(([v, l]) => <button key={v} className={filter === v ? 'on' : ''} onClick={() => setFilter(v)}>{l}</button>)}</div>
          <div className="seg"><button className={scope === 'this' ? 'on' : ''} onClick={() => setScope('this')}>This template</button><button className={scope === 'all' ? 'on' : ''} onClick={() => setScope('all')}>All templates</button></div>
          <input className="in" placeholder="Search logs…" type="search" value={term} onChange={(e) => setTerm(e.target.value)} />
        </div>
        <div className="log-scroll">
          {rows.length > 0 && (
            <table className="log">
              <thead><tr><th style={{ width: '34%' }}>#&nbsp; Timestamp</th><th style={{ width: '16%' }}>Action</th><th style={{ width: '18%' }}>Updated by</th><th>Details</th></tr></thead>
              <tbody>
                {rows.map((l, i) => {
                  const d = new Date(l.timestamp), t = TAGS[catOf(l.action)], adm = /admin/i.test(l.user || 'admin')
                  return (
                    <tr key={l.id}>
                      <td><span className="when" style={{ display: 'flex', gap: 10, alignItems: 'center' }}><span className="bdg" style={{ background: '#eef2fa', color: '#7a8faf', borderRadius: 4, padding: '2px 6px', fontSize: 11, fontWeight: 700 }}>{i + 1}</span><span><b>{d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}</b><small><i className="fa-regular fa-clock" /> {ago(d)}</small></span></span></td>
                      <td><span className={`tag ${t[0]}`}><i className={`fa-solid ${t[1]}`} /> {ACTION_TEXT[l.action]}</span></td>
                      <td><span className={`tag user ${adm ? 'adm' : ''}`}><i className={`fa-solid ${adm ? 'fa-user-shield' : 'fa-user'}`} /> {l.user || 'admin'}</span></td>
                      <td>{l.details || <span style={{ color: '#ccc' }}>—</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {rows.length === 0 && <div className="empty"><div className="ei"><i className="fa-solid fa-clipboard-list" /></div><b>No activity yet</b><p>Changes made to this template will appear here.</p></div>}
        </div>
        <div className="dlg-f" style={{ justifyContent: 'space-between', alignItems: 'center' }}><span style={{ fontSize: 12, color: 'var(--faint)' }}><i className="fa-solid fa-shield-halved" /> Logs are read-only</span><button className="btn btn-ghost" onClick={onClose}>Close</button></div>
      </div>
    </div>
  )
}
