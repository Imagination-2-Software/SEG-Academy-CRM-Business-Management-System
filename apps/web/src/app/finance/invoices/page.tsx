'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { FinanceShell } from '@/components/finance-layout/finance-shell';
import { billingService, Invoice, formatINR, formatDate, getInvoiceStatusMeta } from '@/lib/api/billing';
import {
  Receipt,
  Search,
  Filter,
  RefreshCw,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  CheckCircle2,
  XCircle,
  CreditCard
} from 'lucide-react';

export default function FinanceInvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const fetchInvoices = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await billingService.getInvoices({
        search: search.trim() || undefined,
        status: status !== 'ALL' ? status : undefined,
        page,
        limit,
      });
      setInvoices(res.invoices);
      setTotal(res.total);
    } catch (err: any) {
      setError(err?.message || 'Failed to load invoices ledger');
    } finally {
      setIsLoading(false);
    }
  }, [search, status, page, limit]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchInvoices();
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <FinanceShell>
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Invoices Ledger
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Complete accounts receivable registry, billing generation, and payment settlement tracking.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchInvoices}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-card p-4 rounded-xl border border-border shadow-xs">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by invoice #, student name, code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:border-seg-plum focus:outline-hidden focus:ring-1 focus:ring-seg-plum"
            />
          </form>

          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:border-seg-plum focus:outline-hidden"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="ISSUED">Issued</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Paid</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="REFUNDED">Refunded</option>
            </select>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Invoices Table */}
        <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/40 font-medium text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Issue Date</th>
                  <th className="px-5 py-3">Due Date</th>
                  <th className="px-5 py-3 text-right">Subtotal</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-right">Paid</th>
                  <th className="px-5 py-3 text-right">Balance Due</th>
                  <th className="px-5 py-3 text-center">Status</th>
                  <th className="px-5 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isLoading ? (
                  <tr>
                    <td colSpan={10} className="px-5 py-12 text-center text-muted-foreground">
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="h-4 w-4 animate-spin text-seg-plum" />
                        <span>Loading invoice records...</span>
                      </div>
                    </td>
                  </tr>
                ) : invoices.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-5 py-12 text-center text-muted-foreground">
                      <Receipt className="mx-auto h-8 w-8 text-muted-foreground/40 mb-2" />
                      <p className="font-medium text-foreground">No invoices found</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Try adjusting your search query or status filter.
                      </p>
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => {
                    const statusMeta = getInvoiceStatusMeta(inv.status, inv.dueDate);
                    const balance = inv.totalAmount - (inv.paidAmount || 0);

                    return (
                      <tr key={inv.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-5 py-3.5 font-semibold text-foreground">
                          {inv.invoiceNumber}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-foreground">
                            {inv.student?.fullName || '—'}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {inv.student?.studentCode} • {inv.student?.email}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground">{formatDate(inv.issueDate)}</td>
                        <td className="px-5 py-3.5 text-muted-foreground">{formatDate(inv.dueDate)}</td>
                        <td className="px-5 py-3.5 text-right font-medium text-muted-foreground">
                          {formatINR(inv.subtotal)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-foreground">
                          {formatINR(inv.totalAmount)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-medium text-emerald-600 dark:text-emerald-400">
                          {formatINR(inv.paidAmount || 0)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold">
                          {balance > 0 ? (
                            <span className="text-amber-600 dark:text-amber-400">
                              {formatINR(balance)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">₹0.00</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium border ${statusMeta.color}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <button
                            onClick={() => setSelectedInvoice(inv)}
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                            title="View Invoice Details"
                          >
                            <Eye className="h-3 w-3" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-border px-5 py-3 bg-muted/20">
            <span className="text-xs text-muted-foreground">
              Showing {invoices.length} of {total} invoices
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || isLoading}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-foreground hover:bg-muted disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              <span className="text-xs font-medium text-foreground">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isLoading}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs text-foreground hover:bg-muted disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Invoice Detail Drawer / Modal */}
        {selectedInvoice && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="w-full max-w-2xl rounded-xl border border-border bg-card shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between border-b border-border px-6 py-4 bg-muted/30">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    Invoice Details — {selectedInvoice.invoiceNumber}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Issued on {formatDate(selectedInvoice.issueDate)} • Due {formatDate(selectedInvoice.dueDate)}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedInvoice(null)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <XCircle className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4">
                {/* Student Info */}
                <div className="grid grid-cols-2 gap-4 rounded-lg bg-muted/20 p-4 border border-border/60">
                  <div>
                    <span className="text-[11px] font-medium text-muted-foreground uppercase">Student</span>
                    <p className="text-sm font-semibold text-foreground mt-0.5">
                      {selectedInvoice.student?.fullName}
                    </p>
                    <p className="text-xs text-muted-foreground">{selectedInvoice.student?.studentCode}</p>
                    <p className="text-xs text-muted-foreground">{selectedInvoice.student?.email}</p>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-muted-foreground uppercase">Status & Balance</span>
                    <div className="mt-1">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border ${
                          getInvoiceStatusMeta(selectedInvoice.status, selectedInvoice.dueDate).color
                        }`}
                      >
                        {getInvoiceStatusMeta(selectedInvoice.status, selectedInvoice.dueDate).label}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Balance Due:{' '}
                      <strong className="text-foreground">
                        {formatINR(selectedInvoice.totalAmount - (selectedInvoice.paidAmount || 0))}
                      </strong>
                    </p>
                  </div>
                </div>

                {/* Line Items */}
                <div>
                  <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-2">
                    Line Items
                  </h4>
                  <div className="rounded-lg border border-border overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-muted/40 font-medium text-muted-foreground border-b border-border">
                        <tr>
                          <th className="px-4 py-2">Description</th>
                          <th className="px-4 py-2 text-center">Qty</th>
                          <th className="px-4 py-2 text-right">Unit Price</th>
                          <th className="px-4 py-2 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {selectedInvoice.items?.map((item, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2 text-foreground">{item.description}</td>
                            <td className="px-4 py-2 text-center">{item.quantity}</td>
                            <td className="px-4 py-2 text-right">{formatINR(item.unitPrice)}</td>
                            <td className="px-4 py-2 text-right font-medium">{formatINR(item.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Financial Breakdown */}
                <div className="space-y-1.5 border-t border-border pt-4 text-xs">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>{formatINR(selectedInvoice.subtotal)}</span>
                  </div>
                  {selectedInvoice.taxAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Taxes</span>
                      <span>+{formatINR(selectedInvoice.taxAmount)}</span>
                    </div>
                  )}
                  {selectedInvoice.discountAmount > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Discounts</span>
                      <span>-{formatINR(selectedInvoice.discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-bold text-foreground border-t border-border pt-2">
                    <span>Total Amount</span>
                    <span>{formatINR(selectedInvoice.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <span>Total Paid</span>
                    <span>{formatINR(selectedInvoice.paidAmount || 0)}</span>
                  </div>
                </div>

                {/* Payments History */}
                {selectedInvoice.payments && selectedInvoice.payments.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-foreground uppercase tracking-wider mb-2">
                      Payment History
                    </h4>
                    <div className="rounded-lg border border-border divide-y divide-border/60 overflow-hidden text-xs">
                      {selectedInvoice.payments.map((p) => (
                        <div key={p.id} className="p-3 flex items-center justify-between">
                          <div>
                            <span className="font-semibold text-foreground">{p.paymentNumber}</span>
                            <span className="text-muted-foreground ml-2">({p.method})</span>
                            <p className="text-[11px] text-muted-foreground">
                              Ref: {p.transactionReference || 'N/A'}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-emerald-600">{formatINR(p.amount)}</span>
                            <p className="text-[10px] text-muted-foreground">{p.status}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-border px-6 py-3 bg-muted/20 flex justify-end">
                <button
                  onClick={() => setSelectedInvoice(null)}
                  className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </FinanceShell>
  );
}
