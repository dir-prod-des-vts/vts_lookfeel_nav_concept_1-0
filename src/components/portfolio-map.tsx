import React from "react"
import { MapContainer, TileLayer, useMap } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import "leaflet.markercluster/dist/MarkerCluster.css"
import "leaflet.markercluster/dist/MarkerCluster.Default.css"
import "leaflet.markercluster"
import * as ReactDOM from "react-dom/client"
import { flushSync } from "react-dom"
import { Crosshair, Maximize2, Minimize2, Layers } from "lucide-react"
import { cn } from "@/lib/utils"
import { ASSET_KPIS } from "@/App"
import { DEALS } from "@/components/deals-page"
import { AssetCard } from "@/components/portfolio-grid"
import type { KpiTarget } from "@/lib/asset-kpis"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
})

const TILE_STYLES = [
  { key: "Canvas/World_Light_Gray_Base", label: "Minimal" },
  { key: "Canvas/World_Dark_Gray_Base",  label: "Dark" },
  { key: "World_Street_Map",             label: "Street" },
  { key: "World_Topo_Map",               label: "Outdoors" },
  { key: "World_Imagery",                label: "Satellite" },
] as const

type TileStyleKey = typeof TILE_STYLES[number]["key"]

// ArcGIS canvas basemaps stop serving tiles around z16; fitting a single pin would otherwise zoom to 20.
const FIT_MAX_ZOOM = 15

function tileUrl(key: TileStyleKey) {
  return `https://server.arcgisonline.com/ArcGIS/rest/services/${key}/MapServer/tile/{z}/{y}/{x}`
}

function occupancyColor(occ: number) {
  if (occ >= 90) return "var(--color-success)"
  if (occ >= 75) return "var(--color-warning)"
  return "var(--color-destructive)"
}


function makePin(occ: number, isDimmed = false) {
  const color = isDimmed ? "oklch(0.75 0 0)" : occupancyColor(occ)
  const opacity = isDimmed ? 0.35 : 1
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36" opacity="${opacity}">
    <path d="M14 0C6.27 0 0 6.27 0 14c0 9.75 14 22 14 22S28 23.75 28 14C28 6.27 21.73 0 14 0z" fill="${color}" stroke="white" stroke-width="2"/>
    <circle cx="14" cy="14" r="6" fill="white" opacity="0.9"/>
  </svg>`
  return L.divIcon({ html: svg, className: "", iconSize: [28, 36], iconAnchor: [14, 36], popupAnchor: [0, -42] })
}

function makeLabelPin(label: string) {
  const html = `<div class="flex items-end gap-1">
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36" class="shrink-0">
      <path d="M14 0C6.27 0 0 6.27 0 14c0 9.75 14 22 14 22S28 23.75 28 14C28 6.27 21.73 0 14 0z" fill="var(--color-primary)" stroke="white" stroke-width="2"/>
      <circle cx="14" cy="14" r="6" fill="white" opacity="0.9"/>
    </svg>
    <span class="mb-5 whitespace-nowrap rounded-md border border-border bg-card px-1.5 py-0.5 text-xxs font-semibold tabular-nums text-foreground shadow-sm">${label}</span>
  </div>`
  return L.divIcon({ html, className: "", iconSize: [28, 36], iconAnchor: [14, 36], popupAnchor: [0, -42] })
}

function makeClusterIcon(avgOcc: number, count: number, colorOverride?: string) {
  const color = colorOverride ?? occupancyColor(avgOcc)
  const size = count >= 5 ? 52 : count >= 3 ? 46 : 40
  const r = size / 2
  const inner = r - 5
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${r}" cy="${r}" r="${r}" fill="${color}" opacity="0.25"/>
    <circle cx="${r}" cy="${r}" r="${inner}" fill="${color}" stroke="white" stroke-width="2"/>
    <text x="${r}" y="${r + 1}" text-anchor="middle" dominant-baseline="middle" fill="white" font-size="${count >= 10 ? 11 : 13}" font-weight="700" font-family="system-ui,sans-serif">${count}</text>
  </svg>`
  return L.divIcon({ html: svg, className: "", iconSize: [size, size], iconAnchor: [r, r] })
}

