'use client';

import React, { useEffect, useState } from 'react';
import { FacultyShell } from '@/components/faculty-layout/faculty-shell';
import { facultyApiService } from '@/lib/api/faculty';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export default function FacultyAssignmentsPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [maxScore, setMaxScore] = useState(100);
  const [selectedSubmissions, setSelectedSubmissions] = useState<{ assignment: any; submissions: any[] } | null>(null);
  const [gradeInputs, setGradeInputs] = useState<Record<string, { score: string; feedback: string }>>({});
  const [savingSubmissionId, setSavingSubmissionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [b, a] = await Promise.all([
        facultyApiService.getMyBatches(),
        facultyApiService.getAssignments(),
      ]);
      setBatches(b);
      setAssignments(a);
      if (b.length > 0 && !batchId) setBatchId(b[0].id);
    } catch (err: any) {
      setError(err?.message || 'Failed to load assignments.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await facultyApiService.createAssignment({
        batchId,
        title,
        instructions,
        dueDate,
        maxScore: Number(maxScore) || 100,
      });
      setTitle('');
      setInstructions('');
      setSuccess('Assignment created.');
      loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to create assignment.');
    }
  };

  const viewSubmissions = async (assignmentId: string) => {
    setError(null);
    try {
      const res = await facultyApiService.getAssignmentSubmissions(assignmentId);
      setSelectedSubmissions(res);
      const initial: Record<string, { score: string; feedback: string }> = {};
      for (const sub of res.submissions || []) {
        initial[sub.id] = {
          score: sub.score !== null && sub.score !== undefined ? String(sub.score) : '',
          feedback: sub.feedback || '',
        };
      }
      setGradeInputs(initial);
    } catch (err: any) {
      setError(err?.message || 'Failed to load submissions.');
    }
  };

  const handleGradeSubmit = async (submissionId: string) => {
    const input = gradeInputs[submissionId];
    if (!input) return;
    setSavingSubmissionId(submissionId);
    setError(null);
    setSuccess(null);
    try {
      await facultyApiService.reviewSubmission(submissionId, {
        score: input.score !== '' ? Number(input.score) : undefined,
        feedback: input.feedback || undefined,
      });
      setSuccess('Submission graded successfully.');
      if (selectedSubmissions?.assignment?.id) {
        await viewSubmissions(selectedSubmissions.assignment.id);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to grade submission.');
    } finally {
      setSavingSubmissionId(null);
    }
  };

  return (
    <FacultyShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Assignments & Homework</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Create assignments for your assigned batches and review student submissions.
          </p>
        </div>

        {error && <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex gap-2"><AlertCircle className="h-4 w-4" />{error}</div>}
        {success && <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 flex gap-2"><CheckCircle2 className="h-4 w-4" />{success}</div>}

        <Card>
          <CardHeader><CardTitle className="text-sm">Create Assignment</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="h-9 rounded-md border bg-background px-3">
                {batches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.batchCode})</option>)}
              </select>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
              <Input placeholder="Assignment title *" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <Input type="number" placeholder="Max score" value={maxScore} onChange={(e) => setMaxScore(Number(e.target.value))} min={1} />
              <Input className="sm:col-span-2" placeholder="Instructions *" value={instructions} onChange={(e) => setInstructions(e.target.value)} required />
              <div className="sm:col-span-2">
                <Button type="submit" size="sm" className="bg-seg-plum text-white">Publish Assignment</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Assigned Batch Assignments</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {assignments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No assignments created yet.</p>
            ) : (
              assignments.map((a) => (
                <div key={a.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3 text-xs">
                  <div>
                    <p className="font-semibold">{a.title}</p>
                    <p className="text-muted-foreground">{a.batch?.name} • Due: {new Date(a.dueDate).toLocaleDateString()} • Submissions: {a._count?.submissions ?? 0}</p>
                  </div>
                  <Button size="sm" variant="outline" className="text-xs h-8" onClick={() => viewSubmissions(a.id)}>
                    View Submissions
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {selectedSubmissions && (
          <Card>
            <CardHeader><CardTitle className="text-sm">Submissions: {selectedSubmissions.assignment?.title}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {selectedSubmissions.submissions.length === 0 ? (
                <p className="text-xs text-muted-foreground">No submissions yet.</p>
              ) : (
                selectedSubmissions.submissions.map((sub) => (
                  <div key={sub.id} className="rounded-lg border p-3 text-xs space-y-2">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-semibold">{sub.student?.fullName} ({sub.student?.studentCode})</p>
                        <p className="text-muted-foreground">Submitted: {new Date(sub.submittedAt).toLocaleString()}</p>
                      </div>
                      <span className="font-mono font-semibold">
                        {sub.score !== null ? `${sub.score}/${selectedSubmissions.assignment?.maxScore}` : 'Pending Review'}
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <Input
                        type="number"
                        min={0}
                        max={selectedSubmissions.assignment?.maxScore}
                        placeholder="Score"
                        value={gradeInputs[sub.id]?.score ?? ''}
                        onChange={(e) =>
                          setGradeInputs((prev) => ({
                            ...prev,
                            [sub.id]: { ...prev[sub.id], score: e.target.value },
                          }))
                        }
                        className="h-8 w-28 text-xs"
                      />
                      <Input
                        placeholder="Feedback (optional)"
                        value={gradeInputs[sub.id]?.feedback ?? ''}
                        onChange={(e) =>
                          setGradeInputs((prev) => ({
                            ...prev,
                            [sub.id]: { ...prev[sub.id], feedback: e.target.value },
                          }))
                        }
                        className="h-8 flex-1 text-xs"
                      />
                      <Button
                        size="sm"
                        className="h-8 bg-seg-plum text-white text-xs"
                        disabled={savingSubmissionId === sub.id}
                        onClick={() => handleGradeSubmit(sub.id)}
                      >
                        {savingSubmissionId === sub.id ? 'Saving...' : 'Save Grade'}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </FacultyShell>
  );
}
