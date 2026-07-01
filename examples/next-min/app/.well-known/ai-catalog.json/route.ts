import { ardCatalogRoute } from "ardkit-ai/next";

import { catalog } from "../../../lib/catalog";

export const GET = ardCatalogRoute(catalog);
