'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api/client';
import { RotateCcw, Play, AlertCircle, RefreshCw } from 'lucide-react';

interface LmsVideoPlayerProps {
  materialId: string;
  src: string;
  title?: string;
  onCompleted?: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function LmsVideoPlayer({ materialId, src, title, onCompleted }: LmsVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSyncTimeRef = useRef<number>(0);
  const segmentStartRef = useRef<number | null>(null);
  const completedNotifiedRef = useRef<boolean>(false);

  const [savedPosition, setSavedPosition] = useState<number>(0);
  const [coveragePct, setCoveragePct] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [loadingProgress, setLoadingProgress] = useState<boolean>(true);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [showResumeBanner, setShowResumeBanner] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    completedNotifiedRef.current = false;
    setLoadingProgress(true);
    apiClient
      .get<any>(`/lms/materials/${materialId}/progress`)
      .then((res) => {
        if (!active) return;
        const d = res?.data;
        const pos = Number(d?.lastPositionSeconds ?? 0);
        setSavedPosition(pos);
        setCoveragePct(Number(d?.coveragePercentage ?? 0));
        if (pos > 5) setShowResumeBanner(true);
        if (d?.completedAt) completedNotifiedRef.current = true;
      })
      .catch(() => {
        // Non-blocking if progress fetch fails
      })
      .finally(() => {
        if (active) setLoadingProgress(false);
      });
    return () => {
      active = false;
    };
  }, [materialId]);

  const sendProgress = useCallback(
    async (force = false) => {
      const video = videoRef.current;
      if (!video || Number.isNaN(video.currentTime)) return;

      const now = Date.now();
      if (!force && now - lastSyncTimeRef.current < 10000) return;
      lastSyncTimeRef.current = now;

      const currentPos = Math.floor(video.currentTime);
      const duration =
        video.duration && Number.isFinite(video.duration) && video.duration > 0
          ? Math.floor(video.duration)
          : undefined;

      let watchedInterval: { start: number; end: number } | undefined;
      if (segmentStartRef.current !== null && currentPos > segmentStartRef.current) {
        const diff = currentPos - segmentStartRef.current;
        if (diff > 0 && diff <= 60) {
          watchedInterval = { start: segmentStartRef.current, end: currentPos };
        }
        segmentStartRef.current = currentPos;
      }

      try {
        const res = await apiClient.post<any>(`/lms/materials/${materialId}/progress`, {
          lastPositionSeconds: currentPos,
          durationSeconds: duration,
          watchedInterval,
        });
        const d = res?.data;
        if (d?.coveragePercentage !== undefined) {
          setCoveragePct(Number(d.coveragePercentage));
        }
        if (d?.completedAt && !completedNotifiedRef.current) {
          completedNotifiedRef.current = true;
          onCompleted?.();
        }
      } catch {
        // Fail gracefully without interrupting playback
      }
    },
    [materialId, onCompleted],
  );

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void sendProgress(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      void sendProgress(true);
    };
  }, [sendProgress]);

  const handleLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    if (savedPosition > 0 && savedPosition < (video.duration || Infinity)) {
      video.currentTime = savedPosition;
    }
  };

  const handleRestart = () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    segmentStartRef.current = 0;
    setShowResumeBanner(false);
    void video.play().catch(() => {});
  };

  const handleResume = () => {
    const video = videoRef.current;
    if (!video) return;
    if (savedPosition > 0 && savedPosition < (video.duration || Infinity)) {
      video.currentTime = savedPosition;
    }
    setShowResumeBanner(false);
    void video.play().catch(() => {});
  };

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  return (
    <div className="space-y-2">
      {showResumeBanner && !loadingProgress && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#55225c]/30 bg-[#55225c]/5 px-3 py-2 text-xs">
          <span className="font-medium text-[#55225c]">
            Saved position at {formatTime(savedPosition)} ({coveragePct}% watched)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResume}
              className="inline-flex items-center gap-1 rounded bg-[#55225c] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#441b4a]"
            >
              <Play className="h-3 w-3" />
              Resume Watching
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium hover:bg-muted"
            >
              <RotateCcw className="h-3 w-3" />
              Restart Video
            </button>
          </div>
        </div>
      )}

      {videoError ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-destructive/30 bg-destructive/10 p-6 text-center text-sm text-destructive">
          <AlertCircle className="mb-2 h-6 w-6" />
          <p>{videoError}</p>
          <button
            type="button"
            onClick={() => {
              setVideoError(null);
              videoRef.current?.load();
            }}
            className="mt-3 inline-flex items-center gap-1.5 rounded bg-[#55225c] px-3 py-1.5 text-xs font-medium text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : (
        <video
          ref={videoRef}
          src={src}
          title={title}
          controls
          playsInline
          preload="metadata"
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={() => {
            if (videoRef.current) {
              segmentStartRef.current = Math.floor(videoRef.current.currentTime);
            }
          }}
          onTimeUpdate={() => void sendProgress(false)}
          onPause={() => void sendProgress(true)}
          onEnded={() => void sendProgress(true)}
          onSeeked={() => {
            if (videoRef.current) {
              segmentStartRef.current = Math.floor(videoRef.current.currentTime);
            }
          }}
          onError={() => setVideoError('Unable to play this video. Please retry or check your connection.')}
          className="aspect-video w-full rounded-md bg-black"
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Watched coverage: {coveragePct}%</span>
        <div className="flex items-center gap-1">
          <span>Speed:</span>
          {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => handleSpeedChange(rate)}
              className={`rounded px-2 py-0.5 font-medium ${
                playbackRate === rate
                  ? 'bg-[#55225c] text-white'
                  : 'border hover:bg-muted'
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
