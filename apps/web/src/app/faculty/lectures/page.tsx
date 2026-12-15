'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { FacultyShell } from '@/components/faculty-layout/faculty-shell';
import { facultyApiService } from '@/lib/api/faculty';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PresentationViewerModal } from '@/components/faculty-layout/presentation-viewer-modal';
import { apiClient } from '@/lib/api/client';
import { AlertCircle, CheckCircle2, Presentation, RefreshCw, Upload } from 'lucide-react';

export default function FacultyLecturesPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [records, setRecords] = useState<any[]>([]);
  const [batchId, setBatchId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [topic, setTopic] = useState('');
  const [moduleName, setModuleName] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [description, setDescription] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [coursePlan, setCoursePlan] = useState<{
    totalDays: number;
    completedDays: number;
    progressPercentage: number;
    days: any[];
  } | null>(null);
  const [completingDayId, setCompletingDayId] = useState<string | null>(null);
  const [viewerDayId, setViewerDayId] = useState<string | null>(null);
  const [viewerAttachmentId, setViewerAttachmentId] = useState<string | null>(null);
  const [uploadingDayId, setUploadingDayId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    const [bRes, rRes] = await Promise.allSettled([
      facultyApiService.getMyBatches(),
      facultyApiService.getLectureRecords(),
    ]);

    if (bRes.status === 'fulfilled') {
      setBatches(bRes.value || []);
      if (bRes.value?.length > 0 && !batchId) {
        setBatchId(bRes.value[0].id);
      }
    } else {
      setError(bRes.reason?.message || 'Failed to load assigned batches.');
    }

    if (rRes.status === 'fulfilled') {
      setRecords(rRes.value || []);
    } else if (bRes.status === 'fulfilled') {
      setError(rRes.reason?.message || 'Failed to load lecture records.');
    }

    setIsLoading(false);
  }, [batchId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadCoursePlan = useCallback(async () => {
    if (!batchId) {
      setCoursePlan(null);
      return;
    }
    try {
      const cp = await facultyApiService.getCoursePlan(batchId);
      setCoursePlan(cp);
    } catch {
      setCoursePlan(null);
    }
  }, [batchId]);

  useEffect(() => {
    loadCoursePlan();
  }, [loadCoursePlan]);

  const handleMarkDayCompleted = async (dayId: string) => {
    setCompletingDayId(dayId);
    setError(null);
    setSuccess(null);
    try {
      await facultyApiService.markCoursePlanDayCompleted(dayId);
      setSuccess('Course plan day marked as completed.');
      await loadCoursePlan();
    } catch (err: any) {
      setError(err?.message || 'Failed to update course plan day.');
    } finally {
      setCompletingDayId(null);
    }
  };

  const handleFacultyPptUpload = async (dayId: string, file: File | null) => {
    if (!file) return;
    setUploadingDayId(dayId);
    setError(null);
    setSuccess(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiClient.post(`/faculty/course-plan/${dayId}/ppts`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSuccess(`Uploaded ${file.name} successfully.`);
      await loadCoursePlan();
    } catch (err: any) {
      setError(err?.message || 'Failed to upload presentation.');
    } finally {
      setUploadingDayId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setError(null);
    setSuccess(null);

    if (!batchId) {
      setError('Please select an assigned batch.');
      return;
    }
    if (!topic.trim()) {
      setError('Topic taught is required.');
      return;
    }
    const mins = Number(durationMinutes);
    if (!Number.isFinite(mins) || mins < 1) {
      setError('Duration must be a positive number of minutes.');
      return;
    }

    setIsSaving(true);
    try {
      await facultyApiService.createLectureRecord({
        batchId,
        date,
        topic: topic.trim(),
        moduleName: moduleName.trim() || undefined,
        durationMinutes: mins,
        description: description.trim() || undefined,
        remarks: remarks.trim() || undefined,
      });
      setTopic('');
      setModuleName('');
      setDescription('');
      setRemarks('');
      setSuccess('Lecture record saved successfully.');
      await loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to save lecture record.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FacultyShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Lecture Topics &amp; Class Records</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Select an assigned batch, enter the topic taught and duration, and save to maintain your class history.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadAll} disabled={isLoading} className="text-xs h-8 self-start sm:self-auto">
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex items-center justify-between gap-2">
            <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{error}</span>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={loadAll}>Retry</Button>
          </div>
        )}
        {success && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />{success}
          </div>
        )}

        <Card>
          <CardHeader><CardTitle className="text-sm">Record New Lecture</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[11px] font-medium block mb-1">Assigned Batch *</label>
                <select
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="h-9 w-full rounded-md border bg-background px-3"
                  required
                >
                  <option value="">
                    {isLoading
                      ? 'Loading assigned batches...'
                      : batches.length === 0
                        ? 'No batches assigned. Please contact Admin.'
                        : 'Select an assigned batch...'}
                  </option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.batchCode}) — {b.course?.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Lecture Date *</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Topic Taught *</label>
                <Input placeholder="e.g. React Server Components" value={topic} onChange={(e) => setTopic(e.target.value)} required />
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Chapter / Module</label>
                <Input placeholder="e.g. Module 3" value={moduleName} onChange={(e) => setModuleName(e.target.value)} />
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Duration (minutes) *</label>
                <Input type="number" value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} min={1} max={600} required />
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Additional Remarks</label>
                <Input placeholder="Optional remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-medium block mb-1">Lecture Description / Notes</label>
                <Input placeholder="Key concepts covered, homework references, etc." value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" size="sm" disabled={isSaving || batches.length === 0} className="bg-seg-plum text-white">
                  {isSaving ? 'Saving Lecture Record...' : 'Save Lecture Record'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Day-Wise Course Plan</CardTitle>
            {coursePlan && (
              <span className="text-xs font-semibold text-seg-plum">
                {coursePlan.completedDays}/{coursePlan.totalDays} Days ({coursePlan.progressPercentage}%)
              </span>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {coursePlan && coursePlan.totalDays > 0 && (
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-seg-plum transition-all"
                  style={{ width: `${coursePlan.progressPercentage}%` }}
                />
              </div>
            )}
            {!batchId ? (
              <p className="text-xs text-muted-foreground">Select a batch to view its day-wise course plan.</p>
            ) : !coursePlan || coursePlan.days.length === 0 ? (
              <p className="text-xs text-muted-foreground">No day-wise course plan configured for this batch.</p>
            ) : (
              <div className="space-y-2">
                {coursePlan.days.map((day) => {
                  const attachments = day.pptAttachments || [];
                  return (
                    <div key={day.id} className="rounded-lg border p-3 text-xs space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setViewerAttachmentId(null);
                            setViewerDayId(day.id);
                          }}
                          className="text-left flex-1 cursor-pointer hover:text-seg-plum transition-colors"
                        >
                          <p className="font-semibold flex items-center gap-1.5">
                            Day {day.dayNumber} — {day.topic}
                          </p>
                          {day.moduleName && <p className="text-muted-foreground">Module: {day.moduleName}</p>}
                          {day.description && <p className="text-foreground/80 mt-0.5">{day.description}</p>}
                        </button>
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer hover:bg-muted">
                            <Upload className="h-3 w-3 text-seg-plum" />
                            {uploadingDayId === day.id ? 'Uploading...' : 'Add PPT'}
                            <input
                              type="file"
                              accept=".ppt,.pptx"
                              className="hidden"
                              disabled={uploadingDayId === day.id}
                              onChange={(e) => handleFacultyPptUpload(day.id, e.target.files?.[0] || null)}
                            />
                          </label>
                          {day.isCompleted ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                            </span>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              disabled={completingDayId === day.id}
                              onClick={() => handleMarkDayCompleted(day.id)}
                            >
                              {completingDayId === day.id ? 'Saving...' : 'Mark as Completed'}
                            </Button>
                          )}
                        </div>
                      </div>
                      {attachments.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-border/50">
                          {attachments.map((att: any) => (
                            <button
                              key={att.id}
                              type="button"
                              onClick={() => {
                                setViewerDayId(null);
                                setViewerAttachmentId(att.id);
                              }}
                              className="inline-flex items-center gap-1 rounded bg-seg-plum/10 px-2 py-1 text-[11px] text-seg-plum hover:bg-seg-plum/20 cursor-pointer"
                            >
                              <Presentation className="h-3 w-3" /> {att.fileName}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Previous Lecture Records</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {isLoading ? (
              <p className="text-xs text-muted-foreground">Loading lecture records...</p>
            ) : records.length === 0 ? (
              <p className="text-xs text-muted-foreground">No lecture records found for your assigned batches.</p>
            ) : (
              records.map((r) => (
                <div key={r.id} className="rounded-lg border p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{r.topic}</p>
                    <p className="text-muted-foreground">{r.batch?.name} • {r.moduleName || 'General'} • {r.durationMinutes} mins</p>
                    {r.description && <p className="mt-1 text-foreground/80">{r.description}</p>}
                  </div>
                  <span className="text-muted-foreground">{new Date(r.date).toLocaleDateString()}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
      {(viewerDayId || viewerAttachmentId) && (
        <PresentationViewerModal
          dayId={viewerDayId}
          attachmentId={viewerAttachmentId}
          onClose={() => {
            setViewerDayId(null);
            setViewerAttachmentId(null);
          }}
        />
      )}
    </FacultyShell>
  );
}
