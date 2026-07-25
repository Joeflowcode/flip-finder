import { searchEbayPrices } from './ebay';
import type { PriceAnalysis } from '@/types';

const OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY || '';

const DEMO_OBJECTS = [
  'vintage Polaroid camera',
  'leather bomber jacket',
  'ceramic vase',
  'wristwatch',
  'vintage typewriter',
  'table lamp',
  'vinyl record LP',
  'designer handbag',
  'running shoes',
  'hardcover book',
  'action figure toy',
  'gold jewelry necklace',
  'oil painting',
  'mantel clock',
  'cast iron skillet',
  'board game',
  'film camera',
  'sunglasses',
  'toolbox',
  'sewing machine',
];

export async function recognizeObject(imageBase64: string): Promise<string> {
  // If no OpenAI key, use demo mode with a deterministic "random" pick
  if (!OPENAI_API_KEY) {
    // Use image size as a pseudo-random seed for consistent demo behavior
    const seed = imageBase64.length % DEMO_OBJECTS.length;
    return DEMO_OBJECTS[seed];
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Identify the main object in this image. Respond with ONLY a short, specific product name suitable for an eBay search query. No extra words, no punctuation, just the object name.',
              },
              {
                type: 'image_url',
                image_url: {
                  url: imageBase64.startsWith('data:') ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`,
                },
              },
            ],
          },
        ],
        max_tokens: 30,
      }),
    });

    if (!response.ok) {
      throw new Error(`Vision API error: ${response.status}`);
    }

    const data = await response.json();
    const name = data.choices?.[0]?.message?.content?.trim();
    if (name) return name;
  } catch {
    // Fallback to demo on any error
  }

  const seed = imageBase64.length % DEMO_OBJECTS.length;
  return DEMO_OBJECTS[seed];
}

export interface InstantScanResult {
  objectName: string;
  photoUrl: string;
  prices: PriceAnalysis;
}

export async function instantScan(imageBase64: string): Promise<InstantScanResult> {
  const objectName = await recognizeObject(imageBase64);
  const prices = await searchEbayPrices(objectName);
  return {
    objectName,
    photoUrl: imageBase64.startsWith('data:') ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`,
    prices,
  };
}
