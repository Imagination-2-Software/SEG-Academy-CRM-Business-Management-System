'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/layout';
import { apiClient } from '@/lib/api/client';
import { academicService, BatchSummary } from '@/lib/api/academic';
import { organizationService, ProfileEmployee } from '@/lib/api/organization';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';

const DAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;

export default function AcademicTimetablePage() {
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [employees, setEmployees] = useState<ProfileEmployee[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [dayOfWeek, setDayOfWeek] = useState<string>('MONDAY');
  const [startTime, setStartTime] = useState('09:30');
  const [endTime, setEndTime] = useState('11:00');
  const [instructorId, setInstructorId] = useState('');
  const [roomNumber, setRoomNumber] = useState('Room 101');
  const [sessionType, setSessionType] = useState('THEORY');
  const [deliveryMode, setDeliveryMode] = useState<'OFFLINE' | 'ONLINE'>('OFFLINE');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [batchRes, empRes, schedRes] = await Promise.all([
        academicService.listBatches({ limit: 50 }),
        organizationService.getEmployees(),
        apiClient.get<any[]>(`/academic/timetable${selectedBatchId ? `?batchId=${selectedBatchId}` : ''}`),
      ]);
      setBatches(batchRes.data || []);
      setEmployees(empRes || []);
      setSchedules(schedRes.data || []);
      if (!selectedBatchId && batchRes.data?.length > 0) {
        setSelectedBatchId(batchRes.data[0].id);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load timetable data.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedBatchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const batch = batches.find((b) => b.id === selectedBatchId);
    if (!batch) {
      setError('Please select a batch.');
      return;
    }
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post('/academic/timetable', {
        batchId: batch.id,
        courseId: batch.courseId,
        instructorId: instructorId || undefined,
        dayOfWeek,
        startTime,
        endTime,
        roomNumber,
        sessionType,
        deliveryMode,
        meetingUrl: deliveryMode === 'ONLINE' ? meetingUrl : undefined,
      });
      setSuccess('Class schedule created.');
      setShowForm(false);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to create class schedule.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this class schedule entry?')) return;
    setError(null);
    setSuccess(null);
    try {
      await apiClient.delete(`/academic/timetable/${id}`);
      setSuccess('Schedule entry deleted.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete schedule entry.');
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Academic Timetable Management
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Create and manage weekly Monday–Sunday class schedules with conflict detection.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={loadData} disabled={isLoading}>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setShowForm((v) => !v)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              {showForm ? 'Close Form' : 'Add Schedule'}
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
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-semibold">New Class Schedule</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="font-medium block mb-1">Batch *</label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    value={selectedBatchId}
                    onChange={(e) => setSelectedBatchId(e.target.value)}
                    required
                  >
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.batchCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium block mb-1">Day of Week *</label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value)}
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium block mb-1">Instructor</label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    value={instructorId}
                    onChange={(e) => setInstructorId(e.target.value)}
                  >
                    <option value="">TBA</option>
                    {employees.map((emp: any) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName || emp.employeeCode}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium block mb-1">Start Time *</label>
                  <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
                </div>
                <div>
                  <label className="font-medium block mb-1">End Time *</label>
                  <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
                </div>
                <div>
                  <label className="font-medium block mb-1">Session Type</label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    value={sessionType}
                    onChange={(e) => setSessionType(e.target.value)}
                  >
                    <option value="THEORY">THEORY</option>
                    <option value="PRACTICUM_LAB">PRACTICUM_LAB</option>
                    <option value="SEMINAR">SEMINAR</option>
                    <option value="MENTORING">MENTORING</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium block mb-1">Delivery Mode</label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                    value={deliveryMode}
                    onChange={(e) => setDeliveryMode(e.target.value as 'ONLINE' | 'OFFLINE')}
                  >
                    <option value="OFFLINE">OFFLINE</option>
                    <option value="ONLINE">ONLINE</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium block mb-1">Room / Location *</label>
                  <Input value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} required />
                </div>
                {deliveryMode === 'ONLINE' && (
                  <div>
                    <label className="font-medium block mb-1">Meeting URL</label>
                    <Input
                      type="url"
                      value={meetingUrl}
                      onChange={(e) => setMeetingUrl(e.target.value)}
                      placeholder="https://meet.google.com/..."
                    />
                  </div>
                )}
                <div className="sm:col-span-3 flex justify-end pt-2">
                  <Button type="submit" size="sm" disabled={isSaving}>
                    {isSaving ? 'Saving...' : 'Save Schedule'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-4">
            {isLoading ? (
              <p className="text-xs text-muted-foreground py-6 text-center">Loading schedules...</p>
            ) : schedules.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">No schedules configured yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 pr-3">Day</th>
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Batch / Course</th>
                      <th className="py-2 pr-3">Instructor</th>
                      <th className="py-2 pr-3">Mode</th>
                      <th className="py-2 text-right">Delete</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedules.map((s) => (
                      <tr key={s.id} className="border-b last:border-0">
                        <td className="py-2 pr-3 font-medium">{s.dayOfWeek}</td>
                        <td className="py-2 pr-3">
                          {s.startTime} – {s.endTime}
                        </td>
                        <td className="py-2 pr-3">
                          {s.batch?.name} — {s.course?.name}
                        </td>
                        <td className="py-2 pr-3">{s.instructor?.user?.fullName || 'TBA'}</td>
                        <td className="py-2 pr-3">
                          <Badge variant="outline">{s.deliveryMode}</Badge>
                        </td>
                        <td className="py-2 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs text-destructive"
                            onClick={() => handleDelete(s.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
    </AppShell>
  );
}
