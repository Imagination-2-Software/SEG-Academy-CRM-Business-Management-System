'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HrShell } from '@/components/hr-layout/hr-shell';
import { hrApiService, HrOnboardingItem, HrOnboardingResponse } from '@/lib/api/hr';
import { organizationService } from '@/lib/api/organization';
import { useAuth } from '@/lib/auth';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  UserPlus,
  Users,
  Clock,
  GraduationCap,
  AlertCircle,
  CheckCircle2,
  Send,
  UserX,
  Copy,
  Eye,
} from 'lucide-react';

export default function HrOnboardingPage() {
  const { hasRole } = useAuth();
  const canApproveOrReject = hasRole(['FOUNDER_SUPER_ADMIN', 'ADMIN']);

  const [data, setData] = useState<HrOnboardingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [devActivationUrl, setDevActivationUrl] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<HrOnboardingItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await hrApiService.getOnboarding();
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load employee onboarding data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleResendInvite = async (emp: HrOnboardingItem) => {
    setBusyId(emp.id);
    setActionBanner(null);
    setDevActivationUrl(null);
    setCopiedInvite(false);
    try {
      const res = await organizationService.resendEmployeeInvitation(emp.id);
      setActionBanner({ type: 'success', text: res.message || `Invitation re-issued for ${emp.email}.` });
      if (res.activationPath && typeof window !== 'undefined') {
        setDevActivationUrl(`${window.location.origin}${res.activationPath}`);
      }
      await load();
    } catch (err: any) {
      setActionBanner({ type: 'error', text: err.message || 'Failed to resend invitation.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleApprove = async (emp: HrOnboardingItem) => {
    setBusyId(emp.id);
    setActionBanner(null);
    try {
      await organizationService.approveEmployee(emp.id);
      setActionBanner({
        type: 'success',
        text: `${emp.fullName} approved and activated for CRM login.`,
      });
      await load();
    } catch (err: any) {
      setActionBanner({ type: 'error', text: err.message || 'Approval failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 5) {
      setActionBanner({ type: 'error', text: 'Rejection reason must be at least 5 characters.' });
      return;
    }
    setBusyId(rejectTarget.id);
    setActionBanner(null);
    try {
      await organizationService.rejectEmployee(rejectTarget.id, rejectReason.trim());
      setActionBanner({
        type: 'success',
        text: `Onboarding rejected for ${rejectTarget.fullName}.`,
      });
      setRejectTarget(null);
      setRejectReason('');
      await load();
    } catch (err: any) {
      setActionBanner({ type: 'error', text: err.message || 'Rejection failed.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <HrShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Employee Onboarding, Invitations &amp; Approvals
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Track invited staff, single-use activation status, and Founder/Admin onboarding approvals.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/employees/create">
              <Button size="sm" className="bg-seg-plum hover:bg-seg-plum-hover text-white text-xs h-8">
                <UserPlus className="h-3.5 w-3.5 mr-1.5" />
                Onboard New Staff
              </Button>
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-4 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {actionBanner && (
          <div
            className={`rounded-lg border p-3.5 text-xs flex items-center gap-2 ${
              actionBanner.type === 'error'
                ? 'bg-destructive/10 border-destructive/20 text-destructive'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-900/40 dark:text-emerald-300'
            }`}
          >
            {actionBanner.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <span>{actionBanner.text}</span>
          </div>
        )}

        {devActivationUrl && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2 dark:border-amber-900/50 dark:bg-amber-950/20">
            <div className="text-xs font-semibold text-amber-900 dark:text-amber-300">
              Development Activation Link (Single-Use, No Email Sent)
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                readOnly
                value={devActivationUrl}
                className="flex-1 rounded-md border border-amber-300 bg-background px-3 py-1.5 font-mono text-[11px] text-foreground"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(devActivationUrl);
                  setCopiedInvite(true);
                }}
                className="shrink-0 text-xs"
              >
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                {copiedInvite ? 'Copied!' : 'Copy Link'}
              </Button>
            </div>
          </div>
        )}

        {/* Summary Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Total Onboarded</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.summary.totalOnboarded ?? 0}
                </h3>
                <p className="text-[10px] text-muted-foreground mt-0.5">Staff on record</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-seg-plum/10 text-seg-plum flex items-center justify-center">
                <Users className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Active Staff</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.summary.activeCount ?? 0}
                </h3>
                <p className="text-[10px] text-emerald-600 font-medium mt-0.5">Approved &amp; active</p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Pending Approval</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.summary.pendingApprovalCount ?? 0}
                </h3>
                <p className="text-[10px] text-amber-600 font-medium mt-0.5">
                  {data?.summary.invitedCount ?? 0} invited (unactivated)
                </p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Clock className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border border-border/80 shadow-xs">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">Interns / Trainees</p>
                <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1">
                  {isLoading ? '...' : data?.summary.internCount ?? 0}
                </h3>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {data?.summary.rejectedCount ?? 0} rejected
                </p>
              </div>
              <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center">
                <GraduationCap className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Rejection Form Modal Card */}
        {rejectTarget && (
          <Card className="border border-red-300 bg-red-50/40 dark:border-red-900/50 dark:bg-red-950/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-foreground">
                Reject Onboarding: {rejectTarget.fullName} ({rejectTarget.employeeCode})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRejectConfirm} className="space-y-3">
                <textarea
                  rows={2}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Provide mandatory rejection reason (minimum 5 characters)..."
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground"
                  required
                />
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRejectTarget(null);
                      setRejectReason('');
                    }}
                    className="text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={busyId === rejectTarget.id}
                    className="bg-red-600 text-xs text-white hover:bg-red-700"
                  >
                    Confirm Rejection
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Onboarding Roster Table */}
        <Card className="border border-border/80">
          <CardHeader className="pb-3 border-b border-border/60 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-bold text-foreground">Staff Induction &amp; Approval Roster</CardTitle>
            <span className="text-xs text-muted-foreground">
              {data?.employees.length ?? 0} employee profiles
            </span>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="p-12 text-center text-xs text-muted-foreground">Loading onboarding records...</div>
            ) : data?.employees && data.employees.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-border/60 text-muted-foreground font-semibold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="pb-2.5">Employee</th>
                      <th className="pb-2.5">Designation &amp; Department</th>
                      <th className="pb-2.5">Account Status</th>
                      <th className="pb-2.5">Approval State</th>
                      <th className="pb-2.5">Join Date</th>
                      <th className="pb-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {data.employees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-seg-plum/10 text-xs font-bold text-seg-plum">
                              {emp.fullName.charAt(0)}
                            </div>
                            <div>
                              <Link
                                href={`/employees/${emp.id}`}
                                className="font-semibold text-foreground hover:text-seg-plum hover:underline"
                              >
                                {emp.fullName}
                              </Link>
                              <p className="text-[11px] text-muted-foreground">{emp.email}</p>
                              <span className="font-mono text-[10px] text-muted-foreground">{emp.employeeCode}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-medium text-foreground">{emp.jobTitle}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {emp.department || 'Unassigned'} {emp.team ? `• ${emp.team}` : ''}
                          </p>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              emp.accountStatus === 'ACTIVE'
                                ? 'bg-emerald-500/10 text-emerald-600'
                                : emp.accountStatus === 'REJECTED' || emp.accountStatus === 'SUSPENDED'
                                ? 'bg-red-500/10 text-red-600'
                                : 'bg-amber-500/10 text-amber-600'
                            }`}
                          >
                            {emp.accountStatus}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <div>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                emp.approvalStatus === 'APPROVED'
                                  ? 'bg-emerald-500/10 text-emerald-600'
                                  : emp.approvalStatus === 'REJECTED'
                                  ? 'bg-red-500/10 text-red-600'
                                  : 'bg-amber-500/10 text-amber-600'
                              }`}
                            >
                              {emp.approvalStatus}
                            </span>
                            {emp.rejectionReason && (
                              <p className="mt-1 max-w-[180px] truncate text-[10px] text-red-600" title={emp.rejectionReason}>
                                {emp.rejectionReason}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-muted-foreground">
                          {new Date(emp.joinDate).toLocaleDateString('en-IN', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {emp.accountStatus === 'INVITED' && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === emp.id}
                                onClick={() => handleResendInvite(emp)}
                                className="h-7 px-2 text-[11px]"
                              >
                                <Send className="mr-1 h-3 w-3" />
                                Resend Invite
                              </Button>
                            )}
                            {canApproveOrReject &&
                              emp.accountStatus === 'PENDING_APPROVAL' &&
                              emp.approvalStatus === 'PENDING_APPROVAL' && (
                                <>
                                  <Button
                                    size="sm"
                                    disabled={busyId === emp.id}
                                    onClick={() => handleApprove(emp)}
                                    className="h-7 bg-emerald-600 px-2 text-[11px] text-white hover:bg-emerald-700"
                                  >
                                    <CheckCircle2 className="mr-1 h-3 w-3" />
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={busyId === emp.id}
                                    onClick={() => setRejectTarget(emp)}
                                    className="h-7 px-2 text-[11px] text-red-600 hover:bg-red-50"
                                  >
                                    <UserX className="mr-1 h-3 w-3" />
                                    Reject
                                  </Button>
                                </>
                              )}
                            <Link href={`/employees/${emp.id}`}>
                              <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]">
                                <Eye className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-muted-foreground space-y-2">
                <Users className="h-8 w-8 mx-auto text-muted-foreground/60 mb-2" />
                <p>No employee records found in directory.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </HrShell>
  );
}
