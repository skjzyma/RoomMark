import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { ArrowRight, Building2, Camera, CameraOff, LogIn, MessageSquarePlus, QrCode, ScanLine } from 'lucide-react';
import type { RoomSampleSummary } from '../api/client';
import { parseScannedTarget } from '../shared/roommarkRules';
import type { Item } from '../shared/types';

interface ScanViewProps {
  sampleItems: Item[];
  sampleRooms?: RoomSampleSummary[];
  onLookupCode: (code: string) => Promise<void>;
  onRequestSignIn?: () => void;
  onReportFeedback?: () => void;
}

export function ScanView({
  sampleItems,
  sampleRooms = [],
  onLookupCode,
  onRequestSignIn,
  onReportFeedback,
}: ScanViewProps) {
  const [manualInput, setManualInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  function stopCamera() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  async function submitCode(raw: string) {
    const target = parseScannedTarget(raw);
    if (!target) {
      setError('Please enter an item ID, room ID, or QR link (for example, RM-1005 or room-lab-2).');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await onLookupCode(raw.trim());
      stopCamera();
    } catch (err) {
      setError(err instanceof Error ? err.message : `No record found for "${target.value}".`);
    } finally {
      setLoading(false);
    }
  }

  async function startCamera() {
    setCameraError('');
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Camera access is unavailable in this browser. Enter an Item ID below instead.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          scanFrame();
        }
      });
    } catch {
      setCameraError(
        'Camera permission was denied or no camera device was found. You can enter an Item ID manually below.',
      );
      stopCamera();
    }
  }

  function scanFrame() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) {
      return;
    }

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (code && code.data) {
          void submitCode(code.data);
          return;
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrame);
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitCode(manualInput);
  }

  return (
    <div className="max-w-xl mx-auto py-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="font-semibold text-slate-900">roommark</span>
          <span>STI College Valencia</span>
        </div>

        <div className="mt-5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Scan an item or room</h1>
          <p className="text-sm text-slate-500 mt-1">
            Scan an asset label for its details, or scan a room QR code to view every item inside.
          </p>
        </div>

        {/* Camera Viewfinder */}
        <div className="mt-6 rounded-xl bg-slate-900 text-white overflow-hidden">
          {cameraActive ? (
            <div className="relative aspect-[4/3] bg-black flex items-center justify-center">
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
                playsInline
                muted
              />
              <canvas ref={canvasRef} className="hidden" />
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-48 h-48 border-2 border-blue-400 rounded-2xl" />
              </div>
            </div>
          ) : (
            <div className="py-12 px-6 text-center flex flex-col items-center">
              <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center text-blue-400">
                <ScanLine className="w-6 h-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-white">Enable your camera</h2>
              <p className="mt-1 text-xs text-slate-300 max-w-xs leading-relaxed">
                Allow camera access to scan the QR label affixed to any room asset.
              </p>
            </div>
          )}
        </div>

        {cameraError && (
          <div className="mt-3 p-3 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
            {cameraError}
          </div>
        )}

        <div className="mt-4">
          {cameraActive ? (
            <button
              type="button"
              onClick={stopCamera}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors"
            >
              <CameraOff className="w-4 h-4" aria-hidden="true" />
              <span>Stop camera</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>Enable camera</span>
            </button>
          )}
        </div>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>or enter an item or room ID</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-3">
          <div className="flex gap-2">
            <label htmlFor="manual-item-code" className="sr-only">
              Item ID, room ID, or QR code value
            </label>
            <input
              id="manual-item-code"
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="e.g. RM-1005 or room-lab-2"
              className="flex-1 px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <span>{loading ? 'Opening...' : 'Open'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
            >
              {error}
            </div>
          )}
        </form>

        {(sampleItems.length > 0 || sampleRooms.length > 0) && (
          <div className="mt-5 pt-4 border-t border-slate-100 space-y-3.5">
            {sampleRooms.length > 0 && (
              <div>
                <div className="text-xs font-medium text-slate-500 mb-2">
                  Quick lookup room QR codes:
                </div>
                <div className="flex flex-wrap gap-2">
                  {sampleRooms.slice(0, 3).map((roomSample) => (
                    <button
                      key={roomSample.id}
                      type="button"
                      onClick={() => void submitCode(`ROOM:${roomSample.id}`)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors"
                    >
                      <Building2 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                      <span>{roomSample.name}</span>
                      <span className="text-blue-600 tabular-nums">({roomSample.itemCount})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sampleItems.length > 0 && (
              <div>
                <div className="text-xs font-medium text-slate-500 mb-2">
                  Quick lookup sample items:
                </div>
                <div className="flex flex-wrap gap-2">
                  {sampleItems.slice(0, 4).map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => void submitCode(sample.code)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                    >
                      <QrCode className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                      <span className="font-mono">{sample.code}</span>
                      <span className="text-slate-500">· {sample.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-center">
          <p className="text-xs font-medium text-slate-700">
            No sign-in needed to view a room or item
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Only the assigned custodian or Super Admin can change item statuses or records.
          </p>
          {(onRequestSignIn || onReportFeedback) && (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              {onReportFeedback && (
                <button
                  type="button"
                  onClick={onReportFeedback}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Report problem or feedback</span>
                </button>
              )}
              {onRequestSignIn && (
                <button
                  type="button"
                  onClick={onRequestSignIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign in as Staff</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
