// Asset attributes the list filters match on (location, ownership). Shared by the spaces and leases pages.
export interface AssetAttrs {
  region: string; market: string; submarket: string; city: string
  assetManager: string; fund: string; client: string; jvPartner: string; developmentStatus: string; assetType: string
}

export const ASSET_ATTRS: Record<string, AssetAttrs> = {
  "VTS Tower Headquarters": { region: "Northeast", market: "New York", submarket: "Midtown", city: "New York", assetManager: "Dana Whitfield", fund: "VTS Core Fund I", client: "Hudson Capital", jvPartner: "Brookfield", developmentStatus: "Stabilized", assetType: "Office" },
  "Empire State Building": { region: "Northeast", market: "New York", submarket: "Midtown South", city: "New York", assetManager: "Marcus Lee", fund: "VTS Core Fund I", client: "Hudson Capital", jvPartner: "Brookfield", developmentStatus: "Stabilized", assetType: "Office" },
  "One Financial Plaza": { region: "Northeast", market: "Providence", submarket: "Downtown Providence", city: "Providence", assetManager: "Marcus Lee", fund: "VTS Value Fund II", client: "Anchor Partners", jvPartner: "Meridian JV", developmentStatus: "Stabilized", assetType: "Office" },
  "Port Newark Distribution Center": { region: "Northeast", market: "Northern New Jersey", submarket: "Port Newark", city: "Newark", assetManager: "Jordan Ellis", fund: "VTS Core Fund I", client: "Garden State Industrial Partners", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Harbor Square Mall": { region: "Northeast", market: "Fairfield County", submarket: "Fairfield", city: "Fairfield", assetManager: "Priya Nair", fund: "VTS Value Fund II", client: "Sound Shore Retail Trust", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Meadowlands Logistics Center": { region: "Northeast", market: "Northern New Jersey", submarket: "Meadowlands", city: "East Rutherford", assetManager: "Jordan Ellis", fund: "VTS Core Fund I", client: "Garden State Industrial Partners", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Lehigh Commerce Park": { region: "Northeast", market: "Lehigh Valley", submarket: "Allentown", city: "Allentown", assetManager: "Marcus Webb", fund: "VTS Value Fund II", client: "Keystone Industrial Trust", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Ontario Cross-Dock Terminal": { region: "West", market: "Inland Empire", submarket: "Ontario", city: "Ontario", assetManager: "Alicia Ramos", fund: "VTS Core Fund I", client: "Pacific Gateway Industrial", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Alliance Flex Park": { region: "Southwest", market: "Dallas-Fort Worth", submarket: "Alliance", city: "Fort Worth", assetManager: "Tom Reilly", fund: "VTS Value Fund II", client: "Lone Star Flex Fund", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Industrial" },
  "Cedar Grove Power Center": { region: "South", market: "Austin", submarket: "Northwest Austin", city: "Austin", assetManager: "Ricardo Salas", fund: "VTS Core Fund I", client: "Hill Country Retail Partners", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Lakeshore Village": { region: "Midwest", market: "Chicago", submarket: "Naperville", city: "Naperville", assetManager: "Hannah Voss", fund: "VTS Value Fund II", client: "DuPage Retail Trust", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Sunset Plaza": { region: "West", market: "Phoenix", submarket: "Scottsdale", city: "Scottsdale", assetManager: "Camille Ortiz", fund: "VTS Core Fund I", client: "Camelback Lifestyle Fund", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Bayfront Marketplace": { region: "Southeast", market: "Tampa", submarket: "Westshore", city: "Tampa", assetManager: "Derek Pruitt", fund: "VTS Value Fund II", client: "Gulf Coast Retail Holdings", jvPartner: "None", developmentStatus: "Stabilized", assetType: "Retail" },
  "Salesforce Tower": { region: "West", market: "San Francisco", submarket: "SoMa", city: "San Francisco", assetManager: "Priya Patel", fund: "VTS Core Fund I", client: "Pacific Holdings", jvPartner: "Brookfield", developmentStatus: "Lease-up", assetType: "Office" },
}
