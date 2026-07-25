import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router';
import { Camera, Upload, Search, X, Loader2, ImageIcon, ScanBarcode, Layers } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { searchEbayPrices, lookupBarcode } from '@/lib/ebay';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import SplashScreen from '@/components/SplashScreen';
import BarcodeScanner from '@/components/BarcodeScanner';
import BatchScanner from '@/components/BatchScanner';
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
      setHistory(prev => [record, ...prev].slice(0, 100));
      navigate('/results', { state: { record } });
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
      {showBarcodeScanner && (
        <BarcodeScanner
          onScan={handleBarcodeScan}
          onClose={() => setShowBarcodeScanner(false)}
        />
      )}
      {showBatchScanner && (
        <BatchScanner onClose={() => setShowBatchScanner(false)} />
      )}
      <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 text-white">
        {/* Header */}
        <div className="pt-8 pb-4 px-4 text-center">
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
            Flip Finder
          </h1>
          <p className="text-slate-400 mt-1 text-sm">Snap it. Scan it. Price it. Flip it.</p>
        </div>

        <div className="max-w-md mx-auto px-4 pb-8 space-y-4">
          {/* Camera / Photo Area */}
          <div className="relative">
            {showCamera ? (
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-[3/4]">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-4">
                  <Button
                    variant="secondary"
                    size="icon"
                    onClick={stopCamera}
                    className="rounded-full bg-white/20 backdrop-blur-sm"
                  >
                    <X className="w-5 h-5" />
                  </Button>
                  <Button
                    onClick={takePhoto}
                    size="icon"
                    className="rounded-full w-16 h-16 bg-white text-black hover:bg-gray-200"
                  >
                    <div className="w-12 h-12 rounded-full border-2 border-black" />
                  </Button>
                </div>
              </div>
            ) : photoUrl ? (
              <div className="relative rounded-2xl overflow-hidden bg-black aspect-[3/4]">
                <img src={photoUrl} alt="Captured" className="w-full h-full object-cover" />
                <button
                  onClick={clearPhoto}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border-2 border-dashed border-slate-600 bg-slate-800/50 aspect-[3/4] flex flex-col items-center justify-center gap-4">
                <div className="w-20 h-20 rounded-full bg-slate-700 flex items-center justify-center">
                  <ImageIcon className="w-10 h-10 text-slate-400" />
                </div>
                <p className="text-slate-400 text-sm">Take a photo or upload one</p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          {!showCamera && (
            <div className="grid grid-cols-2 gap-3">
              <Button
                onClick={startCamera}
                variant="outline"
                className="h-14 rounded-xl border-slate-600 bg-slate-800/50 hover:bg-slate-700 text-white"
              >
                <Camera className="w-5 h-5 mr-2" />
                Camera
              </Button>
              <Button
                onClick={() => fileInputRef.current?.click()}
                variant="outline"
                className="h-14 rounded-xl border-slate-600 bg-slate-800/50 hover:bg-slate-700 text-white"
              >
                <Upload className="w-5 h-5 mr-2" />
                Upload
              </Button>
              <Button
                onClick={() => setShowBarcodeScanner(true)}
                variant="outline"
                className="h-14 rounded-xl border-slate-600 bg-slate-800/50 hover:bg-slate-700 text-white"
              >
                <ScanBarcode className="w-5 h-5 mr-2" />
                Barcode
              </Button>
              <Button
                onClick={() => setShowBatchScanner(true)}
                variant="outline"
                className="h-14 rounded-xl border-slate-600 bg-slate-800/50 hover:bg-slate-700 text-white"
              >
                <Layers className="w-5 h-5 mr-2" />
                Batch Scan
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          )}

          {/* Search Input */}
          <div className="space-y-3">
            <div className="relative">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="What did you find? (e.g. vintage Polaroid)"
                className="h-14 rounded-xl bg-slate-800/50 border-slate-600 text-white placeholder:text-slate-500 pr-12 text-base"
                disabled={barcodeLoading}
              />
              {barcodeLoading && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400 animate-spin" />
              )}
              {query && !barcodeLoading && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <Button
              onClick={handleSearch}
              disabled={!query.trim() || loading || barcodeLoading}
              className="w-full h-14 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white font-semibold text-lg"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
              ) : (
                <Search className="w-5 h-5 mr-2" />
              )}
              {loading ? 'Searching...' : 'Check eBay Prices'}
            </Button>
          </div>

          {/* History Link */}
          <button
            onClick={() => navigate('/history')}
            className="w-full text-center text-slate-400 hover:text-white text-sm py-2 transition-colors"
          >
            View Scan History →
          </button>
        </div>
      </div>
    </>
  );
}
