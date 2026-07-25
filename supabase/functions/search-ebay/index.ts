// Supabase Edge Function: search-ebay
// Searches eBay sold listings and returns price analysis

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

interface EbayListing {
  title: string;
  price: number;
  soldDate?: string;
  imageUrl?: string;
  itemUrl?: string;
  condition?: string;
}

interface PriceAnalysis {
  query: string;
  averagePrice: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
  count: number;
  listings: EbayListing[];
  estimatedFlipRange: {
    low: number;
    high: number;
  };
}

function parseEbayHtml(html: string, query: string): PriceAnalysis {
  const listings: EbayListing[] = [];

  // Try multiple patterns for eBay sold item prices
  // Pattern 1: data-testid="price-text" or similar modern eBay
  const pricePatterns = [
    /\$(\d{1,3}(?:,\d{3})*\.?\d{0,2})/g,
    />(\d{1,3}(?:,\d{3})*\.?\d{0,2})\s*<span[^>]*>\s*\$?\s*<\/span>/g,
  ];

  // Extract title + price pairs from item listings
  // Look for s-item__title and s-item__price patterns
  const itemRegex = /<div[^>]*s-item__info[^>]*>[\s\S]*?<\/div>\s*<\/div>/g;
  const items = html.match(itemRegex) || [];

  for (const itemHtml of items.slice(0, 20)) {
    const titleMatch = itemHtml.match(/s-item__title[^>]*>([^<]+)/);
    const priceMatch = itemHtml.match(/s-item__price[^>]*>(?:[^\$]*\$)?([\d,]+\.?\d*)/);
    const conditionMatch = itemHtml.match(/s-item__subtitle[^>]*>([^<]+)/);
    const dateMatch = itemHtml.match(/s-item__endedDate[^>]*>([^<]+)/);

    if (titleMatch && priceMatch) {
      const price = parseFloat(priceMatch[1].replace(/,/g, ''));
      if (!isNaN(price) && price > 0) {
        listings.push({
          title: titleMatch[1].trim(),
          price,
          condition: conditionMatch ? conditionMatch[1].trim() : undefined,
          soldDate: dateMatch ? dateMatch[1].trim() : undefined,
        });
      }
    }
  }

  // Fallback: just extract all dollar amounts if no structured items found
  if (listings.length === 0) {
    const allPrices: number[] = [];
    let match;
    const priceRe = /\$([\d,]+\.?\d*)/g;
    while ((match = priceRe.exec(html)) !== null) {
      const price = parseFloat(match[1].replace(/,/g, ''));
      if (!isNaN(price) && price >= 5 && price <= 50000) {
        allPrices.push(price);
      }
    }

    // Create synthetic listings from prices
    const uniquePrices = allPrices.slice(0, 15);
    for (const price of uniquePrices) {
      listings.push({
        title: `${query} - Sold Item`,
        price,
      });
    }
  }

  const prices = listings.map(l => l.price).sort((a, b) => a - b);
  const count = prices.length;

  if (count === 0) {
    return {
      query,
      averagePrice: 0,
      medianPrice: 0,
      minPrice: 0,
      maxPrice: 0,
      count: 0,
      listings: [],
      estimatedFlipRange: { low: 0, high: 0 },
    };
  }

  const minPrice = prices[0];
  const maxPrice = prices[prices.length - 1];
  const medianPrice = prices[Math.floor(count / 2)];
  const averagePrice = Math.round(prices.reduce((a, b) => a + b, 0) / count);

  return {
    query,
    averagePrice,
    medianPrice,
    minPrice,
    maxPrice,
    count,
    listings: listings.slice(0, 12),
    estimatedFlipRange: {
      low: Math.round(minPrice * 0.7),
      high: Math.round(maxPrice * 1.1),
    },
  };
}

serve(async (req) => {
  // CORS headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, content-type',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { query } = await req.json();
    if (!query || typeof query !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Missing query parameter' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const encodedQuery = encodeURIComponent(query);
    const ebayUrl = `https://www.ebay.com/sch/i.html?_nkw=${encodedQuery}&_sacat=0&LH_Sold=1&LH_Complete=1`;

    const response = await fetch(ebayUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
    });

    if (!response.ok) {
      throw new Error(`eBay returned ${response.status}`);
    }

    const html = await response.text();
    const analysis = parseEbayHtml(html, query);

    return new Response(
      JSON.stringify(analysis),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to fetch eBay data', message: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
