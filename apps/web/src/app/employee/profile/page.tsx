'use client';

import React, { useEffect, useState } from 'react';
import { EmployeeShell } from '@/components/employee-layout/employee-shell';
import { employeeApiService } from '@/lib/api/employee-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { User, Briefcase, Mail, Phone, Calendar, Building2, AlertCircle } from 'lucide-react';

export default function EmployeeProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await employeeApiService.getProfile();
        setProfile(res);
      } catch (err: any) {
        setError(err?.message || 'Failed to load employee profile.');
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  return (
    <EmployeeShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">My Staff Profile</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Internal organizational details, job title, department assignment, and direct reporting line.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="p-8 text-center text-xs text-muted-foreground">Loading profile...</div>
        ) : profile ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="border border-border/80 p-6 md:col-span-1 text-center space-y-4">
              <div className="h-20 w-20 mx-auto rounded-full bg-seg-plum/10 text-seg-plum flex items-center justify-center text-2xl font-bold">
                {profile.user.fullName?.charAt(0) || 'E'}
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">{profile.user.fullName}</h3>
                <p className="text-xs text-muted-foreground font-mono mt-0.5">{profile.employeeCode}</p>
                <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-seg-plum/10 px-2.5 py-0.5 text-xs font-semibold text-seg-plum">
                  <Briefcase className="h-3.5 w-3.5" /> {profile.jobTitle}
                </div>
              </div>
            </Card>

            <Card className="border border-border/80 p-6 md:col-span-2 space-y-5">
              <h3 className="text-sm font-bold text-foreground border-b border-border/60 pb-2">
                Employment & Operational Hierarchy
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="text-muted-foreground block text-[11px]">Email Address</label>
                  <p className="font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" /> {profile.user.email}
                  </p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Contact Phone</label>
                  <p className="font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" /> {profile.user.phoneNumber || 'Not configured'}
                  </p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Department</label>
                  <p className="font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-muted-foreground" /> {profile.department?.name || 'General Operations'}
                  </p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Team</label>
                  <p className="font-medium text-foreground mt-0.5">{profile.team?.name || 'Unassigned'}</p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Employment Classification</label>
                  <p className="font-medium text-foreground mt-0.5">{profile.employmentType}</p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Joining Date</label>
                  <p className="font-medium text-foreground mt-0.5">
                    {new Date(profile.joinDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-muted-foreground block text-[11px]">Reporting Manager</label>
                  <p className="font-medium text-foreground mt-0.5">
                    {profile.manager ? `${profile.manager.name} (${profile.manager.designation})` : 'Reports to Founders'}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </EmployeeShell>
  );
}
