import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowLeft, Bell, Plus, Trash2, TrendingDown, TrendingUp,
  DollarSign, Search, BellRing
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { searchEbayPrices } from '@/lib/ebay';
import type { WatchedItem } from '@/types';

export default function Alerts() {
  const navigate = useNavigate();
  const [watched, setWatched] = useLocalStorage<WatchedItem[]>('flip-watched', []);
  const [newQuery, setNewQuery] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [adding, setAdding] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);

  const addWatch = useCallback(async () => {
    const query = newQuery.trim();
    if (!query) return;
    setAdding(true);
    try {
      const results = await searchEbayPrices(query);
      const item: WatchedItem = {
        id: crypto.randomUUID(),
        query,
        addedAt: Date.now(),
        lastCheckAt: Date.now(),
        lastAveragePrice: results.averagePrice,
        priceHistory: [{ price: results.averagePrice, timestamp: Date.now() }],
        targetPrice: newTarget ? parseFloat(newTarget) : undefined,
      };
      setWatched(prev => [item, ...prev]);
      setNewQuery('');
      setNewTarget('');
    } finally {
      setAdding(false);
    }
  }, [newQuery, newTarget, setWatched]);

  const removeWatch = useCallback((id: string) => {
    setWatched(prev => prev.filter(w => w.id !== id));
  }, [setWatched]);

  const checkPrice = useCallback(async (item: WatchedItem) => {
    setCheckingId(item.id);
    try {
      const results = await searchEbayPrices(item.query);
      const newPrice = results.averagePrice;
      setWatched(prev =>
        prev.map(w =>
          w.id === item.id
            ? {
                ...w,
                lastCheckAt: Date.now(),
                lastAveragePrice: newPrice,
                priceHistory: [...w.priceHistory, { price: newPrice, timestamp: Date.now() }].slice(-20),
              }
            : w
        )
      );
    } finally {
      setCheckingId(null);
    }
  }, [setWatched]);

  const alertItems = useMemo(() => {
    return watched.map(item => {
      const history = item.priceHistory;
      const previousPrice = history.length > 1 ? history[history.length - 2].price : item.lastAveragePrice;
      const drop = previousPrice - item.lastAveragePrice;
      const dropPercent = previousPrice > 0 ? Math.round((drop / previousPrice) * 100) : 0;
      const targetHit = item.targetPrice != null && item.lastAveragePrice <= item.targetPrice;
      return { ...item, drop, dropPercent, targetHit };
    });
  }, [watched]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-slate-900/80 backdrop-blur-md border-b border-slate-700">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-3">
          <Button onClick={() => navigate('/')} variant="ghost" size="icon" className="text-white hover:bg-slate-800">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1 flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-400" />
            <h1 className="text-lg font-semibold">Price Alerts</h1>
          </div>
          {watched.length > 0 && (
            <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">
              {watched.length}
            </span>
          )}
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 py-4 space-y-4">
        {/* Add New Watch */}
        <div className="bg-slate-800/50 rounded-2xl p-4 border border-slate-700 space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <Plus className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-medium text-slate-300">Add Price Watch</span>
          </div>
          <Input
            value={newQuery}
            onChange={(e) => setNewQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addWatch()}
            placeholder="What are you watching? (e.g. iPhone 13)"
            className="h-11 rounded-xl bg-slate-900/50 border-slate-600 text-white placeholder:text-slate-600"
          />
          <div className="flex gap-2">
            <div className="relative flex-1">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <Input
                type="number"
                min="0"
                step="0.01"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addWatch()}
                placeholder="Target price (optional)"
                className="pl-9 h-11 rounded-xl bg-slate-900/50 border-slate-600 text-white placeholder:text-slate-600"
              />
            </div>
            <Button
              onClick={addWatch}
              disabled={!newQuery.trim() || adding}
              className="h-11 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-white px-5"
            >
              {adding ? 'Adding...' : 'Watch'}
            </Button>
          </div>
        </div>

        {/* Watched Items */}
        {alertItems.length === 0 ? (
          <div className="text-center py-12">
            <Bell className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No price watches yet</p>
            <p className="text-slate-500 text-sm mt-1">Watch items to get notified of price drops</p>
          </div>
        ) : (
          <div className="space-y-3">
            {alertItems.map((item) => (
              <div
                key={item.id}
                className={`bg-slate-800/50 rounded-2xl p-4 border transition-colors ${
                  item.targetHit ? 'border-amber-500/50 bg-amber-500/5' : 'border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium truncate">{item.query}</p>
                      {item.targetHit && (
                        <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full font-semibold flex items-center gap-0.5">
                          <BellRing className="w-3 h-3" />
                          Target Hit!
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1.5">
                      <span className="text-lg font-bold">${item.lastAveragePrice}</span>
                      {item.priceHistory.length > 1 && (
                        <span className={`text-xs font-semibold flex items-center gap-0.5 ${
                          item.drop > 0 ? 'text-emerald-400' : item.drop < 0 ? 'text-rose-400' : 'text-slate-400'
                        }`}>
                          {item.drop > 0 ? (
                            <TrendingDown className="w-3 h-3" />
                          ) : item.drop < 0 ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : null}
                          {item.drop > 0 ? '-' : item.drop < 0 ? '+' : ''}
                          {Math.abs(item.dropPercent)}%
                        </span>
                      )}
                      {item.targetPrice != null && (
                        <span className="text-xs text-slate-500">
                          Target: ${item.targetPrice}
                        </span>
                      )}
                    </div>
                    {/* Mini price sparkline */}
                    {item.priceHistory.length > 1 && (
                      <div className="flex items-end gap-0.5 h-8 mt-2">
                        {item.priceHistory.map((pt, i) => {
                          const max = Math.max(...item.priceHistory.map(p => p.price));
                          const min = Math.min(...item.priceHistory.map(p => p.price));
                          const range = max - min || 1;
                          const h = Math.max(10, ((pt.price - min) / range) * 100);
                          return (
                            <div
                              key={i}
                              className="flex-1 rounded-sm bg-emerald-500/40 hover:bg-emerald-400/60 transition-colors"
                              style={{ height: `${h}%` }}
                              title={`$${pt.price}`}
                            />
                          );
                        })}
                      </div>
                    )}
                    <p className="text-[10px] text-slate-500 mt-1.5">
                      Last checked: {new Date(item.lastCheckAt).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <button
                      onClick={() => checkPrice(item)}
                      disabled={checkingId === item.id}
                      className="p-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors"
                      title="Check price now"
                    >
                      <Search className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => removeWatch(item.id)}
                      className="p-2 rounded-xl bg-slate-700 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors"
                      title="Remove watch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
