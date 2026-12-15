'use client';

import React, { useEffect, useState } from 'react';
import { FacultyShell } from '@/components/faculty-layout/faculty-shell';
import { facultyApiService } from '@/lib/api/faculty';
import { apiClient, tokenStorage } from '@/lib/api/client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Upload,
  Download,
  Trash2,
  Video,
  Play,
  X,
} from 'lucide-react';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'ppt',
  'pptx',
  'doc',
  'docx',
  'zip',
  'png',
  'jpg',
  'jpeg',
  'mp4',
  'webm',
  'mov',
]);

const VIDEO_FORMATS = new Set(['MP4', 'WEBM', 'MOV']);

const MATERIAL_CATEGORIES = [
  { value: 'LECTURE_SLIDES', label: 'Lecture Slides' },
  { value: 'OTHER', label: 'Video Lecture / Other' },
  { value: 'SYLLABUS', label: 'Syllabus' },
  { value: 'LAB_GUIDE', label: 'Lab Guide' },
  { value: 'REFERENCE_BOOK', label: 'Reference Book' },
  { value: 'HANDOUT', label: 'Handout' },
] as const;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function FacultyMaterialsPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('LECTURE_SLIDES');
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<{ title: string; url: string } | null>(null);

  const loadAll = async () => {
    try {
      const [b, m] = await Promise.all([
        facultyApiService.getMyBatches(),
        facultyApiService.getStudyMaterials(),
      ]);
      setBatches(b);
      setMaterials(m);
      if (b.length > 0 && !batchId) setBatchId(b[0].id);
    } catch (err: any) {
      setError(err?.message || 'Failed to load study materials.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    return () => {
      if (activeVideo?.url) URL.revokeObjectURL(activeVideo.url);
    };
  }, []);

  const handleFileChange = (selected: File | null) => {
    setError(null);
    if (!selected) {
      setFile(null);
      return;
    }
    const ext = selected.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      setError(`Unsupported file format ".${ext}". Allowed: PDF, PPTX, DOCX, ZIP, PNG, JPG, MP4, WEBM, MOV.`);
      setFile(null);
      return;
    }
    if (selected.size > MAX_UPLOAD_BYTES) {
      setError(`File exceeds the 50 MB maximum limit (${formatBytes(selected.size)}).`);
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const selectedBatch = batches.find((b) => b.id === batchId);
    if (!selectedBatch || !selectedBatch.course?.id) {
      setError('Please select a valid assigned batch.');
      return;
    }
    if (!file) {
      setError('Please select a file to upload (max 50 MB).');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('title', title);
      if (description) formData.append('description', description);
      formData.append('courseId', selectedBatch.course.id);
      formData.append('batchId', selectedBatch.id);
      formData.append('category', category);
      formData.append('isPublished', 'true');

      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
      const token = tokenStorage.getAccessToken();

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${baseUrl}/materials`);
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            try {
              const parsed = JSON.parse(xhr.responseText);
              reject(new Error(parsed.message || `Upload failed (${xhr.status})`));
            } catch {
              reject(new Error(`Upload failed (${xhr.status})`));
            }
          }
        };
        xhr.onerror = () => reject(new Error('Network error during upload.'));
        xhr.send(formData);
      });

      setTitle('');
      setDescription('');
      setFile(null);
      setUploadProgress(100);
      setSuccess('Study material uploaded successfully.');
      loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to upload study material.');
    } finally {
      setIsUploading(false);
    }
  };

  const fetchMaterialBlob = async (materialId: string) => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
    const token = tokenStorage.getAccessToken();
    const res = await fetch(`${baseUrl}/materials/${materialId}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to fetch study material.');
    return res.blob();
  };

  const handleDownload = async (material: any) => {
    setError(null);
    try {
      const blob = await fetchMaterialBlob(material.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = material.fileName || `${material.title}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.message || 'Failed to download study material.');
    }
  };

  const handleWatchVideo = async (material: any) => {
    setError(null);
    try {
      if (activeVideo?.url) URL.revokeObjectURL(activeVideo.url);
      const blob = await fetchMaterialBlob(material.id);
      const url = window.URL.createObjectURL(blob);
      setActiveVideo({ title: material.title, url });
    } catch (err: any) {
      setError(err?.message || 'Failed to load video stream.');
    }
  };

  const handleDelete = async (materialId: string) => {
    setError(null);
    setSuccess(null);
    try {
      await apiClient.delete(`/materials/${materialId}`);
      setSuccess('Study material archived.');
      loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete study material.');
    }
  };

  return (
    <FacultyShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Study Materials</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Upload documents or video lectures (MP4, WebM, MOV) up to 50 MB for your assigned batches.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}
        {success && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 flex gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" /><span>{success}</span>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-seg-plum" /> Upload Study Material
              </span>
              <span className="text-[11px] font-normal text-muted-foreground">Max size: 50 MB</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <select
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className="h-9 rounded-md border bg-background px-3"
                required
              >
                <option value="">
                  {batches.length === 0 ? 'No assigned batches available' : 'Select an assigned batch...'}
                </option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.batchCode}) — {b.course?.title}
                  </option>
                ))}
              </select>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 rounded-md border bg-background px-3"
              >
                {MATERIAL_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              <Input
                placeholder="Material title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
              <Input
                type="file"
                accept=".pdf,.ppt,.pptx,.doc,.docx,.zip,.png,.jpg,.jpeg,.mp4,.webm,.mov"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                required
              />
              {file && (
                <div className="sm:col-span-2 text-[11px] text-muted-foreground">
                  Selected: <strong>{file.name}</strong> ({formatBytes(file.size)})
                </div>
              )}
              <Input
                className="sm:col-span-2"
                placeholder="Description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              {isUploading && (
                <div className="sm:col-span-2 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span>Uploading...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-seg-plum transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}
              {!isLoading && batches.length === 0 && (
                <div className="sm:col-span-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-700">
                  No batches have been assigned to your faculty account yet. Please contact an Admin to assign a batch before uploading materials.
                </div>
              )}
              <div className="sm:col-span-2">
                <Button type="submit" size="sm" disabled={isUploading} className="bg-seg-plum text-white">
                  {isUploading ? `Uploading (${uploadProgress}%)...` : 'Upload Material'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {activeVideo && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between py-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <Video className="h-4 w-4 text-seg-plum" /> {activeVideo.title}
              </CardTitle>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2"
                onClick={() => {
                  URL.revokeObjectURL(activeVideo.url);
                  setActiveVideo(null);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <video src={activeVideo.url} controls autoPlay className="w-full max-h-[480px] rounded-lg bg-black" />
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle className="text-sm">Assigned Batch Materials</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {isLoading ? (
              <p className="text-xs text-muted-foreground">Loading materials...</p>
            ) : materials.length === 0 ? (
              <p className="text-xs text-muted-foreground">No study materials found for your assigned batches.</p>
            ) : (
              materials.map((m) => {
                const isVideo = VIDEO_FORMATS.has(String(m.fileFormat || '').toUpperCase());
                return (
                  <div key={m.id} className="flex items-center justify-between rounded-lg border p-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      {isVideo ? (
                        <Video className="h-4 w-4 text-seg-orange shrink-0" />
                      ) : (
                        <FileText className="h-4 w-4 text-seg-plum shrink-0" />
                      )}
                      <div>
                        <p className="font-semibold">{m.title}</p>
                        <p className="text-muted-foreground">{m.batch?.name || m.course?.title} • {m.fileFormat || m.category}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground hidden sm:inline">{new Date(m.createdAt).toLocaleDateString()}</span>
                      {isVideo && (
                        <Button size="sm" variant="outline" className="h-7 px-2 text-xs gap-1" onClick={() => handleWatchVideo(m)}>
                          <Play className="h-3 w-3" /> Watch
                        </Button>
                      )}
                      <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => handleDownload(m)} title="Download">
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 px-2 text-xs text-destructive hover:text-destructive" onClick={() => handleDelete(m.id)} title="Archive">
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </FacultyShell>
  );
}
