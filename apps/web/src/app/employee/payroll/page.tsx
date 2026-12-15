'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { EmployeeShell } from '@/components/employee-layout/employee-shell';
import { payrollApi, PayrollDisbursement } from '@/lib/api/payroll';
import { formatINR } from '@/lib/api/billing';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Receipt, RefreshCw, Eye } from 'lucide-react';

export default function EmployeePayrollPage() {
  const [payslips, setPayslips] = useState<PayrollDisbursement[]>([]);
  const [selected, setSelected] = useState<PayrollDisbursement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await payrollApi.getMyPayroll();
      setPayslips(data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load your payroll history.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <EmployeeShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Salary & Payslips
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Your monthly compensation statements, deductions, and disbursement status.
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={loadData} disabled={isLoading}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
            Refresh
          </Button>
        </div>

        {error && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {selected && (
          <Card className="border border-seg-plum/40">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold">
                Payslip — {String(selected.month).padStart(2, '0')}/{selected.year} ({selected.disbursementNumber})
              </CardTitle>
              <Button size="sm" variant="ghost" onClick={() => setSelected(null)}>
                Close
              </Button>
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <p className="text-muted-foreground">Gross Salary</p>
                <p className="font-semibold text-sm">{formatINR(Number(selected.grossAmount))}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Total Deductions</p>
                <p className="font-semibold text-sm">{formatINR(Number(selected.totalDeductions))}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Net Pay</p>
                <p className="font-bold text-sm text-emerald-600">{formatINR(Number(selected.netAmount))}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Payment Status</p>
                <Badge variant="outline" className="mt-1">{selected.status}</Badge>
              </div>
              {selected.paymentDate && (
                <div>
                  <p className="text-muted-foreground">Payment Date</p>
                  <p className="font-medium">{new Date(selected.paymentDate).toLocaleDateString()}</p>
                </div>
              )}
              {selected.transactionRef && (
                <div>
                  <p className="text-muted-foreground">Transaction Ref</p>
                  <p className="font-mono">{selected.transactionRef}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Receipt className="h-4 w-4 text-seg-plum" />
              Payroll History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-xs text-muted-foreground py-6 text-center">Loading your payslips...</p>
            ) : payslips.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                No payroll records available yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-3">Period</th>
                      <th className="py-2 pr-3">Ref #</th>
                      <th className="py-2 pr-3">Gross</th>
                      <th className="py-2 pr-3">Deductions</th>
                      <th className="py-2 pr-3">Net Pay</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Payment Date</th>
                      <th className="py-2 text-right">Payslip</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payslips.map((p) => (
                      <tr key={p.id} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-medium">
                          {String(p.month).padStart(2, '0')}/{p.year}
                        </td>
                        <td className="py-2 pr-3 font-mono">{p.disbursementNumber}</td>
                        <td className="py-2 pr-3">{formatINR(Number(p.grossAmount))}</td>
                        <td className="py-2 pr-3">{formatINR(Number(p.totalDeductions))}</td>
                        <td className="py-2 pr-3 font-semibold">{formatINR(Number(p.netAmount))}</td>
                        <td className="py-2 pr-3">
                          <Badge variant="outline">{p.status}</Badge>
                        </td>
                        <td className="py-2 pr-3">
                          {p.paymentDate ? new Date(p.paymentDate).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-2 text-right">
                          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setSelected(p)}>
                            <Eye className="h-3.5 w-3.5 mr-1" />
                            View
                          </Button>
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
    </EmployeeShell>
  );
}
