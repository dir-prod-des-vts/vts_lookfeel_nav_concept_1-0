import { useUploadConfig } from "@/api/uploads"

const MAX_LISTED = 5

/** Legacy dropped-files notification: the limit sentence, then up to 5 file names, one per line and truncated. */
export function DroppedFilesNotice({ names }: { names: string[] }) {
  const { vault } = useUploadConfig()
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p>
        You can upload up to {vault.maxFiles} files only. The following {names.length} file(s) were not added:
      </p>
      <ul className="flex flex-col text-xs">
        {names.slice(0, MAX_LISTED).map(n => (
          <li key={n} className="truncate" title={n}>{n}</li>
        ))}
      </ul>
    </div>
  )
}
