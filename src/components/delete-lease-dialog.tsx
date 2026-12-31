import { toast } from "sonner"
import type { Lease } from "@/components/leases-page"
import { removeLease } from "@/lib/add-lease"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"

/** Confirm dialog for deleting a lease from the table. */
export function DeleteLeaseDialog({ lease, onClose }: { lease: Lease | null; onClose: () => void }) {
  return (
    <AlertDialog open={lease !== null} onOpenChange={o => { if (!o) onClose() }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this lease?</AlertDialogTitle>
          <AlertDialogDescription>This removes the {lease?.tenant} lease for suite {lease?.suite}. This cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => { if (lease) { removeLease(lease.id); toast.success("Lease deleted") } onClose() }}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
