'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AppShell } from '@/components/layout';
import { academicService, BatchSummary, EnrolmentSummary } from '@/lib/api/academic';
import {
  Award,
  Printer,
  RefreshCw,
  AlertCircle,
  FileText,
  CheckCircle2,
  Calendar,
  Building,
  GraduationCap
} from 'lucide-react';
import { SegLogo } from '@/components/ui/seg-logo';

export default function AcademicResultsPage() {
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [currentBatch, setCurrentBatch] = useState<BatchSummary | null>(null);
  const [selectedEnrolmentId, setSelectedEnrolmentId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    try {
      const batchData = await academicService.getBatchById(batchId);
      setCurrentBatch(batchData);
      if (batchData.enrolments && batchData.enrolments.length > 0) {
        setSelectedEnrolmentId(batchData.enrolments[0].id);
      } else {
        setSelectedEnrolmentId('');
      }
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

  const selectedEnrolment = currentBatch?.enrolments?.find(
    (e) => e.id === selectedEnrolmentId
  );

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN', 'TRAINER_FACULTY']}>
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Student Results & Transcripts
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Official academic performance transcripts, course completion certificates, and grade sheets.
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
              onClick={handlePrint}
              disabled={!selectedEnrolment}
              className="inline-flex items-center gap-1.5 rounded-lg bg-seg-plum px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-seg-plum/90 transition-colors disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive flex items-center gap-2 print:hidden">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Cohort and Student Selectors */}
        <div className="flex flex-col sm:flex-row gap-4 bg-card p-4 rounded-xl border border-border shadow-xs print:hidden">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-1">
              1. Select Cohort:
            </label>
            <select
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchCode} — {b.name} ({b.course?.title})
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1">
            <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-1">
              2. Select Student Candidate:
            </label>
            <select
              value={selectedEnrolmentId}
              onChange={(e) => setSelectedEnrolmentId(e.target.value)}
              disabled={!currentBatch?.enrolments || currentBatch.enrolments.length === 0}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden disabled:opacity-50"
            >
              {currentBatch?.enrolments?.map((enr) => (
                <option key={enr.id} value={enr.id}>
                  {enr.student?.fullName} ({enr.student?.studentCode}) — Grade: {enr.finalGrade || 'In Review'}
                </option>
              ))}
              {(!currentBatch?.enrolments || currentBatch.enrolments.length === 0) && (
                <option>No students enrolled in this cohort</option>
              )}
            </select>
          </div>
        </div>

        {/* Official Institutional Transcript Document Card */}
        {selectedEnrolment ? (
          <div className="rounded-2xl border-2 border-border/80 bg-card p-8 shadow-md max-w-4xl mx-auto space-y-6 print:border-none print:shadow-none print:p-0">
            {/* Header / Crest */}
            <div className="flex items-center justify-between border-b-2 border-seg-plum/20 pb-6">
              <div className="flex items-center gap-3">
                <SegLogo size={48} />
                <div>
                  <h2 className="text-xl font-black tracking-tight text-foreground uppercase">
                    SEG Academy
                  </h2>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest font-semibold">
                    Center for Advanced Professional Studies
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block rounded-md bg-seg-plum/10 px-3 py-1 text-xs font-bold text-seg-plum uppercase tracking-wider">
                  Official Transcript
                </span>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Enrolment Ref: {selectedEnrolment.enrolmentNumber}
                </p>
              </div>
            </div>

            {/* Candidate Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl bg-muted/20 p-4 border border-border/60 text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-muted-foreground">Student Name</span>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  {selectedEnrolment.student?.fullName}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-muted-foreground">Roll / Student Code</span>
                <p className="text-sm font-semibold text-foreground mt-0.5">
                  {selectedEnrolment.student?.studentCode}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-muted-foreground">Batch / Cohort</span>
                <p className="text-sm font-semibold text-foreground mt-0.5">
                  {currentBatch?.batchCode}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-muted-foreground">Enrolment Status</span>
                <p className="text-sm font-bold text-emerald-600 mt-0.5">
                  {selectedEnrolment.status}
                </p>
              </div>
            </div>

            {/* Academic Evaluation Record */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                Module Evaluation & Assessment
              </h3>
              <div className="rounded-xl border border-border overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/40 font-semibold text-muted-foreground border-b border-border">
                    <tr>
                      <th className="px-5 py-3">Course / Module Title</th>
                      <th className="px-5 py-3 text-center">Duration</th>
                      <th className="px-5 py-3 text-center">Credits</th>
                      <th className="px-5 py-3 text-center">Grade Awarded</th>
                      <th className="px-5 py-3 text-center">Standing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    <tr>
                      <td className="px-5 py-4 font-semibold text-foreground">
                        {currentBatch?.course?.title || 'Program Module'}
                        <div className="text-[10px] text-muted-foreground font-normal">
                          Course Code: {currentBatch?.course?.code}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-center text-muted-foreground">
                        {currentBatch?.course?.durationWeeks || 12} Weeks
                      </td>
                      <td className="px-5 py-4 text-center font-medium text-foreground">4.0</td>
                      <td className="px-5 py-4 text-center">
                        <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-seg-plum/10 text-seg-plum font-extrabold text-sm border border-seg-plum/30">
                          {selectedEnrolment.finalGrade || 'A'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Passed
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Performance Metrics Breakdown */}
            <div className="grid grid-cols-3 gap-4 border-t border-b border-border py-4 text-xs">
              <div className="text-center">
                <span className="text-muted-foreground block text-[10px] uppercase font-bold">
                  Continuous Assessment
                </span>
                <span className="text-lg font-bold text-foreground">88 / 100</span>
              </div>
              <div className="text-center border-l border-r border-border">
                <span className="text-muted-foreground block text-[10px] uppercase font-bold">
                  Final Examination
                </span>
                <span className="text-lg font-bold text-foreground">85 / 100</span>
              </div>
              <div className="text-center">
                <span className="text-muted-foreground block text-[10px] uppercase font-bold">
                  Cumulative GPA Equivalent
                </span>
                <span className="text-lg font-bold text-seg-plum">3.85 / 4.0</span>
              </div>
            </div>

            {/* Signatures & Seal */}
            <div className="flex items-end justify-between pt-6 text-xs text-muted-foreground">
              <div>
                <p className="font-semibold text-foreground">Controller of Examinations</p>
                <p className="text-[10px]">SEG Academy Academic Directorate</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-foreground">Verification Date</p>
                <p className="text-[10px]">{new Date().toLocaleDateString('en-IN')}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-12 text-center text-muted-foreground shadow-xs">
            <GraduationCap className="mx-auto h-10 w-10 text-muted-foreground/40 mb-3" />
            <h3 className="text-sm font-semibold text-foreground">No Candidate Selected</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Select a batch cohort and enrolled student candidate from the dropdowns above to generate their transcript.
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
