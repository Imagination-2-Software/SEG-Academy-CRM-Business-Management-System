'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GraduationCap, Calendar, UserCheck, BookOpen, Clock, AlertCircle, ArrowRight } from 'lucide-react';

export default function StudentCoursesPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await studentApiService.getCourses();
        setCourses(res || []);
      } catch (err: any) {
        setError(err?.message || 'Failed to load enrolled courses.');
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
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">My Courses & Batches</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Your active cohorts, curriculum details, faculty instructors, and batch schedules.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="p-8 text-center text-xs text-muted-foreground">Loading your enrolled courses...</div>
        ) : courses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {courses.map((item) => (
              <Card key={item.enrolmentId} className="border border-border/80 shadow-xs flex flex-col justify-between">
                <CardHeader className="pb-3 border-b border-border/60">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-seg-orange">
                      {item.course.code}
                    </span>
                    <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2 py-0.5 text-[11px] font-medium">
                      {item.status}
                    </span>
                  </div>
                  <CardTitle className="text-base font-bold text-foreground mt-1">
                    {item.course.title}
                  </CardTitle>
                </CardHeader>

                <CardContent className="pt-4 space-y-4 text-xs">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Enrolment Number:</span>
                      <span className="font-mono font-medium text-foreground">{item.enrolmentNumber}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Assigned Batch:</span>
                      <span className="font-medium text-foreground">{item.batch.name} ({item.batch.batchCode})</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Duration:</span>
                      <span className="font-medium text-foreground">{item.course.durationWeeks} Weeks</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Faculty Instructor:</span>
                      <span className="font-medium text-foreground">
                        {item.batch.instructor?.name || 'Academic Faculty'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Cohort Start Date:</span>
                      <span className="font-medium text-foreground">
                        {new Date(item.batch.startDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 rounded-lg border border-primary/20 bg-primary/5 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground">Learning Hub</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Access your modules, video lessons, PDF notes and assessments.
                    </p>
                    <Link href={`/student/lms?batchId=${item.batch.id}`} className="block">
                      <Button size="sm" className="w-full justify-between text-xs">
                        <span>Open Learning Hub</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border border-dashed border-border/80 p-8 text-center">
            <BookOpen className="h-8 w-8 mx-auto text-muted-foreground/60 mb-2" />
            <p className="text-xs text-muted-foreground">No active course enrolments found.</p>
          </Card>
        )}
      </div>
    </StudentShell>
  );
}
