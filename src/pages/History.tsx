import { useNavigate } from 'react-router';
import { ArrowLeft, Trash2, Clock, DollarSign, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { ScanRecord } from '@/types';

export default function History() {
  const navigate = useNavigate();
  const [history, setHistory] = useLocalStorage<ScanRecord[]>('flip-history', []);

  const clearHistory = () => {
    if (confirm('Clear all scan history?')) {
      setHistory([]);
    }
  };

  const deleteItem = (id: string) => {
    setHistory(prev => prev.filter(h => h.id !== id));
  };

  const getProfitInfo = (record: ScanRecord) => {
    if (record.buyPrice == null) return null;
    const profit = Math.round(record.results.averagePrice - record.buyPrice);
    const margin = Math.round((profit / record.results.averagePrice) * 100);
    return { profit, margin };
  };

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
          <div className="flex-1">
            <h1 className="text-lg font-semibold">Scan History</h1>
          </div>
          {history.length > 0 && (
            <Button
              onClick={clearHistory}
              variant="ghost"
              size="sm"
              className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
            >
              <Trash2 className="w-4 h-4 mr-1" />
              Clear
            </Button>
          )}
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 py-4">
        {history.length === 0 ? (
          <div className="text-center py-16">
            <Clock className="w-12 h-12 text-slate-600 mx-auto mb-4" />
            <p className="text-slate-400">No scans yet</p>
            <p className="text-slate-500 text-sm mt-1">Start scanning items to build your history</p>
            <Button
              onClick={() => navigate('/')}
              className="mt-4 bg-gradient-to-r from-emerald-500 to-cyan-500"
            >
              Start Scanning
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((record) => {
              const profitInfo = getProfitInfo(record);
              return (
                <button
                  key={record.id}
                  onClick={() => navigate('/results', { state: { record } })}
                  className="w-full bg-slate-800/50 rounded-2xl p-4 border border-slate-700 flex items-center gap-4 text-left hover:bg-slate-800 transition-colors"
                >
                  {record.photoUrl ? (
                    <img
                      src={record.photoUrl}
                      alt={record.query}
                      className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-slate-700 flex items-center justify-center flex-shrink-0">
                      <DollarSign className="w-6 h-6 text-slate-500" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{record.query}</p>
                    <p className="text-sm text-slate-400">
                      Avg: ${record.results.averagePrice} · {record.results.count} listings
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <p className="text-xs text-slate-500">
                        {new Date(record.timestamp).toLocaleDateString()}
                      </p>
                      {profitInfo && (
                        <span className={`text-xs font-semibold flex items-center gap-0.5 ${
                          profitInfo.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}>
                          <TrendingUp className="w-3 h-3" />
                          {profitInfo.profit >= 0 ? '+' : ''}${profitInfo.profit} ({profitInfo.margin}%)
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteItem(record.id);
                    }}
                    className="p-2 text-slate-500 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
