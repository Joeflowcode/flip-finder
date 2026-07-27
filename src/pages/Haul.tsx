import { useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowLeft, Calendar, ShoppingBag, DollarSign, TrendingUp,
  Package, Trophy, ChevronLeft, ChevronRight, Download, MapPin
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { ScanRecord } from '@/types';

function getDayKey(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateLabel(key: string) {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = getDayKey(Date.now());
  const yesterday = getDayKey(Date.now() - 86400000);
  if (key === today) return 'Today';
  if (key === yesterday) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function escapeCsv(val: string | number | undefined) {
  if (val == null) return '';
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function Haul() {
  const navigate = useNavigate();
  const [history] = useLocalStorage<ScanRecord[]>('flip-history', []);
  const [selectedDay, setSelectedDay] = useState(getDayKey(Date.now()));

  const days = useMemo(() => {
    const map = new Map<string, ScanRecord[]>();
    for (const record of history) {
      const key = getDayKey(record.timestamp);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(record);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [history]);

  const currentDayIndex = days.findIndex(([k]) => k === selectedDay);
  const currentRecords = days.find(([k]) => k === selectedDay)?.[1] || [];

  const stats = useMemo(() => {
    const items = currentRecords.length;
    let totalBuy = 0;
    let totalProfit = 0;
    let bestFlip: ScanRecord | null = null;
    let bestProfit = -Infinity;

    for (const r of currentRecords) {
      if (r.buyPrice != null) {
        totalBuy += r.buyPrice;
        const profit = Math.round(r.results.averagePrice - r.buyPrice);
        totalProfit += profit;
        if (profit > bestProfit) {
          bestProfit = profit;
          bestFlip = r;
        }
      }
    }

    const margin = totalBuy > 0 ? Math.round((totalProfit / (totalBuy + totalProfit)) * 100) : 0;
    return { items, totalBuy, totalProfit, margin, bestFlip, bestProfit };
  }, [currentRecords]);

  const { items, totalBuy, totalProfit, margin, bestFlip } = stats;

  const goPrevDay = () => {
    if (currentDayIndex < days.length - 1) {
      setSelectedDay(days[currentDayIndex + 1][0]);
    }
  };

  const goNextDay = () => {
    if (currentDayIndex > 0) {
      setSelectedDay(days[currentDayIndex - 1][0]);
    }
  };

  const exportCsv = useCallback(() => {
    const headers = ['Date', 'Item', 'Buy Price', 'Avg Sold', 'Est Profit', 'Margin %', 'Location'];
    const rows = currentRecords.map(r => {
      const profit = r.buyPrice != null ? Math.round(r.results.averagePrice - r.buyPrice) : '';
      const marginPct = r.buyPrice != null && r.results.averagePrice > 0
        ? Math.round((Number(profit) / r.results.averagePrice) * 100)
        : '';
      const loc = r.location ? `${r.location.lat.toFixed(4)}, ${r.location.lng.toFixed(4)}` : '';
      return [
        new Date(r.timestamp).toLocaleDateString(),
        r.query,
        r.buyPrice ?? '',
        r.results.averagePrice,
        profit,
        marginPct,
        loc,
      ];
    });

    const csv = [headers, ...rows].map(row => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flip-finder-haul-${selectedDay}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [currentRecords, selectedDay]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white">
      <div className="sticky top-0 z-10 bg-slate-900/80 backdrop-blur-md border-b border-slate-700">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center gap-3">
          <Button onClick={() => navigate('/')} variant="ghost" size="icon" className="text-white hover:bg-slate-800">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-lg font-semibold">Haul Summary</h1>
          </div>
          {items > 0 && (
            <Button
              onClick={exportCsv}
              variant="ghost"
              size="sm"
              className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 text-xs"
            >
              <Download className="w-3.5 h-3.5 mr-1" />
              CSV
            </Button>
          )}
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 py-4 space-y-4">
        <div className="flex items-center justify-between bg-slate-800/50 rounded-2xl p-3 border border-slate-700">
          <button onClick={goPrevDay} disabled={currentDayIndex >= days.length - 1} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-700 disabled:opacity-30">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-500" />
            <span className="font-semibold">{formatDateLabel(selectedDay)}</span>
          </div>
          <button onClick={goNextDay} disabled={currentDayIndex <= 0} className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-700 disabled:opacity-30">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {items === 0 ? (
          <div className="text-center py-16">
            <ShoppingBag className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <p className="text-slate-400">No scans this day</p>
            <p className="text-slate-500 text-sm mt-1">Go thrifting and start scanning!</p>
            <Button onClick={() => navigate('/')} className="mt-4 bg-gradient-to-r from-emerald-500 to-cyan-500">
              Start Scanning
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 rounded-2xl p-4 border border-emerald-500/30">
                <div className="flex items-center gap-2 mb-1">
                  <Package className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs text-emerald-400 font-medium">Items</span>
                </div>
                <p className="text-3xl font-bold">{items}</p>
              </div>
              <div className="bg-gradient-to-br from-rose-500/20 to-rose-600/10 rounded-2xl p-4 border border-rose-500/30">
                <div className="flex items-center gap-2 mb-1">
                  <DollarSign className="w-4 h-4 text-rose-400" />
                  <span className="text-xs text-rose-400 font-medium">Spent</span>
                </div>
                <p className="text-3xl font-bold">${totalBuy}</p>
              </div>
              <div className="bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 rounded-2xl p-4 border border-emerald-500/30">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs text-emerald-400 font-medium">Est. Profit</span>
                </div>
                <p className={`text-3xl font-bold ${totalProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {totalProfit >= 0 ? '+' : ''}${totalProfit}
                </p>
              </div>
              <div className="bg-gradient-to-br from-cyan-500/20 to-cyan-600/10 rounded-2xl p-4 border border-cyan-500/30">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs text-cyan-400 font-medium">Margin</span>
                </div>
                <p className="text-3xl font-bold">{margin}%</p>
              </div>
            </div>

            {bestFlip && (
              <div onClick={() => navigate('/results', { state: { record: bestFlip } })} className="bg-gradient-to-r from-amber-500/10 to-orange-500/10 rounded-2xl p-4 border border-amber-500/30 cursor-pointer hover:bg-amber-500/5 transition-colors">
                <div className="flex items-center gap-2 mb-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <span className="text-sm font-semibold text-amber-400">Best Flip of the Day</span>
                </div>
                <p className="font-medium truncate">{bestFlip.query}</p>
                <div className="flex items-center gap-4 mt-1 text-sm">
                  <span className="text-slate-400">Buy: ${bestFlip.buyPrice}</span>
                  <span className="text-emerald-400 font-semibold">+${Math.round(bestFlip.results.averagePrice - (bestFlip.buyPrice || 0))} profit</span>
                </div>
              </div>
            )}

            {totalBuy > 0 && (
              <div className="bg-slate-800/50 rounded-2xl p-4 border border-slate-700">
                <p className="text-sm font-medium text-slate-300 mb-3">Profit Breakdown</p>
                <div className="h-6 rounded-full overflow-hidden flex bg-slate-700">
                  <div className="bg-rose-500 h-full" style={{ width: `${Math.max(0, Math.min(100, (totalBuy / (totalBuy + Math.max(0, totalProfit))) * 100))}%` }} />
                  <div className="bg-emerald-500 h-full" style={{ width: `${Math.max(0, Math.min(100, (Math.max(0, totalProfit) / (totalBuy + Math.max(0, totalProfit))) * 100))}%` }} />
                </div>
                <div className="flex justify-between mt-2 text-xs">
                  <span className="text-rose-400">Spent: ${totalBuy}</span>
                  <span className="text-emerald-400">Profit: +${totalProfit}</span>
                </div>
              </div>
            )}

            <div>
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Package className="w-5 h-5 text-slate-400" />
                Items Scanned
              </h2>
              <div className="space-y-2">
                {currentRecords.map((record) => {
                  const profit = record.buyPrice != null ? Math.round(record.results.averagePrice - record.buyPrice) : null;
                  return (
                    <button
                      key={record.id}
                      onClick={() => navigate('/results', { state: { record } })}
                      className="w-full bg-slate-800/50 rounded-2xl p-4 border border-slate-700 flex items-center gap-3 text-left hover:bg-slate-800 transition-colors"
                    >
                      {record.photoUrl ? (
                        <img src={record.photoUrl} alt="" className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-slate-700 flex items-center justify-center flex-shrink-0">
                          <Package className="w-5 h-5 text-slate-500" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{record.query}</p>
                        <p className="text-xs text-slate-400">
                          Avg: ${record.results.averagePrice}
                          {record.buyPrice != null && <span> · Buy: ${record.buyPrice}</span>}
                        </p>
                        {record.location && (
                          <p className="text-[10px] text-slate-500 flex items-center gap-0.5 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            {record.location.lat.toFixed(4)}, {record.location.lng.toFixed(4)}
                          </p>
                        )}
                      </div>
                      {profit !== null && (
                        <span className={`text-sm font-bold ${profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {profit >= 0 ? '+' : ''}${profit}
                        </span>
                      )}
                      {!record.buyPrice && <span className="text-xs text-slate-500">No buy price</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
