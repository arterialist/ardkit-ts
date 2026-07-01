import { createRegistryCatchAll } from "ardkit-ai/next";

import { registry } from "../../../../lib/catalog";

export const { GET, POST } = createRegistryCatchAll(registry);
