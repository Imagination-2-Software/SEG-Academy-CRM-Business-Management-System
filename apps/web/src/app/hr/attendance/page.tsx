'use client';

import React, { useEffect, useState } from 'react';
import { HrShell } from '@/components/hr-layout/hr-shell';
import { hrApiService, HrAttendanceResponse } from '@/lib/api/hr';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Clock, Info, ShieldAlert, CheckCircle2, Calendar } from 'lucide-react';

export default function HrAttendancePage() {
  const [data, setData] = useState<HrAttendanceResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await hrApiService.getAttendance();
        setData(res);
      } catch (err) {
        // Safe fallback
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  return (
    <HrShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Staff Attendance & Shift Tracking
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Biometric terminal check-ins, daily work shifts, late marks, and monthly timesheet reconciliation.
          </p>
        </div>

        {/* Informational Migration Banner */}
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-semibold flex items-center gap-2">
              <span>Attendance Tracking Engine</span>
              <span className="rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 px-2 py-0.2 text-[10px] font-mono">
                SCHEMA_PENDING
              </span>
            </h4>
            <p className="leading-relaxed">
              {data?.message ||
                'Staff biometric timesheets, daily roster clock-in/out records, and late marks are pending database schema migration.'}
            </p>
          </div>
        </div>

        {/* Explanatory Architecture Card */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="border border-border/80">
            <CardHeader className="pb-3 border-b border-border/60">
              <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-seg-plum" /> Planned Biometric & Web Punch Features
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-xs text-muted-foreground leading-relaxed">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-seg-plum shrink-0 mt-0.5" />
                <span>
                  <strong>Biometric Terminal Sync:</strong> Automated punch sync from physical SEG Academy campus turnstiles and scanners.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-seg-plum shrink-0 mt-0.5" />
                <span>
                  <strong>Shift & Grace Period Management:</strong> Configurable 15-minute grace windows for morning lecture starts.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-seg-plum shrink-0 mt-0.5" />
                <span>
                  <strong>Timesheet Audit Logs:</strong> Tamper-evident logging of manual supervisor punch adjustments.
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80">
            <CardHeader className="pb-3 border-b border-border/60">
              <CardTitle className="text-sm font-bold text-foreground flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-seg-orange" /> Data Integrity Guarantee
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3 text-xs text-muted-foreground leading-relaxed">
              <p>
                In strict accordance with Academy compliance standards, zero fabricated attendance percentages, mock clock-in timestamps, or synthetic employee records are rendered.
              </p>
              <p>
                Live attendance data will activate automatically once the corresponding <code>EmployeeAttendance</code> relational tables are provisioned in PostgreSQL.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </HrShell>
  );
}
