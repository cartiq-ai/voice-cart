# voice-cart API

Express service behind the voice-cart demo. See the [repository README](../README.md).

## Meilisearch setup

The search service expects a `store_items` index with vector search enabled and an OpenAI
embedder. Against your own Meilisearch instance (`$MEILI_HOST`, master key `$MEILI_MASTER_KEY`):

```bash
curl -X PATCH "$MEILI_HOST/experimental-features/" \
  -H "Authorization: Bearer $MEILI_MASTER_KEY" -H 'Content-Type: application/json' \
  --data-binary '{"vectorStore": true}'

curl -X PATCH "$MEILI_HOST/indexes/store_items/settings" \
  -H "Authorization: Bearer $MEILI_MASTER_KEY" -H 'Content-Type: application/json' \
  --data-binary '{
    "embedders": {
      "openai": {
        "source": "openAi",
        "apiKey": "'"$OPENAI_API_KEY"'",
        "model": "text-embedding-3-small",
        "documentTemplate": "Product | {{doc.brand}} | {{doc.productName}} | {{doc.description}}"
      }
    }
  }'
```

Hybrid search check:

```bash
curl -X POST "$MEILI_HOST/indexes/store_items/search" \
  -H "Authorization: Bearer $MEILI_SEARCH_KEY" -H 'Content-Type: application/json' \
  --data-binary '{"q": "kitchen utensils made of wood", "hybrid": {"embedder": "openai", "semanticRatio": 0.7}}'
```

Interactive API docs are served at `/apidocs` once the server is running.
