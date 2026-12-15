'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout';
import { academicService, CourseSummary, BatchSummary } from '@/lib/api/academic';
import {
  GraduationCap,
  Calendar,
  Clock,
  PlusCircle,
  RefreshCw,
  Info,
  AlertCircle,
  CheckCircle2,
  FileText,
  MapPin,
  X
} from 'lucide-react';

interface ExamScheduleItem {
  id: string;
  title: string;
  courseTitle: string;
  batchCode: string;
  date: string;
  time: string;
  durationMinutes: number;
  maxMarks: number;
  passingMarks: number;
  room: string;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
}

export default function AcademicExamsPage() {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('ALL');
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
  const [examTitle, setExamTitle] = useState('');
  const [formBatchId, setFormBatchId] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examTime, setExamTime] = useState('10:00');
  const [duration, setDuration] = useState('120');
  const [maxMarks, setMaxMarks] = useState('100');
  const [passMarks, setPassMarks] = useState('40');
  const [venue, setVenue] = useState('Exam Hall 1');

  // Persisted scheduled items
  const [exams, setExams] = useState<ExamScheduleItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [coursesRes, batchesRes, examsRes] = await Promise.all([
        academicService.listCourses({ limit: 50 }),
        academicService.listBatches({ limit: 50 }),
        academicService.listExamSessions(),
      ]);
      setCourses(coursesRes.data);
      setBatches(batchesRes.data);
      setExams(
        examsRes.map((ex: any) => ({
          id: ex.id,
          title: ex.title,
          courseTitle: ex.courseTitle || 'Course Assessment',
          batchCode: ex.batchCode || 'BATCH',
          date: ex.examDate,
          time: ex.startTime,
          durationMinutes: ex.durationMinutes,
          maxMarks: ex.maxMarks,
          passingMarks: ex.passingMarks,
          room: ex.venue,
          status: ex.status || 'SCHEDULED',
        })),
      );
      if (batchesRes.data.length > 0 && !formBatchId) {
        setFormBatchId(batchesRes.data[0].id);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load courses and cohorts');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim() || !formBatchId || !examDate) {
      setFormError('Please fill out all required exam fields (Title, Cohort, and Date).');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      const created = await academicService.createExamSession({
        title: examTitle.trim(),
        batchId: formBatchId,
        examDate,
        startTime: examTime,
        durationMinutes: parseInt(duration, 10) || 120,
        maxMarks: parseInt(maxMarks, 10) || 100,
        passingMarks: parseInt(passMarks, 10) || 40,
        venue: venue.trim() || 'Exam Hall 1',
      });
      setIsModalOpen(false);
      setExamTitle('');
      setExamDate('');
      setToast({
        type: 'success',
        message: `Exam "${created.title}" successfully scheduled for cohort ${created.batchCode}.`,
      });
      await loadData();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to schedule exam session.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredExams =
    selectedBatchId === 'ALL'
      ? exams
      : exams.filter((ex) => {
          const matched = batches.find((b) => b.id === selectedBatchId);
          return matched ? ex.batchCode === matched.batchCode : true;
        });

  return (
    <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY']}>
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Examination Scheduling
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Mid-term tests, final evaluations, practical viva schedules, and proctor assignments.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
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
              Schedule Exam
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

        {/* Cohort Filter */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-card p-4 rounded-xl border border-border shadow-xs">
          <div className="flex items-center gap-3">
            <label htmlFor="filter-batch" className="text-xs font-semibold text-foreground uppercase tracking-wider">
              Filter By Cohort:
            </label>
            <select
              id="filter-batch"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:border-seg-plum focus:outline-hidden"
            >
              <option value="ALL">All Batches & Programs</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchCode} — {b.name}
                </option>
              ))}
            </select>
          </div>

          <span className="text-xs text-muted-foreground">
            Showing {filteredExams.length} scheduled exam sessions
          </span>
        </div>

        {/* Scheduled Exams List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredExams.map((ex) => (
            <div
              key={ex.id}
              className="rounded-xl border border-border bg-card p-5 shadow-xs hover:border-seg-plum/40 transition-all space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="inline-flex rounded-md bg-seg-plum/10 px-2 py-0.5 text-[11px] font-semibold text-seg-plum mb-1.5">
                    {ex.batchCode}
                  </span>
                  <h3 className="text-base font-bold text-foreground">{ex.title}</h3>
                  <p className="text-xs text-muted-foreground">{ex.courseTitle}</p>
                </div>
                <span className="inline-flex rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  {ex.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs border-t border-b border-border/60 py-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="h-4 w-4 text-seg-plum" />
                  <span>{ex.date}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="h-4 w-4 text-seg-orange" />
                  <span>{ex.time} ({ex.durationMinutes} mins)</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4 text-emerald-600" />
                  <span>{ex.room}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <FileText className="h-4 w-4 text-sky-600" />
                  <span>Passing: {ex.passingMarks} / {ex.maxMarks}</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-muted-foreground">Admit cards published</span>
                <button
                  onClick={() =>
                    setToast({
                      type: 'info',
                      message: `Seating docket downloaded for "${ex.title}" (${ex.room}).`,
                    })
                  }
                  className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                >
                  View Sitting Plan
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Schedule Exam Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="w-full max-w-lg rounded-xl border border-border bg-card shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-6 py-4 bg-muted/30">
                <h3 className="text-base font-bold text-foreground">Schedule Examination</h3>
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

              <form onSubmit={handleCreateExam} className="p-6 space-y-4 text-xs">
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
                  <label className="block font-semibold text-foreground mb-1">
                    Exam Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Final Practical Evaluation"
                    value={examTitle}
                    onChange={(e) => setExamTitle(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-foreground mb-1">
                    Target Cohort *
                  </label>
                  <select
                    value={formBatchId}
                    onChange={(e) => setFormBatchId(e.target.value)}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                  >
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.batchCode} — {b.name} ({b.course?.title || 'Course'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-foreground mb-1">Date *</label>
                    <input
                      type="date"
                      required
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-foreground mb-1">Time</label>
                    <input
                      type="time"
                      value={examTime}
                      onChange={(e) => setExamTime(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-foreground mb-1">Duration (min)</label>
                    <input
                      type="number"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-foreground mb-1">Max Marks</label>
                    <input
                      type="number"
                      value={maxMarks}
                      onChange={(e) => setMaxMarks(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-foreground mb-1">Passing</label>
                    <input
                      type="number"
                      value={passMarks}
                      onChange={(e) => setPassMarks(e.target.value)}
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-foreground mb-1">Exam Venue</label>
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="e.g. Auditorium / Lab 3"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-seg-plum px-4 py-2 text-xs font-semibold text-white hover:bg-seg-plum/90"
                  >
                    Confirm Schedule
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
