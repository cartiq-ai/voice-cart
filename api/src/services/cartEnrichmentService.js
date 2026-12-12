const { client, STORE_ITEMS_INDEX } = require('./meilisearchService');
const OpenAI = require('openai');
const prismaService = require('./prismaService');

class CartEnrichmentService {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
    this.meiliSearchIndex = client.index(STORE_ITEMS_INDEX);
  }

  async enrichCart(cartItems, storeId) {
    if (!storeId) {
      throw new Error('storeId is required for cart enrichment');
    }

    const enrichedItems = [];

    for (const cartItem of cartItems) {
      const searchResults = await this.searchProducts(cartItem.name, storeId);
      if (searchResults.length === 0) {
        enrichedItems.push({
          ...cartItem,
          metadata: {
            matching: null,
            recommendations: []
          }
        });
        continue;
      }

      const csvContext = this.createCSVContext(searchResults);
      const productsMapMeili = this.createProductsMap(searchResults);
      const formattedItemName = `${cartItem.quantity || 1}${cartItem.unit ? ' ' + cartItem.unit + ' of ' : ''} ${cartItem.name}`;
      const { matching, recommendations } = await this.getMatchingAndRecommendations(
        formattedItemName,
        csvContext
      );

      // Get all product IDs (matching + recommendations)
      const productIds = [
        matching.productId,
        ...recommendations.map(rec => rec.productId)
      ].filter(Boolean); // Remove null/undefined

      // Fetch all products in one query
      const products = await prismaService.prisma.storeItem.findMany({
        where: {
          id: {
            in: productIds
          }
        }
      });

      // Create a map for quick lookups
      const productsMap = new Map(products.map(product => [product.id, product]));

      // Enrich matching with product data
      const enrichedMatching = matching.productId && productsMap.get(matching.productId) ? {
        ...matching,
        product: productsMap.get(matching.productId)
      } : null;

      // Enrich recommendations with product data
      const enrichedRecommendations = recommendations
        .map(rec => {
          const product = productsMap.get(rec.productId);
          return product ? { ...rec, product } : null;
        })
        .filter(Boolean); // Remove null entries

      enrichedItems.push({
        ...cartItem,
        metadata: {
          matching: enrichedMatching,
          recommendations: enrichedRecommendations
        }
      });
    }

    return enrichedItems;
  }

  async searchProducts(itemName, storeId) {
    try {
      const searchResults = await this.meiliSearchIndex.search(itemName, {
        limit: 10,
        filter: `storeId = ${storeId}`,
        attributesToRetrieve: [
          'id',
          'productName',
          'brand',
          'description',
          'price',
          'discountedPrice',
          'storeId'
        ],
        hybrid: {
          embedder: 'openai',
          semanticRatio: 0.7
        }
      });

      return searchResults.hits;
    } catch (error) {
      console.error('MeiliSearch error:', error);
      return [];
    }
  }

  createProductsMap(products) {
    return new Map(products.map(product => [product.id, product]));
  }

  createCSVContext(products) {
    const headers = ['productId', 'name', 'brand', 'description', 'price'];
    const rows = products.map(product => [
      product.id,
      product.productName,
      product.brand || 'N/A',
      product.description || 'N/A',
      product.discountedPrice || product.price || 'N/A'
    ]);

    return [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');
  }

  async getMatchingAndRecommendations(itemName, csvContext) {
    try {
      const prompt = `
        Given the following shopping cart item and product catalog data:
        
        Cart Item: "${itemName}"
        
        Product Catalog (CSV):
        ${csvContext}
        
        Please analyze the catalog and provide:
        1. The single best matching product (if any)
        2. Three recommended alternative products, considering factors like:
           - Similar product category
           - Similar price range
           - Common substitutes
           - Complementary items
        
        Return only a valid JSON object in the following format:
        {
          "matching": {
            "productId": "id of best match or null if no good match",
            "confidence": "high|medium|low|none",
            "matchReason": "brief explanation of why this product was selected as the best match"
          },
          "recommendations": [
            {
              "productId": "id of recommended product",
              "reason": "brief explanation for recommendation"
            }
          ]
        }
      `;
      console.log('Prompt:', prompt);
      
      const completion = await this.openai.chat.completions.create({
        messages: [{ role: "user", content: prompt }],
        model: "gpt-4o-mini",
        response_format: { type: "json_object" }
      });

      return JSON.parse(completion.choices[0].message.content);
    } catch (error) {
      console.error('GPT processing error:', error);
      return {
        matching: { productId: null, confidence: "none", matchReason: "Error processing request" },
        recommendations: []
      };
    }
  }
}

module.exports = new CartEnrichmentService(); 