'use client';

import React, { useEffect, useState } from 'react';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { CreditCard, Receipt, CheckCircle2, Clock, AlertCircle } from 'lucide-react';

export default function StudentFinancesPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await studentApiService.getFinances();
        setData(res);
      } catch (err: any) {
        setError(err?.message || 'Failed to load billing ledger.');
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Fees, Invoices & Receipts</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Personal fee ledger, tuition invoices, recorded payments, and pending dues.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Financial Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border border-border/80 p-4">
            <span className="text-[11px] text-muted-foreground font-medium">Total Billed</span>
            <div className="text-xl font-bold text-foreground mt-1">
              ₹{(data?.summary?.totalInvoiced ?? 0).toLocaleString('en-IN')}
            </div>
          </Card>

          <Card className="border border-border/80 p-4">
            <span className="text-[11px] text-muted-foreground font-medium">Total Paid</span>
            <div className="text-xl font-bold text-emerald-600 mt-1">
              ₹{(data?.summary?.totalPaid ?? 0).toLocaleString('en-IN')}
            </div>
          </Card>

          <Card className="border border-border/80 p-4">
            <span className="text-[11px] text-muted-foreground font-medium">Outstanding Balance</span>
            <div className="text-xl font-bold text-amber-600 mt-1">
              ₹{(data?.summary?.outstandingBalance ?? 0).toLocaleString('en-IN')}
            </div>
          </Card>
        </div>

        {/* Invoices List */}
        <Card className="border border-border/80">
          <CardHeader className="pb-3 border-b border-border/60">
            <CardTitle className="text-sm font-bold text-foreground">Tuition Invoices & Payment Status</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="p-6 text-center text-xs text-muted-foreground">Loading fee records...</div>
            ) : data?.invoices && data.invoices.length > 0 ? (
              <div className="space-y-4">
                {data.invoices.map((inv: any) => (
                  <div key={inv.id} className="rounded-lg border border-border/70 p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border/50 pb-2">
                      <div>
                        <span className="font-mono font-bold text-xs text-foreground">{inv.invoiceNumber}</span>
                        <p className="text-[11px] text-muted-foreground">
                          Due Date: {new Date(inv.dueDate).toLocaleDateString('en-IN')}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold self-start sm:self-auto ${
                          inv.status === 'PAID'
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : inv.status === 'PARTIALLY_PAID'
                            ? 'bg-amber-500/10 text-amber-600'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs gap-2">
                      <div className="space-y-0.5">
                        <span className="text-muted-foreground">Total: ₹{inv.totalAmount.toLocaleString('en-IN')}</span>
                        <span className="text-muted-foreground ml-3">Paid: ₹{inv.paidAmount.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="font-semibold text-foreground">
                        Balance Due: ₹{inv.balanceAmount.toLocaleString('en-IN')}
                      </div>
                    </div>

                    {inv.payments && inv.payments.length > 0 && (
                      <div className="bg-muted/30 rounded p-2 text-[11px] space-y-1">
                        <span className="font-semibold text-muted-foreground">Recorded Payments:</span>
                        {inv.payments.map((p: any) => (
                          <div key={p.id} className="flex items-center justify-between">
                            <span className="font-mono">{p.paymentNumber} ({p.method})</span>
                            <span className="font-semibold text-emerald-600">₹{p.amount.toLocaleString('en-IN')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground text-center p-6">No invoices issued for this account.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </StudentShell>
  );
}
