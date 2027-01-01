import * as React from "react"
import { FileUp, Paperclip, X } from "lucide-react"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { DocVaultUploadDialog } from "@/components/doc-upload/doc-vault-upload-dialog"
import { SHELL_NAME_TO_VAULT_ID } from "@/api/doc-vault/adapters"
import { DEAD_REASONS, DOC_STAGES, TEAM_MEMBERS } from "@/lib/deals-meta"
import type { Deal } from "@/components/deals-page"

export const DEAD_STAGE = "Dead"

export interface StageChange {
  stage: string
  comment: string
  mentions: string[]
  files: string[]
  reasons: string[]
}

const MAX_FILES = 5

/** The @name being typed at the end of the text, if any. */
const mentionQuery = (text: string) => /(^|\s)@([A-Za-z ]{0,20})$/.exec(text)?.[2] ?? null

/**
 * Change stage dialog. Takes a comment with @mentions and attachments. Moving to dead needs at least one reason.
 * Stages that usually come with paperwork offer a doc vault upload.
 */
export function StageChangeDialog({ open, deals, stages, initialStage, lockedCount, onCancel, onConfirm }: {
  open: boolean
  deals: Deal[]
  /** Stages a deal can be moved to, besides dead. */
  stages: string[]
  initialStage: string
  lockedCount: number
  onCancel: () => void
  onConfirm: (change: StageChange) => void
}) {
  const [stage, setStage] = React.useState(initialStage)
  const [comment, setComment] = React.useState("")
  const [files, setFiles] = React.useState<string[]>([])
  const [reasons, setReasons] = React.useState<string[]>([])
  const [vaultOpen, setVaultOpen] = React.useState(false)
  const [vaultDone, setVaultDone] = React.useState(false)
  const fileRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!open) return
    setStage(initialStage); setComment(""); setFiles([]); setReasons([]); setVaultDone(false)
  }, [open, initialStage])

  const dead = stage === DEAD_STAGE
  const needsDocs = DOC_STAGES.includes(stage)
  const query = mentionQuery(comment)
  const suggestions = query === null ? [] : TEAM_MEMBERS.filter(n => n.toLowerCase().startsWith(query.trim().toLowerCase())).slice(0, 4)
  const mentions = TEAM_MEMBERS.filter(n => comment.includes(`@${n}`))
  const title = deals.length === 1 ? "this deal" : `${deals.length} deals`
  const canSubmit = !(dead && reasons.length === 0) && lockedCount < deals.length

  function pickMention(name: string) {
    setComment(prev => prev.replace(/(^|\s)@([A-Za-z ]{0,20})$/, (_m, lead: string) => `${lead}@${name} `))
  }
  function toggleReason(r: string, on: boolean) {
    setReasons(prev => (on ? [...prev, r] : prev.filter(x => x !== r)))
  }
  function addFiles(list: FileList | null) {
    if (!list) return
    setFiles(prev => [...prev, ...Array.from(list).map(f => f.name)].slice(0, MAX_FILES))
    if (fileRef.current) fileRef.current.value = ""
  }

  return (
    <>
      <Dialog open={open && !vaultOpen} onOpenChange={o => { if (!o) onCancel() }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{dead ? "Move to dead" : "Change stage"}</DialogTitle>
            <DialogDescription>
              {dead ? `Dead deals leave the active pipeline. Tell the team why ${title === "this deal" ? "this deal is" : "these deals are"} dead.` : `Move ${title} to a new stage and leave a note for the team.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="stage-change-select">New stage</Label>
              <Select value={stage} onValueChange={v => { if (v) setStage(v as string) }}>
                <SelectTrigger id="stage-change-select" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[...stages, DEAD_STAGE].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              {lockedCount > 0 && (
                <p className="text-sm text-muted-foreground">
                  {lockedCount === 1 ? "1 selected deal is locked and will not change." : `${lockedCount} selected deals are locked and will not change.`}
                </p>
              )}
            </div>

            {dead && (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium text-foreground">Reasons <span className="text-destructive" aria-hidden>*</span></legend>
                {DEAD_REASONS.map(r => (
                  <div key={r} className="flex items-center gap-2">
                    <Checkbox id={`dead-${r}`} checked={reasons.includes(r)} onCheckedChange={c => toggleReason(r, Boolean(c))} />
                    <Label htmlFor={`dead-${r}`} className="font-normal">{r}</Label>
                  </div>
                ))}
                {reasons.length === 0 && <p className="text-xs text-muted-foreground">Pick at least one reason.</p>}
              </fieldset>
            )}

            {needsDocs && (
              <Alert>
                <FileUp />
                <AlertTitle>{vaultDone ? "Documents added to the doc vault" : "Add the paperwork to the doc vault"}</AlertTitle>
                <AlertDescription>
                  {vaultDone ? "They will be linked to this stage change." : `Moving to ${stage} usually comes with documents. Upload them now so the team can find them.`}
                </AlertDescription>
                {!vaultDone && (
                  <AlertAction>
                    <Button type="button" variant="outline" size="sm" onClick={() => setVaultOpen(true)}>Upload</Button>
                  </AlertAction>
                )}
              </Alert>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="stage-change-comment">Comment</Label>
              <Textarea
                id="stage-change-comment"
                rows={4}
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Leave a comment. Type @ to mention someone."
              />
              {suggestions.length > 0 && (
                <ul className="flex flex-wrap gap-1" aria-label="Mention suggestions">
                  {suggestions.map(n => (
                    <li key={n}><Button type="button" variant="outline" size="sm" onClick={() => pickMention(n)}>@{n}</Button></li>
                  ))}
                </ul>
              )}
              {mentions.length > 0 && <p className="text-xs text-muted-foreground">Will notify {mentions.join(", ")}.</p>}
            </div>

            <div className="flex flex-col gap-2">
              <input ref={fileRef} type="file" multiple className="sr-only" tabIndex={-1} aria-label="Attach files" onChange={e => addFiles(e.target.files)} />
              <div>
                <Button type="button" variant="outline" size="sm" disabled={files.length >= MAX_FILES} onClick={() => fileRef.current?.click()}>
                  <Paperclip className="h-3.5 w-3.5" />Attach files
                </Button>
              </div>
              {files.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {files.map((f, i) => (
                    <li key={`${f}-${i}`} className="flex items-center justify-between gap-2 rounded-md border border-border px-2 py-1 text-sm">
                      <span className="truncate">{f}</span>
                      <Button type="button" variant="ghost" size="icon" className="size-6" aria-label={`Remove ${f}`} onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={onCancel}>Cancel</Button>
            <Button disabled={!canSubmit} onClick={() => onConfirm({ stage, comment: comment.trim(), mentions, files, reasons })}>
              {dead ? "Move to dead" : "Change stage"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DocVaultUploadDialog
        open={open && vaultOpen}
        onOpenChange={o => setVaultOpen(o)}
        assetId={SHELL_NAME_TO_VAULT_ID[deals[0]?.asset ?? ""] ?? deals[0]?.asset ?? ""}
        assetName={deals[0]?.asset}
        onUploaded={() => setVaultDone(true)}
      />
    </>
  )
}
