'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { apiClient, tokenStorage, ApiClientError } from '@/lib/api/client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  FileText,
  Download,
  Search,
  AlertCircle,
  Loader2,
  BookOpen,
} from 'lucide-react';

interface StudyMaterialItem {
  id: string;
  title: string;
  description?: string | null;
  category: string;
  fileFormat: string;
  fileSize?: number | null;
  createdAt: string;
  course?: {
    id: string;
    code: string;
    title: string;
  } | null;
  batch?: {
    id: string;
    batchCode: string;
    name: string;
  } | null;
}

interface EnrolledCourseOption {
  id: string;
  code: string;
  title: string;
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function StudentMaterialsPage() {
  const [materials, setMaterials] = useState<StudyMaterialItem[]>([]);
  const [courses, setCourses] = useState<EnrolledCourseOption[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    try {
      const enrolments = await studentApiService.getCourses();
      const map = new Map<string, EnrolledCourseOption>();
      for (const enr of enrolments || []) {
        if (enr.course?.id) {
          map.set(enr.course.id, {
            id: enr.course.id,
            code: enr.course.code,
            title: enr.course.title,
          });
        }
      }
      setCourses(Array.from(map.values()));
    } catch {
      setCourses([]);
    }
  }, []);

  const loadMaterials = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('limit', '50');
      if (selectedCourseId) params.set('courseId', selectedCourseId);
      if (search.trim()) params.set('search', search.trim());

      const res = await apiClient.get<any>(`/materials?${params.toString()}`);
      if (res.success && res.data) {
        const list = Array.isArray(res.data) ? res.data : res.data.data || [];
        setMaterials(list);
      } else {
        setMaterials([]);
      }
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Failed to load study materials. Please try again.');
      }
      setMaterials([]);
    } finally {
      setIsLoading(false);
    }
  }, [selectedCourseId, search]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    loadMaterials();
  }, [loadMaterials]);

  const handleDownload = async (mat: StudyMaterialItem) => {
    setDownloadingId(mat.id);
    setError(null);
    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
      let token = tokenStorage.getAccessToken();
      let res = await fetch(`${baseUrl}/materials/${mat.id}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (res.status === 401) {
        const refreshed = await apiClient.refreshAccessToken();
        if (refreshed) {
          token = tokenStorage.getAccessToken();
          res = await fetch(`${baseUrl}/materials/${mat.id}/download`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });
        }
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.message || `Download failed (${res.status})`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const ext = mat.fileFormat ? `.${mat.fileFormat.toLowerCase()}` : '';
      a.download = `${mat.title.replace(/[^a-zA-Z0-9._-]/g, '_')}${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to download study material.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Study Materials
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Access lecture slides, syllabi, lab guides, and reference books for your enrolled courses.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search materials by title or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 text-xs"
            />
          </div>
          <select
            aria-label="Filter by course"
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground sm:w-64"
          >
            <option value="">All Enrolled Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs font-medium text-destructive"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="outline" onClick={loadMaterials}>
              Retry
            </Button>
          </div>
        )}

        {isLoading ? (
          <div className="flex min-h-[240px] items-center justify-center rounded-xl border border-border/60 bg-card p-8">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-seg-plum" />
              Loading study materials...
            </div>
          </div>
        ) : materials.length === 0 ? (
          <Card className="border-border/60">
            <CardContent className="flex flex-col items-center justify-center p-12 text-center space-y-2">
              <BookOpen className="h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm font-semibold text-foreground">No study materials found</p>
              <p className="text-xs text-muted-foreground max-w-sm">
                No published materials match your current filter for your enrolled courses.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {materials.map((mat) => (
              <Card key={mat.id} className="border-border/60 shadow-2xs">
                <CardContent className="p-5 flex flex-col justify-between gap-4 h-full">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-seg-plum/10 text-seg-plum">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-foreground leading-snug">
                            {mat.title}
                          </h3>
                          <p className="text-[11px] text-muted-foreground">
                            {mat.course ? `${mat.course.code} — ${mat.course.title}` : 'Course Material'}
                            {mat.batch ? ` • ${mat.batch.name}` : ''}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                        {mat.fileFormat}
                      </span>
                    </div>

                    {mat.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {mat.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-border/50 pt-3 text-[11px] text-muted-foreground">
                    <div className="flex items-center gap-3">
                      <span>{mat.category.replace(/_/g, ' ')}</span>
                      <span>•</span>
                      <span>{formatFileSize(mat.fileSize)}</span>
                      <span>•</span>
                      <span>{new Date(mat.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
