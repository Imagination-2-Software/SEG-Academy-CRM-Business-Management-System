'use client';

import React, { useEffect, useState } from 'react';
import { FacultyShell } from '@/components/faculty-layout/faculty-shell';
import { facultyApiService } from '@/lib/api/faculty';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

export default function FacultyProgressPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [progress, setProgress] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    facultyApiService
      .getMyBatches()
      .then((res) => {
        setBatches(res);
        if (res.length > 0) setSelectedBatchId(res[0].id);
      })
      .catch((err) => setError(err?.message || 'Failed to load batches.'));
  }, []);

  useEffect(() => {
    if (!selectedBatchId) return;
    facultyApiService
      .getStudentProgress(selectedBatchId)
      .then(setProgress)
      .catch((err) => setError(err?.message || 'Failed to load student progress.'));
  }, [selectedBatchId]);

  return (
    <FacultyShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Student Progress</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Batch-wise attendance percentage, assignment completion, and assessment scores.
            </p>
          </div>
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

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex gap-2">
            <AlertCircle className="h-4 w-4" />{error}
          </div>
        )}

        <Card>
          <CardHeader><CardTitle className="text-sm">Batch Progress Summary</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {progress.length === 0 ? (
              <p className="text-xs text-muted-foreground">No student progress data available for this batch.</p>
            ) : (
              progress.map((row) => (
                <div key={row.student.id} className="grid grid-cols-1 sm:grid-cols-4 gap-2 rounded-lg border p-3 text-xs items-center">
                  <div>
                    <p className="font-semibold">{row.student.fullName}</p>
                    <p className="text-muted-foreground font-mono">{row.student.studentCode}</p>
                  </div>
                  <div>Attendance: <strong>{row.attendancePercentage}%</strong> ({row.presentSessions}/{row.totalSessions})</div>
                  <div>Assignments: <strong>{row.assignmentsCompleted}/{row.totalAssignments}</strong></div>
                  <div>Avg Score: <strong>{row.averageScore !== null ? row.averageScore : 'N/A'}</strong></div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </FacultyShell>
  );
}
