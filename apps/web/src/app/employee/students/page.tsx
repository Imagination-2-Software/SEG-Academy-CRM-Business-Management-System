'use client';

import React, { useEffect, useState } from 'react';
import { EmployeeShell } from '@/components/employee-layout/employee-shell';
import { employeeApiService } from '@/lib/api/employee-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Users2, Mail, Phone, AlertCircle } from 'lucide-react';

export default function EmployeeStudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await employeeApiService.getAssignedStudents();
        setStudents(res || []);
      } catch (err: any) {
        setError(err?.message || 'Failed to load assigned students.');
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
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Assigned Students</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Students currently enrolled in batches where you are the designated instructor.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Card className="border border-border/80">
          <CardHeader className="pb-3 border-b border-border/60">
            <CardTitle className="text-sm font-bold text-foreground">Cohort Student Roster</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="p-6 text-center text-xs text-muted-foreground">Loading student roster...</div>
            ) : students.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted/40 text-[11px] font-semibold text-muted-foreground uppercase">
                    <tr>
                      <th className="p-3">Student</th>
                      <th className="p-3">Code</th>
                      <th className="p-3">Batch</th>
                      <th className="p-3">Contact Email</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {students.map((item) => (
                      <tr key={item.enrolmentId} className="hover:bg-accent/40">
                        <td className="p-3 font-semibold text-foreground">{item.student.fullName}</td>
                        <td className="p-3 font-mono text-muted-foreground">{item.student.studentCode}</td>
                        <td className="p-3 font-medium text-foreground">{item.batchName}</td>
                        <td className="p-3 text-muted-foreground">{item.student.email}</td>
                        <td className="p-3">
                          <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2 py-0.5 text-[10px] font-semibold">
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground text-center p-6">No students assigned to your cohorts yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </EmployeeShell>
  );
}
