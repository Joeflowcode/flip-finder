import { useEffect, useRef, useState, useCallback } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { X, ScanLine, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BarcodeScannerProps {
  onScan: (barcode: string) => void;
  onClose: () => void;
}

export default function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCode, setLastCode] = useState<string | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const controlsRef = useRef<any>(null);

  const stopScanning = useCallback(() => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    if (readerRef.current) {
      readerRef.current = null;
    }
    setScanning(false);
  }, []);

  useEffect(() => {
    let mounted = true;

    const start = async () => {
      try {
        const reader = new BrowserMultiFormatReader();
        readerRef.current = reader;

        const devices = await BrowserMultiFormatReader.listVideoInputDevices();
        // Prefer back camera
        const backCamera = devices.find(d =>
          d.label.toLowerCase().includes('back') ||
          d.label.toLowerCase().includes('rear') ||
          d.label.toLowerCase().includes('environment')
        );
        const deviceId = backCamera?.deviceId || devices[0]?.deviceId;

        if (!deviceId) {
          setError('No camera found');
          return;
        }

        if (!mounted) return;
        setScanning(true);

        const controls = await reader.decodeFromVideoDevice(
          deviceId,
          videoRef.current!,
          (result, _err) => {
            if (!mounted) return;
            if (result) {
              const code = result.getText();
              setLastCode(code);
              // Debounce: require same code for a moment
              setTimeout(() => {
                if (mounted) {
                  stopScanning();
                  onScan(code);
                }
              }, 400);
            }
          }
        );
        controlsRef.current = controls;
      } catch (e: any) {
        if (mounted) setError(e.message || 'Camera error');
      }
    };

    start();

    return () => {
      mounted = false;
      stopScanning();
    };
  }, [onScan, stopScanning]);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-black/80 backdrop-blur-sm z-10">
        <div className="flex items-center gap-2">
          <ScanLine className="w-5 h-5 text-emerald-400" />
          <span className="font-semibold text-white">Scan Barcode</span>
        </div>
        <Button
          onClick={() => { stopScanning(); onClose(); }}
          variant="ghost"
          size="icon"
          className="text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </Button>
      </div>

      {/* Video */}
      <div className="flex-1 relative">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          muted
          playsInline
        />

        {/* Scanner overlay */}
        <div className="absolute inset-0 pointer-events-none">
          {/* Corner brackets */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-48">
            {/* Top-left */}
            <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
            {/* Top-right */}
            <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
            {/* Bottom-left */}
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
            {/* Bottom-right */}
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />
            {/* Laser line */}
            <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-emerald-400/60 animate-pulse" />
          </div>

          {/* Darken outside the scan area */}
          <div className="absolute inset-0 bg-black/40" style={{
            clipPath: 'polygon(0% 0%, 0% 100%, calc(50% - 8rem) 100%, calc(50% - 8rem) calc(50% - 6rem), calc(50% + 8rem) calc(50% - 6rem), calc(50% + 8rem) calc(50% + 6rem), calc(50% - 8rem) calc(50% + 6rem), calc(50% - 8rem) 100%, 100% 100%, 100% 0%)'
          }} />
        </div>

        {/* Status */}
        <div className="absolute bottom-8 left-0 right-0 flex flex-col items-center gap-2">
          {scanning && !lastCode && (
            <div className="flex items-center gap-2 bg-black/60 backdrop-blur-sm rounded-full px-4 py-2">
              <Loader2 className="w-4 h-4 text-emerald-400 animate-spin" />
              <span className="text-sm text-white">Point camera at barcode...</span>
            </div>
          )}
          {lastCode && (
            <div className="bg-emerald-500/20 backdrop-blur-sm rounded-full px-4 py-2 border border-emerald-500/40">
              <span className="text-sm text-emerald-300 font-medium">Found: {lastCode}</span>
            </div>
          )}
          {error && (
            <div className="bg-rose-500/20 backdrop-blur-sm rounded-full px-4 py-2 border border-rose-500/40">
              <span className="text-sm text-rose-300">{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
