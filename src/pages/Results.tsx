import { useLocation, useNavigate } from 'react-router';
import { ArrowLeft, TrendingUp, TrendingDown, DollarSign, Package, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { ScanRecord } from '@/types';

export default function Results() {
  const navigate = useNavigate();
  const location = useLocation();
  const record = location.state?.record as ScanRecord | undefined;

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

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-slate-900/80 backdrop-blur-md border-b border-slate-700">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-3">
          <Button
            onClick={() => navigate('/')}
            variant="ghost"
            size="icon"
            className="text-white hover:bg-slate-800"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-semibold truncate">{query}</h1>
            <p className="text-xs text-slate-400">{count} sold listings found</p>
          </div>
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
