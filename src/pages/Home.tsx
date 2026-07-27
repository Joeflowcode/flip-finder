import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router';
import {
  Camera, Upload, Search, X, Loader2, ScanBarcode,
  Layers, Zap, Keyboard, History, ShoppingBag, Bell, MapPin
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { searchEbayPrices, lookupBarcode } from '@/lib/ebay';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import SplashScreen from '@/components/SplashScreen';
import BarcodeScanner from '@/components/BarcodeScanner';
import BatchScanner from '@/components/BatchScanner';
import InstantCamera from '@/components/InstantCamera';
import type { ScanRecord } from '@/types';

export default function Home() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [showBatchScanner, setShowBatchScanner] = useState(false);
  const [showInstantCamera, setShowInstantCamera] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [, setHistory] = useLocalStorage<ScanRecord[]>('flip-history', []);

  const handleSplashDone = useCallback(() => setShowSplash(false), []);

  const startCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      setStream(mediaStream);
      setShowCamera(true);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch {
      alert('Could not access camera. Please use upload instead.');
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setShowCamera(false);
  }, [stream]);

  const takePhoto = useCallback(() => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0);
      setPhotoUrl(canvas.toDataURL('image/jpeg'));
    }
    stopCamera();
  }, [stopCamera]);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setPhotoUrl(reader.result as string);
      reader.readAsDataURL(file);
    }
  }, []);

  const clearPhoto = useCallback(() => {
    setPhotoUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const handleSearch = useCallback(async () => {
    const searchQuery = query.trim();
    if (!searchQuery) return;
    setLoading(true);
    try {
      const results = await searchEbayPrices(searchQuery);
      const record: ScanRecord = {
        id: crypto.randomUUID(),
        query: searchQuery,
        photoUrl: photoUrl || undefined,
        timestamp: Date.now(),
        results,
      };

      // Try to attach geolocation silently
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const located: ScanRecord = {
              ...record,
              location: {
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
              },
            };
            setHistory((prev) => [located, ...prev].slice(0, 100));
            navigate('/results', { state: { record: located } });
          },
          () => {
            setHistory((prev) => [record, ...prev].slice(0, 100));
            navigate('/results', { state: { record } });
          },
          { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
        );
      } else {
        setHistory(prev => [record, ...prev].slice(0, 100));
        navigate('/results', { state: { record } });
      }
    } finally {
      setLoading(false);
    }
  }, [query, photoUrl, navigate, setHistory]);

  const handleBarcodeScan = useCallback(async (barcode: string) => {
    setShowBarcodeScanner(false);
    setBarcodeLoading(true);
    try {
      const productName = await lookupBarcode(barcode);
      if (productName) {
        setQuery(productName);
      } else {
        setQuery(barcode);
      }
    } finally {
      setBarcodeLoading(false);
    }
  }, []);

  return (
    <>
      {showSplash && <SplashScreen onDone={handleSplashDone} />}
      {showInstantCamera && <InstantCamera onClose={() => setShowInstantCamera(false)} />}
      {showBarcodeScanner && (
        <BarcodeScanner
          onScan={handleBarcodeScan}
          onClose={() => setShowBarcodeScanner(false)}
        />
      )}
      {showBatchScanner && <BatchScanner onClose={() => setShowBatchScanner(false)} />}

      <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white">
        {/* Header */}
        <div className="pt-8 pb-2 px-4 text-center">
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
            Flip Finder
          </h1>
          <p className="text-slate-400 mt-1 text-sm">Snap it. AI figures it out. You flip it.</p>
        </div>

        <div className="max-w-md mx-auto px-4 pb-8 space-y-5">

          {/* HERO: Quick Scan Button */}
          <button
            onClick={() => setShowInstantCamera(true)}
            className="w-full group relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-cyan-600 p-6 text-left transition-all active:scale-[0.98]"
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:scale-110 transition-transform" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
                  <Zap className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-xl font-bold text-white">Quick Scan</p>
                  <p className="text-sm text-emerald-100/80">Point, tap, get prices instantly</p>
                </div>
              </div>
              <p className="text-xs text-emerald-100/60 mt-1">
                AI identifies the object & checks eBay sold prices in one tap
              </p>
            </div>
          </button>

          {/* Secondary Actions Grid */}
          <div className="grid grid-cols-4 gap-2">
            <button
              onClick={() => setShowManual(!showManual)}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-2xl transition-colors ${
                showManual ? 'bg-cyan-500/20 border border-cyan-500/30' : 'bg-slate-800/50 border border-slate-700 hover:bg-slate-800'
              }`}
            >
              <Keyboard className="w-5 h-5 text-cyan-400" />
              <span className="text-[10px] text-slate-300">Type</span>
            </button>
            <button
              onClick={() => setShowBarcodeScanner(true)}
              className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-slate-800/50 border border-slate-700 hover:bg-slate-800 transition-colors"
            >
              <ScanBarcode className="w-5 h-5 text-emerald-400" />
              <span className="text-[10px] text-slate-300">Barcode</span>
            </button>
            <button
              onClick={() => setShowBatchScanner(true)}
              className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-slate-800/50 border border-slate-700 hover:bg-slate-800 transition-colors"
            >
              <Layers className="w-5 h-5 text-amber-400" />
              <span className="text-[10px] text-slate-300">Batch</span>
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-slate-800/50 border border-slate-700 hover:bg-slate-800 transition-colors"
            >
              <Upload className="w-5 h-5 text-slate-400" />
              <span className="text-[10px] text-slate-300">Upload</span>
            </button>
          </div>

          {/* Manual Search Section (collapsible) */}
          {showManual && (
            <div className="space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
              {photoUrl ? (
                <div className="relative rounded-2xl overflow-hidden aspect-video">
                  <img src={photoUrl} alt="Captured" className="w-full h-full object-cover" />
                  <button
                    onClick={clearPhoto}
                    className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : showCamera ? (
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-video">
                  <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                  <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-3">
                    <Button variant="secondary" size="icon" onClick={stopCamera} className="rounded-full bg-white/20 backdrop-blur-sm w-9 h-9">
                      <X className="w-4 h-4" />
                    </Button>
                    <Button onClick={takePhoto} size="icon" className="rounded-full w-12 h-12 bg-white text-black hover:bg-gray-200">
                      <div className="w-8 h-8 rounded-full border-2 border-black" />
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={startCamera}
                  className="w-full rounded-2xl border-2 border-dashed border-slate-600 bg-slate-800/30 aspect-video flex flex-col items-center justify-center gap-2 hover:bg-slate-800/50 transition-colors"
                >
                  <Camera className="w-8 h-8 text-slate-500" />
                  <span className="text-sm text-slate-400">Take a photo</span>
                </button>
              )}

              <div className="relative">
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="What did you find?"
                  className="h-12 rounded-xl bg-slate-800/50 border-slate-600 text-white placeholder:text-slate-500 pr-12 text-base"
                  disabled={barcodeLoading}
                />
                {barcodeLoading && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400 animate-spin" />
                )}
                {query && !barcodeLoading && (
                  <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <Button
                onClick={handleSearch}
                disabled={!query.trim() || loading || barcodeLoading}
                className="w-full h-12 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white font-semibold"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Search className="w-5 h-5 mr-2" />}
                {loading ? 'Searching...' : 'Check eBay Prices'}
              </Button>
            </div>
          )}

          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />

          {/* Quick Links */}
          <div className="grid grid-cols-4 gap-2">
            <button onClick={() => navigate('/history')} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-800/30 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-sm">
              <History className="w-4 h-4" />
              History
            </button>
            <button onClick={() => navigate('/haul')} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-800/30 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-sm">
              <ShoppingBag className="w-4 h-4" />
              Haul
            </button>
            <button onClick={() => navigate('/alerts')} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-800/30 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-sm">
              <Bell className="w-4 h-4" />
              Alerts
            </button>
            <button onClick={() => navigate('/map')} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-800/30 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-sm">
              <MapPin className="w-4 h-4" />
              Map
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
