# Minimal Next.js example

Drop these files into a Next.js App-Router project that has `ardkit-ai` installed:

```
app/
  .well-known/ai-catalog.json/route.ts   -> GET manifest
  robots.txt/route.ts                    -> GET robots with Agentmap
  api/ard/[...ard]/route.ts              -> POST /search, /explore; GET /agents
lib/catalog.ts                           -> your Catalog + RegistryService
```

Then:

```bash
curl -s localhost:3000/.well-known/ai-catalog.json | jq
curl -s localhost:3000/robots.txt
curl -s localhost:3000/api/ard/search -H 'content-type: application/json' \
  -d '{"query":{"text":"weather forecast"}}' | jq
```
