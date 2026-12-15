'use client';

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AppShell } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  organizationService,
  ProfileEmployee,
  AccountStatus,
  formatDate,
  getEmploymentTypeBadge,
  getAccountStatusBadge,
  getApprovalStatusBadge,
} from '@/lib/api/organization';
import { useAuth } from '@/lib/auth';
import {
  ArrowLeft,
  UserSquare2,
  Building2,
  Users2,
  Mail,
  Phone,
  Calendar,
  ShieldCheck,
  GraduationCap,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  UserX,
  ExternalLink,
  ChevronRight,
  Clock,
  Copy,
  Send,
} from 'lucide-react';

export default function EmployeeProfilePage() {
  const params = useParams();
  const employeeId = params.id as string;
  const { hasRole } = useAuth();
  const canApproveOrManageStatus = hasRole(['FOUNDER_SUPER_ADMIN', 'ADMIN']);

  const [employee, setEmployee] = useState<ProfileEmployee | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActionRunning, setIsActionRunning] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [devActivationUrl, setDevActivationUrl] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const fetchEmployee = async () => {
    setIsLoading(true);
    try {
      const data = await organizationService.getEmployeeById(employeeId);
      setEmployee(data);
    } catch {
      setEmployee(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (employeeId) {
      fetchEmployee();
    }
  }, [employeeId]);

  const handleStatusChange = async (newStatus: AccountStatus) => {
    if (!employee) return;
    setIsActionRunning(true);
    setStatusMessage(null);
    try {
      await organizationService.updateEmployeeStatus(employee.id, newStatus);
      setStatusMessage({ type: 'success', text: `Account status updated to ${newStatus}.` });
      await fetchEmployee();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to update account status.' });
    } finally {
      setIsActionRunning(false);
    }
  };

  const handleResendInvitation = async () => {
    if (!employee) return;
    setIsActionRunning(true);
    setStatusMessage(null);
    setDevActivationUrl(null);
    setCopiedInvite(false);
    try {
      const res = await organizationService.resendEmployeeInvitation(employee.id);
      setStatusMessage({ type: 'success', text: res.message || 'Invitation re-issued successfully.' });
      if (res.activationPath && typeof window !== 'undefined') {
        setDevActivationUrl(`${window.location.origin}${res.activationPath}`);
      }
      await fetchEmployee();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to resend invitation.' });
    } finally {
      setIsActionRunning(false);
    }
  };

  const handleApprove = async () => {
    if (!employee) return;
    setIsActionRunning(true);
    setStatusMessage(null);
    try {
      await organizationService.approveEmployee(employee.id);
      setStatusMessage({
        type: 'success',
        text: `${employee.fullName} has been approved and activated for CRM login.`,
      });
      await fetchEmployee();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to approve employee.' });
    } finally {
      setIsActionRunning(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;
    if (rejectReason.trim().length < 5) {
      setStatusMessage({ type: 'error', text: 'Rejection reason must be at least 5 characters.' });
      return;
    }
    setIsActionRunning(true);
    setStatusMessage(null);
    try {
      await organizationService.rejectEmployee(employee.id, rejectReason.trim());
      setStatusMessage({
        type: 'success',
        text: `Onboarding rejected for ${employee.fullName}.`,
      });
      setIsRejecting(false);
      setRejectReason('');
      await fetchEmployee();
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || 'Failed to reject employee.' });
    } finally {
      setIsActionRunning(false);
    }
  };

  if (isLoading) {
    return (
      <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER']}>
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-seg-plum border-t-transparent" />
          <p className="text-xs font-medium text-muted-foreground">
            Loading employee dossier...
          </p>
        </div>
      </AppShell>
    );
  }

  if (!employee) {
    return (
      <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER']}>
        <div className="mx-auto max-w-xl p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-foreground">
            Employee Profile Not Found
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            The requested staff member record does not exist in the active directory.
          </p>
          <div className="mt-6">
            <Link href="/employees">
              <Button size="sm" variant="outline">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back to Directory
              </Button>
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const typeBadge = getEmploymentTypeBadge(employee.employmentType);
  const statusBadge = getAccountStatusBadge(employee.status);
  const approvalBadge = getApprovalStatusBadge(employee.approvalStatus);

  return (
    <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN', 'HR_MANAGER']}>
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Link href="/employees" className="flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Employees
          </Link>
          <span>/</span>
          <span className="font-semibold text-foreground">{employee.fullName}</span>
        </div>

        {statusMessage && (
          <div
            className={`flex items-center gap-2 rounded-lg border p-3.5 text-xs font-medium ${
              statusMessage.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
            }`}
          >
            {statusMessage.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <span>{statusMessage.text}</span>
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

        {/* Profile Dossier Header */}
        <div className="rounded-xl border border-border/80 bg-card p-6 shadow-sm">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {/* Initials Avatar */}
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-seg-plum text-xl font-black text-white shadow-sm">
                {employee.fullName
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>

              {/* Title & Metadata */}
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    {employee.fullName}
                  </h1>
                  <Badge variant="plum" className="font-mono text-xs font-bold">
                    {employee.employeeCode}
                  </Badge>
                  <Badge variant={typeBadge.variant}>{typeBadge.label}</Badge>
                  <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                  <Badge variant={approvalBadge.variant}>{approvalBadge.label}</Badge>
                </div>

                <div className="text-sm font-medium text-foreground">
                  {employee.jobTitle}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground pt-1">
                  <div className="flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" />
                    <span>{employee.email}</span>
                  </div>
                  {employee.phoneNumber && (
                    <div className="flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" />
                      <span>{employee.phoneNumber}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Role-Gated Onboarding & Status Actions */}
            <div className="flex flex-wrap items-center gap-2">
              {employee.status === 'INVITED' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleResendInvitation}
                  disabled={isActionRunning}
                  className="text-xs text-seg-plum hover:bg-seg-plum-subtle"
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  Resend Invitation
                </Button>
              )}

              {canApproveOrManageStatus &&
                employee.status === 'PENDING_APPROVAL' &&
                employee.approvalStatus === 'PENDING_APPROVAL' && (
                  <>
                    <Button
                      size="sm"
                      onClick={handleApprove}
                      disabled={isActionRunning}
                      className="bg-emerald-600 text-xs text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                      Approve Employee
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setIsRejecting((prev) => !prev)}
                      disabled={isActionRunning}
                      className="text-xs text-red-700 hover:bg-red-50 dark:text-red-400"
                    >
                      <UserX className="mr-1.5 h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </>
                )}

              {canApproveOrManageStatus &&
                employee.approvalStatus === 'APPROVED' &&
                (employee.status === 'ACTIVE' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleStatusChange('SUSPENDED')}
                    disabled={isActionRunning}
                    className="text-xs text-amber-700 hover:bg-amber-50 dark:text-amber-400"
                  >
                    Suspend Account
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleStatusChange('ACTIVE')}
                    disabled={isActionRunning}
                    className="text-xs text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400"
                  >
                    Activate Account
                  </Button>
                ))}
            </div>
          </div>

          {isRejecting && (
            <form
              onSubmit={handleRejectSubmit}
              className="mt-4 rounded-xl border border-red-200 bg-red-50/50 p-4 space-y-3 dark:border-red-900/40 dark:bg-red-950/20"
            >
              <label className="block text-xs font-semibold text-foreground">
                Rejection Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Specify the reason for rejecting this employee onboarding request..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground"
                required
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsRejecting(false)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isActionRunning}
                  className="bg-red-600 text-xs text-white hover:bg-red-700"
                >
                  Confirm Rejection
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Onboarding & Approval Audit Card */}
        <div className="rounded-xl border border-border/70 bg-card p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Clock className="h-4 w-4 text-seg-plum" />
            Onboarding, Activation &amp; Approval Lifecycle
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Approval Status:</span>
              <Badge variant={approvalBadge.variant}>{approvalBadge.label}</Badge>
            </div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Invited At:</span>
              <span className="font-medium text-foreground">
                {employee.invitedAt ? formatDate(employee.invitedAt) : 'Not recorded'}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">Password Activated At:</span>
              <span className="font-medium text-foreground">
                {employee.activatedAt ? formatDate(employee.activatedAt) : 'Awaiting activation'}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-muted-foreground">
                {employee.approvalStatus === 'REJECTED' ? 'Rejected By:' : 'Approved By:'}
              </span>
              <span className="font-medium text-foreground">
                {employee.approvedBy?.fullName
                  ? `${employee.approvedBy.fullName}${employee.approvedAt ? ` (${formatDate(employee.approvedAt)})` : ''}`
                  : 'Pending Founder / Admin decision'}
              </span>
            </div>
          </div>

          {employee.rejectionReason && (
            <div className="rounded-lg border border-red-200 bg-red-50/60 p-3 text-xs text-red-800 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-300">
              <span className="font-semibold">Rejection Reason: </span>
              {employee.rejectionReason}
            </div>
          )}
        </div>

        {/* Detailed Information Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Organizational Hierarchy */}
          <div className="rounded-xl border border-border/70 bg-card p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Building2 className="h-4 w-4 text-seg-plum" />
              Organizational Placement
            </h2>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-muted-foreground">Department / Division:</span>
                {employee.departmentId ? (
                  <Link
                    href={`/departments/${employee.departmentId}`}
                    className="font-semibold text-foreground hover:text-seg-plum hover:underline"
                  >
                    {employee.departmentName || 'View Department'}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">Unassigned</span>
                )}
              </div>

              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-muted-foreground">Functional Team:</span>
                {employee.teamId ? (
                  <Link
                    href={`/teams/${employee.teamId}`}
                    className="font-semibold text-foreground hover:text-seg-plum hover:underline"
                  >
                    {employee.teamName || 'View Team'}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">General Staff</span>
                )}
              </div>

              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-muted-foreground">Reporting Manager:</span>
                {employee.managerId ? (
                  <Link
                    href={`/employees/${employee.managerId}`}
                    className="font-semibold text-foreground hover:text-seg-plum hover:underline"
                  >
                    {employee.managerName || 'View Manager'}
                  </Link>
                ) : (
                  <span className="text-muted-foreground font-medium">Reports to Directorate</span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Date of Joining:</span>
                <span className="font-semibold text-foreground">
                  {formatDate(employee.joinDate)}
                </span>
              </div>
            </div>
          </div>

          {/* System Privileges & RBAC */}
          <div className="rounded-xl border border-border/70 bg-card p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-seg-plum" />
              System Privileges & Security Role
            </h2>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-muted-foreground">Access Role:</span>
                <span className="font-bold text-seg-plum">{employee.roleName}</span>
              </div>

              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-muted-foreground">System Role Code:</span>
                <span className="font-mono text-muted-foreground">{employee.roleCode}</span>
              </div>

              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <span className="text-muted-foreground">Account Status:</span>
                <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">User UUID:</span>
                <span className="font-mono text-[10px] text-muted-foreground truncate max-w-[180px]">
                  {employee.userId}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Conditional Intern Details Card */}
        {employee.internProfile && (
          <div className="rounded-xl border border-seg-plum/30 bg-seg-plum-subtle/20 p-5 shadow-sm space-y-4 dark:bg-seg-plum/10">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-seg-plum" />
              Graduate Internship Track Particulars
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
              <div className="space-y-1">
                <span className="text-muted-foreground">Assigned Faculty Mentor:</span>
                <div className="font-semibold text-foreground">
                  {employee.internProfile.mentorName || 'Unassigned'}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-muted-foreground">Internship Duration:</span>
                <div className="font-semibold text-foreground">
                  {formatDate(employee.internProfile.startDate)} — {formatDate(employee.internProfile.endDate)}
                </div>
              </div>

              {employee.internProfile.collegeName && (
                <div className="space-y-1">
                  <span className="text-muted-foreground">College / Institution:</span>
                  <div className="font-semibold text-foreground">
                    {employee.internProfile.collegeName}
                  </div>
                </div>
              )}

              {employee.internProfile.academicDegree && (
                <div className="space-y-1">
                  <span className="text-muted-foreground">Degree & Field:</span>
                  <div className="font-semibold text-foreground">
                    {employee.internProfile.academicDegree}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Direct Reports Section (if any) */}
        {employee.directReports && employee.directReports.length > 0 && (
          <div className="rounded-xl border border-border/70 bg-card p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Users2 className="h-4 w-4 text-seg-plum" />
                Direct Reports ({employee.directReports.length})
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border/80 bg-muted/30 font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="px-3 py-2">Code</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Designation</th>
                    <th className="px-3 py-2">Team</th>
                    <th className="px-3 py-2 text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {employee.directReports.map((report) => (
                    <tr key={report.id} className="hover:bg-muted/30">
                      <td className="px-3 py-2.5 font-mono font-bold text-foreground">
                        {report.employeeCode}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-foreground">
                        <Link
                          href={`/employees/${report.id}`}
                          className="hover:text-seg-plum hover:underline"
                        >
                          {report.fullName}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {report.jobTitle}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {report.teamName || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Link href={`/employees/${report.id}`}>
                          <Button variant="ghost" size="sm" className="h-7 text-xs">
                            View
                            <ChevronRight className="ml-0.5 h-3 w-3" />
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
