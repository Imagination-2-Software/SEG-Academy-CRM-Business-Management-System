'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { HrShell } from '@/components/hr-layout/hr-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  organizationService,
  ProfileEmployee,
  Department,
  getEmploymentTypeBadge,
  getAccountStatusBadge,
  getApprovalStatusBadge,
} from '@/lib/api/organization';
import {
  Search,
  Eye,
  Mail,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

export default function HrEmployeesPage() {
  const [employees, setEmployees] = useState<ProfileEmployee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEmployees = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [empData, deptData] = await Promise.all([
        organizationService.getEmployees({
          search: search.trim() || undefined,
          departmentId: deptFilter !== 'ALL' ? deptFilter : undefined,
          employmentType: typeFilter !== 'ALL' ? typeFilter : undefined,
          status: statusFilter !== 'ALL' ? statusFilter : undefined,
        }),
        organizationService.getDepartments(),
      ]);
      setEmployees(empData || []);
      setDepartments(deptData || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load employee directory.');
    } finally {
      setIsLoading(false);
    }
  }, [search, deptFilter, typeFilter, statusFilter]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  return (
    <HrShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              HR Employee Directory
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Staff roster, departments, employment types, and onboarding status.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={fetchEmployees} disabled={isLoading}>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Refresh
            </Button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, or employee code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-xs"
            />
          </div>
          <select
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="ALL">All Types</option>
            <option value="FULL_TIME">Full Time</option>
            <option value="PART_TIME">Part Time</option>
            <option value="CONTRACT">Contract</option>
            <option value="INTERN">Intern</option>
          </select>
          <select
            className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INVITED">Invited</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        <div className="rounded-xl border border-border/80 bg-card overflow-hidden">
          {isLoading ? (
            <p className="text-xs text-muted-foreground py-8 text-center">Loading employees...</p>
          ) : employees.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">No employees found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-left text-muted-foreground">
                    <th className="py-2.5 px-4">Employee</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4">Type</th>
                    <th className="py-2.5 px-4">Approval</th>
                    <th className="py-2.5 px-4">Account</th>
                    <th className="py-2.5 px-4 text-right">View</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp: any) => {
                    const typeBadge = getEmploymentTypeBadge(emp.employmentType);
                    const accBadge = getAccountStatusBadge(emp.status || 'ACTIVE');
                    const appBadge = getApprovalStatusBadge(emp.approvalStatus);
                    return (
                      <tr key={emp.id} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-foreground">{emp.fullName || emp.employeeCode}</div>
                          <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <span>{emp.employeeCode}</span>
                            {emp.email && (
                              <>
                                <span>•</span>
                                <Mail className="h-3 w-3" />
                                <span>{emp.email}</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">{emp.departmentName || '—'}</td>
                        <td className="py-2.5 px-4">
                          <Badge variant={typeBadge.variant as any}>
                            {typeBadge.label}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge variant={appBadge.variant as any}>
                            {appBadge.label}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge variant={accBadge.variant as any}>
                            {accBadge.label}
                          </Badge>
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <Link href={`/employees/${emp.id}`}>
                            <Button size="sm" variant="ghost" className="h-7 text-xs">
                              <Eye className="h-3.5 w-3.5 mr-1" />
                              Details
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </HrShell>
  );
}
