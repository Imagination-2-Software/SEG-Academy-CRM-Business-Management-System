'use client';

import React, { useEffect, useState } from 'react';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FileText, CheckCircle2, Clock, Upload, AlertCircle, ExternalLink } from 'lucide-react';

export default function StudentAssignmentsPage() {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Submission modal state
  const [activeAssignment, setActiveAssignment] = useState<any | null>(null);
  const [contentUrl, setContentUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  async function loadAssignments() {
    try {
      const res = await studentApiService.getAssignments();
      setAssignments(res || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load assignments.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadAssignments();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contentUrl || !activeAssignment) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await studentApiService.submitAssignment(activeAssignment.id, {
        contentUrl,
        notes: notes || undefined,
      });
      setSubmitSuccess(true);
      setTimeout(() => {
        setActiveAssignment(null);
        setContentUrl('');
        setNotes('');
        setSubmitSuccess(false);
        loadAssignments();
      }, 1200);
    } catch (err: any) {
      setError(err?.message || 'Failed to submit assignment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Assignments & Projects</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Cohort coursework, project deliverables, grading feedback, and submissions.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="p-8 text-center text-xs text-muted-foreground">Loading coursework deliverables...</div>
        ) : assignments.length > 0 ? (
          <div className="space-y-4">
            {assignments.map((item) => {
              const isSubmitted = !!item.submission;
              return (
                <Card key={item.id} className="border border-border/80 p-5">
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                    <div className="space-y-2 max-w-2xl">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-seg-plum/10 text-seg-plum px-2.5 py-0.5 text-[10px] font-bold">
                          {item.batch.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Max Marks: <strong className="text-foreground">{item.totalMarks}</strong>
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-foreground">{item.title}</h3>
                      {item.description && (
                        <p className="text-xs text-muted-foreground leading-relaxed">{item.description}</p>
                      )}
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 pt-1">
                        <Clock className="h-3.5 w-3.5" /> Due date:{' '}
                        <strong className="text-foreground">
                          {new Date(item.dueDate).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
                      {isSubmitted ? (
                        <div className="space-y-1.5 sm:text-right">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 text-xs font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Submitted ({item.submission.status})
                          </span>
                          {item.submission.review ? (
                            <div className="text-xs pt-1">
                              <span className="font-bold text-foreground">Score: {item.submission.review.score}/{item.totalMarks}</span>
                              {item.submission.review.feedback && (
                                <p className="text-[11px] text-muted-foreground italic mt-0.5 max-w-xs">
                                  &ldquo;{item.submission.review.feedback}&rdquo;
                                </p>
                              )}
                            </div>
                          ) : (
                            <p className="text-[10px] text-muted-foreground">Pending Faculty Review</p>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs mt-2"
                            onClick={() => {
                              setActiveAssignment(item);
                              setContentUrl(item.submission.contentUrl || '');
                              setNotes(item.submission.notes || '');
                            }}
                          >
                            Resubmit Work
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          className="bg-seg-plum hover:bg-seg-plum/90 text-white text-xs"
                          onClick={() => {
                            setActiveAssignment(item);
                            setContentUrl('');
                            setNotes('');
                          }}
                        >
                          <Upload className="h-3.5 w-3.5 mr-1.5" /> Submit Solution
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="border border-dashed border-border/80 p-8 text-center">
            <FileText className="h-8 w-8 mx-auto text-muted-foreground/60 mb-2" />
            <p className="text-xs text-muted-foreground">No assignments assigned to your enrolled batches yet.</p>
          </Card>
        )}

        {/* Modal Dialog for submitting assignment */}
        {activeAssignment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <Card className="w-full max-w-lg border border-border/80 shadow-lg p-6 bg-card">
              <h3 className="text-base font-bold text-foreground mb-1">
                Submit Deliverable: {activeAssignment.title}
              </h3>
              <p className="text-xs text-muted-foreground mb-4">
                Provide your solution link (e.g. GitHub repository, Google Drive folder, or document URL).
              </p>

              {submitSuccess ? (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 p-4 text-xs text-emerald-600 font-semibold">
                  <CheckCircle2 className="h-4 w-4" /> Solution submitted successfully!
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Deliverable URL *</label>
                    <Input
                      placeholder="https://github.com/..."
                      value={contentUrl}
                      onChange={(e) => setContentUrl(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Notes for Reviewer</label>
                    <Input
                      placeholder="Brief notes, execution steps or instructions..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setActiveAssignment(null)}
                      disabled={isSubmitting}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      className="bg-seg-plum text-white hover:bg-seg-plum/90"
                      disabled={isSubmitting || !contentUrl}
                    >
                      {isSubmitting ? 'Submitting...' : 'Confirm Submission'}
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          </div>
        )}
      </div>
    </StudentShell>
  );
}
