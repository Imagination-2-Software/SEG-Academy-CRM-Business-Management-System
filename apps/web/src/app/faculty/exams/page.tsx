'use client';

import React, { useEffect, useState } from 'react';
import { FacultyShell } from '@/components/faculty-layout/faculty-shell';
import { apiClient } from '@/lib/api/client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Award, Calendar, Clock } from 'lucide-react';

export default function FacultyExamsPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<any>('/exams')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setExams(list);
      })
      .catch((err: any) => setError(err?.message || 'Failed to load examinations.'))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <FacultyShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Examinations</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Scheduled examinations for your assigned batches and courses.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Award className="h-4 w-4 text-seg-plum" /> Assigned Batch Examinations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading ? (
              <p className="text-xs text-muted-foreground">Loading examinations...</p>
            ) : exams.length === 0 ? (
              <p className="text-xs text-muted-foreground">No examinations scheduled for your assigned batches.</p>
            ) : (
              exams.map((exam) => (
                <div key={exam.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border p-3 text-xs">
                  <div>
                    <p className="font-semibold">
                      {exam.title} <span className="font-mono text-muted-foreground">({exam.examCode})</span>
                    </p>
                    <p className="text-muted-foreground">
                      {exam.batch?.name || exam.course?.title} • Max Marks: {exam.maxMarks} • Passing: {exam.passingMarks}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" /> {new Date(exam.examDate).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {exam.startTime} ({exam.durationMinutes} mins)
                      </span>
                    </div>
                  </div>
                  <Badge variant="outline">{exam.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </FacultyShell>
  );
}
