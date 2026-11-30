import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  Check,
  FlipHorizontal2,
  Loader2,
  QrCode,
  RefreshCw,
  SwitchCamera,
  X,
} from 'lucide-react';
import type { PackageSideLabel } from '../shared/types';

export const WEBCAM_SIDE_OPTIONS: Array<{ value: PackageSideLabel; label: string }> = [
  { value: 'front', label: 'Front Panel' },
  { value: 'back', label: 'Back Declarations Panel' },
  { value: 'side_pricing', label: 'Side / Pricing Panel' },
  { value: 'bottom_batch', label: 'Bottom / Batch Panel' },
];

interface WebcamCapturePanelProps {
  maxRemaining: number;
  defaultSide?: PackageSideLabel;
  showSideSelector?: boolean;
  captureButtonLabel?: string;
  onCapture: (file: File, side: PackageSideLabel) => Promise<void> | void;
  onClose: () => void;
}

export function WebcamCapturePanel({
  maxRemaining,
  defaultSide = 'front',
  showSideSelector = true,
  captureButtonLabel = 'Capture Side',
  onCapture,
  onClose,
}: WebcamCapturePanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isStarting, setIsStarting] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [mirrorPreview, setMirrorPreview] = useState(false);
  const [selectedSide, setSelectedSide] = useState<PackageSideLabel>(defaultSide);
  const [isCapturing, setIsCapturing] = useState(false);
  const [captureNotice, setCaptureNotice] = useState<string | null>(null);
  const [resolutionLabel, setResolutionLabel] = useState<string>('');
  const [liveQrText, setLiveQrText] = useState<string | null>(null);

  const stopActiveStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (deviceIdOverride?: string, facingOverride?: 'environment' | 'user') => {
      setIsStarting(true);
      setCameraError(null);
      setResolutionLabel('');
      stopActiveStream();

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera capture requires a modern browser over HTTPS (or localhost) with MediaDevices support.'
        );
        setIsStarting(false);
        return;
      }

      const targetDevice = deviceIdOverride ?? selectedDeviceId;
      const targetFacing = facingOverride ?? facingMode;

      const primaryConstraints: MediaStreamConstraints = {
        audio: false,
        video: targetDevice
          ? {
              deviceId: { exact: targetDevice },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            }
          : {
              facingMode: { ideal: targetFacing },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            },
      };

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(primaryConstraints);
        } catch (firstErr) {
          if (
            firstErr instanceof DOMException &&
            (firstErr.name === 'OverconstrainedError' || firstErr.name === 'ConstraintNotSatisfiedError')
          ) {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          } else {
            throw firstErr;
          }
        }

        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
          if (videoRef.current.videoWidth > 0) {
            setResolutionLabel(`${videoRef.current.videoWidth}x${videoRef.current.videoHeight}`);
          }
        }

        try {
          const allDevices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = allDevices.filter((d) => d.kind === 'videoinput');
          setDevices(videoInputs);
          const activeTrack = stream.getVideoTracks()[0];
          const activeId = activeTrack?.getSettings().deviceId;
          if (activeId && !targetDevice) {
            setSelectedDeviceId(activeId);
          }
        } catch {
          // Device enumeration is optional
        }
      } catch (err) {
        if (err instanceof DOMException) {
          if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            setCameraError(
              'Camera access was blocked. Allow camera permission in your browser address bar and preview frame settings, then click Retry Camera.'
            );
          } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
            setCameraError(
              'No webcam or camera device was detected on this system. Connect a USB camera or upload package photos instead.'
            );
          } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
            setCameraError(
              'Your camera is currently busy in another application. Close the other app using the webcam and click Retry Camera.'
            );
          } else {
            setCameraError(`Unable to start camera (${err.name}): ${err.message}`);
          }
        } else {
          setCameraError('Unable to access live webcam stream.');
        }
      } finally {
        setIsStarting(false);
      }
    },
    [facingMode, selectedDeviceId, stopActiveStream]
  );

  useEffect(() => {
    void startCamera();
    return () => {
      stopActiveStream();
    };
  }, [startCamera, stopActiveStream]);

  // Lightweight live QR preview scan every 700ms while camera is active
  useEffect(() => {
    if (isStarting || cameraError) return;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) return;

      if (!scanCanvasRef.current) {
        scanCanvasRef.current = document.createElement('canvas');
      }
      const canvas = scanCanvasRef.current;
      const scale = Math.min(1, 640 / video.videoWidth);
      const w = Math.max(1, Math.round(video.videoWidth * scale));
      const h = Math.max(1, Math.round(video.videoHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
        inversionAttempts: 'dontInvert',
      });
      setLiveQrText(decoded ? decoded.data : null);
    }, 700);

    return () => window.clearInterval(timer);
  }, [isStarting, cameraError]);

  async function handleSnapFrame() {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth === 0 || maxRemaining <= 0) {
      return;
    }

    setIsCapturing(true);
    setCaptureNotice(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Unable to capture frame from webcam.');
      }

      // Always capture un-mirrored image so OCR reads package text accurately
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92)
      );
      if (!blob) {
        throw new Error('Failed to encode webcam snapshot.');
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const file = new File([blob], `webcam-${selectedSide}-${timestamp}.jpg`, {
        type: 'image/jpeg',
      });

      await onCapture(file, selectedSide);

      const sideLabel =
        WEBCAM_SIDE_OPTIONS.find((opt) => opt.value === selectedSide)?.label ?? selectedSide;
      setCaptureNotice(`Captured ${sideLabel} (${canvas.width}x${canvas.height})`);

      if (showSideSelector) {
        const order: PackageSideLabel[] = ['front', 'back', 'side_pricing', 'bottom_batch'];
        const nextIdx = (order.indexOf(selectedSide) + 1) % order.length;
        setSelectedSide(order[nextIdx]);
      }
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Unable to capture webcam image.');
    } finally {
      setIsCapturing(false);
    }
  }

  return (
    <div
      data-testid="webcam-capture-panel"
      className="border border-slate-300 dark:border-slate-700 rounded-2xl bg-slate-950 text-white overflow-hidden shadow-sm"
    >
      {/* Top Toolbar */}
      <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Camera className="w-4 h-4 text-blue-400 shrink-0" />
          <span className="text-sm font-semibold text-white whitespace-nowrap">
            Live Camera
          </span>
          {resolutionLabel && !cameraError && (
            <span className="text-xs font-mono tabular-nums text-slate-400 whitespace-nowrap">
              {resolutionLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {devices.length > 1 ? (
            <select
              aria-label="Select camera device"
              value={selectedDeviceId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedDeviceId(nextId);
                void startCamera(nextId, facingMode);
              }}
              className="px-2.5 py-1.5 text-xs bg-slate-800 text-slate-100 border border-slate-700 rounded-md max-w-[180px]"
            >
              {devices.map((d, idx) => (
                <option key={d.deviceId || idx} value={d.deviceId}>
                  {d.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={() => {
                const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
                setFacingMode(nextFacing);
                setSelectedDeviceId('');
                void startCamera('', nextFacing);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md whitespace-nowrap shrink-0"
            >
              <SwitchCamera className="w-3.5 h-3.5" />
              <span>{facingMode === 'environment' ? 'Rear Cam' : 'Front Cam'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMirrorPreview((v) => !v)}
            title="Mirror preview only"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              mirrorPreview
                ? 'bg-blue-600 text-white'
                : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            <span>Mirror</span>
          </button>

          <button
            type="button"
            onClick={() => {
              stopActiveStream();
              onClose();
            }}
            aria-label="Close live camera"
            className="p-1.5 text-slate-400 hover:text-white rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Video Viewport */}
      <div className="relative aspect-video bg-slate-950 flex items-center justify-center overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedMetadata={() => {
            if (videoRef.current && videoRef.current.videoWidth > 0) {
              setResolutionLabel(
                `${videoRef.current.videoWidth}x${videoRef.current.videoHeight}`
              );
            }
          }}
          className={`w-full h-full object-contain ${mirrorPreview ? '-scale-x-100' : ''}`}
        />

        {/* Alignment Corner Guides */}
        {!isStarting && !cameraError && (
          <div className="pointer-events-none absolute inset-5 border border-white/15 rounded-sm">
            <span className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-white/75" />
            <span className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-white/75" />
            <span className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-white/75" />
            <span className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-white/75" />
          </div>
        )}

        {/* Live QR Overlay */}
        {liveQrText && !cameraError && (
          <div className="absolute top-3 left-3 right-3 bg-emerald-950/90 border border-emerald-500/50 rounded-md px-3.5 py-2 text-xs text-emerald-100 flex items-center gap-2">
            <QrCode className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate font-mono">QR: {liveQrText}</span>
          </div>
        )}

        {/* Loading State */}
        {isStarting && (
          <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-2.5 text-sm text-slate-300">
            <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
            <span>Starting camera...</span>
          </div>
        )}

        {/* Permission / Hardware Error State */}
        {cameraError && (
          <div className="absolute inset-0 bg-slate-950/95 p-6 flex flex-col items-center justify-center text-center gap-3">
            <AlertCircle className="w-8 h-8 text-amber-400" />
            <p className="text-sm text-slate-200 max-w-md leading-relaxed">{cameraError}</p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void startCamera()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-950 bg-white hover:bg-slate-200 rounded-lg"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Camera</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopActiveStream();
                  onClose();
                }}
                className="px-4 py-2 text-sm font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Capture Controls */}
      <div className="px-4 py-3 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {showSideSelector && (
            <select
              aria-label="Package side to capture"
              value={selectedSide}
              onChange={(e) => setSelectedSide(e.target.value as PackageSideLabel)}
              className="px-3 py-2 text-sm bg-slate-800 text-white border border-slate-700 rounded-lg"
            >
              {WEBCAM_SIDE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}
          {captureNotice && (
            <span className="inline-flex items-center gap-1.5 text-sm text-emerald-400">
              <Check className="w-4 h-4 shrink-0" />
              <span className="truncate">{captureNotice}</span>
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={isStarting || Boolean(cameraError) || isCapturing || maxRemaining <= 0}
          onClick={() => void handleSnapFrame()}
          className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-slate-950 bg-white hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {isCapturing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Capturing...</span>
            </>
          ) : (
            <>
              <Camera className="w-4 h-4" />
              <span>
                {maxRemaining <= 0 ? 'Max 6 Sides Queued' : captureButtonLabel}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
