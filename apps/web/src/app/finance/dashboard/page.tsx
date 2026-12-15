'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FinanceShell } from '@/components/finance-layout/finance-shell';
import { reportsApi, BillingSummaryMetrics } from '@/lib/api/reports';
import { billingService, Invoice, formatINR, formatDate, getInvoiceStatusMeta } from '@/lib/api/billing';
import {
  CreditCard,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  Receipt,
  FileCheck2,
  Clock,
  ArrowRight,
  RefreshCw,
  PlusCircle,
  FileSpreadsheet
} from 'lucide-react';

export default function FinanceDashboardPage() {
  const [metrics, setMetrics] = useState<BillingSummaryMetrics | null>(null);
  const [recentInvoices, setRecentInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [summaryRes, invoicesRes] = await Promise.allSettled([
        reportsApi.getExecutiveSummary(),
        billingService.getInvoices({ limit: 6 }),
      ]);

      if (summaryRes.status === 'fulfilled' && summaryRes.value?.billing) {
        setMetrics(summaryRes.value.billing);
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
      }

      if (invoicesRes.status === 'fulfilled' && invoicesRes.value?.invoices) {
        setRecentInvoices(invoicesRes.value.invoices);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load financial overview data');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  return (
    <FinanceShell>
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Financial Overview
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Real-time revenue metrics, collection status, receivables and billing audit ledger.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadDashboardData}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              href="/finance/invoices"
              className="inline-flex items-center gap-1.5 rounded-lg bg-seg-plum px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-seg-plum/90 transition-colors"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Manage Invoices
            </Link>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
            <p className="font-semibold">Unable to load metrics</p>
            <p className="text-xs mt-1">{error}</p>
          </div>
        )}

        {/* Financial KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Total Invoiced */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Total Invoiced
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-seg-plum/10 text-seg-plum">
                <Receipt className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-bold tracking-tight text-foreground">
                {isLoading ? '...' : formatINR(metrics?.totalInvoiced ?? 0)}
              </span>
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <span>{(metrics?.paidInvoicesCount ?? 0) + (metrics?.pendingInvoicesCount ?? 0)} total issued</span>
              </p>
            </div>
          </div>

          {/* Total Collected */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Total Collected
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <DollarSign className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                {isLoading ? '...' : formatINR(metrics?.totalCollected ?? 0)}
              </span>
              <p className="text-xs text-muted-foreground mt-1">
                {metrics?.paidInvoicesCount ?? 0} invoices fully settled
              </p>
            </div>
          </div>

          {/* Outstanding Receivables */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Outstanding Dues
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
                {isLoading ? '...' : formatINR(metrics?.totalOutstanding ?? 0)}
              </span>
              <p className="text-xs text-muted-foreground mt-1">
                {metrics?.pendingInvoicesCount ?? 0} pending payment
              </p>
            </div>
          </div>

          {/* Collection Rate & Overdue */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Collection Efficiency
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-bold tracking-tight text-foreground">
                {isLoading ? '...' : `${metrics?.collectionRate ?? 0}%`}
              </span>
              <p className="text-xs text-rose-500 mt-1 flex items-center gap-1 font-medium">
                {metrics?.overdueAmount && metrics.overdueAmount > 0 ? (
                  <>
                    <AlertTriangle className="h-3 w-3" />
                    {formatINR(metrics.overdueAmount)} overdue ({metrics.overdueCount ?? 0})
                  </>
                ) : (
                  <span className="text-emerald-600">Zero overdue balance</span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Finance Actions */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link
            href="/finance/invoices"
            className="flex flex-col items-center justify-center p-4 rounded-xl border border-border bg-card hover:border-seg-plum/50 hover:shadow-xs transition-all text-center group"
          >
            <Receipt className="h-5 w-5 text-seg-plum mb-2 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-foreground">Invoices Ledger</span>
            <span className="text-[11px] text-muted-foreground mt-0.5">Filter & issue bills</span>
          </Link>
          <Link
            href="/finance/payments"
            className="flex flex-col items-center justify-center p-4 rounded-xl border border-border bg-card hover:border-seg-plum/50 hover:shadow-xs transition-all text-center group"
          >
            <CreditCard className="h-5 w-5 text-emerald-600 mb-2 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-foreground">Payment Receipts</span>
            <span className="text-[11px] text-muted-foreground mt-0.5">Track collections</span>
          </Link>
          <Link
            href="/finance/refunds"
            className="flex flex-col items-center justify-center p-4 rounded-xl border border-border bg-card hover:border-seg-plum/50 hover:shadow-xs transition-all text-center group"
          >
            <FileCheck2 className="h-5 w-5 text-amber-600 mb-2 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-foreground">Tuition Refunds</span>
            <span className="text-[11px] text-muted-foreground mt-0.5">Review requests</span>
          </Link>
          <Link
            href="/finance/reports"
            className="flex flex-col items-center justify-center p-4 rounded-xl border border-border bg-card hover:border-seg-plum/50 hover:shadow-xs transition-all text-center group"
          >
            <FileSpreadsheet className="h-5 w-5 text-seg-orange mb-2 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-foreground">Audit Reports</span>
            <span className="text-[11px] text-muted-foreground mt-0.5">Reconciliation</span>
          </Link>
        </div>

        {/* Recent Invoices Table */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/80 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Recent Invoices</h2>
              <p className="text-xs text-muted-foreground">Latest tuition invoices and student billings</p>
            </div>
            <Link
              href="/finance/invoices"
              className="inline-flex items-center gap-1 text-xs font-medium text-seg-plum hover:text-seg-plum/80"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Issue Date</th>
                  <th className="px-5 py-3">Due Date</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                  <th className="px-5 py-3 text-right">Balance Due</th>
                  <th className="px-5 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-muted-foreground">
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="h-4 w-4 animate-spin text-seg-plum" />
                        <span>Loading recent invoices...</span>
                      </div>
                    </td>
                  </tr>
                ) : recentInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-muted-foreground">
                      No invoices recorded yet in this system.
                    </td>
                  </tr>
                ) : (
                  recentInvoices.map((inv) => {
                    const statusMeta = getInvoiceStatusMeta(inv.status, inv.dueDate);
                    const balance = inv.totalAmount - (inv.paidAmount || 0);

                    return (
                      <tr key={inv.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-5 py-3 font-semibold text-foreground">
                          {inv.invoiceNumber}
                        </td>
                        <td className="px-5 py-3">
                          <div className="font-medium text-foreground">
                            {inv.student?.fullName || '—'}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {inv.student?.studentCode}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-muted-foreground">{formatDate(inv.issueDate)}</td>
                        <td className="px-5 py-3 text-muted-foreground">{formatDate(inv.dueDate)}</td>
                        <td className="px-5 py-3 text-right font-medium text-foreground">
                          {formatINR(inv.totalAmount)}
                        </td>
                        <td className="px-5 py-3 text-right font-medium text-foreground">
                          {balance > 0 ? (
                            <span className="text-amber-600 dark:text-amber-400">
                              {formatINR(balance)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">₹0.00</span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border ${statusMeta.color}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </FinanceShell>
  );
}
