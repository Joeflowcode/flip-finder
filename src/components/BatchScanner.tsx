import { useEffect, useRef, useState, useCallback } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { X, ScanLine, Loader2, Trash2, Search, Package, ScanBarcode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { lookupBarcode } from '@/lib/ebay';
import { useNavigate } from 'react-router';
import { searchEbayPrices } from '@/lib/ebay';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import type { ScanRecord } from '@/types';

interface ScannedItem {
  id: string;
  barcode: string;
  name: string | null;
  timestamp: number;
}

interface BatchScannerProps {
  onClose: () => void;
}

export default function BatchScanner({ onClose }: BatchScannerProps) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [items, setItems] = useState<ScannedItem[]>([]);
  const [scanning, setScanning] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(false);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const controlsRef = useRef<any>(null);
  const [, setHistory] = useLocalStorage<ScanRecord[]>('flip-history', []);

  const stopScanning = useCallback(() => {
    if (controlsRef.current) {
      try { controlsRef.current.stop(); } catch {}
      controlsRef.current = null;
    }
    readerRef.current = null;
    setScanning(false);
  }, []);

  const startScanning = useCallback(async () => {
    if (cooldown) return;

    try {
      const reader = new BrowserMultiFormatReader();
      readerRef.current = reader;

      const devices = await BrowserMultiFormatReader.listVideoInputDevices();
      const backCamera = devices.find(d =>
        d.label.toLowerCase().includes('back') ||
        d.label.toLowerCase().includes('rear') ||
        d.label.toLowerCase().includes('environment')
      );
      const deviceId = backCamera?.deviceId || devices[0]?.deviceId;

      if (!deviceId) return;
      setScanning(true);

      const controls = await reader.decodeFromVideoDevice(
        deviceId,
        videoRef.current!,
        (result) => {
          if (result && !cooldown) {
            const code = result.getText();
            setLastScanned(code);
            handleNewBarcode(code);
          }
        }
      );
      controlsRef.current = controls;
    } catch {
      // Camera error handled silently, user can retry
    }
  }, [cooldown]);

  const handleNewBarcode = useCallback(async (barcode: string) => {
    setCooldown(true);
    setScanning(false);

    // Lookup product name
    const name = await lookupBarcode(barcode);

    setItems(prev => {
      // Avoid duplicates in the list
      if (prev.some(i => i.barcode === barcode)) return prev;
      return [{ id: crypto.randomUUID(), barcode, name, timestamp: Date.now() }, ...prev];
    });

    // Brief pause then restart scanning
    setTimeout(() => {
      setCooldown(false);
      setLastScanned(null);
      startScanning();
    }, 1200);
  }, [startScanning]);

  useEffect(() => {
    startScanning();
    return () => { stopScanning(); };
  }, []); // eslint-disable-line

  const removeItem = useCallback((id: string) => {
    setItems(prev => prev.filter(i => i.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setItems([]);
  }, []);

  const checkPrice = useCallback(async (item: ScannedItem) => {
    const query = item.name || item.barcode;
    const results = await searchEbayPrices(query);
    const record: ScanRecord = {
      id: crypto.randomUUID(),
      query,
      timestamp: Date.now(),
      results,
    };
    setHistory(prev => [record, ...prev].slice(0, 100));
    stopScanning();
    navigate('/results', { state: { record } });
  }, [navigate, setHistory, stopScanning]);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/80 backdrop-blur-sm z-10 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <ScanBarcode className="w-5 h-5 text-emerald-400" />
          <span className="font-semibold text-white">Batch Scan</span>
          {items.length > 0 && (
            <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">
              {items.length} scanned
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <Button
              onClick={clearAll}
              variant="ghost"
              size="sm"
              className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 text-xs"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1" />
              Clear
            </Button>
          )}
          <Button
            onClick={() => { stopScanning(); onClose(); }}
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Camera View */}
      <div className="relative flex-1 min-h-0">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          muted
          playsInline
        />

        {/* Scanner Overlay */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-48">
            <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
            <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />
            <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-emerald-400/60 animate-pulse" />
          </div>
        </div>

        {/* Scanning Status */}
        <div className="absolute top-4 left-0 right-0 flex justify-center">
          {cooldown ? (
            <div className="bg-emerald-500/20 backdrop-blur-sm rounded-full px-4 py-2 border border-emerald-500/40 flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
              <span className="text-sm text-emerald-300 font-medium">
                {lastScanned ? 'Found! Ready for next...' : 'Processing...'}
              </span>
            </div>
          ) : scanning ? (
            <div className="bg-black/60 backdrop-blur-sm rounded-full px-4 py-2 flex items-center gap-2">
              <ScanLine className="w-4 h-4 text-emerald-400 animate-pulse" />
              <span className="text-sm text-white">Point at barcode...</span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Bottom Panel - Scanned Items */}
      <div className="bg-slate-900 border-t border-slate-800 max-h-[45%] flex flex-col">
        <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-300 flex items-center gap-1.5">
            <Package className="w-4 h-4 text-slate-500" />
            Scanned Items
          </span>
          <span className="text-xs text-slate-500">{items.length} items</span>
        </div>

        <div className="overflow-y-auto flex-1 p-2 space-y-1.5">
          {items.length === 0 ? (
            <div className="text-center py-6">
              <ScanLine className="w-8 h-8 text-slate-700 mx-auto mb-2" />
              <p className="text-sm text-slate-500">Scan your first barcode to get started</p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="bg-slate-800/80 rounded-xl p-3 flex items-center gap-3 border border-slate-700"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {item.name || item.barcode}
                  </p>
                  {item.name && (
                    <p className="text-xs text-slate-500 font-mono">{item.barcode}</p>
                  )}
                </div>
                <Button
                  onClick={() => checkPrice(item)}
                  size="sm"
                  className="h-8 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 text-white text-xs px-3 shrink-0"
                >
                  <Search className="w-3.5 h-3.5 mr-1" />
                  Price
                </Button>
                <button
                  onClick={() => removeItem(item.id)}
                  className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
