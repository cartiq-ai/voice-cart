# voice-cart (archived)

> **Archived reference implementation, not maintained.** Published as a single snapshot.

Speak a shopping list in any language and get back a cart of real items from stores near you.

```
audio ──► transcription (Replicate / OpenAI) ──► LLM structuring ──► Meilisearch hybrid search
                                                                     (store catalog, geo-filtered by pincode)
                                                                           │
                                                          enriched cart ◄──┘
```

| Path | What | Stack |
|---|---|---|
| [`api/`](api/) | Audio-to-cart API: transcription, cart extraction and enrichment workers, store catalog ingestion and indexing, API keys | Node, Express, Prisma/Postgres, Bull/Redis, Meilisearch, Cloudflare R2 |
| [`web/`](web/) | Demo page that records audio in the browser and polls the API for the enriched cart | Python, FastAPI, jQuery |

## Running it

1. Copy `api/sample.env` to `api/.env` and fill in Postgres, Redis, Meilisearch, R2, OpenAI and Replicate settings.
   `CATALOG_SOURCE_URL` must point at a service that answers `POST {pincode}` with stores and their items
   (see `api/src/workers/catalogWorker.js` for the expected shape).
2. `cd api && npm install && npx prisma migrate deploy && npm run build && npm start` (and `npm run worker`).
3. Copy `web/.env.example` to `web/.env`, point `API_BASE_URL` at the API, then `cd web && poetry install && ./start.sh`.

Known gaps: no tests, and `prisma/schema.prisma` lags the migrations (the migrations are authoritative).

## License

MIT
