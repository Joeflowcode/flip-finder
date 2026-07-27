import { useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import {
  ArrowLeft, TrendingUp, TrendingDown, DollarSign, Package, Calendar,
  Calculator, Percent, BellPlus, BellRing, Share2, Check
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { ScanRecord, WatchedItem } from '@/types';

export default function Results() {
  const navigate = useNavigate();
  const location = useLocation();
  const record = location.state?.record as ScanRecord | undefined;
  const [, setHistory] = useLocalStorage<ScanRecord[]>('flip-history', []);
  const [watched, setWatched] = useLocalStorage<WatchedItem[]>('flip-watched', []);
  const [buyPriceInput, setBuyPriceInput] = useState('');
  const [shareCopied, setShareCopied] = useState(false);

  const isWatched = record ? watched.some(w => w.query === record.query) : false;

  if (!record) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-400 mb-4">No results found</p>
          <Button onClick={() => navigate('/')} variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  const { results, query, photoUrl } = record;
  const { averagePrice, medianPrice, minPrice, maxPrice, count, listings, estimatedFlipRange } = results;

  const buyPrice = record.buyPrice ?? (buyPriceInput ? parseFloat(buyPriceInput) : null);

  const profit = buyPrice !== null && !isNaN(buyPrice)
    ? Math.round(averagePrice - buyPrice)
    : null;

  const margin = profit !== null && averagePrice > 0
    ? Math.round((profit / averagePrice) * 100)
    : null;

  const marginColor = margin === null
    ? ''
    : margin >= 50 ? 'text-emerald-400'
    : margin >= 20 ? 'text-cyan-400'
    : margin > 0 ? 'text-amber-400'
    : 'text-rose-400';

  const saveBuyPrice = useCallback(() => {
    const val = parseFloat(buyPriceInput);
    if (!isNaN(val) && val >= 0) {
      const updated: ScanRecord = { ...record, buyPrice: val };
      setHistory(prev => prev.map(h => (h.id === record.id ? updated : h)));
      navigate('/results', { state: { record: updated }, replace: true });
    }
  }, [buyPriceInput, record, setHistory, navigate]);

  const watchItem = useCallback(() => {
    if (isWatched) return;
    const item: WatchedItem = {
      id: crypto.randomUUID(),
      query,
      photoUrl,
      addedAt: Date.now(),
      lastCheckAt: Date.now(),
      lastAveragePrice: averagePrice,
      priceHistory: [{ price: averagePrice, timestamp: Date.now() }],
    };
    setWatched(prev => [item, ...prev]);
  }, [isWatched, query, photoUrl, averagePrice, setWatched]);

  const shareFlip = useCallback(async () => {
    const lines = [
      `📦 ${query}`,
      `💰 Avg Sold: $${averagePrice}`,
      `📈 Flip Range: $${estimatedFlipRange.low} – $${estimatedFlipRange.high}`,
    ];
    if (buyPrice != null && profit !== null) {
      lines.push(`🛒 Buy Price: $${buyPrice}`);
      lines.push(`📊 Est. Profit: ${profit >= 0 ? '+' : ''}$${profit} (${margin}%)`);
    }
    lines.push('');
    lines.push('via Flip Finder 🎯');
    const text = lines.join('\n');

    try {
      if (navigator.share) {
        await navigator.share({ title: query, text });
      } else {
        await navigator.clipboard.writeText(text);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2000);
      }
    } catch {
      // Share cancelled or clipboard failed — ignore
    }
  }, [query, averagePrice, estimatedFlipRange, buyPrice, profit, margin]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-slate-900/80 backdrop-blur-md border-b border-slate-700">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-3">
          <Button onClick={() => navigate('/')} variant="ghost" size="icon" className="text-white hover:bg-slate-800">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-semibold truncate">{query}</h1>
            <p className="text-xs text-slate-400">{count} sold listings found</p>
          </div>
          <Button
            onClick={shareFlip}
            variant="ghost"
            size="sm"
            className="rounded-xl text-xs px-3 text-slate-400 hover:text-white hover:bg-slate-800"
          >
            {shareCopied ? <Check className="w-4 h-4 mr-1 text-emerald-400" /> : <Share2 className="w-4 h-4 mr-1" />}
            {shareCopied ? 'Copied!' : 'Share'}
          </Button>
          <Button
            onClick={watchItem}
            disabled={isWatched}
            variant="ghost"
            size="sm"
            className={`rounded-xl text-xs px-3 ${
              isWatched
                ? 'text-amber-400 bg-amber-500/10'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {isWatched ? <BellRing className="w-4 h-4 mr-1" /> : <BellPlus className="w-4 h-4 mr-1" />}
            {isWatched ? 'Watching' : 'Watch'}
          </Button>
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 py-4 space-y-4">
        {/* Photo */}
        {photoUrl && (
          <div className="rounded-2xl overflow-hidden aspect-video">
            <img src={photoUrl} alt={query} className="w-full h-full object-cover" />
          </div>
        )}

        {/* Price Summary Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 rounded-2xl p-4 border border-emerald-500/30">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span className="text-xs text-emerald-400 font-medium">Avg Sold</span>
            </div>
            <p className="text-2xl font-bold">${averagePrice}</p>
          </div>
          <div className="bg-gradient-to-br from-cyan-500/20 to-cyan-600/10 rounded-2xl p-4 border border-cyan-500/30">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="w-4 h-4 text-cyan-400" />
              <span className="text-xs text-cyan-400 font-medium">Median</span>
            </div>
            <p className="text-2xl font-bold">${medianPrice}</p>
          </div>
          <div className="bg-gradient-to-br from-amber-500/20 to-amber-600/10 rounded-2xl p-4 border border-amber-500/30">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown className="w-4 h-4 text-amber-400" />
              <span className="text-xs text-amber-400 font-medium">Low</span>
            </div>
            <p className="text-2xl font-bold">${minPrice}</p>
          </div>
          <div className="bg-gradient-to-br from-rose-500/20 to-rose-600/10 rounded-2xl p-4 border border-rose-500/30">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-rose-400" />
              <span className="text-xs text-rose-400 font-medium">High</span>
            </div>
            <p className="text-2xl font-bold">${maxPrice}</p>
          </div>
        </div>

        {/* Flip Estimate */}
        <div className="bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-2xl p-5 text-center">
          <p className="text-sm font-medium text-white/80 mb-1">Estimated Flip Value</p>
          <p className="text-4xl font-bold text-white">
            ${estimatedFlipRange.low} – ${estimatedFlipRange.high}
          </p>
          <p className="text-xs text-white/70 mt-2">
            Based on {count} recent eBay sold listings
          </p>
        </div>

        {/* Profit Calculator */}
        <div className="bg-slate-800/60 rounded-2xl p-5 border border-slate-700">
          <div className="flex items-center gap-2 mb-4">
            <Calculator className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-semibold">Profit Calculator</h2>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-sm text-slate-400 mb-1.5 block">
                What are you paying? (buy price)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={buyPriceInput}
                    onChange={(e) => setBuyPriceInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && saveBuyPrice()}
                    placeholder="0.00"
                    className="pl-9 h-12 rounded-xl bg-slate-900/50 border-slate-600 text-white placeholder:text-slate-600"
                  />
                </div>
                <Button
                  onClick={saveBuyPrice}
                  disabled={!buyPriceInput || isNaN(parseFloat(buyPriceInput))}
                  className="h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white px-5"
                >
                  Save
                </Button>
              </div>
            </div>

            {profit !== null && (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div className="bg-slate-900/50 rounded-xl p-4 text-center border border-slate-700">
                  <p className="text-xs text-slate-400 mb-1">Est. Profit</p>
                  <p className={`text-2xl font-bold ${profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {profit >= 0 ? '+' : ''}${profit}
                  </p>
                </div>
                <div className="bg-slate-900/50 rounded-xl p-4 text-center border border-slate-700">
                  <p className="text-xs text-slate-400 mb-1 flex items-center justify-center gap-1">
                    <Percent className="w-3 h-3" /> Margin
                  </p>
                  <p className={`text-2xl font-bold ${marginColor}`}>
                    {margin}%
                  </p>
                </div>
              </div>
            )}

            {margin !== null && (
              <div className={`mt-2 text-center text-sm font-medium rounded-lg py-2 ${
                margin >= 50 ? 'bg-emerald-500/10 text-emerald-400' :
                margin >= 20 ? 'bg-cyan-500/10 text-cyan-400' :
                margin > 0 ? 'bg-amber-500/10 text-amber-400' :
                'bg-rose-500/10 text-rose-400'
              }`}>
                {margin >= 50 ? '🔥 Excellent flip — grab it!' :
                 margin >= 20 ? '✅ Good flip potential' :
                 margin > 0 ? '⚠️ Thin margin — be careful' :
                 '❌ You\'ll lose money'}
              </div>
            )}
          </div>
        </div>

        {/* Individual Listings */}
        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Package className="w-5 h-5 text-slate-400" />
            Recent Sold Listings
          </h2>
          <div className="space-y-2">
            {listings.map((listing, i) => (
              <div
                key={i}
                className="bg-slate-800/50 rounded-xl p-4 border border-slate-700 flex items-center justify-between"
              >
                <div className="flex-1 min-w-0 mr-3">
                  <p className="text-sm font-medium truncate">{listing.title}</p>
                  <div className="flex items-center gap-2 mt-1">
                    {listing.condition && (
                      <Badge variant="secondary" className="text-xs bg-slate-700 text-slate-300">
                        {listing.condition}
                      </Badge>
                    )}
                    {listing.soldDate && (
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {listing.soldDate}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-lg font-bold text-emerald-400">${listing.price}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Search Again */}
        <Button
          onClick={() => navigate('/')}
          className="w-full h-14 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-semibold"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Scan Another Item
        </Button>
      </div>
    </div>
  );
}
