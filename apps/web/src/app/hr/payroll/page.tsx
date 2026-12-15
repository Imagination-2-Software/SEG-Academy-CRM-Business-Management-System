'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { HrShell } from '@/components/hr-layout/hr-shell';
import { payrollApi, SalaryStructure, PayrollDisbursement } from '@/lib/api/payroll';
import { formatINR } from '@/lib/api/billing';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  PowerOff,
  Calendar,
  DollarSign,
} from 'lucide-react';

export default function HrPayrollPage() {
  const now = new Date();
  const [structures, setStructures] = useState<SalaryStructure[]>([]);
  const [drafts, setDrafts] = useState<PayrollDisbursement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [isGenerating, setIsGenerating] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [baseSalary, setBaseSalary] = useState('');
  const [hra, setHra] = useState('0');
  const [travelAllowance, setTravelAllowance] = useState('0');
  const [specialAllowance, setSpecialAllowance] = useState('0');
  const [epfDeduction, setEpfDeduction] = useState('0');
  const [professionalTax, setProfessionalTax] = useState('0');
  const [tdsDeduction, setTdsDeduction] = useState('0');
  const [effectiveFrom, setEffectiveFrom] = useState(now.toISOString().slice(0, 10));
  const [deactivatePrevious, setDeactivatePrevious] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [salRes, draftRes] = await Promise.all([
        payrollApi.listSalaryStructures(),
        payrollApi.listDisbursements({ month, year }).catch(() => []),
      ]);
      setStructures(salRes || []);
      setDrafts(draftRes || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load payroll data.');
    } finally {
      setIsLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateStructure = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await payrollApi.createSalaryStructure({
        employeeId: employeeId.trim(),
        baseSalary: Number(baseSalary),
        hra: Number(hra || 0),
        travelAllowance: Number(travelAllowance || 0),
        specialAllowance: Number(specialAllowance || 0),
        epfDeduction: Number(epfDeduction || 0),
        professionalTax: Number(professionalTax || 0),
        tdsDeduction: Number(tdsDeduction || 0),
        effectiveFrom,
        deactivatePrevious,
      });
      setSuccess('Salary structure created successfully.');
      setShowForm(false);
      setEmployeeId('');
      setBaseSalary('');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create salary structure.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    setError(null);
    setSuccess(null);
    try {
      await payrollApi.deactivateSalaryStructure(id);
      setSuccess('Salary structure deactivated.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to deactivate salary structure.');
    }
  };

  const handleGeneratePayroll = async () => {
    setIsGenerating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await payrollApi.generateMonthlyPayroll({ month, year });
      setSuccess(`Generated ${res.generatedCount} payroll draft(s) for ${month}/${year}.`);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to generate monthly payroll.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <HrShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              HR Payroll & Salary Structures
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Manage employee compensation structures and generate monthly payroll drafts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={loadData} disabled={isLoading}>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setShowForm((v) => !v)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              {showForm ? 'Close Form' : 'New Salary Structure'}
            </Button>
          </div>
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

        {showForm && (
          <Card className="border border-border/80">
            <CardHeader>
              <CardTitle className="text-sm font-semibold">Create Salary Structure</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateStructure} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-medium block mb-1">Employee ID *</label>
                  <Input value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} required placeholder="UUID of ProfileEmployee" />
                </div>
                <div>
                  <label className="font-medium block mb-1">Base Salary (INR) *</label>
                  <Input type="number" min="0" step="0.01" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} required />
                </div>
                <div>
                  <label className="font-medium block mb-1">Effective From *</label>
                  <Input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} required />
                </div>
                <div>
                  <label className="font-medium block mb-1">HRA</label>
                  <Input type="number" min="0" step="0.01" value={hra} onChange={(e) => setHra(e.target.value)} />
                </div>
                <div>
                  <label className="font-medium block mb-1">Travel Allowance</label>
                  <Input type="number" min="0" step="0.01" value={travelAllowance} onChange={(e) => setTravelAllowance(e.target.value)} />
                </div>
                <div>
                  <label className="font-medium block mb-1">Special Allowance</label>
                  <Input type="number" min="0" step="0.01" value={specialAllowance} onChange={(e) => setSpecialAllowance(e.target.value)} />
                </div>
                <div>
                  <label className="font-medium block mb-1">EPF Deduction</label>
                  <Input type="number" min="0" step="0.01" value={epfDeduction} onChange={(e) => setEpfDeduction(e.target.value)} />
                </div>
                <div>
                  <label className="font-medium block mb-1">Professional Tax</label>
                  <Input type="number" min="0" step="0.01" value={professionalTax} onChange={(e) => setProfessionalTax(e.target.value)} />
                </div>
                <div>
                  <label className="font-medium block mb-1">TDS Deduction</label>
                  <Input type="number" min="0" step="0.01" value={tdsDeduction} onChange={(e) => setTdsDeduction(e.target.value)} />
                </div>
                <div className="sm:col-span-3 flex items-center justify-between pt-2">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={deactivatePrevious}
                      onChange={(e) => setDeactivatePrevious(e.target.checked)}
                    />
                    Deactivate previous active structure for this employee
                  </label>
                  <Button type="submit" size="sm" disabled={isSaving}>
                    {isSaving ? 'Saving...' : 'Save Salary Structure'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Monthly Payroll Generation */}
        <Card className="border border-border/80">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-seg-plum" />
              Monthly Payroll Generation
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="number"
                min={1}
                max={12}
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="w-20 h-8 text-xs"
                aria-label="Month"
              />
              <Input
                type="number"
                min={2000}
                max={2100}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-24 h-8 text-xs"
                aria-label="Year"
              />
              <Button size="sm" onClick={handleGeneratePayroll} disabled={isGenerating}>
                {isGenerating ? 'Generating...' : `Generate Drafts (${month}/${year})`}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {drafts.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No payroll records found for {month}/{year}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-3">Ref #</th>
                      <th className="py-2 pr-3">Employee</th>
                      <th className="py-2 pr-3">Gross</th>
                      <th className="py-2 pr-3">Deductions</th>
                      <th className="py-2 pr-3">Net</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {drafts.map((d) => (
                      <tr key={d.id} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-mono">{d.disbursementNumber}</td>
                        <td className="py-2 pr-3">
                          {d.employee?.user?.fullName || d.employeeId} ({d.employee?.employeeCode})
                        </td>
                        <td className="py-2 pr-3">{formatINR(Number(d.grossAmount))}</td>
                        <td className="py-2 pr-3">{formatINR(Number(d.totalDeductions))}</td>
                        <td className="py-2 pr-3 font-semibold">{formatINR(Number(d.netAmount))}</td>
                        <td className="py-2">
                          <Badge variant="outline">{d.status}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Salary Structures Table */}
        <Card className="border border-border/80">
          <CardHeader>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-seg-orange" />
              Employee Salary Structures
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-xs text-muted-foreground py-6 text-center">Loading salary structures...</p>
            ) : structures.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">
                No salary structures configured yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-3">Employee</th>
                      <th className="py-2 pr-3">Base</th>
                      <th className="py-2 pr-3">Gross</th>
                      <th className="py-2 pr-3">Net</th>
                      <th className="py-2 pr-3">Effective</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {structures.map((s) => (
                      <tr key={s.id} className="border-b last:border-0">
                        <td className="py-2 pr-3">
                          <div className="font-medium">{s.employee?.user?.fullName || s.employeeId}</div>
                          <div className="text-[11px] text-muted-foreground">{s.employee?.employeeCode}</div>
                        </td>
                        <td className="py-2 pr-3">{formatINR(Number(s.baseSalary))}</td>
                        <td className="py-2 pr-3">{formatINR(Number(s.grossSalary))}</td>
                        <td className="py-2 pr-3 font-semibold">{formatINR(Number(s.netSalary))}</td>
                        <td className="py-2 pr-3">{new Date(s.effectiveFrom).toLocaleDateString()}</td>
                        <td className="py-2 pr-3">
                          <Badge variant={s.isActive ? 'default' : 'secondary'}>
                            {s.isActive ? 'ACTIVE' : 'INACTIVE'}
                          </Badge>
                        </td>
                        <td className="py-2 text-right">
                          {s.isActive && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs text-destructive"
                              onClick={() => handleDeactivate(s.id)}
                            >
                              <PowerOff className="h-3.5 w-3.5 mr-1" />
                              Deactivate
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
    </HrShell>
  );
}
