'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { FacultyShell } from '@/components/faculty-layout/faculty-shell';
import { facultyApiService } from '@/lib/api/faculty';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';

export default function FacultyAttendancePage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [students, setStudents] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<string, { status: 'PRESENT' | 'ABSENT' | 'LATE'; remarks: string }>>({});
  const [lockedStudents, setLockedStudents] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    facultyApiService
      .getMyBatches()
      .then((res) => {
        setBatches(res);
        if (res.length > 0) setSelectedBatchId(res[0].id);
      })
      .catch((err) => setError(err?.message || 'Failed to load batches.'))
      .finally(() => setIsLoading(false));
  }, []);

  const loadRosterAndAttendance = useCallback(async () => {
    if (!selectedBatchId || !date) return;
    setError(null);
    try {
      const [roster, existing] = await Promise.all([
        facultyApiService.getBatchStudents(selectedBatchId),
        facultyApiService.getBatchAttendance(selectedBatchId, date),
      ]);
      setStudents(roster);
      const nextMarks: Record<string, { status: 'PRESENT' | 'ABSENT' | 'LATE'; remarks: string }> = {};
      const nextLocked: Record<string, boolean> = {};
      for (const s of roster) {
        const found = existing.find((e: any) => e.studentId === s.id);
        nextMarks[s.id] = {
          status: found?.status || 'PRESENT',
          remarks: found?.remarks || '',
        };
        nextLocked[s.id] = Boolean(found);
      }
      setMarks(nextMarks);
      setLockedStudents(nextLocked);
    } catch (err: any) {
      setError(err?.message || 'Failed to load attendance roster.');
    }
  }, [selectedBatchId, date]);

  useEffect(() => {
    loadRosterAndAttendance();
  }, [loadRosterAndAttendance]);

  const handleSave = async () => {
    const unlockedStudents = students.filter((s) => !lockedStudents[s.id]);
    if (!selectedBatchId || unlockedStudents.length === 0) return;
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const entries = unlockedStudents.map((s) => ({
        studentId: s.id,
        status: marks[s.id]?.status || 'PRESENT',
        remarks: marks[s.id]?.remarks || undefined,
      }));
      const res = await facultyApiService.markBatchAttendance({ batchId: selectedBatchId, date, entries });
      setSuccess(`Attendance saved and locked for ${res.savedCount} student(s).`);
      await loadRosterAndAttendance();
    } catch (err: any) {
      setError(err?.message || 'Failed to save attendance.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FacultyShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Attendance Management</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Mark and update attendance for students enrolled in your assigned batches.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" /><span>{success}</span>
          </div>
        )}

        <Card>
          <CardHeader className="flex flex-col sm:flex-row gap-3 sm:items-end justify-between">
            <div className="flex flex-col sm:flex-row gap-3">
              <div>
                <label className="text-xs font-medium block mb-1">Assigned Batch</label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-xs"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.batchCode})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">Class Date</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-9 text-xs" />
              </div>
            </div>
            <Button
              onClick={handleSave}
              disabled={isSaving || students.length === 0 || students.every((s) => lockedStudents[s.id])}
              size="sm"
              className="bg-seg-plum text-white text-xs"
            >
              {isSaving ? 'Saving...' : 'Save Attendance'}
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-xs text-muted-foreground">Loading...</p>
            ) : students.length === 0 ? (
              <p className="text-xs text-muted-foreground">No enrolled students found for this batch.</p>
            ) : (
              <div className="space-y-2">
                {students.map((s) => {
                  const isLocked = Boolean(lockedStudents[s.id]);
                  return (
                  <div key={s.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-semibold">{s.fullName}</p>
                        {isLocked && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                            <Lock className="h-3 w-3" /> Attendance Locked
                          </span>
                        )}
                      </div>
                      <p className="text-muted-foreground font-mono">{s.studentCode}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(['PRESENT', 'ABSENT', 'LATE'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={isLocked}
                          onClick={() => setMarks((prev) => ({ ...prev, [s.id]: { ...prev[s.id], status: st } }))}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${
                            marks[s.id]?.status === st
                              ? 'bg-seg-plum text-white border-seg-plum'
                              : 'bg-background text-muted-foreground'
                          } ${isLocked ? 'opacity-60 cursor-not-allowed' : ''}`}
                        >
                          {st}
                        </button>
                      ))}
                      <Input
                        placeholder="Optional remark"
                        disabled={isLocked}
                        value={marks[s.id]?.remarks || ''}
                        onChange={(e) => setMarks((prev) => ({ ...prev, [s.id]: { ...prev[s.id], remarks: e.target.value } }))}
                        className="h-8 w-44 text-xs"
                      />
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </FacultyShell>
  );
}
