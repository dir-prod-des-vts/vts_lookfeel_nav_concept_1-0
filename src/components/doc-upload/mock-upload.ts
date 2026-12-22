// Mocked per-file upload engine for the doc vault upload dialog. The legacy flow sends each file to a media host
// straight away and retries failed requests. Here the request is simulated so progress, retries and the failure
// notice can be exercised in the browser:
//   - a file whose name contains "fail" fails every attempt (ends removed with the failure notice)
//   - a file whose name contains "flaky" fails its first two attempts, then succeeds
import { UPLOAD_LIMITS } from "@/data/doc-vault"

const TICKS = 8
const TICK_MS = 80

const sleep = (ms: number) => new Promise<void>(resolve => { window.setTimeout(resolve, ms) })

export function attemptShouldFail(name: string, attempt: number): boolean {
  if (/fail/i.test(name)) return true
  if (/flaky/i.test(name)) return attempt < 2
  return false
}

/** Resolves true on success. Reports progress from 0 to 100 and stops early when alive() turns false. */
export async function simulateAttempt(name: string, attempt: number, onProgress: (percent: number) => void, alive: () => boolean): Promise<boolean> {
  const failAt = attemptShouldFail(name, attempt) ? Math.floor(TICKS / 2) : -1
  for (let tick = 1; tick <= TICKS; tick++) {
    await sleep(TICK_MS)
    if (!alive()) return false
    if (tick === failAt) return false
    onProgress(Math.round((tick / TICKS) * 100))
  }
  return true
}

export interface UploadRunHooks {
  alive: () => boolean
  onUploading: (percent: number) => void
  onPending: () => void
  onSuccess: () => void
  onFailed: () => void
}

/** One initial attempt plus up to maxRetries retries, waiting 1, 2 and 3 seconds between them. */
export async function runFileUpload(name: string, hooks: UploadRunHooks): Promise<void> {
  const { maxRetries, retryDelaysMs } = UPLOAD_LIMITS
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    hooks.onUploading(0)
    const ok = await simulateAttempt(name, attempt, hooks.onUploading, hooks.alive)
    if (!hooks.alive()) return
    if (ok) { hooks.onSuccess(); return }
    if (attempt < maxRetries) {
      hooks.onPending()
      await sleep(retryDelaysMs[attempt] ?? retryDelaysMs[retryDelaysMs.length - 1])
      if (!hooks.alive()) return
    }
  }
  hooks.onFailed()
}

/** Reads the first bytes: a real PDF starts with "%PDF-". A read error counts as invalid. */
export async function hasPdfHeader(file: Blob): Promise<boolean> {
  try {
    const head = await file.slice(0, 5).text()
    return head === "%PDF-"
  } catch {
    return false
  }
}
