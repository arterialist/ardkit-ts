import { Catalog, RegistryService, InMemorySearchProvider } from "ardkit-ai";

export const catalog = new Catalog({
  host: "Acme AI",
  publisher: "acme.com",
  identifier: "did:web:acme.com",
});

catalog.addMcpServer({
  name: "Weather",
  url: "https://acme.com/mcp/weather",
  capabilities: ["WeatherTool", "ForecastTool"],
  tags: ["weather"],
  description: "Live weather + forecasts over MCP.",
  representativeQueries: ["current weather in Chicago", "5-day forecast for Seattle"],
});

catalog.addA2aAgent({
  name: "Billing Agent",
  url: "https://acme.com/a2a/billing",
  tags: ["finance"],
  description: "Creates and reconciles invoices.",
  representativeQueries: ["create an invoice", "show unpaid invoices"],
});

export const registry = new RegistryService(new InMemorySearchProvider(catalog.entries), {
  source: "https://acme.com/api/ard/",
});
