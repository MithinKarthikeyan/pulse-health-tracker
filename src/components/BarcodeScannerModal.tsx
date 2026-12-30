import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImageUp, Loader2, ScanLine, Search, X } from 'lucide-react';
import { detectBarcodeFromSource } from '../lib/barcode';
import { lookupBarcodeFood } from '../lib/nutrition';
import type { FoodCatalogItem } from '../types';

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetectedFood: (item: FoodCatalogItem) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  open,
  onClose,
  onDetectedFood,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [detectedCode, setDetectedCode] = useState<string | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const handleBarcodeLookup = async (rawCode: string) => {
    const digits = rawCode.trim().replace(/\D/g, '');
    if (!digits || lookupBusy) return;
    setDetectedCode(digits);
    setLookupBusy(true);
    setLookupError(null);
    stopCamera();
    try {
      const food = await lookupBarcodeFood(digits);
      onDetectedFood(food);
    } catch (err) {
      setLookupError(
        err instanceof Error
          ? err.message
          : `Could not find barcode ${digits} on Open Food Facts.`
      );
    } finally {
      setLookupBusy(false);
    }
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }

    setCameraError(null);
    setLookupError(null);
    setDetectedCode(null);
    setManualCode('');

    let cancelled = false;
    let timerId: number | undefined;

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Live camera access is unavailable here — snap a barcode photo or enter digits below.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);

        const scanFrame = async () => {
          if (cancelled || !videoRef.current || !canvasRef.current) return;
          if (videoRef.current.readyState >= 2) {
            const code = await detectBarcodeFromSource(videoRef.current, canvasRef.current);
            if (code && !cancelled) {
              void handleBarcodeLookup(code);
              return;
            }
          }
          timerId = window.setTimeout(scanFrame, 260);
        };
        timerId = window.setTimeout(scanFrame, 400);
      } catch {
        if (!cancelled) {
          setCameraError(
            'Camera permission was declined or unavailable. You can snap a barcode photo or type the barcode digits below!'
          );
        }
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      if (timerId) window.clearTimeout(timerId);
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canvasRef.current) return;
    setLookupError(null);

    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not read image'));
        img.src = url;
      });
      const code = await detectBarcodeFromSource(img, canvasRef.current);
      if (code) {
        await handleBarcodeLookup(code);
      } else {
        setLookupError(
          'Could not detect a clear barcode in that photo. Try holding closer in good light, or type the digits below.'
        );
      }
    } catch {
      setLookupError('Could not process barcode photo. Try typing the barcode digits below.');
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-3">
      <div className="w-full max-w-md glass-card rounded-3xl shadow-2xl p-4 pb-safe space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ScanLine className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Scan Packaged Food Barcode
              </h3>
              <p className="text-[0.6875rem] text-slate-500 dark:text-slate-400">
                Free lookup via Open Food Facts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close scanner"
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />

        {/* Live Camera Viewport */}
        <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-[16/10] flex items-center justify-center border border-slate-800">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-25'}`}
          />
          {cameraActive && (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
              <div className="w-3/4 h-20 rounded-2xl border-2 border-amber-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.38)] flex items-center justify-center">
                <div className="w-11/12 h-0.5 bg-rose-500/90 animate-pulse" />
              </div>
              <p className="text-[0.6875rem] font-semibold text-white mt-2 drop-shadow">
                Align barcode horizontally inside box
              </p>
            </div>
          )}

          {!cameraActive && !lookupBusy && (
            <div className="absolute inset-0 p-4 flex flex-col items-center justify-center text-center text-xs text-slate-300 gap-2">
              <Camera className="w-6 h-6 text-amber-400" />
              <p>{cameraError || 'Starting camera...'}</p>
            </div>
          )}

          {lookupBusy && (
            <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center gap-2 text-white text-xs font-semibold">
              <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
              <p>Looking up barcode {detectedCode}...</p>
            </div>
          )}
        </div>

        {/* Snap / Upload Photo Fallback (great for iPhone Safari) */}
        <label className="w-full py-2.5 px-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition">
          <ImageUp className="w-4 h-4 text-amber-500" />
          Snap or Pick Barcode Photo
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoPick}
            className="hidden"
          />
        </label>

        {/* Manual Barcode Digits Fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleBarcodeLookup(manualCode);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Or type barcode digits (e.g. 8901058000290)"
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold tabular-nums text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={lookupBusy || manualCode.replace(/\D/g, '').length < 6}
            className="px-3.5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1 shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            Lookup
          </button>
        </form>

        {lookupError && (
          <div
            role="alert"
            className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3 py-2"
          >
            {lookupError}
          </div>
        )}
      </div>
    </div>
  );
};
