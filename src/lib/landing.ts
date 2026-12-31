// The property or portfolio the app opens on when the link names none. Saved in the browser.
const KEY = "vts-landing"
export const getLanding = (): string => { try { return localStorage.getItem(KEY) ?? "" } catch { return "" } }
export const setLanding = (id: string) => { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY) } catch { /* storage unavailable */ } }
