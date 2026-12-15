'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HrShell } from '@/components/hr-layout/hr-shell';
import { hrApiService, HrPerformanceResponse } from '@/lib/api/hr';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  TrendingUp,
  Info,
  CheckSquare,
  Users,
  Award,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';

export default function HrPerformancePage() {
  const [data, setData] = useState<HrPerformanceResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await hrApiService.getPerformance();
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
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Employee Performance & Appraisal Management
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Task deliverable execution, departmental KPI metrics, and formal annual appraisal review cycles.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/tasks">
              <Button size="sm" variant="outline" className="text-xs h-8">
                <CheckSquare className="h-3.5 w-3.5 mr-1.5" />
                View Tasks Directory
              </Button>
            </Link>
          </div>
        </div>

        {/* Informational Migration Banner */}
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-semibold flex items-center gap-2">
              <span>Annual Appraisal Engine</span>
              <span className="rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 px-2 py-0.2 text-[10px] font-mono">
                SCHEMA_PENDING
              </span>
            </h4>
            <p className="leading-relaxed">
              {data?.message ||
                'Formal annual performance appraisal cycles and 360-degree KPI rubrics are pending database schema migration.'}
            </p>
          </div>
        </div>

        {/* Live Operational Deliverables from Real Database */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  Total Completed Staff Tasks
                </p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.taskDeliverablesSummary.totalCompletedTasks ?? 0}
                </h3>
                <p className="text-[10px] text-emerald-600 font-medium mt-0.5">
                  Verified deliverables closed in database
                </p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                  Staff with Assigned Tasks
                </p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.taskDeliverablesSummary.totalStaffWithTasks ?? 0}
                </h3>
                <p className="text-[10px] text-muted-foreground mt-0.5">Active team assignees</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-seg-plum/10 text-seg-plum flex items-center justify-center">
                <Users className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Planned Appraisal Cycle Framework */}
        <Card className="border border-border/80">
          <CardHeader className="pb-3 border-b border-border/60">
            <CardTitle className="text-sm font-bold text-foreground">Formal Appraisal Framework</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="p-8 text-center text-xs text-muted-foreground space-y-2">
              <Award className="h-8 w-8 mx-auto text-muted-foreground/60 mb-2" />
              <p className="font-semibold text-foreground">Appraisal review cycles awaiting schema activation</p>
              <p className="max-w-md mx-auto text-[11px]">
                Formal employee appraisal forms, 360-degree peer feedback, and promotion criteria will activate once the <code>PerformanceReview</code> table is created. Zero simulated rating scores are rendered.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </HrShell>
  );
}
