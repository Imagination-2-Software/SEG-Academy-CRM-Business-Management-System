'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppShell } from '@/components/layout';
import { academicService, CourseSummary, CoursePlanDayPayload } from '@/lib/api/academic';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, ArrowLeft, CheckCircle2, Plus, Trash2 } from 'lucide-react';

export default function CreateBatchPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [courseId, setCourseId] = useState('');
  const [batchCode, setBatchCode] = useState('');
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [capacity, setCapacity] = useState(30);
  const [durationPreset, setDurationPreset] = useState<'45' | '60' | 'custom'>('45');
  const [customDays, setCustomDays] = useState(30);
  const [planDays, setPlanDays] = useState<CoursePlanDayPayload[]>([
    { dayNumber: 1, topic: '', moduleName: '', description: '' },
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    academicService
      .listCourses({ limit: 100, isActive: true })
      .then((res) => {
        setCourses(res.data || []);
        if (res.data?.length > 0) setCourseId(res.data[0].id);
      })
      .catch(() => {});
  }, []);

  const maxDurationDays = durationPreset === 'custom' ? Math.max(1, Number(customDays) || 1) : Number(durationPreset);

  const handleAddDay = () => {
    if (planDays.length >= maxDurationDays) {
      setError(`Cannot exceed selected duration of ${maxDurationDays} days.`);
      return;
    }
    const nextDay = planDays.length > 0 ? Math.max(...planDays.map((d) => d.dayNumber)) + 1 : 1;
    setPlanDays((prev) => [...prev, { dayNumber: nextDay, topic: '', moduleName: '', description: '' }]);
  };

  const handleRemoveDay = (dayNumber: number) => {
    setPlanDays((prev) =>
      prev
        .filter((d) => d.dayNumber !== dayNumber)
        .map((d, idx) => ({ ...d, dayNumber: idx + 1 })),
    );
  };

  const updateDay = (dayNumber: number, field: keyof CoursePlanDayPayload, value: string) => {
    setPlanDays((prev) =>
      prev.map((d) => (d.dayNumber === dayNumber ? { ...d, [field]: value } : d)),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    for (const d of planDays) {
      if (!d.topic.trim()) {
        setError(`Day ${d.dayNumber} must have a topic before creating the batch.`);
        return;
      }
    }

    setIsSaving(true);
    try {
      await academicService.createBatch({
        courseId,
        batchCode,
        name,
        startDate,
        endDate: endDate || undefined,
        capacity: Number(capacity) || 30,
        coursePlanDays: planDays.map((d) => ({
          dayNumber: d.dayNumber,
          topic: d.topic.trim(),
          moduleName: d.moduleName?.trim() || undefined,
          description: d.description?.trim() || undefined,
        })),
      });
      setSuccess('Batch and day-wise course plan created successfully.');
      setTimeout(() => router.push('/courses'), 800);
    } catch (err: any) {
      setError(err?.message || 'Failed to create batch.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell allowedRoles={['ADMIN', 'FOUNDER_SUPER_ADMIN']}>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Create Batch &amp; Day-Wise Course Plan</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Configure batch details and manually define the day-wise syllabus.
            </p>
          </div>
          <Link href="/courses">
            <Button variant="outline" size="sm" className="text-xs">
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back
            </Button>
          </Link>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}
        {success && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 flex gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" /><span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-sm">Batch Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[11px] font-medium block mb-1">Course *</label>
                <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-3" required>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.code})</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Batch Code *</label>
                <Input placeholder="e.g. FSW-2026-A" value={batchCode} onChange={(e) => setBatchCode(e.target.value)} required />
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Batch Name *</label>
                <Input placeholder="e.g. Alpha Morning" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Capacity *</label>
                <Input type="number" min={1} max={500} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} required />
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Start Date *</label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">End Date</label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
              <div>
                <label className="text-[11px] font-medium block mb-1">Course Plan Duration</label>
                <select
                  value={durationPreset}
                  onChange={(e) => setDurationPreset(e.target.value as '45' | '60' | 'custom')}
                  className="h-9 w-full rounded-md border bg-background px-3"
                >
                  <option value="45">45 Days</option>
                  <option value="60">60 Days</option>
                  <option value="custom">Custom Duration</option>
                </select>
              </div>
              {durationPreset === 'custom' && (
                <div>
                  <label className="text-[11px] font-medium block mb-1">Custom Days</label>
                  <Input type="number" min={1} max={365} value={customDays} onChange={(e) => setCustomDays(Number(e.target.value))} />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm">Day-Wise Course Plan ({planDays.length}/{maxDurationDays} days)</CardTitle>
              <Button type="button" size="sm" variant="outline" onClick={handleAddDay} className="text-xs h-8">
                <Plus className="h-3.5 w-3.5 mr-1" /> Add Day
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {planDays.map((day) => (
                <div key={day.dayNumber} className="rounded-lg border p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-seg-plum">Day {day.dayNumber}</span>
                    {planDays.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-destructive"
                        onClick={() => handleRemoveDay(day.dayNumber)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Input
                      placeholder={`Day ${day.dayNumber} Topic *`}
                      value={day.topic}
                      onChange={(e) => updateDay(day.dayNumber, 'topic', e.target.value)}
                      required
                    />
                    <Input
                      placeholder="Module / Chapter (optional)"
                      value={day.moduleName || ''}
                      onChange={(e) => updateDay(day.dayNumber, 'moduleName', e.target.value)}
                    />
                    <Input
                      className="sm:col-span-2"
                      placeholder="Learning objectives / description (optional)"
                      value={day.description || ''}
                      onChange={(e) => updateDay(day.dayNumber, 'description', e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={isSaving} className="bg-seg-plum text-white text-xs">
              {isSaving ? 'Creating Batch...' : 'Create Batch & Course Plan'}
            </Button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
