'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  BookOpen,
  Plus,
  Trash2,
  Video,
  FileText,
  Upload,
  CheckCircle2,
  ClipboardList,
} from 'lucide-react';

interface LmsMaterial {
  id: string;
  type: 'VIDEO' | 'PDF';
  title: string;
  fileName: string;
  fileSizeBytes: number;
}

interface LmsChapter {
  id: string;
  title: string;
  description?: string;
  orderIndex: number;
  materials: LmsMaterial[];
}

interface LmsModule {
  id: string;
  title: string;
  description?: string;
  orderIndex: number;
  chapters: LmsChapter[];
  test?: { id: string; title: string; isPublished: boolean; _count?: { questions: number } } | null;
}

export default function AcademicsLmsPage() {
  const { user } = useAuth();
  const roleCode = (
    (user?.role as any)?.code ||
    user?.role?.name ||
    (typeof user?.role === 'string' ? user.role : '')
  )
    .toUpperCase()
    .replace(/\s+/g, '_');
  const isAdmin = roleCode === 'FOUNDER_SUPER_ADMIN' || roleCode === 'ADMIN';

  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [lmsData, setLmsData] = useState<{ batch?: any; course?: any; modules: LmsModule[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [newChapterTitles, setNewChapterTitles] = useState<Record<string, string>>({});
  const [uploadingChapterId, setUploadingChapterId] = useState<string | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadType, setUploadType] = useState<'VIDEO' | 'PDF'>('VIDEO');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [enrolledStudents, setEnrolledStudents] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentProgress, setStudentProgress] = useState<any[]>([]);
  const [confirmResetModule, setConfirmResetModule] = useState<any>(null);

  const [testModuleId, setTestModuleId] = useState<string | null>(null);
  const [testTitle, setTestTitle] = useState('');
  const [questions, setQuestions] = useState<
    Array<{ questionText: string; options: string[]; correctOptionIndex: number }>
  >([{ questionText: '', options: ['', '', '', ''], correctOptionIndex: 0 }]);

  useEffect(() => {
    const endpoint = isAdmin ? '/faculty/admin/batches' : '/faculty/batches';
    apiClient.get<any>(endpoint).then((res: any) => {
      const payload = res?.data ?? res;
      const list = Array.isArray(payload) ? payload : payload?.batches || [];
      setBatches(list);
      if (list.length > 0 && !selectedBatchId) {
        setSelectedBatchId(list[0].id);
      }
    }).catch(() => {});
  }, [isAdmin, selectedBatchId]);

  const loadLms = useCallback(async () => {
    if (!selectedBatchId) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.get<any>(`/lms/batches/${selectedBatchId}`);
      setLmsData((res as any)?.data ?? res);
    } catch (e: any) {
      setError(e?.message || 'Failed to load batch LMS.');
    } finally {
      setLoading(false);
    }
  }, [selectedBatchId]);

  useEffect(() => {
    loadLms();
  }, [loadLms]);

  const loadStudentProgress = useCallback(async () => {
    if (!isAdmin || !selectedBatchId || !selectedStudentId) {
      setStudentProgress([]);
      return;
    }
    try {
      const res: any = await apiClient.get<any>(
        `/lms/batches/${selectedBatchId}/students/${selectedStudentId}/progress`,
      );
      setStudentProgress(Array.isArray(res?.data ?? res) ? (res?.data ?? res) : []);
    } catch {
      setStudentProgress([]);
    }
  }, [isAdmin, selectedBatchId, selectedStudentId]);

  useEffect(() => {
    if (!isAdmin || !selectedBatchId) return;
    apiClient
      .get<any>(`/lms/batches/${selectedBatchId}/students`)
      .then((res: any) => {
        const list = Array.isArray(res?.data ?? res) ? (res?.data ?? res) : [];
        setEnrolledStudents(list);
        setSelectedStudentId(list[0]?.id || '');
      })
      .catch(() => setEnrolledStudents([]));
  }, [isAdmin, selectedBatchId]);

  useEffect(() => {
    loadStudentProgress();
  }, [loadStudentProgress]);

  const handleResetModuleProgress = async (mod: any) => {
    if (!selectedBatchId || !selectedStudentId) return;
    setError('');
    setSuccess('');
    try {
      await apiClient.post(
        `/lms/batches/${selectedBatchId}/students/${selectedStudentId}/modules/${mod.moduleId}/reset`,
        {},
      );
      setConfirmResetModule(null);
      setSuccess(`Reset progress for Module ${mod.orderIndex}: ${mod.title}.`);
      loadStudentProgress();
    } catch (e: any) {
      setError(e?.message || 'Failed to reset student module progress.');
    }
  };

  const handleCreateModule = async () => {
    if (!newModuleTitle.trim() || !selectedBatchId) return;
    setError('');
    setSuccess('');
    try {
      await apiClient.post(`/lms/batches/${selectedBatchId}/modules`, { title: newModuleTitle.trim() });
      setNewModuleTitle('');
      setSuccess('Module created.');
      loadLms();
    } catch (e: any) {
      setError(e?.message || 'Failed to create module.');
    }
  };

  const handleDeleteModule = async (moduleId: string) => {
    try {
      await apiClient.delete(`/lms/modules/${moduleId}`);
      setSuccess('Module deleted.');
      loadLms();
    } catch (e: any) {
      setError(e?.message || 'Failed to delete module.');
    }
  };

  const handleCreateChapter = async (moduleId: string) => {
    const title = (newChapterTitles[moduleId] || '').trim();
    if (!title) return;
    try {
      await apiClient.post(`/lms/modules/${moduleId}/chapters`, { title });
      setNewChapterTitles((prev) => ({ ...prev, [moduleId]: '' }));
      setSuccess('Chapter created.');
      loadLms();
    } catch (e: any) {
      setError(e?.message || 'Failed to create chapter.');
    }
  };

  const handleDeleteChapter = async (chapterId: string) => {
    try {
      await apiClient.delete(`/lms/chapters/${chapterId}`);
      setSuccess('Chapter deleted.');
      loadLms();
    } catch (e: any) {
      setError(e?.message || 'Failed to delete chapter.');
    }
  };

  const handleUploadMaterial = async (chapterId: string) => {
    if (!uploadFile || !uploadTitle.trim()) {
      setError('Title and file are required.');
      return;
    }
    setUploadingChapterId(chapterId);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('title', uploadTitle.trim());
      formData.append('type', uploadType);
      await apiClient.post(`/lms/chapters/${chapterId}/materials`, formData);
      setUploadTitle('');
      setUploadFile(null);
      setUploadingChapterId(null);
      setSuccess('Material uploaded successfully.');
      loadLms();
    } catch (e: any) {
      setUploadingChapterId(null);
      setError(e?.message || 'Upload failed.');
    }
  };

  const openTestBuilder = async (moduleId: string) => {
    setError('');
    setSuccess('');
    setTestModuleId(moduleId);
    try {
      const res: any = await apiClient.get<any>(`/lms/modules/${moduleId}/test`);
      const existing = res?.data ?? res;
      if (existing && Array.isArray(existing.questions) && existing.questions.length > 0) {
        setTestTitle(existing.title || '');
        setQuestions(
          existing.questions.map((q: any) => ({
            questionText: q.questionText || '',
            options: Array.isArray(q.options) && q.options.length === 4 ? q.options : ['', '', '', ''],
            correctOptionIndex: typeof q.correctOptionIndex === 'number' ? q.correctOptionIndex : 0,
          })),
        );
      } else {
        setTestTitle('');
        setQuestions([{ questionText: '', options: ['', '', '', ''], correctOptionIndex: 0 }]);
      }
    } catch {
      setTestTitle('');
      setQuestions([{ questionText: '', options: ['', '', '', ''], correctOptionIndex: 0 }]);
    }
  };

  const handleSaveTest = async (publish: boolean) => {
    if (!testModuleId) return;
    setError('');
    setSuccess('');
    if (!testTitle.trim()) {
      setError('Assessment title is required.');
      return;
    }
    if (publish && questions.length !== 10) {
      setError('Exactly 10 questions are required to publish an assessment.');
      return;
    }
    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].questionText.trim()) {
        setError(`Question ${i + 1} text cannot be empty.`);
        return;
      }
      if (questions[i].options.some((o) => !o.trim())) {
        setError(`All 4 options (A, B, C, D) are required for Question ${i + 1}.`);
        return;
      }
    }
    try {
      await apiClient.put(`/lms/modules/${testModuleId}/test`, {
        title: testTitle.trim(),
        isPublished: publish,
        questions,
      });
      setTestModuleId(null);
      setSuccess(publish ? '10-question assessment published.' : 'Assessment draft saved.');
      loadLms();
    } catch (e: any) {
      setError(e?.message || 'Failed to save module test.');
    }
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            Batch-wise LMS Manager
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize modules, chapters, video lessons, PDFs, and 10-question module tests.
          </p>
        </div>
        <select
          className="rounded-md border bg-background px-3 py-2 text-sm"
          value={selectedBatchId}
          onChange={(e) => setSelectedBatchId(e.target.value)}
        >
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} ({b.code})
            </option>
          ))}
        </select>
      </div>

      {error && <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}
      {success && <div className="rounded-md bg-emerald-500/10 p-3 text-sm text-emerald-700">{success}</div>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add New Module</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Input
            placeholder="Module title (e.g. Module 1: Fundamentals)"
            value={newModuleTitle}
            onChange={(e) => setNewModuleTitle(e.target.value)}
          />
          <Button onClick={handleCreateModule}>
            <Plus className="mr-1 h-4 w-4" /> Add Module
          </Button>
        </CardContent>
      </Card>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading batch LMS...</p>
      ) : (
        <div className="space-y-4">
          {(lmsData?.modules || []).map((mod) => (
            <Card key={mod.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg">
                    Module {mod.orderIndex}: {mod.title}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {mod.test ? `Test: ${mod.test.title} (${mod.test.isPublished ? 'Published' : 'Draft'})` : 'No test configured'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => openTestBuilder(mod.id)}>
                    <ClipboardList className="mr-1 h-4 w-4" /> Manage Assessment
                  </Button>
                  {isAdmin && (
                    <Button size="sm" variant="destructive" onClick={() => handleDeleteModule(mod.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="New chapter title..."
                    value={newChapterTitles[mod.id] || ''}
                    onChange={(e) =>
                      setNewChapterTitles((prev) => ({ ...prev, [mod.id]: e.target.value }))
                    }
                  />
                  <Button size="sm" onClick={() => handleCreateChapter(mod.id)}>
                    <Plus className="mr-1 h-4 w-4" /> Add Chapter
                  </Button>
                </div>

                {mod.chapters.map((ch) => (
                  <div key={ch.id} className="rounded-md border p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold">
                        Chapter {ch.orderIndex}: {ch.title}
                      </h4>
                      {isAdmin && (
                        <Button size="sm" variant="ghost" onClick={() => handleDeleteChapter(ch.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>

                    <div className="space-y-1">
                      {ch.materials.map((m) => (
                        <div key={m.id} className="flex items-center justify-between rounded bg-muted/40 px-3 py-2 text-sm">
                          <span className="flex items-center gap-2">
                            {m.type === 'VIDEO' ? <Video className="h-4 w-4 text-blue-600" /> : <FileText className="h-4 w-4 text-rose-600" />}
                            {m.title} ({m.fileName})
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {(m.fileSizeBytes / 1024 / 1024).toFixed(2)} MB
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
                      <Input
                        className="max-w-xs"
                        placeholder="Material title"
                        value={uploadTitle}
                        onChange={(e) => setUploadTitle(e.target.value)}
                      />
                      <select
                        className="rounded-md border bg-background px-2 py-2 text-sm"
                        value={uploadType}
                        onChange={(e) => setUploadType(e.target.value as 'VIDEO' | 'PDF')}
                      >
                        <option value="VIDEO">Video (MP4/WEBM/MOV)</option>
                        <option value="PDF">PDF Document</option>
                      </select>
                      <Input
                        type="file"
                        className="max-w-xs"
                        accept={uploadType === 'VIDEO' ? '.mp4,.webm,.mov' : '.pdf'}
                        onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                      />
                      <Button
                        size="sm"
                        disabled={uploadingChapterId === ch.id}
                        onClick={() => handleUploadMaterial(ch.id)}
                      >
                        <Upload className="mr-1 h-4 w-4" />
                        {uploadingChapterId === ch.id ? 'Uploading...' : 'Upload'}
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {testModuleId && (
        <Card className="border-primary">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Manual MCQ Assessment Builder ({questions.length}/10 Questions)</CardTitle>
            {questions.length < 10 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setQuestions((prev) => [
                    ...prev,
                    { questionText: '', options: ['', '', '', ''], correctOptionIndex: 0 },
                  ])
                }
              >
                <Plus className="mr-1 h-4 w-4" /> Add Question
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              value={testTitle}
              onChange={(e) => setTestTitle(e.target.value)}
              placeholder="Assessment Title (e.g. Module 1 Assessment)"
            />
            {questions.map((q, idx) => (
              <div key={idx} className="rounded border p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">Question {idx + 1}</span>
                  {questions.length > 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
                <Input
                  value={q.questionText}
                  onChange={(e) => {
                    const copy = [...questions];
                    copy[idx] = { ...copy[idx], questionText: e.target.value };
                    setQuestions(copy);
                  }}
                  placeholder={`Enter question ${idx + 1} text...`}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(['A', 'B', 'C', 'D'] as const).map((label, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 cursor-pointer shrink-0 text-xs font-medium">
                        <input
                          type="radio"
                          name={`correct-${idx}`}
                          aria-label={`Question ${idx + 1} Option ${label} correct`}
                          className="h-4 w-4 cursor-pointer accent-primary"
                          checked={q.correctOptionIndex === oIdx}
                          onChange={() =>
                            setQuestions((prev) =>
                              prev.map((item, qIdx) =>
                                qIdx === idx ? { ...item, correctOptionIndex: oIdx } : item,
                              ),
                            )
                          }
                        />
                        <span>{label}</span>
                      </label>
                      <Input
                        className="flex-1"
                        value={q.options[oIdx] || ''}
                        placeholder={`Option ${label}`}
                        onChange={(e) => {
                          const val = e.target.value;
                          setQuestions((prev) =>
                            prev.map((item, qIdx) => {
                              if (qIdx !== idx) return item;
                              const opts = [...item.options];
                              opts[oIdx] = val;
                              return { ...item, options: opts };
                            }),
                          );
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => handleSaveTest(false)}>
                Save Draft
              </Button>
              <Button onClick={() => handleSaveTest(true)} disabled={questions.length !== 10}>
                <CheckCircle2 className="mr-1 h-4 w-4" /> Publish Assessment (10/10 Questions)
              </Button>
              <Button variant="ghost" onClick={() => setTestModuleId(null)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      {isAdmin && selectedBatchId && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Student Progress Management (Admin Only)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                className="rounded-md border bg-background px-3 py-2 text-sm"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
              >
                {enrolledStudents.length === 0 ? (
                  <option value="">No enrolled students</option>
                ) : (
                  enrolledStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentCode})
                    </option>
                  ))
                )}
              </select>
            </div>

            {studentProgress.length > 0 && (
              <div className="space-y-2">
                {studentProgress.map((mp) => (
                  <div
                    key={mp.moduleId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
                  >
                    <div>
                      <div className="font-semibold">
                        Module {mp.orderIndex}: {mp.title}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Chapters: {mp.completedChapters}/{mp.totalChapters} •{' '}
                        {mp.isCompleted ? 'Completed' : mp.isUnlocked ? 'Unlocked' : 'Locked'}
                        {mp.lastAttempt ? ` • Last Score: ${mp.lastAttempt.score}/10` : ''}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirmResetModule(mp)}
                    >
                      Reset Module Progress
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {confirmResetModule && (
              <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 space-y-2 text-sm">
                <p className="font-medium text-destructive">
                  Confirm reset for Module {confirmResetModule.orderIndex} ({confirmResetModule.title})?
                  This resets chapter completion to 0/{confirmResetModule.totalChapters} and locks subsequent modules.
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleResetModuleProgress(confirmResetModule)}
                  >
                    Confirm Reset
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmResetModule(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
