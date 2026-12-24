// Every HTTP route that live mode calls, in one place.
//
// The values are PLACEHOLDERS (`/__ROUTE_<name>__`). Before running with VITE_API_MODE=live, replace each one with the
// real route. The key (placeholder -> real route, method, purpose) is on the Confluence page
// "Doc vault and Abstraction: route key". `npm run lint:routes` fails while any placeholder is left.
//
// Builders take an already encoded segment, so each caller keeps its own encoding. Mock mode never reads this file's
// values, so the demo works with placeholders in place.

export const ROUTES = {
  // Doc vault
  assetList: "/__ROUTE_assetList__",
  portfolioCounts: "/__ROUTE_portfolioCounts__",
  tenantCounts: "/__ROUTE_tenantCounts__",
  tenantGroups: "/__ROUTE_tenantGroups__",
  buildingDocuments: "/__ROUTE_buildingDocuments__",
  buildingDocument: (id: string) => `/__ROUTE_buildingDocuments__/${id}`,
  documentView: (publicId: string) => `/__ROUTE_documentView__/${publicId}`,
  documentDownload: (publicId: string) => `/__ROUTE_documentView__/${publicId}/__ROUTE_documentDownload__`,
  // Uploads
  tenantSearch: "/__ROUTE_tenantSearch__",
  uploads: "/__ROUTE_uploads__",
  // Abstraction management
  tasks: "/__ROUTE_tasks__",
  task: (id: string) => `/__ROUTE_tasks__/${id}`,
  taskComments: (id: string) => `/__ROUTE_tasks__/${id}/__ROUTE_taskComments__`,
  taskDocuments: (id: string) => `/__ROUTE_tasks__/${id}/__ROUTE_taskDocuments__`,
  docSets: "/__ROUTE_docSets__",
  docSetAssignable: (id: string) => `/__ROUTE_docSets__/${id}/__ROUTE_docSetAssignable__`,
  docSetContacts: (id: string) => `/__ROUTE_docSets__/${id}/__ROUTE_docSetContacts__`,
  docSetNudge: (id: string) => `/__ROUTE_docSets__/${id}/__ROUTE_docSetNudge__`,
  statusCounts: "/__ROUTE_statusCounts__",
  filters: "/__ROUTE_filters__",
  csvTasks: "/__ROUTE_csvTasks__",
  csvDocSets: "/__ROUTE_csvDocSets__",
  // Abstract page and exports
  abstractById: (id: string) => `/__ROUTE_abstractById__/${id}`,
  pdfExport: "/__ROUTE_pdfExport__",
  excelExport: "/__ROUTE_excelExport__",
  exportDownload: (id: string) => `/__ROUTE_exportDownload__/${id}`,
} as const
