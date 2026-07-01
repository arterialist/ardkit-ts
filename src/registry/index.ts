export { RegistryService, type RegistryServiceOptions } from "./service.js";
export { InMemorySearchProvider, type EntriesSource } from "./memory.js";
export {
  type SearchProvider,
  filterEntries,
  facetEntries,
  scoreEntry,
  scoreAndSort,
  extractPath,
  entryMatches,
} from "./provider.js";
export type {
  SearchQuery,
  ScoredEntry,
  SearchPage,
  ListResult,
  FacetResult,
  FacetBucket,
  RegistryReferral,
  Federation,
  SearchRequest,
  ExploreRequest,
} from "./types.js";
