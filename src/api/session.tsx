// What the host app (Reimagined) tells Doc vault and Abstraction about the signed in user and the assets. The real API has no
// session route for these, so the host fills them from its own user and asset context. Mount `SessionProvider` once above the pages.
// Without a provider, live mode falls back to an editor with every flag on and every asset enabled (the old stub).
import * as React from "react"
import type { FeatureFlags, User } from "@/data/abstraction"

/** Per asset switches the host knows (from its shell asset object). Missing means enabled. */
export interface AssetAccess { docVaultEnabled?: boolean; docVaultCanUpload?: boolean }

export interface AppSession {
  /** The signed in user. `role` "viewer" makes the pages read only. */
  user: User
  /** Feature flags for the abstraction page. */
  flags: FeatureFlags
  /** Looks up the access switches for a property id. Return undefined when the host has none. */
  assetAccess?: (propertyId: string) => AssetAccess | undefined
}

const SessionContext = React.createContext<AppSession | null>(null)

export function SessionProvider({ session, children }: { session: AppSession; children: React.ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
}

/** The host's session, or null when no provider is mounted. */
export const useHostSession = (): AppSession | null => React.useContext(SessionContext)
