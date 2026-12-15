'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AppShell } from '@/components/layout';
import { academicService, BatchSummary, EnrolmentSummary } from '@/lib/api/academic';
import {
  GraduationCap,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Users,
  Award,
  Search,
  Filter
} from 'lucide-react';

interface StudentGradeRow {
  enrolmentId: string;
  studentId: string;
  studentCode: string;
  fullName: string;
  email: string;
  enrolmentStatus: string;
  scoreAssignment: string;
  scoreExam: string;
  finalGrade: string;
  isSaved?: boolean;
}

export default function AcademicGradingPage() {
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [currentBatch, setCurrentBatch] = useState<BatchSummary | null>(null);
  const [gradeRows, setGradeRows] = useState<StudentGradeRow[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fetchBatches = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await academicService.listBatches({ limit: 50 });
      setBatches(res.data);
      if (res.data.length > 0 && !selectedBatchId) {
        setSelectedBatchId(res.data[0].id);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load cohorts');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, []);

  const loadBatchRoster = useCallback(async (batchId: string) => {
    if (!batchId) return;
    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const batchData = await academicService.getBatchById(batchId);
      setCurrentBatch(batchData);

      const rows: StudentGradeRow[] = (batchData.enrolments || []).map((enr) => ({
        enrolmentId: enr.id,
        studentId: enr.studentId,
        studentCode: enr.student?.studentCode || '—',
        fullName: enr.student?.fullName || 'Student',
        email: enr.student?.email || '—',
        enrolmentStatus: enr.status,
        scoreAssignment: '85',
        scoreExam: '80',
        finalGrade: enr.finalGrade || calculateLetter(85, 80),
        isSaved: !!enr.finalGrade,
      }));

      setGradeRows(rows);
    } catch (err: any) {
      setError(err?.message || 'Failed to load batch student roster');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedBatchId) {
      loadBatchRoster(selectedBatchId);
    }
  }, [selectedBatchId, loadBatchRoster]);

  function calculateLetter(assignment: number, exam: number): string {
    const total = assignment * 0.4 + exam * 0.6;
    if (total >= 90) return 'A+';
    if (total >= 80) return 'A';
    if (total >= 70) return 'B+';
    if (total >= 60) return 'B';
    if (total >= 50) return 'C';
    return 'F';
  }

  const handleScoreChange = (
    enrolmentId: string,
    field: 'scoreAssignment' | 'scoreExam',
    value: string
  ) => {
    const num = parseFloat(value);
    if (value !== '' && (isNaN(num) || num < 0 || num > 100)) {
      return; // input boundary check
    }

    setGradeRows((prev) =>
      prev.map((row) => {
        if (row.enrolmentId !== enrolmentId) return row;
        const updated = { ...row, [field]: value };
        const asg = parseFloat(updated.scoreAssignment) || 0;
        const ex = parseFloat(updated.scoreExam) || 0;
        updated.finalGrade = calculateLetter(asg, ex);
        updated.isSaved = false;
        return updated;
      })
    );
  };

  const handleSaveGrade = async (row: StudentGradeRow) => {
    setIsSaving(true);
    setSuccessMessage(null);
    setError(null);
    try {
      await academicService.updateEnrolmentStatus(row.enrolmentId, {
        status: row.enrolmentStatus as any,
        finalGrade: row.finalGrade,
      });

      setGradeRows((prev) =>
        prev.map((r) => (r.enrolmentId === row.enrolmentId ? { ...r, isSaved: true } : r))
      );
      setSuccessMessage(`Grade ${row.finalGrade} successfully saved for ${row.fullName}.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to persist grade to database.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAllGrades = async () => {
    setIsSaving(true);
    setSuccessMessage(null);
    setError(null);
    try {
      for (const row of gradeRows) {
        await academicService.updateEnrolmentStatus(row.enrolmentId, {
          status: row.enrolmentStatus as any,
          finalGrade: row.finalGrade,
        });
      }
      setGradeRows((prev) => prev.map((r) => ({ ...r, isSaved: true })));
      setSuccessMessage('All cohort grades successfully submitted and saved.');
    } catch (err: any) {
      setError(err?.message || 'Failed to persist some grades.');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredRows = gradeRows.filter(
    (r) =>
      r.fullName.toLowerCase().includes(search.toLowerCase()) ||
      r.studentCode.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY']}>
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Marks Entry & Grading
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Assessment evaluation, continuous internal marks, final grading, and institutional grade recording.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadBatchRoster(selectedBatchId)}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={handleSaveAllGrades}
              disabled={isSaving || gradeRows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-seg-plum px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-seg-plum/90 transition-colors disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {isSaving ? 'Saving...' : 'Save All Grades'}
            </button>
          </div>
        </div>

        {/* Success Alert */}
        {successMessage && (
          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-4 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Cohort Selection Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-card p-4 rounded-xl border border-border shadow-xs">
          <div className="flex items-center gap-3">
            <label htmlFor="select-batch" className="text-xs font-semibold text-foreground uppercase tracking-wider">
              Cohort / Batch:
            </label>
            <select
              id="select-batch"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:border-seg-plum focus:outline-hidden"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchCode} — {b.name} ({b.course?.title || 'Course'})
                </option>
              ))}
            </select>
          </div>

          <div className="relative max-w-xs w-full">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search student in batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-background py-1.5 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-seg-plum focus:outline-hidden"
            />
          </div>
        </div>

        {/* Grading Roster Table */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Student Code</th>
                  <th className="px-5 py-3">Student Name</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-center">Assignments (40%)</th>
                  <th className="px-5 py-3 text-center">Final Exam (60%)</th>
                  <th className="px-5 py-3 text-center">Computed Grade</th>
                  <th className="px-5 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-muted-foreground">
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="h-4 w-4 animate-spin text-seg-plum" />
                        <span>Loading student enrolments...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-12 text-center text-muted-foreground">
                      <Users className="mx-auto h-8 w-8 text-muted-foreground/40 mb-2" />
                      <p className="font-medium text-foreground">No students enrolled in this cohort</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Select another batch or enrol students to record grades.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row) => (
                    <tr key={row.enrolmentId} className="hover:bg-muted/30 transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-foreground">
                        {row.studentCode}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-foreground">{row.fullName}</div>
                        <div className="text-[11px] text-muted-foreground">{row.email}</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {row.enrolmentStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={row.scoreAssignment}
                          onChange={(e) =>
                            handleScoreChange(row.enrolmentId, 'scoreAssignment', e.target.value)
                          }
                          className="w-16 rounded-md border border-border bg-background px-2 py-1 text-center text-xs font-semibold text-foreground focus:border-seg-plum focus:outline-hidden"
                        />
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={row.scoreExam}
                          onChange={(e) =>
                            handleScoreChange(row.enrolmentId, 'scoreExam', e.target.value)
                          }
                          className="w-16 rounded-md border border-border bg-background px-2 py-1 text-center text-xs font-semibold text-foreground focus:border-seg-plum focus:outline-hidden"
                        />
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center justify-center h-7 w-7 rounded-full text-xs font-bold ${
                            row.finalGrade === 'A+' || row.finalGrade === 'A'
                              ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                              : row.finalGrade === 'F'
                              ? 'bg-rose-500/10 text-rose-600 border border-rose-500/20'
                              : 'bg-seg-plum/10 text-seg-plum border border-seg-plum/20'
                          }`}
                        >
                          {row.finalGrade}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <button
                          onClick={() => handleSaveGrade(row)}
                          disabled={isSaving}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                            row.isSaved
                              ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-600'
                              : 'border border-border bg-background text-foreground hover:bg-muted'
                          }`}
                        >
                          <Save className="h-3 w-3" />
                          <span>{row.isSaved ? 'Saved' : 'Save'}</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border px-5 py-3 bg-muted/20 text-xs text-muted-foreground flex items-center justify-between">
            <span>Enrolled Students: {gradeRows.length}</span>
            <span className="flex items-center gap-1 text-[11px]">
              <Award className="h-3.5 w-3.5 text-seg-plum" />
              Weightage: Assignments 40% + Final Examination 60%
            </span>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
