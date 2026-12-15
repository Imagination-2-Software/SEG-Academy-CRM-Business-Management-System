'use client';

import React, { useEffect, useState } from 'react';
import { FacultyShell } from '@/components/faculty-layout/faculty-shell';
import { facultyApiService } from '@/lib/api/faculty';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Users, Calendar } from 'lucide-react';

export default function FacultyBatchesPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    facultyApiService
      .getMyBatches()
      .then(setBatches)
      .catch((err) => setError(err?.message || 'Failed to load assigned batches.'))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <FacultyShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">My Assigned Batches</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Batches, schedules, and enrolled students assigned exclusively to you.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <p className="text-xs text-muted-foreground">Loading assigned batches...</p>
        ) : batches.length === 0 ? (
          <Card><CardContent className="p-6 text-xs text-muted-foreground">No batches are currently assigned to you.</CardContent></Card>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {batches.map((batch) => (
              <Card key={batch.id} className="border border-border/80 shadow-xs">
                <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <CardTitle className="text-base font-bold">
                      {batch.name} <span className="font-mono text-xs text-muted-foreground">({batch.batchCode})</span>
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">{batch.course?.title} ({batch.course?.code})</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{batch.status}</Badge>
                    <Badge className="bg-seg-plum/10 text-seg-plum border-0">
                      <Users className="h-3 w-3 mr-1" /> {batch.enrolments?.length ?? 0} Students
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <h4 className="text-xs font-semibold mb-2 flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-seg-plum" /> Class Schedule
                    </h4>
                    {!batch.classSchedules?.length ? (
                      <p className="text-xs text-muted-foreground">No active class schedules.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {batch.classSchedules.map((s: any) => (
                          <span key={s.id} className="rounded-md border bg-muted/40 px-2.5 py-1 text-xs">
                            {s.dayOfWeek}: {s.startTime} – {s.endTime} ({s.roomNumber || 'Online'})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold mb-2">Enrolled Students</h4>
                    {!batch.enrolments?.length ? (
                      <p className="text-xs text-muted-foreground">No enrolled students.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {batch.enrolments.map((enr: any) => (
                          <div key={enr.id} className="rounded-md border p-2.5 text-xs">
                            <p className="font-semibold">{enr.student?.fullName}</p>
                            <p className="text-muted-foreground font-mono text-[11px]">{enr.student?.studentCode}</p>
                            <p className="text-muted-foreground truncate">{enr.student?.email}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </FacultyShell>
  );
}
