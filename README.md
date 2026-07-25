# Flip Finder

A mobile-first web app for thrifters and yard sale hunters. Take a photo of an item, enter what it is, and instantly see what it's selling for on eBay.

## Features

- **Camera Capture** – Use your phone camera or upload a photo
- **Instant Price Check** – See average, median, low, and high sold prices from eBay
- **Flip Estimate** – Get a suggested price range for reselling
- **Scan History** – Keep track of items you've checked
- **Mobile-First Design** – Built for on-the-go thrifting

## Tech Stack

- React + TypeScript + Vite
- Tailwind CSS + shadcn/ui
- Supabase Edge Functions (optional, for live eBay scraping)

## Getting Started

### Local Development

```bash
cd flip-finder
npm install
npm run dev
```

The app runs at `http://localhost:3000`.

### Connecting to Supabase (Optional)

The app works out of the box with demo data. To enable live eBay price lookup:

1. Create a Supabase project at [supabase.com](https://supabase.com)
2. Deploy the Edge Function:
   ```bash
   supabase functions deploy search-ebay
   ```
3. Add environment variables to your app:
   ```bash
   VITE_SUPABASE_URL=your-project-url
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

## How It Works

1. **Snap a Photo** – Take a picture or upload one of the item you found
2. **Describe It** – Type what the item is (e.g., "vintage Polaroid camera")
3. **Get Prices** – The app searches eBay sold listings and shows you:
   - Average sold price
   - Median sold price  
   - Price range (low to high)
   - Estimated flip value
   - Recent sold listings

## License

MIT
