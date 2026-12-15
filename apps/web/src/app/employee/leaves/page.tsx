'use client';

import React, { useEffect, useState } from 'react';
import { EmployeeShell } from '@/components/employee-layout/employee-shell';
import { employeeApiService } from '@/lib/api/employee-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CalendarCheck2, Info, Plus, CheckCircle2, AlertCircle } from 'lucide-react';

export default function EmployeeLeavesPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showApplyModal, setShowApplyModal] = useState(false);

  // Form state
  const [leaveType, setLeaveType] = useState('CASUAL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function loadData() {
    try {
      const res = await employeeApiService.getLeaves();
      setData(res);
    } catch (err) {
      // Fallback
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate || !reason) return;

    setIsSubmitting(true);
    setSuccessMsg(null);

    try {
      const res = await employeeApiService.applyLeave({ leaveType, startDate, endDate, reason });
      setSuccessMsg(res.message);
      setTimeout(() => {
        setShowApplyModal(false);
        setReason('');
        setSuccessMsg(null);
      }, 1500);
    } catch (err) {
      // Error
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <EmployeeShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Leave Management</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Leave allowances, pending vacation approvals, medical leaves, and holiday requests.
            </p>
          </div>
          <Button
            size="sm"
            className="bg-seg-plum text-white hover:bg-seg-plum/90 text-xs"
            onClick={() => setShowApplyModal(true)}
          >
            <Plus className="h-3.5 w-3.5 mr-1.5" /> Apply for Leave
          </Button>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-sky-500/20 bg-sky-500/10 p-4 text-xs text-sky-800 dark:text-sky-300">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h4 className="font-semibold">Leave Engine Status</h4>
            <p className="leading-relaxed">
              {data?.message || 'Staff leave application and balance ledger engine is pending HR schema activation.'}
            </p>
          </div>
        </div>

        {/* Leave Balances Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="border border-border/80 p-4">
            <span className="text-[11px] text-muted-foreground font-medium">Casual Leave Balance</span>
            <div className="text-xl font-bold text-foreground mt-1">
              {data?.leaveBalances?.casualLeave ?? 12} Days
            </div>
          </Card>

          <Card className="border border-border/80 p-4">
            <span className="text-[11px] text-muted-foreground font-medium">Sick / Medical Leave</span>
            <div className="text-xl font-bold text-emerald-600 mt-1">
              {data?.leaveBalances?.sickLeave ?? 8} Days
            </div>
          </Card>

          <Card className="border border-border/80 p-4">
            <span className="text-[11px] text-muted-foreground font-medium">Academic / Symposium Leave</span>
            <div className="text-xl font-bold text-sky-600 mt-1">
              {data?.leaveBalances?.academicLeave ?? 5} Days
            </div>
          </Card>
        </div>

        {/* Apply Leave Modal Dialog */}
        {showApplyModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <Card className="w-full max-w-lg border border-border/80 shadow-lg p-6 bg-card">
              <h3 className="text-base font-bold text-foreground mb-1">Apply for Staff Leave</h3>
              <p className="text-xs text-muted-foreground mb-4">
                Submit your leave application for department manager review.
              </p>

              {successMsg ? (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 p-4 text-xs text-emerald-600 font-semibold">
                  <CheckCircle2 className="h-4 w-4" /> {successMsg}
                </div>
              ) : (
                <form onSubmit={handleApply} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Leave Type</label>
                    <select
                      className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
                      value={leaveType}
                      onChange={(e) => setLeaveType(e.target.value)}
                    >
                      <option value="CASUAL">Casual Leave</option>
                      <option value="SICK">Medical / Sick Leave</option>
                      <option value="ACADEMIC">Academic / Training Leave</option>
                      <option value="UNPAID">Leave Without Pay (LWP)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Start Date *</label>
                      <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">End Date *</label>
                      <Input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">Reason *</label>
                    <Input
                      placeholder="Specify reason for leave..."
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      required
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowApplyModal(false)}
                      disabled={isSubmitting}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      className="bg-seg-plum text-white hover:bg-seg-plum/90"
                      disabled={isSubmitting || !startDate || !endDate}
                    >
                      {isSubmitting ? 'Submitting...' : 'Submit Leave'}
                    </Button>
                  </div>
                </form>
              )}
            </Card>
          </div>
        )}
      </div>
    </EmployeeShell>
  );
}
