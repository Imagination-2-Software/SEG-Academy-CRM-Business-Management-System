'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FinanceShell } from '@/components/finance-layout/finance-shell';
import {
  payrollApi,
  PayrollDisbursement,
  PayrollStatus,
  PaymentMethod,
} from '@/lib/api/payroll';
import { formatINR } from '@/lib/api/billing';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';

export default function FinancePayrollPage() {
  const [records, setRecords] = useState<PayrollDisbursement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [yearFilter, setYearFilter] = useState<string>('');

  const [disbursingId, setDisbursingId] = useState<string | null>(null);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [transactionRef, setTransactionRef] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await payrollApi.listDisbursements({
        status: statusFilter !== 'ALL' ? (statusFilter as PayrollStatus) : undefined,
        month: monthFilter ? Number(monthFilter) : undefined,
        year: yearFilter ? Number(yearFilter) : undefined,
      });
      setRecords(data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load payroll disbursements.');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, monthFilter, yearFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.disbursementNumber.toLowerCase().includes(q) ||
        (r.employee?.user?.fullName || '').toLowerCase().includes(q) ||
        (r.employee?.employeeCode || '').toLowerCase().includes(q),
    );
  }, [records, search]);

  const summary = useMemo(() => {
    return records.reduce(
      (acc, r) => {
        const net = Number(r.netAmount || 0);
        acc.total += net;
        if (r.status === 'DRAFT') acc.pending += net;
        if (r.status === 'APPROVED') acc.approved += net;
        if (r.status === 'DISBURSED') acc.disbursed += net;
        return acc;
      },
      { total: 0, pending: 0, approved: 0, disbursed: 0 },
    );
  }, [records]);

  const handleApprove = async (id: string, refNo: string) => {
    if (!window.confirm(`Approve payroll ${refNo} for disbursement?`)) return;
    setError(null);
    setSuccess(null);
    try {
      await payrollApi.approveDisbursement(id);
      setSuccess(`Payroll ${refNo} approved.`);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to approve payroll.');
    }
  };

  const handleDisburseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disbursingId) return;
    if (!window.confirm('Confirm marking this payroll as DISBURSED? This action cannot be undone.')) {
      return;
    }
    setIsSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await payrollApi.disbursePayroll(disbursingId, {
        paymentDate,
        paymentMethod,
        transactionRef: transactionRef.trim(),
      });
      setSuccess('Payroll marked as DISBURSED.');
      setDisbursingId(null);
      setTransactionRef('');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to disburse payroll.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FinanceShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Payroll Disbursements
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Review, approve, and disburse employee monthly payrolls.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={loadData} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            Refresh
          </Button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] text-muted-foreground uppercase">Total Payroll</p>
              <p className="text-xl font-bold mt-1">{formatINR(summary.total)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] text-muted-foreground uppercase">Pending Approval</p>
              <p className="text-xl font-bold mt-1 text-amber-600">{formatINR(summary.pending)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] text-muted-foreground uppercase">Approved</p>
              <p className="text-xl font-bold mt-1 text-sky-600">{formatINR(summary.approved)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-[11px] text-muted-foreground uppercase">Disbursed</p>
              <p className="text-xl font-bold mt-1 text-emerald-600">{formatINR(summary.disbursed)}</p>
            </CardContent>
          </Card>
        </div>

        {error && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {disbursingId && (
          <Card className="border border-seg-plum/40">
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Disburse Approved Payroll</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleDisburseSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
                <div>
                  <label className="font-medium block mb-1">Payment Date *</label>
                  <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required />
                </div>
                <div>
                  <label className="font-medium block mb-1">Payment Method *</label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  >
                    <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                    <option value="UPI">UPI</option>
                    <option value="CHEQUE">CHEQUE</option>
                    <option value="CASH">CASH</option>
                    <option value="CARD">CARD</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium block mb-1">Transaction Reference *</label>
                  <Input
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="UTR / Cheque / Ref #"
                    required
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={isSubmitting}>
                    {isSubmitting ? 'Processing...' : 'Confirm Disburse'}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setDisbursingId(null)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Search employee or reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>
          <select
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="APPROVED">APPROVED</option>
            <option value="DISBURSED">DISBURSED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
          <Input
            type="number"
            min={1}
            max={12}
            placeholder="Month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="w-20 h-8 text-xs"
          />
          <Input
            type="number"
            min={2000}
            max={2100}
            placeholder="Year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="w-24 h-8 text-xs"
          />
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-4">
            {isLoading ? (
              <p className="text-xs text-muted-foreground py-6 text-center">Loading payroll records...</p>
            ) : filtered.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">No payroll records found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-3">Ref #</th>
                      <th className="py-2 pr-3">Employee</th>
                      <th className="py-2 pr-3">Period</th>
                      <th className="py-2 pr-3">Gross</th>
                      <th className="py-2 pr-3">Deductions</th>
                      <th className="py-2 pr-3">Net</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => (
                      <tr key={r.id} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-mono">{r.disbursementNumber}</td>
                        <td className="py-2 pr-3">
                          <div className="font-medium">{r.employee?.user?.fullName || r.employeeId}</div>
                          <div className="text-[11px] text-muted-foreground">{r.employee?.employeeCode}</div>
                        </td>
                        <td className="py-2 pr-3">
                          {String(r.month).padStart(2, '0')}/{r.year}
                        </td>
                        <td className="py-2 pr-3">{formatINR(Number(r.grossAmount))}</td>
                        <td className="py-2 pr-3">{formatINR(Number(r.totalDeductions))}</td>
                        <td className="py-2 pr-3 font-semibold">{formatINR(Number(r.netAmount))}</td>
                        <td className="py-2 pr-3">
                          <Badge variant="outline">{r.status}</Badge>
                        </td>
                        <td className="py-2 text-right space-x-1">
                          {r.status === 'DRAFT' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() => handleApprove(r.id, r.disbursementNumber)}
                            >
                              <ShieldCheck className="h-3.5 w-3.5 mr-1" />
                              Approve
                            </Button>
                          )}
                          {r.status === 'APPROVED' && (
                            <Button
                              size="sm"
                              className="h-7 text-xs"
                              onClick={() => setDisbursingId(r.id)}
                            >
                              <Send className="h-3.5 w-3.5 mr-1" />
                              Disburse
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </FinanceShell>
  );
}
