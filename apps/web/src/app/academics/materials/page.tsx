'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout';
import { academicService, CourseSummary } from '@/lib/api/academic';
import { apiClient, tokenStorage } from '@/lib/api/client';
import {
  BookOpen,
  FileText,
  Download,
  PlusCircle,
  RefreshCw,
  Search,
  Filter,
  AlertCircle,
  FolderOpen,
  ExternalLink,
  X,
  FileCode,
  CheckCircle2,
  Info
} from 'lucide-react';

interface AcademicMaterial {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  courseCode: string;
  category: 'SYLLABUS' | 'LECTURE_SLIDES' | 'LAB_GUIDE' | 'REFERENCE_BOOK';
  format: 'PDF' | 'DOCX' | 'ZIP' | 'CODE';
  fileSize: string;
  uploadedAt: string;
  downloadUrl?: string;
}

export default function AcademicMaterialsPage() {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'warning' | 'info'; message: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formCourseId, setFormCourseId] = useState('');
  const [formCategory, setFormCategory] = useState<'SYLLABUS' | 'LECTURE_SLIDES' | 'LAB_GUIDE' | 'REFERENCE_BOOK'>('LECTURE_SLIDES');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [detectedFormat, setDetectedFormat] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [materials, setMaterials] = useState<AcademicMaterial[]>([]);

  const loadCourses = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [res, matRes] = await Promise.all([
        academicService.listCourses({ limit: 50 }),
        apiClient.get<any>('/materials?limit=50'),
      ]);
      setCourses(res.data);
      if (res.data.length > 0 && !formCourseId) {
        setFormCourseId(res.data[0].id);
      }

      const rawList = Array.isArray(matRes.data) ? matRes.data : matRes.data?.data || [];
      setMaterials(
        rawList.map((m: any) => ({
          id: m.id,
          title: m.title,
          courseId: m.courseId || m.course?.id || '',
          courseTitle: m.course?.title || 'Course',
          courseCode: m.course?.code || 'CRS',
          category: m.category || 'LECTURE_SLIDES',
          format: (m.fileFormat || 'PDF') as any,
          fileSize: m.fileSizeBytes
            ? `${(m.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB`
            : '—',
          uploadedAt: m.createdAt ? String(m.createdAt).split('T')[0] : '',
        })),
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to load courses repository');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, []);

  const handleFileSelect = (file: File | null) => {
    setFormError(null);
    if (!file) {
      setSelectedFile(null);
      setDetectedFormat('');
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const formatMap: Record<string, string> = {
      pdf: 'PDF',
      docx: 'DOCX',
      pptx: 'PPTX',
      zip: 'ZIP',
      png: 'PNG',
      jpg: 'JPG',
      jpeg: 'JPEG',
      mp4: 'MP4',
      webm: 'WEBM',
      mov: 'MOV',
    };
    if (!formatMap[ext]) {
      setFormError(`Unsupported file extension ".${ext}". Allowed: PDF, DOCX, PPTX, ZIP, PNG, JPG, MP4, WEBM, MOV.`);
      setSelectedFile(null);
      setDetectedFormat('');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setFormError(`File exceeds maximum 50 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`);
      setSelectedFile(null);
      setDetectedFormat('');
      return;
    }
    setSelectedFile(file);
    setDetectedFormat(formatMap[ext]);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formCourseId) {
      setFormError('Please complete all required fields (Document Title and Course).');
      return;
    }
    if (!selectedFile) {
      setFormError('Please choose a file to upload.');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setFormError(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', formTitle.trim());
      formData.append('courseId', formCourseId);
      formData.append('category', formCategory);
      formData.append('isPublished', 'true');

      const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
      const token = tokenStorage.getAccessToken();

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${baseUrl}/materials`);
        xhr.withCredentials = true;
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

      const uploadedTitle = formTitle.trim();
      setIsModalOpen(false);
      setFormTitle('');
      setSelectedFile(null);
      setDetectedFormat('');
      setUploadProgress(0);
      setToast({
        type: 'success',
        message: `Resource "${uploadedTitle}" uploaded successfully.`,
      });
      await loadCourses();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to upload study material.');
    } finally {
      setIsUploading(false);
    }
  };

  const filteredMaterials = materials.filter((m) => {
    const matchesSearch =
      m.title.toLowerCase().includes(search.toLowerCase()) ||
      m.courseTitle.toLowerCase().includes(search.toLowerCase()) ||
      m.courseCode.toLowerCase().includes(search.toLowerCase());

    const matchesCategory = categoryFilter === 'ALL' || m.category === categoryFilter;

    const matchesCourse =
      selectedCourseId === 'ALL' ||
      (m.courseId && m.courseId === selectedCourseId) ||
      (courses.find((c) => c.id === selectedCourseId)?.code === m.courseCode);

    return matchesSearch && matchesCategory && matchesCourse;
  });

  return (
    <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY']}>
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Study Materials & Course Repository
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Curriculum syllabi, lecture presentations, lab manuals, code samples and academic reference assets.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadCourses}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-seg-plum px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-seg-plum/90 transition-colors"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Upload Material
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Filter and Search Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-card p-4 rounded-xl border border-border shadow-xs">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search materials by title or course..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-background py-1.5 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-seg-plum focus:outline-hidden"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
            >
              <option value="ALL">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
            >
              <option value="ALL">All Categories</option>
              <option value="SYLLABUS">Syllabus</option>
              <option value="LECTURE_SLIDES">Lecture Slides</option>
              <option value="LAB_GUIDE">Lab Guides</option>
              <option value="REFERENCE_BOOK">Reference Material</option>
            </select>
          </div>
        </div>

        {/* Materials Table */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Document Title</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Category</th>
                  <th className="px-5 py-3">Format & Size</th>
                  <th className="px-5 py-3">Uploaded</th>
                  <th className="px-5 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredMaterials.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                      <FolderOpen className="mx-auto h-8 w-8 text-muted-foreground/40 mb-2" />
                      <p className="font-medium text-foreground">No study materials found</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Upload notes, slides or manuals to make them accessible to enrolled students.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredMaterials.map((item) => (
                    <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-seg-plum/10 text-seg-plum">
                            <FileText className="h-4 w-4" />
                          </div>
                          <div>
                            <span className="font-semibold text-foreground">{item.title}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-foreground">{item.courseTitle}</div>
                        <div className="text-[11px] text-muted-foreground">{item.courseCode}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground">
                          {item.category.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-muted-foreground">
                        <span className="font-semibold text-foreground">{item.format}</span> • {item.fileSize}
                      </td>
                      <td className="px-5 py-3.5 text-muted-foreground">{item.uploadedAt}</td>
                      <td className="px-5 py-3.5 text-center">
                        <button
                          onClick={() =>
                            setToast({
                              type: 'info',
                              message: `Starting download: "${item.title}" (${item.fileSize}).`,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border px-5 py-3 bg-muted/20 text-xs text-muted-foreground">
            Total {filteredMaterials.length} academic resources available
          </div>
        </div>

        {/* Upload Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="w-full max-w-lg rounded-xl border border-border bg-card shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-6 py-4 bg-muted/30">
                <h3 className="text-base font-bold text-foreground">Upload Study Material</h3>
                <button
                  onClick={() => {
                    setIsModalOpen(false);
                    setFormError(null);
                  }}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleUpload} className="p-6 space-y-4 text-xs">
                {formError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                    <span className="flex-1">{formError}</span>
                    <button
                      type="button"
                      onClick={() => setFormError(null)}
                      className="rounded p-0.5 hover:bg-amber-500/20"
                      aria-label="Dismiss error"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                <div>
                  <label className="block font-semibold text-foreground mb-1">Document Title *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Distributed Caching with Redis — Lab Manual"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-foreground mb-1">Target Course *</label>
                  <select
                    value={formCourseId}
                    onChange={(e) => setFormCourseId(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block font-semibold text-foreground mb-1">Category</label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value as any)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                    >
                      <option value="SYLLABUS">Syllabus</option>
                      <option value="LECTURE_SLIDES">Lecture Slides</option>
                      <option value="LAB_GUIDE">Lab Guide</option>
                      <option value="REFERENCE_BOOK">Reference Material</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-foreground mb-1">Select File * (Max 50 MB)</label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs font-medium cursor-pointer hover:bg-muted">
                      Choose File
                      <input
                        type="file"
                        accept=".pdf,.docx,.pptx,.zip,.png,.jpg,.jpeg,.mp4,.webm,.mov"
                        className="hidden"
                        onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                      />
                    </label>
                    <span className="text-xs text-muted-foreground truncate">
                      {selectedFile
                        ? `${selectedFile.name} (${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • ${detectedFormat})`
                        : 'No file chosen'}
                    </span>
                  </div>
                </div>

                {isUploading && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span>Uploading...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-seg-plum transition-all" style={{ width: `${uploadProgress}%` }} />
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-4 border-t border-border">
                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => setIsModalOpen(false)}
                    className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="rounded-lg bg-seg-plum px-4 py-2 text-xs font-semibold text-white hover:bg-seg-plum/90 disabled:opacity-50"
                  >
                    {isUploading ? `Uploading (${uploadProgress}%)...` : 'Upload Asset'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
        {/* Floating Notification Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-lg text-xs max-w-sm transition-all animate-in fade-in slide-in-from-bottom-2"
          >
            {toast.type === 'success' && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />}
            {toast.type === 'warning' && <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />}
            {toast.type === 'info' && <Info className="h-5 w-5 shrink-0 text-sky-600" />}
            <span className="font-medium text-foreground">{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              className="ml-auto rounded-md p-1 text-muted-foreground hover:bg-muted"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
}
