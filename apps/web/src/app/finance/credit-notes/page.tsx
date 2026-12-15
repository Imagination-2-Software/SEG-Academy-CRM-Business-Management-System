'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { FinanceShell } from '@/components/finance-layout/finance-shell';
import { billingService, CreditNote, DebitNote, formatINR, formatDate } from '@/lib/api/billing';
import {
  FileText,
  Search,
  RefreshCw,
  AlertCircle,
  PlusCircle,
  CheckCircle2,
  Clock,
  XCircle,
  ArrowDownRight,
  ArrowUpRight
} from 'lucide-react';

export default function FinanceCreditNotesPage() {
  const [activeTab, setActiveTab] = useState<'credit' | 'debit'>('credit');
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [debitNotes, setDebitNotes] = useState<DebitNote[]>([]);
  const [totalCredit, setTotalCredit] = useState(0);
  const [totalDebit, setTotalDebit] = useState(0);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (activeTab === 'credit') {
        const res = await billingService.getCreditNotes({
          search: search.trim() || undefined,
        });
        setCreditNotes(res.creditNotes);
        setTotalCredit(res.total);
      } else {
        const res = await billingService.getDebitNotes({
          search: search.trim() || undefined,
        });
        setDebitNotes(res.debitNotes);
        setTotalDebit(res.total);
      }
    } catch (err: any) {
      setError(err?.message || `Failed to load ${activeTab} notes`);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, search]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  const getStatusBadge = (st: string) => {
    switch (st) {
      case 'APPLIED':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="h-3 w-3" />
            Applied
          </span>
        );
      case 'ISSUED':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-600 dark:text-sky-400 border border-sky-500/20">
            <Clock className="h-3 w-3" />
            Issued
          </span>
        );
      case 'DRAFT':
        return (
          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground border border-border">
            Draft
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <XCircle className="h-3 w-3" />
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground border border-border">
            {st}
          </span>
        );
    }
  };

  return (
    <FinanceShell>
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Credit & Debit Notes
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Account adjustments, concessions, fee waivers and supplemental invoice charges.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchData}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Tab Switcher & Search Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-card p-4 rounded-xl border border-border shadow-xs">
          <div className="flex items-center gap-1 p-1 bg-muted/60 rounded-lg border border-border/80">
            <button
              onClick={() => setActiveTab('credit')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                activeTab === 'credit'
                  ? 'bg-card text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <ArrowDownRight className="h-3.5 w-3.5 text-emerald-600" />
              Credit Notes ({totalCredit})
            </button>
            <button
              onClick={() => setActiveTab('debit')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                activeTab === 'debit'
                  ? 'bg-card text-foreground shadow-xs font-semibold'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5 text-seg-orange" />
              Debit Notes ({totalDebit})
            </button>
          </div>

          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={`Search ${activeTab} note #, reason...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:border-seg-plum focus:outline-hidden focus:ring-1 focus:ring-seg-plum"
            />
          </form>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Notes Table */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Note #</th>
                  <th className="px-5 py-3">Invoice Ref</th>
                  <th className="px-5 py-3">Reason</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Adjustment Amount</th>
                  <th className="px-5 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="h-4 w-4 animate-spin text-seg-plum" />
                        <span>Loading {activeTab} notes...</span>
                      </div>
                    </td>
                  </tr>
                ) : activeTab === 'credit' ? (
                  creditNotes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                        <FileText className="mx-auto h-8 w-8 text-muted-foreground/40 mb-2" />
                        <p className="font-medium text-foreground">No credit notes recorded</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Credit notes provide fee concessions and discount adjustments on issued invoices.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    creditNotes.map((note) => (
                      <tr key={note.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-5 py-3.5 font-semibold text-foreground">
                          {note.creditNoteNumber}
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground font-mono text-[11px]">
                          {note.invoice?.invoiceNumber || note.invoiceId.slice(0, 12) + '...'}
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground max-w-xs truncate">
                          {note.reason}
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground">
                          {formatDate(note.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-emerald-600 dark:text-emerald-400">
                          -{formatINR(note.amount)}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          {getStatusBadge(note.status)}
                        </td>
                      </tr>
                    ))
                  )
                ) : (
                  debitNotes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                        <FileText className="mx-auto h-8 w-8 text-muted-foreground/40 mb-2" />
                        <p className="font-medium text-foreground">No debit notes recorded</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Debit notes record extra curriculum or incidental fee adjustments.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    debitNotes.map((note) => (
                      <tr key={note.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-5 py-3.5 font-semibold text-foreground">
                          {note.debitNoteNumber}
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground font-mono text-[11px]">
                          {note.invoice?.invoiceNumber || note.invoiceId.slice(0, 12) + '...'}
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground max-w-xs truncate">
                          {note.reason}
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground">
                          {formatDate(note.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-seg-orange">
                          +{formatINR(note.amount)}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          {getStatusBadge(note.status)}
                        </td>
                      </tr>
                    ))
                  )
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border px-5 py-3 bg-muted/20 text-xs text-muted-foreground">
            Total {activeTab === 'credit' ? creditNotes.length : debitNotes.length} adjustments listed
          </div>
        </div>
      </div>
    </FinanceShell>
  );
}
