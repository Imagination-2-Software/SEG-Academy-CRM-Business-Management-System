'use client';

import React, { useEffect, useState } from 'react';
import { EmployeeShell } from '@/components/employee-layout/employee-shell';
import { employeeApiService } from '@/lib/api/employee-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Clock, Info } from 'lucide-react';

export default function EmployeeAttendancePage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await employeeApiService.getAttendance();
        setData(res);
      } catch (err) {
        // Fallback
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
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Attendance & Clock-In</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Daily workstation check-in, check-out timestamps, biometric records, and working hour summaries.
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-semibold">HR Attendance Tracking Status</h4>
            <p className="leading-relaxed">
              {data?.message || 'Staff biometric and web clock-in/check-out tracking is pending HR schema activation.'}
            </p>
          </div>
        </div>

        <Card className="border border-border/80 p-8 text-center space-y-3">
          <div className="h-12 w-12 mx-auto rounded-full bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <Clock className="h-6 w-6" />
          </div>
          <h3 className="text-sm font-bold text-foreground">Staff Attendance Tracking Inactive</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Once HR attendance migration is enabled on the development database, you will be able to punch in/out and view daily logs here.
          </p>
        </Card>
      </div>
    </EmployeeShell>
  );
}
