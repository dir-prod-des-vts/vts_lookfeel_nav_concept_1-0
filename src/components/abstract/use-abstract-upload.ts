import { toast } from "sonner"
import { isLive } from "@/api/client"
import { useUploadToAbstract, type AbstractRef, type AbstractView } from "@/api/abstract"
import { useUploadProfileDocuments, type AbstractionUploadFile } from "@/api/uploads"
import type { UploadSubmitResult } from "@/components/abstraction/upload-dialog"

/**
 * Upload from the abstract page, for the Abstract and Documents tabs. Pass `submit` and `stageIndex` to the upload dialog.
 * Live mode posts the files with the doc vault upload route (useUploadProfileDocuments) and reports its stages.
 * Mock mode adds the documents to the sample abstract (useUploadToAbstract) and the dialog steps through its own stages.
 */
export function useAbstractUpload(abstractRef: AbstractRef, view: AbstractView | undefined) {
  const mock = useUploadToAbstract(abstractRef, view?.tenant.name ?? "")
  const live = useUploadProfileDocuments()
  const submit = async (files: AbstractionUploadFile[]): Promise<UploadSubmitResult> => {
    if (isLive) {
      if (!view || view.property.id === null) return { ok: false, error: "This abstract has no property to upload to." }
      const res = await live.mutate({ abstractId: view.abstractId, propertyId: view.property.id, tenant: { id: view.tenant.id, name: view.tenant.name }, files })
      if (!res.ok) return { ok: false, error: res.error.message }
      toast.success(res.value.message)
      return { ok: true }
    }
    const res = await mock.mutate(files.map(f => ({ filename: f.filename, category: f.category, publicId: f.cloudinary?.public_id })))
    if (!res.ok) return { ok: false, error: res.error.message }
    toast.success(res.value.message)
    return { ok: true }
  }
  return { submit, stageIndex: isLive ? live.stageIndex : undefined }
}
