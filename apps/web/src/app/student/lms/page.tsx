'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { apiClient } from '@/lib/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Lock,
  Unlock,
  CheckCircle2,
  PlayCircle,
  FileText,
  Award,
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Download,
  RefreshCw,
  BookOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';

export default function StudentLmsPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [enrolmentsLoading, setEnrolmentsLoading] = useState(true);
  const [lmsLoading, setLmsLoading] = useState(true);
  const [lmsData, setLmsData] = useState<any>(null);
  const lmsRequestIdRef = useRef(0);
  const [activeMaterial, setActiveMaterial] = useState<any>(null);
  const [mediaUrl, setMediaUrl] = useState<string>('');
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [activeTestModule, setActiveTestModule] = useState<any>(null);
  const [testQuestions, setTestQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<number[]>(new Array(10).fill(-1));
  const [testResult, setTestResult] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setEnrolmentsLoading(true);
    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const requestedBatchId = params?.get('batchId');
    apiClient
      .get<any>('/student-portal/dashboard')
      .then((res: any) => {
        if (!active) return;
        const payload = res?.data ?? res;
        const enrolments = payload?.enrolments || [];
        const list = enrolments.map((e: any) => e.batch).filter(Boolean);
        setBatches(list);
        if (requestedBatchId && list.some((b: any) => b.id === requestedBatchId)) {
          setSelectedBatchId(requestedBatchId);
        } else if (list.length > 0) {
          setSelectedBatchId((prev) => prev || list[0].id);
        } else {
          setLmsLoading(false);
        }
      })
      .catch((e: any) => {
        if (!active) return;
        setError(e?.message || 'Failed to load your enrolled batches.');
        setLmsLoading(false);
      })
      .finally(() => {
        if (active) setEnrolmentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadLms = useCallback(async () => {
    if (!selectedBatchId) return;
    const reqId = ++lmsRequestIdRef.current;
    setLmsLoading(true);
    setError('');
    try {
      const res: any = await apiClient.get<any>(`/lms/batches/${selectedBatchId}`);
      if (reqId !== lmsRequestIdRef.current) return;
      const data = res?.data ?? res;
      setLmsData(data);
      const initialExpanded: Record<string, boolean> = {};
      (data?.modules || []).forEach((m: any) => {
        if (m.isUnlocked) initialExpanded[m.id] = true;
      });
      setExpandedModules((prev) => ({ ...initialExpanded, ...prev }));
    } catch (e: any) {
      if (reqId !== lmsRequestIdRef.current) return;
      setError(e?.message || 'Failed to load your batch courses.');
    } finally {
      if (reqId === lmsRequestIdRef.current) {
        setLmsLoading(false);
      }
    }
  }, [selectedBatchId]);

  useEffect(() => {
    loadLms();
  }, [loadLms]);

  const openMaterial = async (mat: any) => {
    setActiveTestModule(null);
    setActiveMaterial(mat);
    setMediaUrl('');
    setMediaError('');
    setMediaLoading(true);
    try {
      const res: any = await apiClient.get<any>(`/lms/materials/${mat.id}/access-url`);
      const payload = res?.data ?? res;
      setMediaUrl(payload?.url || '');
    } catch (e: any) {
      setMediaError(e?.message || 'Unable to load media. Please retry.');
    } finally {
      setMediaLoading(false);
    }
  };

  const handleCompleteMaterial = async (materialId: string) => {
    try {
      await apiClient.post(`/lms/materials/${materialId}/complete`, {});
      setActiveMaterial((prev: any) =>
        prev?.id === materialId ? { ...prev, isCompleted: true } : prev,
      );
      loadLms();
    } catch (e: any) {
      setError(e?.message || 'Failed to mark material completed.');
    }
  };

  const handleOpenTest = async (mod: any) => {
    setError('');
    setActiveMaterial(null);
    setTestResult(null);
    try {
      const test: any = await apiClient.get<any>(`/lms/modules/${mod.id}/test`);
      const testData = test?.data ?? test;
      setActiveTestModule(mod);
      setTestQuestions(testData?.questions || []);
      setAnswers(new Array(10).fill(-1));
    } catch (e: any) {
      setError(e?.message || 'Test is not available yet.');
    }
  };

  const handleSubmitTest = async () => {
    if (!activeTestModule) return;
    if (answers.some((a) => a < 0)) {
      setError('Please select an answer for all 10 questions before submitting.');
      return;
    }
    try {
      const res: any = await apiClient.post<any>(`/lms/modules/${activeTestModule.id}/test/submit`, {
        answers,
      });
      setTestResult(res?.data ?? res);
      loadLms();
    } catch (e: any) {
      setError(e?.message || 'Failed to submit test.');
    }
  };

  const allUnlockedMaterials: any[] = [];
  (lmsData?.modules || []).forEach((m: any) => {
    if (!m.isUnlocked) return;
    (m.chapters || []).forEach((c: any) => {
      (c.materials || []).forEach((mat: any) => {
        allUnlockedMaterials.push(mat);
      });
    });
  });

  const currentIdx = activeMaterial
    ? allUnlockedMaterials.findIndex((m) => m.id === activeMaterial.id)
    : -1;
  const prevMaterial = currentIdx > 0 ? allUnlockedMaterials[currentIdx - 1] : null;
  const nextMaterial =
    currentIdx >= 0 && currentIdx < allUnlockedMaterials.length - 1
      ? allUnlockedMaterials[currentIdx + 1]
      : null;

  const handleContinueLearning = () => {
    const nextPending = allUnlockedMaterials.find((m) => !m.isCompleted) || allUnlockedMaterials[0];
    if (nextPending) openMaterial(nextPending);
  };

  const totalModules = (lmsData?.modules || []).length;
  const completedModules = (lmsData?.modules || []).filter((m: any) => m.isCompleted).length;
  const currentModule =
    (lmsData?.modules || []).find((m: any) => m.isUnlocked && !m.isCompleted) ||
    (lmsData?.modules || [])[0];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* SEG Academy Branded Header */}
      <header className="border-b bg-[#55225c] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#fbb019]">
              <BookOpen className="h-4 w-4" />
              <span>SEG Academy Learning</span>
            </div>
            <h1 className="text-lg font-bold sm:text-xl">
              {lmsData?.course?.title || 'My Learning Dashboard'}
            </h1>
            {lmsData?.batch?.name && (
              <p className="text-xs text-white/80">Batch: {lmsData.batch.name}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {batches.length > 1 && (
              <select
                aria-label="Select enrolled batch"
                className="rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white"
                value={selectedBatchId}
                onChange={(e) => setSelectedBatchId(e.target.value)}
              >
                {batches.map((b) => (
                  <option key={b.id} value={b.id} className="text-slate-900">
                    {b.name}
                  </option>
                ))}
              </select>
            )}
            <Link href="/student/courses">
              <Button size="sm" variant="secondary" className="text-xs">
                <ArrowLeft className="mr-1 h-3.5 w-3.5" /> Back to My Courses &amp; Batches
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* Course Progress Overview */}
        {lmsData && (
          <Card className="border-slate-200 shadow-xs">
            <CardContent className="grid gap-4 pt-5 sm:grid-cols-4 sm:items-center">
              <div className="sm:col-span-2 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="text-slate-700">Overall Course Progress</span>
                  <span className="font-bold text-[#55225c]">
                    {lmsData.overallProgressPercent || 0}% ({lmsData.completedChapters || 0}/{lmsData.totalChapters || 0} chapters)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-[#f37032] transition-all"
                    style={{ width: `${lmsData.overallProgressPercent || 0}%` }}
                  />
                </div>
              </div>
              <div className="text-xs text-slate-600">
                <div>Modules: <strong className="text-slate-900">{completedModules}/{totalModules}</strong></div>
                <div className="truncate">Current: <strong className="text-slate-900">{currentModule?.title || '—'}</strong></div>
              </div>
              <div className="flex justify-end gap-2">
                {allUnlockedMaterials.length > 0 && (
                  <Button
                    size="sm"
                    onClick={handleContinueLearning}
                    className="bg-[#f37032] hover:bg-[#d95f24] text-white"
                  >
                    Continue Learning
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSidebarOpen((v) => !v)}
                  aria-label="Toggle curriculum sidebar"
                >
                  {sidebarOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        <div className={`grid gap-5 ${sidebarOpen ? 'lg:grid-cols-3' : 'lg:grid-cols-1'}`}>
          {/* Main Content Area (Player / PDF / Test) */}
          <div className={sidebarOpen ? 'lg:col-span-2 space-y-4' : 'space-y-4'}>
            {activeMaterial ? (
              <Card className="border-slate-200 shadow-xs">
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b pb-3">
                  <div>
                    <CardTitle className="text-base">{activeMaterial.title}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {activeMaterial.fileName} • {(activeMaterial.fileSizeBytes / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeMaterial.type === 'VIDEO' && (
                      <select
                        aria-label="Playback speed"
                        className="rounded border px-2 py-1 text-xs"
                        value={playbackRate}
                        onChange={(e) => {
                          const rate = Number(e.target.value);
                          setPlaybackRate(rate);
                          if (videoRef.current) videoRef.current.playbackRate = rate;
                        }}
                      >
                        {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                          <option key={r} value={r}>{r}x</option>
                        ))}
                      </select>
                    )}
                    {!activeMaterial.isCompleted && !mediaError && mediaUrl && (
                      <Button
                        size="sm"
                        onClick={() => handleCompleteMaterial(activeMaterial.id)}
                        className="bg-[#55225c] hover:bg-[#441b4a] text-white"
                      >
                        <CheckCircle2 className="mr-1 h-4 w-4" /> Mark as Completed
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  {mediaLoading ? (
                    <div className="flex aspect-video items-center justify-center rounded-lg bg-slate-900 text-sm text-white">
                      Loading secure media stream...
                    </div>
                  ) : mediaError ? (
                    <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center">
                      <AlertCircle className="h-8 w-8 text-destructive" />
                      <p className="text-sm font-medium text-destructive">{mediaError}</p>
                      <p className="text-xs text-muted-foreground">
                        Recommended format: MP4 (H.264 video + AAC audio).
                      </p>
                      <Button size="sm" variant="outline" onClick={() => openMaterial(activeMaterial)}>
                        <RefreshCw className="mr-1 h-3.5 w-3.5" /> Retry
                      </Button>
                    </div>
                  ) : activeMaterial.type === 'VIDEO' ? (
                    <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
                      <video
                        ref={videoRef}
                        controls
                        playsInline
                        className="h-full w-full"
                        src={mediaUrl}
                        onLoadedMetadata={() => {
                          if (videoRef.current) {
                            videoRef.current.playbackRate = playbackRate;
                            const saved = localStorage.getItem(`lms_pos_${activeMaterial.id}`);
                            if (saved && Number(saved) > 0) {
                              videoRef.current.currentTime = Number(saved);
                            }
                          }
                        }}
                        onTimeUpdate={() => {
                          if (videoRef.current) {
                            localStorage.setItem(
                              `lms_pos_${activeMaterial.id}`,
                              String(Math.floor(videoRef.current.currentTime)),
                            );
                          }
                        }}
                        onError={() =>
                          setMediaError(
                            'Video codec/format not supported by this browser. Please upload MP4 (H.264 + AAC).',
                          )
                        }
                        onEnded={() => handleCompleteMaterial(activeMaterial.id)}
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <iframe
                        title={activeMaterial.title}
                        src={mediaUrl}
                        className="h-[520px] w-full rounded-lg border"
                      />
                      <div className="flex justify-end">
                        <a href={mediaUrl} target="_blank" rel="noreferrer">
                          <Button size="sm" variant="outline">
                            <Download className="mr-1 h-4 w-4" /> Open / Download PDF
                          </Button>
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Lesson Navigation */}
                  <div className="flex items-center justify-between border-t pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!prevMaterial}
                      onClick={() => prevMaterial && openMaterial(prevMaterial)}
                    >
                      <ChevronLeft className="mr-1 h-4 w-4" /> Previous Lesson
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!nextMaterial}
                      onClick={() => nextMaterial && openMaterial(nextMaterial)}
                    >
                      Next Lesson <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : activeTestModule ? (
              <Card className="border-[#55225c]/30 shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between border-b">
                  <CardTitle className="text-base">
                    Module {activeTestModule.orderIndex} Assessment (80% / 8+ of 10 Required)
                  </CardTitle>
                  <Button size="sm" variant="outline" onClick={() => setActiveTestModule(null)}>
                    Close
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  {testResult && (
                    <div
                      className={`rounded-md p-3 text-sm font-medium ${
                        testResult.passed
                          ? 'bg-emerald-500/10 text-emerald-700'
                          : 'bg-destructive/10 text-destructive'
                      }`}
                    >
                      Score: {testResult.score}/10 ({testResult.percentage ?? Math.round((testResult.score / 10) * 100)}%) —{' '}
                      {testResult.passed
                        ? 'PASSED! Next module unlocked.'
                        : 'Not passed. Review your answers and retry.'}
                    </div>
                  )}
                  {testQuestions.map((q, idx) => (
                    <div key={q.id} className="rounded-lg border p-3 space-y-2">
                      <p className="text-sm font-medium">
                        {idx + 1}. {q.questionText}
                      </p>
                      <div className="space-y-1">
                        {q.options.map((opt: string, oIdx: number) => (
                          <label key={oIdx} className="flex cursor-pointer items-center gap-2 text-sm">
                            <input
                              type="radio"
                              name={`q-${idx}`}
                              checked={answers[idx] === oIdx}
                              onChange={() => {
                                const copy = [...answers];
                                copy[idx] = oIdx;
                                setAnswers(copy);
                              }}
                            />
                            {opt}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                  <Button
                    onClick={handleSubmitTest}
                    className="bg-[#55225c] hover:bg-[#441b4a] text-white"
                  >
                    Submit 10 Answers
                  </Button>
                </CardContent>
              </Card>
            ) : enrolmentsLoading || lmsLoading ? (
              <Card className="border-slate-200 p-8 space-y-4">
                <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="aspect-video w-full animate-pulse rounded-lg bg-slate-200" />
              </Card>
            ) : error ? (
              <Card className="border-destructive/30 p-8 text-center space-y-3">
                <AlertCircle className="mx-auto h-8 w-8 text-destructive" />
                <p className="text-sm font-medium text-destructive">{error}</p>
                <Button size="sm" variant="outline" onClick={loadLms}>
                  <RefreshCw className="mr-1 h-3.5 w-3.5" /> Retry
                </Button>
              </Card>
            ) : (
              <Card className="border-dashed p-10 text-center">
                <BookOpen className="mx-auto mb-3 h-10 w-10 text-[#55225c]/50" />
                <p className="text-sm font-semibold text-slate-800">
                  {allUnlockedMaterials.length > 0
                    ? 'Select a lesson from the curriculum or click Continue Learning'
                    : 'No learning materials published for this batch yet'}
                </p>
              </Card>
            )}
          </div>

          {/* Curriculum Sidebar */}
          {sidebarOpen && (
            <aside className="space-y-3">
              {(lmsData?.modules || []).map((mod: any) => {
                const isExpanded = !!expandedModules[mod.id];
                return (
                  <Card key={mod.id} className={!mod.isUnlocked ? 'opacity-65' : ''}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between p-4 text-left"
                      onClick={() =>
                        setExpandedModules((prev) => ({ ...prev, [mod.id]: !isExpanded }))
                      }
                    >
                      <div className="flex items-center gap-2">
                        {mod.isCompleted ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : mod.isUnlocked ? (
                          <Unlock className="h-4 w-4 text-[#55225c] shrink-0" />
                        ) : (
                          <Lock className="h-4 w-4 text-slate-400 shrink-0" />
                        )}
                        <span className="text-sm font-semibold">
                          Module {mod.orderIndex}: {mod.title}
                        </span>
                      </div>
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-slate-500" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-500" />
                      )}
                    </button>

                    {isExpanded && mod.isUnlocked && (
                      <CardContent className="space-y-3 border-t pt-3">
                        {(mod.chapters || []).map((ch: any) => (
                          <div key={ch.id} className="space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                              {ch.isCompleted && (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              )}
                              <span>
                                Chapter {ch.orderIndex}: {ch.title}
                              </span>
                            </div>
                            <div className="space-y-1 pl-2">
                              {(ch.materials || []).map((m: any) => {
                                const isActive = activeMaterial?.id === m.id;
                                return (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => openMaterial(m)}
                                    className={`flex w-full items-center justify-between rounded px-2.5 py-2 text-left text-xs transition ${
                                      isActive
                                        ? 'bg-[#55225c] text-white'
                                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                                    }`}
                                  >
                                    <span className="flex items-center gap-2 truncate">
                                      {m.type === 'VIDEO' ? (
                                        <PlayCircle className="h-3.5 w-3.5 shrink-0" />
                                      ) : (
                                        <FileText className="h-3.5 w-3.5 shrink-0" />
                                      )}
                                      <span className="truncate">{m.title}</span>
                                    </span>
                                    {m.isCompleted && (
                                      <CheckCircle2
                                        className={`h-3.5 w-3.5 shrink-0 ${
                                          isActive ? 'text-[#fbb019]' : 'text-emerald-600'
                                        }`}
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}

                        {mod.testAvailable && !mod.isCompleted && (
                          <Button
                            size="sm"
                            className="w-full bg-[#f37032] hover:bg-[#d95f24] text-white text-xs"
                            onClick={() => handleOpenTest(mod)}
                          >
                            <Award className="mr-1 h-3.5 w-3.5" /> Take Module Assessment
                          </Button>
                        )}
                      </CardContent>
                    )}
                  </Card>
                );
              })}
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}
