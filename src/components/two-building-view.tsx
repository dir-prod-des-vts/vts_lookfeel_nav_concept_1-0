import * as React from "react"
import { AlertCircleIcon, RotateCcwIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { floors as VTS_FLOORS, FLOORS_BY_ASSET } from "@/components/stacking-plan"
import { ASSETS } from "@/App"
import { cn } from "@/lib/utils"
import { applyMoves, assetOfKey, buildSlots, moveProblem, summarize, type Move, type Slot } from "@/lib/stack-moves"

// Compare buildings: two stacks side by side. Pick a tenant in one building and move it to a vacant space
// in the other, then read the before and after occupancy and in-place rent. A what-if held in memory only.

const floorsFor = (id: string) => (id === "vts-tower" ? VTS_FLOORS : FLOORS_BY_ASSET[id])
const usd = (n: number) => `$${Math.round(n).toLocaleString()}`
const pct = (n: number) => `${(n * 100).toFixed(1)}%`

function BuildingColumn({ assetId, slots, map, moves, selected, targets, onSelect, onMove, onAssetChange, assetItems, otherAssetId }: {
  assetId: string
  slots: Slot[]
  map: ReturnType<typeof applyMoves>
  moves: Move[]
  selected: string | null
  targets: Set<string>
  onSelect: (key: string | null) => void
  onMove: (to: string) => void
  onAssetChange: (id: string) => void
  assetItems: { value: string; label: string }[]
  otherAssetId: string
}) {
  const mine = slots.filter(s => s.assetId === assetId)
  const byFloor = [...new Set(mine.map(s => s.floor))].sort((a, b) => b - a)
  const movedIn = new Set(moves.map(m => m.to))
  const fromOther = selected ? assetOfKey(selected) !== assetId : false
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card" aria-label="Building stack">
      <div className="border-b border-border p-3">
        <Select items={assetItems} value={assetId} onValueChange={v => { if (v) onAssetChange(String(v)) }}>
          <SelectTrigger size="sm" className="w-full" aria-label="Building"><SelectValue /></SelectTrigger>
          <SelectContent>
            {assetItems.map(i => <SelectItem key={i.value} value={i.value} disabled={i.value === otherAssetId}>{i.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="max-h-[32rem] overflow-y-auto">
        {byFloor.map(fl => (
          <div key={fl} className="flex border-b border-border last:border-b-0">
            <div className="flex w-14 shrink-0 items-center justify-center border-r border-border bg-muted/20 text-xs font-semibold tabular-nums text-foreground">Fl. {fl}</div>
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5 p-1.5">
              {mine.filter(s => s.floor === fl).map(s => {
                const occ = map[s.key]
                const isSel = selected === s.key
                const isTarget = targets.has(s.key)
                const tooSmall = fromOther && !occ && !isTarget
                return (
                  <Button
                    key={s.key}
                    variant={isSel ? "secondary" : "outline"}
                    size="sm"
                    draggable={!!occ}
                    onDragStart={e => { if (occ) { e.dataTransfer.setData("text/plain", s.key); onSelect(s.key) } }}
                    onDragOver={e => { if (isTarget) e.preventDefault() }}
                    onDrop={e => { if (isTarget) { e.preventDefault(); onMove(s.key) } }}
                    onClick={() => { if (isTarget) onMove(s.key); else if (occ) onSelect(isSel ? null : s.key) }}
                    disabled={!occ && !isTarget}
                    aria-pressed={isSel}
                    className={cn("h-auto min-w-24 max-w-full flex-col items-start gap-0 px-2 py-1.5 text-left", isTarget && "border-primary ring-2 ring-primary/40", isSel && "ring-2 ring-primary", tooSmall && "border-destructive/60 bg-destructive/5")}
                  >
                    <span className="max-w-full truncate text-xs font-semibold">{occ ? occ.tenant : "Vacant"}</span>
                    <span className="text-xxs font-normal text-muted-foreground">Suite {s.suite} · {s.sf.toLocaleString()} sf</span>
                    {movedIn.has(s.key) && <span className="text-xxs font-medium text-primary">Moved in</span>}
                    {tooSmall && <span className="text-xxs font-medium text-destructive">Too small</span>}
                  </Button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function TwoBuildingView({ initialAssetId }: { initialAssetId: string }) {
  const options = ASSETS.filter(a => floorsFor(a.id))
  const assetItems = options.map(a => ({ value: a.id, label: a.name }))
  const [aId, setAId] = React.useState(options.some(a => a.id === initialAssetId) ? initialAssetId : options[0].id)
  const [bId, setBId] = React.useState(() => (options.find(a => a.id !== initialAssetId) ?? options[1]).id)
  const [moves, setMoves] = React.useState<Move[]>([])
  const [selected, setSelected] = React.useState<string | null>(null)
  const [targetKey, setTargetKey] = React.useState<string | null>(null)

  const nameOf = (id: string) => ASSETS.find(a => a.id === id)?.name ?? id
  const slots = React.useMemo(() => [aId, bId].flatMap(id => buildSlots(id, nameOf(id), floorsFor(id))), [aId, bId]) // eslint-disable-line react-hooks/exhaustive-deps
  const before = React.useMemo(() => applyMoves(slots, []), [slots])
  const after = React.useMemo(() => applyMoves(slots, moves), [slots, moves])

  const targets = React.useMemo(() => new Set(selected ? slots.filter(s => !moveProblem(slots, after, selected, s.key)).map(s => s.key) : []), [slots, after, selected])
  const targetItems = [...targets].map(k => { const s = slots.find(x => x.key === k)!; return { value: k, label: `${nameOf(s.assetId)}, Suite ${s.suite}, ${s.sf.toLocaleString()} sf` } })
  const selectedOcc = selected ? after[selected] : null

  const reset = () => { setMoves([]); setSelected(null); setTargetKey(null) }
  const changeAsset = (side: "a" | "b", id: string) => { if (side === "a") setAId(id); else setBId(id); reset() }
  const doMove = (to: string) => {
    if (!selected || moveProblem(slots, after, selected, to)) return
    setMoves(m => [...m, { from: selected, to }])
    setSelected(null); setTargetKey(null)
  }
  const undoLast = () => setMoves(m => m.slice(0, -1))

  const rows = [aId, bId].map(id => ({ id, name: nameOf(id), b: summarize(slots, before, id), a: summarize(slots, after, id) }))

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border/70 bg-card/70 backdrop-blur-md dark:bg-card/80">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
        {selectedOcc ? (
          <>
            {targetItems.length === 0 ? (
              <span role="alert" className="flex items-center gap-1.5 text-sm font-medium text-destructive"><AlertCircleIcon className="size-4 shrink-0" />No vacant space fits {selectedOcc.tenant} ({selectedOcc.sf.toLocaleString()} sf).</span>
            ) : (
              <span className="text-sm text-foreground"><span className="font-medium">{selectedOcc.tenant}</span> · {selectedOcc.sf.toLocaleString()} sf. Choose a vacant space in {nameOf(assetOfKey(selected!) === aId ? bId : aId)}.</span>
            )}
            {targetItems.length > 0 && (
              <>
                <Select items={targetItems} value={targetKey ?? ""} onValueChange={v => setTargetKey(v ? String(v) : null)}>
                  <SelectTrigger size="sm" className="w-72" aria-label="Move to"><SelectValue placeholder="Move to a vacant space" /></SelectTrigger>
                  <SelectContent>{targetItems.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
                </Select>
                <Button size="sm" disabled={!targetKey} onClick={() => targetKey && doMove(targetKey)}>Move</Button>
              </>
            )}
          </>
        ) : (
          <span className="text-sm text-muted-foreground">Select a tenant, then choose a vacant space in the other building.</span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={undoLast} disabled={moves.length === 0}>Undo last move</Button>
          <Button size="sm" variant="outline" onClick={reset} disabled={moves.length === 0 && !selected}><RotateCcwIcon data-icon="inline-start" />Reset</Button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 lg:grid-cols-2">
        <BuildingColumn assetId={aId} slots={slots} map={after} moves={moves} selected={selected} targets={targets} onSelect={setSelected} onMove={doMove} onAssetChange={id => changeAsset("a", id)} assetItems={assetItems} otherAssetId={bId} />
        <BuildingColumn assetId={bId} slots={slots} map={after} moves={moves} selected={selected} targets={targets} onSelect={setSelected} onMove={doMove} onAssetChange={id => changeAsset("b", id)} assetItems={assetItems} otherAssetId={aId} />
      </div>

      <div className="border-t border-border p-3">
        <h3 className="mb-2 text-sm font-semibold text-foreground">Reprojection</h3>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Building</TableHead>
              <TableHead className="text-right">Occupancy before</TableHead>
              <TableHead className="text-right">Occupancy after</TableHead>
              <TableHead className="text-right">In-place rent before</TableHead>
              <TableHead className="text-right">In-place rent after</TableHead>
              <TableHead className="text-right">Rent change</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(r => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell className="text-right tabular-nums">{pct(r.b.occupancy)}</TableCell>
                <TableCell className="text-right tabular-nums">{pct(r.a.occupancy)}</TableCell>
                <TableCell className="text-right tabular-nums">{usd(r.b.annualRent)}</TableCell>
                <TableCell className="text-right tabular-nums">{usd(r.a.annualRent)}</TableCell>
                <TableCell className="text-right tabular-nums">{r.a.annualRent - r.b.annualRent >= 0 ? "+" : "-"}{usd(Math.abs(r.a.annualRent - r.b.annualRent))}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-2 text-xs text-muted-foreground">Occupancy is leased area over total area. In-place rent is annual base rent. Expenses are not modeled. {moves.length} {moves.length === 1 ? "move" : "moves"} applied. Real lease and space data do not change.</p>
      </div>
    </div>
  )
}