export interface MapAsset {
  id: string
  name: string
  address: string
  lat: number
  lng: number
}

function PopupContent({ asset, onAssetClick, onStatClick }: { asset: MapAsset; onAssetClick: (id: string) => void; onStatClick?: (target: KpiTarget, assetId: string) => void }) {
  return (
    <div className="w-[min(400px,calc(100vw-6rem))]">
      <AssetCard asset={asset} deals={DEALS} onClick={() => onAssetClick(asset.id)} onStatClick={onStatClick} />
    </div>
  )
}

function FitBounds({ assets, height }: { assets: Array<{ lat: number; lng: number }>; height: number }) {
  const map = useMap()
  React.useEffect(() => {
    if (assets.length === 0) return
    requestAnimationFrame(() => {
      map.invalidateSize()
      const bounds = L.latLngBounds(assets.map(a => [a.lat, a.lng]))
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: FIT_MAX_ZOOM })
    })
  }, [assets, map, height])
  return null
}

interface MarkerOptions {
  markerLabel?: (assetId: string) => string
  renderPopup?: (asset: MapAsset) => React.ReactNode
}

function ClusterLayer({ assets, onAssetClick, onStatClick, dimmed, markerLabel, renderPopup }: { assets: MapAsset[]; onAssetClick: (id: string) => void; onStatClick?: (target: KpiTarget, assetId: string) => void; dimmed: Set<string> } & MarkerOptions) {
  const map = useMap()
  const rootsRef = React.useRef<ReactDOM.Root[]>([])

  React.useEffect(() => {
    rootsRef.current.forEach(r => setTimeout(() => { try { r.unmount() } catch {} }, 0))
    rootsRef.current = []

    const cluster = (L as any).markerClusterGroup({
      maxClusterRadius: 80,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      iconCreateFunction: (c: any) => {
        const markers = c.getAllChildMarkers()
        const occs = markers.map((m: any) => ASSET_KPIS[m._assetId]?.occupancy ?? 80)
        const avg = occs.reduce((a: number, b: number) => a + b, 0) / occs.length
        return makeClusterIcon(avg, markers.length, markerLabel ? "var(--color-primary)" : undefined)
      },
    })

    assets.forEach(asset => {
      const kpi = ASSET_KPIS[asset.id]
      const occ = kpi?.occupancy ?? 80
      const icon = markerLabel ? makeLabelPin(markerLabel(asset.id)) : makePin(occ, dimmed.has(asset.id))
      const marker = L.marker([asset.lat, asset.lng], { icon })
      ;(marker as any)._assetId = asset.id

      marker.bindPopup(() => {
        const container = document.createElement("div")
        if (document.documentElement.classList.contains("dark")) container.classList.add("dark")
        const root = ReactDOM.createRoot(container)
        rootsRef.current.push(root)
        // Render synchronously so Leaflet measures real content when centering and auto-panning the popup.
        flushSync(() => root.render(renderPopup ? renderPopup(asset) : <PopupContent asset={asset} onAssetClick={onAssetClick} onStatClick={onStatClick} />))
        return container
      }, {
        closeButton: false,
        className: "portfolio-map-popup",
        minWidth: Math.min(400, window.innerWidth - 96),
        maxWidth: Math.min(400, window.innerWidth - 96),
        autoPan: true,
        autoPanPaddingTopLeft: [20, 20],
        autoPanPaddingBottomRight: [20, 20],
      })

      cluster.addLayer(marker)
    })

    map.addLayer(cluster)
    return () => {
      map.removeLayer(cluster)
      rootsRef.current.forEach(r => setTimeout(() => { try { r.unmount() } catch {} }, 0))
      rootsRef.current = []
    }
  }, [assets, map, onAssetClick, onStatClick, dimmed, markerLabel, renderPopup])

  return null
}



function MapController({ mapRef, boundsRef, assets }: {
  mapRef: React.MutableRefObject<L.Map | null>
  boundsRef: React.MutableRefObject<L.LatLngBounds | null>
  assets: MapAsset[]
}) {
  const map = useMap()
  mapRef.current = map
  if (assets.length > 0) boundsRef.current = L.latLngBounds(assets.map(a => [a.lat, a.lng]))
  return null
}

