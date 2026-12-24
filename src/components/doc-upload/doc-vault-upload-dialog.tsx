import * as React from "react"
import { ArrowLeft, ArrowRight, Building2, Check, FileText, Pencil, Plus, Sparkles, Upload, Users, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Spinner } from "@/components/ui/spinner"
import { TenantAvatar } from "@/components/tenant-avatar"
import { useDocVaultAssets } from "@/api/doc-vault"
import { uploadTenantKey, useUploadConfig, type UploadDraftWithRefs, type UploadResult } from "@/api/uploads"
import {
  NOTIFICATIONS, assetPhotoUrl, assetTitle, formatBytes, plural, tenantPill,
  uploadHeaderTitle, uploadSummaryHeading,
  type UploadScope,
} from "@/data/doc-vault"
import { TenantSelector } from "./tenant-selector"
import { UploadDropzone } from "./upload-dropzone"
import { UPLOAD_STEPS, useUploadWizard, type SubmitOutcome } from "./use-upload-wizard"

const SCOPES: { value: UploadScope; title: string; description: string; icon: typeof Users }[] = [
  { value: "tenant_documents", title: "Tenant documents", description: "Leases, amendments, and tenant-specific agreements", icon: Users },
  { value: "building_documents", title: "Building documents", description: "Insurance, permits, and whole-property contracts", icon: Building2 },
]
const REVIEW_NOTICE: Record<UploadScope, string> = {
  tenant_documents: "VTS experts will extract details from tenant documents to create a verified abstraction. These documents will be available for the AI chat experience once uploaded.",
  building_documents: "Building documents will not be abstracted by VTS and will not be available for the AI chat experience.",
}

const docCount = (n: number) => plural(n, "document")

export interface DocVaultUploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Asset the documents are uploaded to (a VaultAsset id or label). */
  assetId: string
  /** Optional display name; defaults to the asset's title. */
  assetName?: string
  uploadedBy?: string
  /** Called with the per tenant summary after the upload was accepted. The lists refetch on their own. */
  onUploaded?: (result: UploadResult, scope: UploadScope) => void
}

function AssetMedia({ photo }: { photo?: string }) {
  return photo
    ? <ItemMedia variant="image"><img src={photo} alt="" /></ItemMedia>
    : <ItemMedia variant="icon"><Building2 /></ItemMedia>
}

function AssetItem({ name, secondary, photo, badge }: { name: string; secondary?: string | null; photo?: string; badge?: string }) {
  return (
    <Item variant="muted" size="sm">
      <AssetMedia photo={photo} />
      <ItemContent>
        <ItemDescription>Asset</ItemDescription>
        <ItemTitle>{name}</ItemTitle>
        {secondary && <ItemDescription>{secondary}</ItemDescription>}
      </ItemContent>
      {badge && <ItemActions><Badge variant="secondary">{badge}</Badge></ItemActions>}
    </Item>
  )
}

function StepProgress({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2 text-xs" aria-label="Upload steps">
      {UPLOAD_STEPS.map((s, i) => (
        <li key={s.id} aria-current={i === current ? "step" : undefined} className={cn("flex items-center gap-2", i === current ? "font-medium text-foreground" : "text-muted-foreground")}>
          {i < current ? <Check className="size-3" aria-hidden /> : <span aria-hidden>{i + 1}</span>}
          {s.label}
          {i < UPLOAD_STEPS.length - 1 && <span aria-hidden className="text-muted-foreground">/</span>}
        </li>
      ))}
    </ol>
  )
}

function SummaryFiles({ draft }: { draft: UploadDraftWithRefs }) {
  return (
    <>
      {draft.files.map(f => (
        <Item key={f.id} variant="muted" size="sm">
          <ItemMedia variant="icon"><FileText /></ItemMedia>
          <ItemContent className="min-w-0">
            <ItemTitle className="max-w-full truncate" title={f.name}>{f.name}</ItemTitle>
            <ItemDescription>{f.category} · {formatBytes(f.size)}</ItemDescription>
          </ItemContent>
        </Item>
      ))}
    </>
  )
}

/**
 * Doc vault upload wizard: scope, upload, review. Tenant uploads hold up to 3 tenants of up to 5 PDF files each.
 * Per-file uploads, the tenant directory and the final submit are mocked against the in-memory vault store.
 */
