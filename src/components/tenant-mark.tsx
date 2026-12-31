import { TenantAvatar } from "@/components/tenant-avatar"
import { useTenantLogo } from "@/lib/tenant-logos"

/** Tenant mark: an uploaded logo when one exists, otherwise the existing avatar (initials placeholder). */
export function TenantMark({ name }: { name: string }) {
  const uploaded = useTenantLogo(name)
  if (uploaded) {
    return <img src={uploaded} alt={name} className="h-7 w-7 shrink-0 rounded-full bg-background object-contain ring-1 ring-border/30" />
  }
  return <TenantAvatar name={name} />
}
