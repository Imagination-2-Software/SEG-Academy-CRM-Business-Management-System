'use client';

import React, { useEffect, useState } from 'react';
import { EmployeeShell } from '@/components/employee-layout/employee-shell';
import { employeeApiService } from '@/lib/api/employee-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { BookOpen, Users2, Calendar, AlertCircle } from 'lucide-react';

export default function EmployeeBatchesPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await employeeApiService.getBatches();
        setBatches(res || []);
      } catch (err: any) {
        setError(err?.message || 'Failed to load instructed batches.');
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  return (
    <EmployeeShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">My Instructed Batches</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Academic cohorts where you are designated as the lead faculty instructor.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="p-8 text-center text-xs text-muted-foreground">Loading instructed batches...</div>
        ) : batches.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {batches.map((batch) => (
              <Card key={batch.id} className="border border-border/80 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-seg-orange">
                    {batch.course.code}
                  </span>
                  <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 text-[11px] font-medium">
                    {batch.status}
                  </span>
                </div>

                <h3 className="text-base font-bold text-foreground">{batch.name}</h3>
                <p className="text-xs text-muted-foreground">{batch.course.title}</p>

                <div className="border-t border-border/60 pt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <Users2 className="h-3.5 w-3.5" /> Enrolled: <strong className="text-foreground">{batch.enrolledCount} / {batch.capacity}</strong>
                  </span>
                  <span>
                    Starts: {new Date(batch.startDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border border-dashed border-border/80 p-8 text-center">
            <BookOpen className="h-8 w-8 mx-auto text-muted-foreground/60 mb-2" />
            <p className="text-xs text-muted-foreground">No academic batches currently instructed by your staff account.</p>
          </Card>
        )}
      </div>
    </EmployeeShell>
  );
}
