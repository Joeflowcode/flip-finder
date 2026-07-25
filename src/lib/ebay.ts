import type { PriceAnalysis } from '@/types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Demo data for when the edge function is unavailable
function getDemoData(query: string): PriceAnalysis {
  const basePrices: Record<string, number> = {
    'vintage camera': 85,
    ' polaroid': 65,
    'leather jacket': 120,
    'vinyl record': 25,
    'ceramic vase': 45,
    'wristwatch': 150,
    'typewriter': 200,
    'lamp': 75,
    'purse': 90,
    'shoes': 55,
    'book': 15,
    'toy': 35,
    'jewelry': 180,
    'painting': 250,
    'clock': 110,
  };

  // Find closest match or use random base
  let base = 50;
  const lowerQuery = query.toLowerCase();
  for (const [key, price] of Object.entries(basePrices)) {
    if (lowerQuery.includes(key) || key.includes(lowerQuery)) {
      base = price;
      break;
    }
  }
  if (base === 50 && query.length > 3) {
    base = Math.max(20, Math.min(300, query.length * 8 + Math.random() * 100));
  }

  const count = Math.floor(Math.random() * 30) + 10;
  const listings = Array.from({ length: Math.min(count, 12) }, () => {
    const variance = (Math.random() - 0.5) * base * 0.8;
    const price = Math.max(5, Math.round(base + variance));
    return {
      title: `${query} - ${['Great', 'Good', 'Excellent', 'Vintage', 'Used', 'Like New'][Math.floor(Math.random() * 6)]} Condition`,
      price,
      soldDate: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toLocaleDateString(),
      condition: ['New', 'Used', 'Pre-owned', 'Vintage'][Math.floor(Math.random() * 4)],
    };
  });

  const prices = listings.map(l => l.price).sort((a, b) => a - b);
  const minPrice = prices[0];
  const maxPrice = prices[prices.length - 1];
  const medianPrice = prices[Math.floor(prices.length / 2)];
  const averagePrice = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);

  return {
    query,
    averagePrice,
    medianPrice,
    minPrice,
    maxPrice,
    count,
    listings,
    estimatedFlipRange: {
      low: Math.round(minPrice * 0.7),
      high: Math.round(maxPrice * 1.1),
    },
  };
}

export async function searchEbayPrices(query: string): Promise<PriceAnalysis> {
  // Try Supabase Edge Function first
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    try {
      const response = await fetch(`${SUPABASE_URL}/functions/v1/search-ebay`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ query }),
      });
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Fallback to demo data
    }
  }

  // Return demo data
  return getDemoData(query);
}

// Demo UPC → product name mappings for barcode scanning
const DEMO_UPC_MAP: Record<string, string> = {
  '012345678905': 'vintage Polaroid camera',
  '123456789012': 'leather bomber jacket',
  '234567890123': 'ceramic vase',
  '345678901234': 'wristwatch',
  '456789012345': 'vintage typewriter',
  '567890123456': 'table lamp',
  '678901234567': 'vinyl record',
  '789012345678': 'designer purse',
  '890123456789': 'running shoes',
  '901234567890': 'hardcover book',
  '098765432109': 'action figure toy',
  '987654321098': 'gold jewelry',
  '876543210987': 'oil painting',
  '765432109876': 'mantel clock',
};

export async function lookupBarcode(barcode: string): Promise<string | null> {
  // Try demo map first (for testing without real barcodes)
  if (DEMO_UPC_MAP[barcode]) {
    return DEMO_UPC_MAP[barcode];
  }

  // Try upcitemdb free API
  try {
    const response = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`, {
      headers: { 'Accept': 'application/json' },
    });
    if (response.ok) {
      const data = await response.json();
      const title = data.items?.[0]?.title;
      if (title) return title;
    }
  } catch {
    // API might be rate-limited or unavailable
  }

  return null;
}
