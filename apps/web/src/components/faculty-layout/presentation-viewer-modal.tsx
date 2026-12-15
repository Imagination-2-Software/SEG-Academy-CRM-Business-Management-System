'use client';

import React, { useEffect, useRef, useState } from 'react';
import { facultyApiService } from '@/lib/api/faculty';
import { Button } from '@/components/ui/button';
import { AlertCircle, ChevronLeft, ChevronRight, Maximize2, Presentation, X } from 'lucide-react';

interface PresentationViewerModalProps {
  dayId?: string | null;
  attachmentId?: string | null;
  onClose: () => void;
}

export function PresentationViewerModal({ dayId, attachmentId, onClose }: PresentationViewerModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<{
    dayNumber: number;
    topic: string;
    fileName?: string;
    hasPresentation: boolean;
    slides: Array<{ slideNumber: number; title: string; bullets: string[] }>;
  } | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsLoading(true);
    setError(null);
    const req = attachmentId
      ? facultyApiService.getCoursePlanAttachmentSlides(attachmentId)
      : dayId
        ? facultyApiService.getCoursePlanSlides(dayId)
        : Promise.reject(new Error('No presentation selected.'));
    req
      .then((res) => {
        setData(res);
        setCurrentIdx(0);
      })
      .catch((err: any) => setError(err?.message || 'Failed to load presentation.'))
      .finally(() => setIsLoading(false));
  }, [dayId, attachmentId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && data?.slides?.length) {
        setCurrentIdx((i) => Math.min(data.slides.length - 1, i + 1));
      }
      if (e.key === 'ArrowLeft' && data?.slides?.length) {
        setCurrentIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, onClose]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const slides = data?.slides || [];
  const activeSlide = slides[currentIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        ref={containerRef}
        className="w-full max-w-4xl rounded-xl border bg-card shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between border-b px-5 py-3 bg-muted/30">
          <div className="flex items-center gap-2 min-w-0">
            <Presentation className="h-4 w-4 text-seg-plum shrink-0" />
            <span className="text-sm font-bold truncate">
              {data ? `Day ${data.dayNumber} — ${data.topic}` : 'Presentation Viewer'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="ghost" className="h-8 px-2" onClick={toggleFullscreen} title="Fullscreen">
              <Maximize2 className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="ghost" className="h-8 px-2" onClick={onClose} title="Close">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="p-6 min-h-[360px] flex flex-col justify-center">
          {isLoading ? (
            <p className="text-xs text-center text-muted-foreground">Loading presentation slides...</p>
          ) : error ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span>
            </div>
          ) : !data?.hasPresentation ? (
            <p className="text-xs text-center text-muted-foreground">
              No presentation has been uploaded for this day yet.
            </p>
          ) : slides.length === 0 ? (
            <p className="text-xs text-center text-muted-foreground">
              Presentation uploaded ({data.fileName}), but no renderable slide text was found.
            </p>
          ) : (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-seg-plum">{activeSlide.title}</h2>
              <ul className="space-y-2 list-disc pl-5 text-sm text-foreground/90">
                {activeSlide.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {slides.length > 0 && (
          <div className="flex items-center justify-between border-t px-5 py-3 bg-muted/20 text-xs">
            <Button
              size="sm"
              variant="outline"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <span className="font-mono font-semibold">
              {currentIdx + 1} / {slides.length}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={currentIdx >= slides.length - 1}
              onClick={() => setCurrentIdx((i) => Math.min(slides.length - 1, i + 1))}
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
