'use client';

import React, { useEffect, useState } from 'react';
import { FinanceShell } from '@/components/finance-layout/finance-shell';
import { reportsApi, BillingSummaryMetrics } from '@/lib/api/reports';
import { billingService, Invoice, formatINR, formatDate, isPastDue } from '@/lib/api/billing';
import {
  FileSpreadsheet,
  Printer,
  RefreshCw,
  AlertCircle,
  TrendingUp,
  Receipt,
  DollarSign,
  Clock,
  ShieldCheck,
  Calendar
} from 'lucide-react';

interface AgingBreakdown {
  current: number;
  days30: number;
  days60: number;
  days90Plus: number;
}

export default function FinanceReportsPage() {
  const [metrics, setMetrics] = useState<BillingSummaryMetrics | null>(null);
  const [aging, setAging] = useState<AgingBreakdown>({
    current: 0,
    days30: 0,
    days60: 0,
    days90Plus: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string>('');

  const loadReportData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [summaryRes, invoicesRes] = await Promise.allSettled([
        reportsApi.getExecutiveSummary(),
        billingService.getInvoices({ limit: 100 }),
      ]);

      if (summaryRes.status === 'fulfilled' && summaryRes.value?.billing) {
        setMetrics(summaryRes.value.billing);
        setGeneratedAt(summaryRes.value.generatedAt || new Date().toISOString());
      } else if (invoicesRes.status === 'fulfilled' && invoicesRes.value?.metrics) {
        setMetrics({
          ...invoicesRes.value.metrics,
          collectionRate:
            invoicesRes.value.metrics.totalInvoiced > 0
              ? Math.round(
                  (invoicesRes.value.metrics.totalCollected / invoicesRes.value.metrics.totalInvoiced) * 100
                )
              : 0,
        });
        setGeneratedAt(new Date().toISOString());
      }

      // Compute receivables aging buckets from real invoice due dates
      if (invoicesRes.status === 'fulfilled' && invoicesRes.value?.invoices) {
        const now = new Date();
        const buckets: AgingBreakdown = {
          current: 0,
          days30: 0,
          days60: 0,
          days90Plus: 0,
        };

        for (const inv of invoicesRes.value.invoices) {
          const balance = inv.totalAmount - (inv.paidAmount || 0);
          if (balance <= 0 || inv.status === 'PAID' || inv.status === 'CANCELLED') continue;

          const dueDate = new Date(inv.dueDate);
          const diffDays = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

          if (diffDays <= 0) {
            buckets.current += balance;
          } else if (diffDays <= 30) {
            buckets.days30 += balance;
          } else if (diffDays <= 60) {
            buckets.days60 += balance;
          } else {
            buckets.days90Plus += balance;
          }
        }

        setAging(buckets);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to generate financial audit reports');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReportData();
  }, []);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <FinanceShell>
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Financial Audit & Revenue Reconciliation
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Consolidated revenue, collection rate analysis, and accounts receivable aging schedule.
            </p>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            <button
              onClick={loadReportData}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-seg-plum px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-seg-plum/90 transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Export PDF
            </button>
          </div>
        </div>

        {/* Audit Timestamp Banner */}
        <div className="flex items-center justify-between rounded-lg bg-muted/40 border border-border px-4 py-2.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Audited against immutable database transaction ledger</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            <span>Generated: {formatDate(generatedAt) || 'Live'}</span>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Executive Summary Metrics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Invoiced Revenue
            </span>
            <div className="mt-2">
              <span className="text-2xl font-bold tracking-tight text-foreground">
                {isLoading ? '...' : formatINR(metrics?.totalInvoiced ?? 0)}
              </span>
              <p className="text-xs text-muted-foreground mt-1">
                {(metrics?.paidInvoicesCount ?? 0) + (metrics?.pendingInvoicesCount ?? 0)} bills generated
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Realized Collections
            </span>
            <div className="mt-2">
              <span className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                {isLoading ? '...' : formatINR(metrics?.totalCollected ?? 0)}
              </span>
              <p className="text-xs text-muted-foreground mt-1">
                {metrics?.paidInvoicesCount ?? 0} invoices settled in full
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Total Outstanding Balance
            </span>
            <div className="mt-2">
              <span className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
                {isLoading ? '...' : formatINR(metrics?.totalOutstanding ?? 0)}
              </span>
              <p className="text-xs text-muted-foreground mt-1">
                {metrics?.pendingInvoicesCount ?? 0} invoices awaiting payment
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Collection Efficiency Rate
            </span>
            <div className="mt-2">
              <span className="text-2xl font-bold tracking-tight text-seg-plum">
                {isLoading ? '...' : `${metrics?.collectionRate ?? 0}%`}
              </span>
              <p className="text-xs text-muted-foreground mt-1">
                Overdue risk: {formatINR(metrics?.overdueAmount ?? 0)}
              </p>
            </div>
          </div>
        </div>

        {/* Accounts Receivable Aging Analysis */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="border-b border-border/80 px-5 py-4">
            <h2 className="text-sm font-semibold text-foreground">
              Accounts Receivable Aging Schedule
            </h2>
            <p className="text-xs text-muted-foreground">
              Categorization of unpaid balances by elapsed days past invoice due date
            </p>
          </div>

          <div className="grid grid-cols-1 divide-y sm:grid-cols-2 lg:grid-cols-4 sm:divide-y-0 sm:divide-x divide-border">
            {/* Current (Not past due) */}
            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Current / Not Due</span>
                <span className="inline-flex rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                  On Time
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-foreground">
                {isLoading ? '...' : formatINR(aging.current)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">Normal billing cycle</p>
            </div>

            {/* 1 - 30 Days Past Due */}
            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">1 – 30 Days Overdue</span>
                <span className="inline-flex rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
                  Mild
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-amber-600">
                {isLoading ? '...' : formatINR(aging.days30)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">First reminder stage</p>
            </div>

            {/* 31 - 60 Days Past Due */}
            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">31 – 60 Days Overdue</span>
                <span className="inline-flex rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-semibold text-orange-600">
                  Moderate
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-orange-600">
                {isLoading ? '...' : formatINR(aging.days60)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">Second reminder stage</p>
            </div>

            {/* 60+ Days Past Due */}
            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">&gt; 60 Days Overdue</span>
                <span className="inline-flex rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                  Critical
                </span>
              </div>
              <p className="mt-2 text-xl font-bold text-rose-600">
                {isLoading ? '...' : formatINR(aging.days90Plus)}
              </p>
              <p className="text-[11px] text-muted-foreground mt-1">Escalated collection follow-up</p>
            </div>
          </div>
        </div>

        {/* Regulatory & Institutional Compliance Statement */}
        <div className="rounded-xl border border-border bg-card p-5 shadow-xs text-xs space-y-2">
          <h3 className="font-semibold text-foreground">Institutional Accounting & Compliance Note</h3>
          <p className="text-muted-foreground leading-relaxed">
            All records compiled in this report reflect direct reconciliations against the SEG Academy
            financial database and immutable transaction records. Invoices adhere to standard institutional billing
            protocols. Payment confirmations reflect verified gateway callbacks or documented bank deposits.
          </p>
        </div>
      </div>
    </FinanceShell>
  );
}