export const DocVaultUploadDialog = React.forwardRef<HTMLDivElement, DocVaultUploadDialogProps & { className?: string }>(function DocVaultUploadDialog(
  { open, onOpenChange, assetId, assetName, uploadedBy, onUploaded, className }, ref,
) {
  const assets = useDocVaultAssets()
  const asset = assets.data?.assets.find(a => a.id === assetId || a.labelOne === assetId)
  const { vault: uploadConfig } = useUploadConfig()
  const displayName = assetName ?? (asset ? assetTitle(asset) : assetId)
  const assetPhoto = asset ? assetPhotoUrl(asset) : undefined
  const assetSecondary = asset?.labelTwo ?? null

  const w = useUploadWizard({
    assetId: asset?.id ?? assetId,
    uploadedBy,
    onSubmitted: ({ result, scope }: SubmitOutcome) => onUploaded?.(result, scope),
    onClose: () => onOpenChange(false),
  })

  const close = () => { w.reset(); onOpenChange(false) }
  const stepIndex = UPLOAD_STEPS.findIndex(s => s.id === w.step)
  const isTenant = w.scope === "tenant_documents"
  const activeTenant = w.active?.tenant ?? null
  const excluded = w.committed.map(d => d.tenant).filter((t): t is NonNullable<typeof t> => !!t)
  const stage = uploadConfig.stages[Math.min(w.stageIndex, uploadConfig.stages.length - 1)]
  const dropLabel = isTenant ? (activeTenant ? activeTenant.name : "Tenant documents") : w.scope ? "Building documents" : "Documents"

  return (
    <Dialog open={open} onOpenChange={(o, details) => {
      if (o) return
      if (details?.reason === "outside-press") return // legacy: clicking away does not close
      close()
    }}>
      <DialogContent ref={ref} className={cn("sm:max-w-2xl", className)}>
        <DialogHeader>
          <DialogTitle>{uploadHeaderTitle(w.scope)}</DialogTitle>
          <DialogDescription>Step {stepIndex + 1} of {UPLOAD_STEPS.length}: {UPLOAD_STEPS[stepIndex].label}</DialogDescription>
          <StepProgress current={stepIndex} />
        </DialogHeader>

        <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
          <AssetItem name={displayName} secondary={assetSecondary} photo={assetPhoto} badge={w.step === "review" && w.scope ? (isTenant ? "Tenant docs" : "Building docs") : undefined} />

          {w.step === "scope" && (
            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-medium">What are you uploading?</h3>
                <p className="text-sm text-muted-foreground">Choose the type of documents you're adding to this property.</p>
              </div>
              <RadioGroup value={w.scope ?? ""} onValueChange={v => { w.chooseScope(v as UploadScope); w.goToUpload() }} className="grid grid-cols-2 gap-3" aria-label="Document scope">
                {SCOPES.map(o => (
                  <FieldLabel key={o.value} htmlFor={`upload-scope-${o.value}`} onClick={() => { if (w.scope === o.value) w.goToUpload() }}>
                    <Field orientation="horizontal">
                      <FieldContent>
                        <o.icon className="mb-1 size-5 text-muted-foreground" />
                        <FieldTitle>{o.title}</FieldTitle>
                        <FieldDescription>{o.description}</FieldDescription>
                        {w.scope === o.value && <span className="mt-1 flex items-center gap-1 text-xs font-medium text-primary"><Check className="size-3" aria-hidden />Selected</span>}
                      </FieldContent>
                      <RadioGroupItem value={o.value} id={`upload-scope-${o.value}`} />
                    </Field>
                  </FieldLabel>
                ))}
              </RadioGroup>
            </div>
          )}

          {w.step === "upload" && w.scope && w.active && (
            <div className="flex flex-col gap-4">
              {isTenant && w.committed.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-medium">Added tenants</h3>
                  {w.committed.map(d => (
                    <Item key={d.id} variant="outline" size="sm">
                      <ItemMedia><TenantAvatar name={d.tenant!.name} /></ItemMedia>
                      <ItemContent><ItemTitle>{d.tenant!.name}</ItemTitle><ItemDescription>{docCount(d.files.length)}</ItemDescription></ItemContent>
                      {w.active!.files.length === 0 && (
                        <ItemActions><Button variant="ghost" size="sm" onClick={() => w.editUpload(d.id)}><Pencil />Edit</Button></ItemActions>
                      )}
                    </Item>
                  ))}
                </div>
              )}

              {isTenant && !w.atTenantLimit && (
                activeTenant ? (
                  <div className="flex flex-col gap-1.5">
                    <Label>{w.committed.length === 0 ? "Select a tenant" : "Add another tenant"}<span aria-hidden className="text-destructive">*</span></Label>
                    <Item variant="outline" size="sm">
                      <ItemMedia><TenantAvatar name={activeTenant.name} /></ItemMedia>
                      <ItemContent><ItemTitle>{activeTenant.name}</ItemTitle></ItemContent>
                      <ItemActions><Button variant="ghost" size="icon-sm" title="Remove file" aria-label="Remove file" onClick={w.clearTenant}><X /></Button></ItemActions>
                    </Item>
                  </div>
                ) : (
                  <TenantSelector
                    propertyId={asset?.id ?? assetId}
                    label={w.committed.length === 0 ? "Select a tenant" : "Add another tenant"}
                    excludeKeys={excluded.filter(t => t.id != null).map(uploadTenantKey)}
                    excludeCapIqIds={excluded.map(t => t.capIqId).filter((x): x is string => !!x)}
                    excludeNames={excluded.filter(t => t.id == null).map(t => t.customTenantName ?? t.name)}
                    onSelect={w.selectTenant}
                  />
                )
              )}

              {isTenant && !activeTenant && !w.atTenantLimit ? (
                <Alert><Users /><AlertDescription>Select a tenant above to start uploading their documents.</AlertDescription></Alert>
              ) : !w.atTenantLimit && (
                <div className="flex flex-col gap-1.5">
                  <Label>
                    {isTenant && activeTenant ? <>Documents for <span className="text-primary">{dropLabel}</span><span aria-hidden className="text-destructive">*</span></> : <>{dropLabel}<span aria-hidden className="text-destructive">*</span></>}
                  </Label>
                  <UploadDropzone files={w.active.files} categories={w.categories} onAdd={list => void w.addFiles(list)}
                    onCategory={w.setCategory} onRemove={w.removeFile} onRemoveAll={w.removeAllFiles} />
                </div>
              )}

              {w.canAddTenant && <Button variant="outline" className="self-start" onClick={w.addAnotherTenant}><Plus />Add another tenant</Button>}
            </div>
          )}

          {w.step === "review" && w.scope && (
            <div className="flex flex-col gap-3">
              {isTenant && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground">Tenants:</span>
                  {w.summaryDrafts.map(d => <Badge key={d.id} variant="secondary">{tenantPill(d.tenant!.name, d.files.length)}</Badge>)}
                </div>
              )}
              <h3 className="text-sm font-medium">
                {uploadSummaryHeading(w.scope, w.summaryDrafts.length, w.summaryDrafts.reduce((n, d) => n + d.files.length, 0))}
              </h3>
              {w.submitting ? (
                <div className="flex flex-col gap-1.5" role="status" aria-live="polite">
                  <p className="text-sm text-muted-foreground">{stage.label}</p>
                  <Progress value={w.stagePercent} aria-label={stage.label} />
                </div>
              ) : w.summaryDrafts.map(d => (
                <div key={d.id} className="flex flex-col gap-2">
                  <Item variant="outline" size="sm">
                    {isTenant ? <ItemMedia><TenantAvatar name={d.tenant!.name} /></ItemMedia> : <AssetMedia photo={assetPhoto} />}
                    <ItemContent>
                      <ItemTitle>{isTenant ? d.tenant!.name : displayName}</ItemTitle>
                      {isTenant && d.tenant!.industry && <ItemDescription>{d.tenant!.industry}</ItemDescription>}
                      <ItemDescription>{docCount(d.files.length)}</ItemDescription>
                    </ItemContent>
                    <ItemActions><Button variant="ghost" size="sm" onClick={() => w.editUpload(d.id)}><Pencil />Edit</Button></ItemActions>
                  </Item>
                  <SummaryFiles draft={d} />
                </div>
              ))}
              <Alert><Sparkles /><AlertDescription>{REVIEW_NOTICE[w.scope]}</AlertDescription></Alert>
              {w.submitError && (
                <Alert variant="destructive"><AlertDescription>{w.submitError || NOTIFICATIONS.uploadError}</AlertDescription></Alert>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          {w.step === "scope" && (
            <Button variant="ghost" onClick={close}>Cancel</Button>
          )}
          {w.step === "upload" && (
            <>
              <Button variant="ghost" onClick={close}>Cancel</Button>
              <Button variant="outline" onClick={w.goToScope}><ArrowLeft />Back</Button>
              <Button disabled={!w.reviewable} onClick={w.goToReview}>Review<ArrowRight /></Button>
            </>
          )}
          {w.step === "review" && (
            <>
              <Button variant="ghost" onClick={close}>Cancel</Button>
              <Button variant="outline" onClick={w.backFromReview}><ArrowLeft />Back</Button>
              <Button disabled={w.submitting} onClick={() => void w.submit()}>
                {w.submitting ? <><Spinner />Uploading…</> : <><Upload />Upload to start</>}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
})
