import * as React from "react"
import { FileText, Plus, Upload, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { useUploadConfig } from "@/api/uploads"
import { formatBytes, type UploadFile } from "@/data/doc-vault"

export interface UploadDropzoneProps extends Omit<React.ComponentProps<"div">, "onDrop"> {
  files: UploadFile[]
  categories: readonly string[]
  onAdd: (list: File[]) => void
  onCategory: (id: string, category: string) => void
  onRemove: (id: string) => void
  onRemoveAll: () => void
}

/** Empty drop area, or the file cards with a per-file document type, progress and remove controls. */
export const UploadDropzone = React.forwardRef<HTMLDivElement, UploadDropzoneProps>(function UploadDropzone(
  { files, categories, onAdd, onCategory, onRemove, onRemoveAll, className, ...props }, ref,
) {
  const { vault: limits } = useUploadConfig()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = React.useState(false)
  const items = categories.map(c => ({ label: c, value: c }))
  return (
    <div ref={ref} className={cn("flex flex-col gap-3", className)} {...props}>
      <input
        ref={inputRef} type="file" accept="application/pdf" multiple className="hidden" tabIndex={-1} aria-label="Choose PDF files"
        onChange={e => { onAdd(Array.from(e.target.files ?? [])); e.target.value = "" }}
      />
      {files.length === 0 ? (
        <Empty
          className={cn("border border-dashed border-border", dragging && "border-primary bg-primary/5")}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={e => { e.preventDefault(); setDragging(false); onAdd(Array.from(e.dataTransfer.files)) }}
        >
          <EmptyHeader>
            <EmptyMedia variant="icon"><Upload /></EmptyMedia>
            <EmptyTitle>Drag and drop documents here, or</EmptyTitle>
            <EmptyDescription>PDF · Max {limits.maxFileMb} MB · Up to {limits.maxFiles} files</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button variant="outline" onClick={() => inputRef.current?.click()}>Browse files</Button></EmptyContent>
        </Empty>
      ) : (
        <div
          className="flex flex-col gap-2"
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); onAdd(Array.from(e.dataTransfer.files)) }}
        >
          <p className="text-sm text-muted-foreground">Select the relevant document type:</p>
          {files.map(f => {
            const busy = f.status !== "success"
            return (
              <Item key={f.id} variant="outline" size="sm" className="flex-wrap">
                <ItemMedia variant="icon">{busy ? <Spinner /> : <FileText />}</ItemMedia>
                <ItemContent className="min-w-40">
                  <ItemTitle className="max-w-full truncate" title={f.name}>{f.name}</ItemTitle>
                  {!busy && <ItemDescription>{formatBytes(f.size)}</ItemDescription>}
                </ItemContent>
                <ItemActions className="w-full sm:w-auto">
                  <Select items={items} value={f.category ?? undefined} onValueChange={v => { if (v) onCategory(f.id, v as string) }}>
                    <SelectTrigger className="w-full sm:w-52" aria-label={`Document type for ${f.name}`}><SelectValue placeholder="Select a type" /></SelectTrigger>
                    <SelectContent>{items.map(i => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button variant="ghost" size="icon-sm" title="Remove file" aria-label={`Remove file ${f.name}`} onClick={() => onRemove(f.id)}><X /></Button>
                </ItemActions>
                {busy && (
                  <Progress value={f.progress} aria-label={`Upload progress for ${f.name}`} className="w-full" />
                )}
              </Item>
            )
          })}
          <div className="flex items-center justify-between">
            {files.length < limits.maxFiles
              ? <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}><Plus />Upload more files</Button>
              : <span />}
            {files.length >= 2 && <Button variant="ghost" size="sm" onClick={onRemoveAll}>Remove all files</Button>}
          </div>
        </div>
      )}
    </div>
  )
})
