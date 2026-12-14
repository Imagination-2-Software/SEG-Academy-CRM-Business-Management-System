'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { StudentShell } from '@/components/student-layout/student-shell';
import { apiClient } from '@/lib/api/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Video, Play, ArrowLeft, AlertCircle } from 'lucide-react';

interface YoutubeVideo {
  id: string;
  title: string;
  publishedAt: string;
  thumbnailUrl: string;
  url: string;
}

export default function StudentVideosPage() {
  const [videos, setVideos] = useState<YoutubeVideo[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const loadVideos = useCallback(async (pageNum: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError('');
    try {
      const res: any = await apiClient.get<any>(
        `/student-portal/youtube-videos?page=${pageNum}&limit=6`,
      );
      const payload = res?.data ?? res;
      const list: YoutubeVideo[] = payload?.videos || [];
      setVideos((prev) => (append ? [...prev, ...list] : list));
      setHasMore(!!payload?.hasMore);
      setPage(pageNum);
    } catch (e: any) {
      setError(e?.message || 'Failed to load SEG Academy YouTube videos.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadVideos(1, false);
  }, [loadVideos]);

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
              <Video className="h-5 w-5 text-[#55225c]" />
              SEG Academy Videos
            </h1>
            <p className="text-xs text-muted-foreground">
              Latest tutorials, bootcamps, and market lessons from our official YouTube channel.
            </p>
          </div>
          <Link href="/student/dashboard">
            <Button size="sm" variant="outline" className="text-xs">
              <ArrowLeft className="mr-1 h-3.5 w-3.5" /> Back to Dashboard
            </Button>
          </Link>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i} className="overflow-hidden">
                <div className="aspect-video animate-pulse bg-muted" />
                <CardContent className="p-4 space-y-2">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : videos.length === 0 ? (
          <Card className="border-dashed p-8 text-center">
            <p className="text-sm text-muted-foreground">No videos available right now.</p>
          </Card>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((v) => (
                <a
                  key={v.id}
                  href={v.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group block"
                >
                  <Card className="overflow-hidden transition hover:border-[#55225c]/50 hover:shadow-md">
                    <div className="relative aspect-video bg-black overflow-hidden">
                      <img
                        src={v.thumbnailUrl}
                        alt={v.title}
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-80 group-hover:opacity-100 transition">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f37032] text-white shadow-lg">
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>
                    <CardContent className="p-4 space-y-1.5">
                      <h3 className="text-sm font-semibold line-clamp-2 group-hover:text-[#55225c]">
                        {v.title}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {new Date(v.publishedAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </CardContent>
                  </Card>
                </a>
              ))}
            </div>

            {hasMore && (
              <div className="flex justify-center pt-2">
                <Button
                  variant="outline"
                  disabled={loadingMore}
                  onClick={() => loadVideos(page + 1, true)}
                >
                  {loadingMore ? 'Loading...' : 'Load More Videos'}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </StudentShell>
  );
}
