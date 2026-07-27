export interface EbayListing {
  title: string;
  price: number;
  soldDate?: string;
  imageUrl?: string;
  itemUrl?: string;
  condition?: string;
}

export interface PriceAnalysis {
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

export interface ScanRecord {
  id: string;
  query: string;
  photoUrl?: string;
  timestamp: number;
  buyPrice?: number;
  location?: {
    lat: number;
    lng: number;
    name?: string;
  };
  results: PriceAnalysis;
}

export interface WatchedItem {
  id: string;
  query: string;
  photoUrl?: string;
  addedAt: number;
  lastCheckAt: number;
  lastAveragePrice: number;
  priceHistory: { price: number; timestamp: number }[];
  targetPrice?: number;
}
