import { useEffect, useRef, useState, useCallback } from 'react';
import { X, Zap, Loader2, Sparkles, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { instantScan } from '@/lib/vision';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useNavigate } from 'react-router';
import type { ScanRecord } from '@/types';

interface InstantCameraProps {
  onClose: () => void;
}

type Phase = 'camera' | 'capturing' | 'analyzing' | 'done';

export default function InstantCamera({ onClose }: InstantCameraProps) {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [phase, setPhase] = useState<Phase>('camera');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [objectName, setObjectName] = useState<string | null>(null);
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
      const result = await instantScan(imageUrl);
      setObjectName(result.objectName);

      const record: ScanRecord = {
        id: crypto.randomUUID(),
        query: result.objectName,
        photoUrl: result.photoUrl,
        timestamp: Date.now(),
        results: result.prices,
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
          },
          () => {
            // Silently fallback — save without location
            setHistory((prev) => [record, ...prev].slice(0, 100));
          },
          { enableHighAccuracy: false, timeout: 5000, maximumAge: 60000 }
        );
      } else {
        setHistory((prev) => [record, ...prev].slice(0, 100));
      }

      setPhase('done');

      // Brief pause to show "done" state, then navigate
      setTimeout(() => {
        navigate('/results', { state: { record } });
      }, 600);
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
  }, [phase, navigate, setHistory, onClose]);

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

      {/* Camera / Analyzing View */}
      <div className="flex-1 relative">
        {phase === 'camera' && (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {/* Tap to capture overlay */}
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
              {/* Center focus bracket */}
              <div className="w-56 h-56 border-2 border-white/30 rounded-xl pointer-events-none" />
            </button>
          </>
        )}

        {(phase === 'capturing' || phase === 'analyzing') && capturedImage && (
          <div className="w-full h-full relative">
            <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center">
              {/* Analyzing animation */}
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
                  <span className="text-sm">Identifying object & checking eBay</span>
                </div>
              )}
            </div>
          </div>
        )}

        {phase === 'done' && capturedImage && (
          <div className="w-full h-full relative">
            <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center">
              <div className="bg-emerald-500/20 border border-emerald-500/40 rounded-2xl px-6 py-4 text-center">
                <Camera className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                <p className="text-lg font-bold text-white">{objectName}</p>
                <p className="text-sm text-emerald-300 mt-1">Found! Loading prices...</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