const BTN = "h-8 w-8 shadow-sm bg-card hover:bg-muted active:bg-muted"

function MapControls({
  onZoomIn, onZoomOut, onFitBounds, isFullscreen, onToggleFullscreen, tileStyle, onTileStyleChange,
}: {
  onZoomIn: () => void
  onZoomOut: () => void
  onFitBounds: () => void
  isFullscreen: boolean
  onToggleFullscreen: () => void
  tileStyle: TileStyleKey
  onTileStyleChange: (key: TileStyleKey) => void
}) {
  return (
    <div className="absolute top-3 left-3 z-[1000] flex flex-col gap-0.5">
      <Button variant="outline" size="icon" className={BTN} onClick={onZoomIn}>
        <span className="text-base font-medium leading-none">+</span>
      </Button>
      <Button variant="outline" size="icon" className={BTN} onClick={onZoomOut}>
        <span className="text-base font-medium leading-none">−</span>
      </Button>
      <Button variant="outline" size="icon" className={cn(BTN, "mt-1")} onClick={onFitBounds}>
        <Crosshair className="h-3.5 w-3.5" />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" className={BTN} />}>
          <Layers className="h-3.5 w-3.5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start" className="w-44">
          {TILE_STYLES.map(s => (
            <DropdownMenuItem
              key={s.key}
              onClick={() => onTileStyleChange(s.key)}
              className={cn(tileStyle === s.key && "font-medium text-primary")}
            >
              {s.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="outline" size="icon" className={BTN} onClick={onToggleFullscreen}>
        {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
      </Button>
    </div>
  )
}

function Legend() {
  return (
    <div className="absolute top-3 right-3 z-[1000] bg-card border border-border rounded-md shadow-sm px-3 py-2 flex flex-col gap-1.5">
      <span className="text-xxs font-semibold uppercase tracking-wider text-muted-foreground">Occupancy</span>
      {[
        { label: "90%+", cls: "bg-success" },
        { label: "75–90%", cls: "bg-warning" },
        { label: "Below 75%", cls: "bg-destructive" },
      ].map(({ label, cls }) => (
        <div key={label} className="flex items-center gap-1.5">
          <div className={cn("h-2.5 w-2.5 rounded-full shrink-0", cls)} />
          <span className="text-xs text-foreground">{label}</span>
        </div>
      ))}
    </div>
  )
}

function applyMapFilter(assets: MapAsset[], filter: string | null): { filtered: MapAsset[]; dimmed: Set<string> } {
  if (!filter || filter === "reset") return { filtered: assets, dimmed: new Set() }
  const dimmed = new Set<string>()
  assets.forEach(a => {
    const kpi = ASSET_KPIS[a.id]
    let hide = false
    if (filter === "occ-low")  hide = (kpi?.occupancy ?? 100) >= 80
    if (filter === "expiring") hide = (kpi?.expiring12mo ?? 0) === 0
    if (filter === "at-risk")  hide = (kpi?.activeDeals ?? 0) === 0
    if (filter === "walt-low") hide = (parseFloat(kpi?.walt ?? "99") ?? 99) >= 2
    if (hide) dimmed.add(a.id)
  })
  return { filtered: assets, dimmed }
}

interface PortfolioMapProps extends MarkerOptions {
  assets: MapAsset[]
  fixedHeight?: number
  hideLegend?: boolean
  onAssetClick: (id: string) => void
  onStatClick?: (target: KpiTarget, assetId: string) => void
  className?: string
  activeFilters?: Record<string, string[]>
  mapFilter?: string | null
}

export function PortfolioMap({ assets, onAssetClick, onStatClick, className, activeFilters, mapFilter, fixedHeight, hideLegend, markerLabel, renderPopup }: PortfolioMapProps) {
  const wrapperRef = React.useRef<HTMLDivElement>(null)
  const mapRef = React.useRef<L.Map | null>(null)
  const boundsRef = React.useRef<L.LatLngBounds | null>(null)
  const [height, setHeight] = React.useState(400)
  const [isFullscreen, setIsFullscreen] = React.useState(false)
  const [tileStyle, setTileStyle] = React.useState<TileStyleKey>("Canvas/World_Light_Gray_Base")
  const { filtered: filteredAssets, dimmed } = React.useMemo(() => applyMapFilter(assets, mapFilter ?? null), [assets, mapFilter])

  React.useLayoutEffect(() => {
    function update() {
      if (isFullscreen || !wrapperRef.current) return
      if (fixedHeight) { setHeight(fixedHeight); return }
      const top = wrapperRef.current.getBoundingClientRect().top
      setHeight(Math.max(300, window.innerHeight - top - 16))
    }
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [isFullscreen, fixedHeight])

  // Invalidate map size when fullscreen changes
  React.useEffect(() => {
    setTimeout(() => mapRef.current?.invalidateSize(), 50)
  }, [isFullscreen])

  function handleFitBounds() {
    if (!mapRef.current || !boundsRef.current) return
    mapRef.current.fitBounds(boundsRef.current, { padding: [48, 48], maxZoom: FIT_MAX_ZOOM })
  }

  const mapHeight = isFullscreen ? "100%" : height

  return (
    <>
      <style>{`
.portfolio-map-popup .leaflet-popup-content-wrapper {
          background: transparent;
          border: none;
          border-radius: 0;
          box-shadow: none;
          padding: 0;
          overflow: visible;
        }
        .portfolio-map-popup .leaflet-popup-content { margin: 0; width: auto !important; }
        .portfolio-map-popup .leaflet-popup-tip-container { display: none; }
        .portfolio-map-popup .leaflet-popup-content {
          font-family: var(--font-sans) !important;
          font-size: 1rem !important;
          line-height: 1.5 !important;
        }
        .portfolio-map-popup .leaflet-popup-content * {
          font-family: var(--font-sans) !important;
        }
        .portfolio-map-popup .leaflet-popup-content p {
          margin: 0 !important;
        }
        .leaflet-cluster-anim .leaflet-marker-icon, .leaflet-cluster-anim .leaflet-marker-shadow {
          transition: transform 0.3s ease-out, opacity 0.3s ease-in;
        }
      `}</style>

      <div
        ref={wrapperRef}
        className={cn(
          "portfolio-map-wrapper rounded-xl overflow-hidden border border-border relative",
          isFullscreen && "fixed inset-0 z-[2000] rounded-none border-0",
          className
        )}
        style={{ height: mapHeight, zIndex: isFullscreen ? 2000 : 0 }}
      >
        <MapContainer center={[39.5, -98.35]} zoom={4} style={{ height: "100%", width: "100%" }} scrollWheelZoom zoomControl={false}>
          <TileLayer
            key={tileStyle}
            url={tileUrl(tileStyle)}
            attribution='&copy; <a href="https://carto.com/">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={20}
            maxNativeZoom={16}
          />
          <MapController mapRef={mapRef} boundsRef={boundsRef} assets={assets} />
          <FitBounds assets={assets} height={height} />
          <ClusterLayer assets={filteredAssets} onAssetClick={onAssetClick} onStatClick={onStatClick} dimmed={dimmed} markerLabel={markerLabel} renderPopup={renderPopup} />
        </MapContainer>

        <MapControls
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
          onFitBounds={handleFitBounds}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => setIsFullscreen(v => !v)}
          tileStyle={tileStyle}
          onTileStyleChange={setTileStyle}
        />

        {!hideLegend && <Legend />}

        {/* Asset count badge */}
        <div className="absolute bottom-3 left-3 z-[1000] h-8 flex items-center bg-card border border-border rounded-md shadow-sm px-3">
          <span className="text-sm font-medium text-foreground tabular-nums whitespace-nowrap">
            {assets.length} {assets.length === 1 ? "asset" : "assets"}
            {activeFilters && Object.keys(activeFilters).length > 0 && " (filtered)"}
          </span>
        </div>

      </div>
    </>
  )
}
