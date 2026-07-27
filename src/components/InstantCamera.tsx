import { useEffect, useRef, useState, useCallback } from 'react';
import { X, Zap, Loader2, Sparkles, Camera, Search, RotateCcw, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { recognizeObject } from '@/lib/vision';
import { searchEbayPrices } from '@/lib/ebay';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useNavigate } from 'react-router';
import type { ScanRecord } from '@/types';

interface InstantCameraProps {
  onClose: () => void;
}

type Phase = 'camera' | 'capturing' | 'analyzing' | 'confirm' | 'searching' | 'done';

const HAS_API_KEY = Boolean(import.meta.env.VITE_OPENAI_API_KEY);

export default function InstantCamera({ onClose }: InstantCameraProps) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [phase, setPhase] = useState<Phase>('camera');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [objectName, setObjectName] = useState('');
  const [confirmedQuery, setConfirmedQuery] = useState('');
  const [, setHistory] = useLocalStorage<ScanRecord[]>('flip-history', []);

  // Start camera on mount
  useEffect(() => {
    let mounted = true;
    const start = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        if (!mounted) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        if (mounted) {
          alert('Could not access camera. Check permissions.');
          onClose();
        }
      }
    };
    start();
    return () => {
      mounted = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, [onClose]);

  const capture = useCallback(async () => {
    if (!videoRef.current || phase !== 'camera') return;
    setPhase('capturing');

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);
    const imageUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedImage(imageUrl);

    // Stop camera to save battery
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }

    setPhase('analyzing');

    try {
      const detected = await recognizeObject(imageUrl);
      setObjectName(detected);
      setConfirmedQuery(detected);
      setPhase('confirm');
    } catch {
      setPhase('camera');
      setCapturedImage(null);
      // Restart camera
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' }
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        onClose();
      }
    }
  }, [phase, onClose]);

  const confirmAndSearch = useCallback(async () => {
    if (!capturedImage || !confirmedQuery.trim()) return;
    setPhase('searching');

    try {
      const prices = await searchEbayPrices(confirmedQuery.trim());

      const record: ScanRecord = {
        id: crypto.randomUUID(),
        query: confirmedQuery.trim(),
        photoUrl: capturedImage,
        timestamp: Date.now(),
        results: prices,
      };

      // Try to capture geolocation silently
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
            setPhase('done');
            setTimeout(() => {
              navigate('/results', { state: { record: located } });
            }, 400);
          },
          () => {
            setHistory((prev) => [record, ...prev].slice(0, 100));
            setPhase('done');
            setTimeout(() => {
              navigate('/results', { state: { record } });
            }, 400);
          },
          { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
        );
      } else {
        setHistory((prev) => [record, ...prev].slice(0, 100));
        setPhase('done');
        setTimeout(() => {
          navigate('/results', { state: { record } });
        }, 400);
      }
    } catch {
      setPhase('confirm');
    }
  }, [capturedImage, confirmedQuery, navigate, setHistory]);

  const retake = useCallback(async () => {
    setCapturedImage(null);
    setObjectName('');
    setConfirmedQuery('');
    setPhase('camera');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      onClose();
    }
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/80 backdrop-blur-sm z-10">
        <div className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-emerald-400" />
          <span className="font-semibold text-white">Quick Scan</span>
        </div>
        <Button
          onClick={() => {
            if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
            onClose();
          }}
          variant="ghost"
          size="icon"
          className="text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </Button>
      </div>

      {/* Main View */}
      <div className="flex-1 relative">
        {/* CAMERA PHASE */}
        {phase === 'camera' && (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            <button
              onClick={capture}
              className="absolute inset-0 flex items-center justify-center bg-transparent"
            >
              <div className="absolute bottom-8 left-0 right-0 flex flex-col items-center gap-2 pointer-events-none">
                <div className="w-20 h-20 rounded-full border-4 border-white/80 flex items-center justify-center bg-white/10 backdrop-blur-sm">
                  <div className="w-14 h-14 rounded-full bg-white" />
                </div>
                <span className="text-white/80 text-sm font-medium">Tap anywhere to capture</span>
              </div>
              <div className="w-56 h-56 border-2 border-white/30 rounded-xl pointer-events-none" />
            </button>
          </>
        )}

        {/* CAPTURING / ANALYZING PHASE */}
        {(phase === 'capturing' || phase === 'analyzing') && capturedImage && (
          <div className="w-full h-full relative">
            <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center">
              <div className="relative w-24 h-24 mb-6">
                <div className="absolute inset-0 rounded-full border-4 border-emerald-500/20 animate-ping" />
                <div className="absolute inset-2 rounded-full border-4 border-cyan-500/30 animate-ping" style={{ animationDelay: '200ms' }} />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Sparkles className="w-10 h-10 text-emerald-400 animate-pulse" />
                </div>
              </div>
              <p className="text-xl font-bold text-white mb-2">
                {phase === 'capturing' ? 'Capturing...' : 'Analyzing with AI...'}
              </p>
              {phase === 'analyzing' && (
                <div className="flex items-center gap-2 text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Identifying object...</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CONFIRM PHASE */}
        {phase === 'confirm' && capturedImage && (
          <div className="w-full h-full flex flex-col bg-slate-900">
            {/* Photo preview */}
            <div className="relative flex-shrink-0" style={{ maxHeight: '45%' }}>
              <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent" />
            </div>

            {/* Confirm panel */}
            <div className="flex-1 px-5 pb-6 pt-2 flex flex-col">
              {!HAS_API_KEY && (
                <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 mb-4">
                  <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <p className="text-xs text-amber-300">
                    Demo mode — edit the name if it's wrong, then check prices.
                  </p>
                </div>
              )}

              <p className="text-sm text-slate-400 mb-1.5">What did the AI find?</p>

              <div className="relative mb-4">
                <Input
                  value={confirmedQuery}
                  onChange={(e) => setConfirmedQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && confirmAndSearch()}
                  placeholder="Item name..."
                  className="h-14 rounded-xl bg-slate-800 border-slate-600 text-white text-lg font-medium placeholder:text-slate-500 pr-10"
                  autoFocus
                />
                {confirmedQuery !== objectName && (
                  <button
                    onClick={() => setConfirmedQuery(objectName)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                    title="Reset to AI guess"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex gap-3 mt-auto">
                <Button
                  onClick={retake}
                  variant="outline"
                  className="flex-1 h-14 rounded-xl border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Retake
                </Button>
                <Button
                  onClick={confirmAndSearch}
                  disabled={!confirmedQuery.trim()}
                  className="flex-[2] h-14 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white font-semibold text-base"
                >
                  <Search className="w-5 h-5 mr-2" />
                  Check eBay Prices
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* SEARCHING PHASE */}
        {phase === 'searching' && capturedImage && (
          <div className="w-full h-full relative">
            <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center">
              <div className="relative w-24 h-24 mb-6">
                <div className="absolute inset-0 rounded-full border-4 border-emerald-500/20 animate-ping" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
                </div>
              </div>
              <p className="text-xl font-bold text-white mb-2">Checking eBay prices...</p>
              <p className="text-sm text-slate-400">&ldquo;{confirmedQuery}&rdquo;</p>
            </div>
          </div>
        )}

        {/* DONE PHASE */}
        {phase === 'done' && capturedImage && (
          <div className="w-full h-full relative">
            <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center">
              <div className="bg-emerald-500/20 border border-emerald-500/40 rounded-2xl px-6 py-4 text-center">
                <Camera className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                <p className="text-lg font-bold text-white">{confirmedQuery}</p>
                <p className="text-sm text-emerald-300 mt-1">Loading prices...</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
