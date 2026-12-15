'use client';

import React, { useEffect, useState } from 'react';
import { HrShell } from '@/components/hr-layout/hr-shell';
import { hrApiService, HrLeavesResponse } from '@/lib/api/hr';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { CalendarCheck2, Info, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';

export default function HrLeavesPage() {
  const [data, setData] = useState<HrLeavesResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await hrApiService.getLeaves();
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
            Staff Leave Management & Approval Workflows
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Leave balance quotas, emergency requests, supervisor approvals, and academic substitute coverage.
          </p>
        </div>

        {/* Informational Migration Banner */}
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-semibold flex items-center gap-2">
              <span>Leave Approval State Machine</span>
              <span className="rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 px-2 py-0.2 text-[10px] font-mono">
                SCHEMA_PENDING
              </span>
            </h4>
            <p className="leading-relaxed">
              {data?.message ||
                'Staff leave applications, balance ledgers, and manager approval workflows are pending database schema migration.'}
            </p>
          </div>
        </div>

        {/* Standard Academy Policy Quotas */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border border-border/80">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Annual Casual Leave</p>
              <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                {data?.standardPolicies?.casualQuotaDays ?? 12} Days
              </h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">Standard annual staff quota</p>
            </CardContent>
          </Card>

          <Card className="border border-border/80">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Sick / Medical Leave</p>
              <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                {data?.standardPolicies?.sickQuotaDays ?? 8} Days
              </h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">Medical certification required for &gt;2 days</p>
            </CardContent>
          </Card>

          <Card className="border border-border/80">
            <CardContent className="p-4">
              <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Academic / Conference</p>
              <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                {data?.standardPolicies?.academicQuotaDays ?? 5} Days
              </h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">Research, workshops and symposiums</p>
            </CardContent>
          </Card>
        </div>

        {/* Pending Requests Table State */}
        <Card className="border border-border/80">
          <CardHeader className="pb-3 border-b border-border/60">
            <CardTitle className="text-sm font-bold text-foreground">Pending Approval Queue</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="p-8 text-center text-xs text-muted-foreground space-y-2">
              <CalendarCheck2 className="h-8 w-8 mx-auto text-muted-foreground/60 mb-2" />
              <p className="font-semibold text-foreground">No active leave approval queue</p>
              <p className="max-w-md mx-auto text-[11px]">
                Pending requests will populate automatically once the <code>LeaveRequest</code> state machine schema migration is applied to PostgreSQL. Zero simulated requests are displayed.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </HrShell>
  );
}
