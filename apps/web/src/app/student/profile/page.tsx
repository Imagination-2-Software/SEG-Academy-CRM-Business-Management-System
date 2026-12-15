'use client';

import React, { useEffect, useState } from 'react';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { User, Mail, Phone, MapPin, Calendar, ShieldCheck, AlertCircle } from 'lucide-react';

export default function StudentProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadProfile() {
      try {
        const res = await studentApiService.getProfile();
        setProfile(res);
      } catch (err: any) {
        setError(err?.message || 'Failed to load profile.');
      } finally {
        setIsLoading(false);
      }
    }
    loadProfile();
  }, []);

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">My Profile</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Personal identity, verified contacts, and enrolment registration records.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="p-8 text-center text-xs text-muted-foreground">Loading your profile...</div>
        ) : profile ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="border border-border/80 p-6 md:col-span-1 text-center space-y-4">
              <div className="h-20 w-20 mx-auto rounded-full bg-seg-plum/10 text-seg-plum flex items-center justify-center text-2xl font-bold">
                {profile.fullName?.charAt(0) || 'S'}
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">{profile.fullName}</h3>
                <p className="text-xs text-muted-foreground font-mono mt-0.5">{profile.studentCode}</p>
                <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600">
                  <ShieldCheck className="h-3.5 w-3.5" /> Enrolled Student
                </div>
              </div>
            </Card>

            <Card className="border border-border/80 p-6 md:col-span-2 space-y-5">
              <h3 className="text-sm font-bold text-foreground border-b border-border/60 pb-2">
                Personal & Contact Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="text-muted-foreground block text-[11px]">Email Address</label>
                  <p className="font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" /> {profile.email}
                  </p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Phone Number</label>
                  <p className="font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" /> {profile.phoneNumber || 'Not provided'}
                  </p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Gender</label>
                  <p className="font-medium text-foreground mt-0.5">{profile.gender || 'Not specified'}</p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Nationality</label>
                  <p className="font-medium text-foreground mt-0.5">{profile.nationality || 'Indian'}</p>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-muted-foreground block text-[11px]">Residential Address</label>
                  <p className="font-medium text-foreground mt-0.5 flex items-start gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                    <span>
                      {[profile.addressLine1, profile.city, profile.state, profile.country]
                        .filter(Boolean)
                        .join(', ') || 'No address provided'}
                    </span>
                  </p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Guardian Name</label>
                  <p className="font-medium text-foreground mt-0.5">{profile.guardianName || 'N/A'}</p>
                </div>

                <div>
                  <label className="text-muted-foreground block text-[11px]">Guardian Phone</label>
                  <p className="font-medium text-foreground mt-0.5">{profile.guardianPhone || 'N/A'}</p>
                </div>
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </StudentShell>
  );
}
