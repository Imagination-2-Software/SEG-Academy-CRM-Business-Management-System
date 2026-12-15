'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AppShell } from '@/components/layout';
import { facultyApiService } from '@/lib/api/faculty';
import { apiClient } from '@/lib/api/client';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, CheckCircle2, Edit2, Plus, Presentation, Trash2, Upload } from 'lucide-react';

export default function AdminCoursePlanPptPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [days, setDays] = useState<any[]>([]);
  const [busyDayId, setBusyDayId] = useState<string | null>(null);
  const [newTopic, setNewTopic] = useState('');
  const [newModule, setNewModule] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [editingDayId, setEditingDayId] = useState<string | null>(null);
  const [editTopic, setEditTopic] = useState('');
  const [editModule, setEditModule] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    facultyApiService
      .listAdminBatches()
      .then((res) => {
        setBatches(res || []);
        if (res?.length > 0) setSelectedBatchId(res[0].id);
      })
      .catch((err: any) => setError(err?.message || 'Failed to load batches.'));
  }, []);

  const loadPlan = useCallback(async () => {
    if (!selectedBatchId) return;
    setError(null);
    try {
      const cp = await facultyApiService.getCoursePlan(selectedBatchId);
      setDays(cp.days || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load course plan.');
    }
  }, [selectedBatchId]);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  const handleUpload = async (dayId: string, file: File | null) => {
    if (!file) return;
    setBusyDayId(dayId);
    setError(null);
    setSuccess(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiClient.post(`/faculty/course-plan/${dayId}/ppts`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSuccess(`Uploaded ${file.name} successfully.`);
      await loadPlan();
    } catch (err: any) {
      setError(err?.message || 'Failed to upload presentation.');
    } finally {
      setBusyDayId(null);
    }
  };

  const handleAddDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchId || !newTopic.trim()) return;
    setBusyDayId('new');
    setError(null);
    setSuccess(null);
    try {
      await facultyApiService.addCoursePlanDay(selectedBatchId, {
        topic: newTopic.trim(),
        moduleName: newModule.trim() || undefined,
        description: newDesc.trim() || undefined,
      });
      setNewTopic('');
      setNewModule('');
      setNewDesc('');
      setSuccess('Course plan day added.');
      await loadPlan();
    } catch (err: any) {
      setError(err?.message || 'Failed to add course plan day.');
    } finally {
      setBusyDayId(null);
    }
  };

  const handleSaveEditDay = async (dayId: string) => {
    if (!editTopic.trim()) return;
    setBusyDayId(dayId);
    setError(null);
    setSuccess(null);
    try {
      await facultyApiService.updateCoursePlanDay(dayId, {
        topic: editTopic.trim(),
        moduleName: editModule.trim(),
        description: editDesc.trim(),
      });
      setEditingDayId(null);
      setSuccess('Course plan day updated.');
      await loadPlan();
    } catch (err: any) {
      setError(err?.message || 'Failed to update course plan day.');
    } finally {
      setBusyDayId(null);
    }
  };

  const handleDeleteDay = async (dayId: string, dayNumber: number) => {
    if (!window.confirm(`Delete Day ${dayNumber} and all its PPT attachments?`)) return;
    setBusyDayId(dayId);
    setError(null);
    setSuccess(null);
    try {
      await facultyApiService.deleteCoursePlanDay(dayId);
      setSuccess(`Day ${dayNumber} deleted.`);
      await loadPlan();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete course plan day.');
    } finally {
      setBusyDayId(null);
    }
  };

  const handleDeleteAttachment = async (attachmentId: string, fileName: string) => {
    if (!window.confirm(`Delete presentation "${fileName}"?`)) return;
    setBusyDayId(attachmentId);
    setError(null);
    setSuccess(null);
    try {
      await facultyApiService.deleteCoursePlanPptAttachment(attachmentId);
      setSuccess(`Deleted ${fileName}.`);
      await loadPlan();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete presentation.');
    } finally {
      setBusyDayId(null);
    }
  };

  return (
    <AppShell allowedRoles={['FOUNDER_SUPER_ADMIN', 'ADMIN']}>
      <div className="space-y-6 max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Course Plan Presentations (PPT/PPTX)</h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
              Upload, replace, or remove day-wise presentations stored privately in Supabase Storage.
            </p>
          </div>
          <select
            value={selectedBatchId}
            onChange={(e) => setSelectedBatchId(e.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-xs"
          >
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.batchCode})
              </option>
            ))}
          </select>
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

        <Card>
          <CardHeader><CardTitle className="text-sm">Add Course Plan Day</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleAddDay} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <Input placeholder="Topic *" value={newTopic} onChange={(e) => setNewTopic(e.target.value)} required />
              <Input placeholder="Module / Chapter (optional)" value={newModule} onChange={(e) => setNewModule(e.target.value)} />
              <Input placeholder="Description (optional)" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
              <div className="sm:col-span-3">
                <Button type="submit" size="sm" disabled={!selectedBatchId || busyDayId === 'new'} className="bg-seg-plum text-white text-xs">
                  <Plus className="h-3.5 w-3.5 mr-1" /> {busyDayId === 'new' ? 'Adding...' : 'Add Day'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Day-Wise Presentation Management</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {days.length === 0 ? (
              <p className="text-xs text-muted-foreground">No day-wise course plan found for this batch.</p>
            ) : (
              days.map((day) => {
                const attachments = day.pptAttachments || [];
                return (
                  <div key={day.id} className="rounded-lg border p-3 text-xs space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      {editingDayId === day.id ? (
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input value={editTopic} onChange={(e) => setEditTopic(e.target.value)} placeholder="Topic *" className="h-8 text-xs" />
                          <Input value={editModule} onChange={(e) => setEditModule(e.target.value)} placeholder="Module" className="h-8 text-xs" />
                          <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder="Description" className="h-8 text-xs" />
                          <div className="sm:col-span-3 flex gap-2">
                            <Button size="sm" className="h-7 text-xs bg-seg-plum text-white" onClick={() => handleSaveEditDay(day.id)}>Save</Button>
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditingDayId(null)}>Cancel</Button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <p className="font-semibold">Day {day.dayNumber} — {day.topic}</p>
                          {day.moduleName && <p className="text-muted-foreground">Module: {day.moduleName}</p>}
                          <p className="text-muted-foreground">
                            {attachments.length} presentation{attachments.length === 1 ? '' : 's'} attached
                          </p>
                        </div>
                      )}
                      <div className="flex items-center gap-1.5 self-start sm:self-auto">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setEditingDayId(day.id);
                            setEditTopic(day.topic || '');
                            setEditModule(day.moduleName || '');
                            setEditDesc(day.description || '');
                          }}
                          title="Edit Day"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                          onClick={() => handleDeleteDay(day.id, day.dayNumber)}
                          title="Delete Day"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                        <label className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-medium cursor-pointer hover:bg-muted">
                          <Upload className="h-3.5 w-3.5 text-seg-plum" />
                          {busyDayId === day.id ? 'Uploading...' : 'Add PPT'}
                          <input
                            type="file"
                            accept=".ppt,.pptx"
                            className="hidden"
                            disabled={busyDayId === day.id}
                            onChange={(e) => handleUpload(day.id, e.target.files?.[0] || null)}
                          />
                        </label>
                      </div>
                    </div>
                    {attachments.length > 0 && (
                      <div className="space-y-1.5 pt-1 border-t border-border/50">
                        {attachments.map((att: any) => (
                          <div key={att.id} className="flex items-center justify-between rounded bg-muted/30 px-2.5 py-1.5">
                            <span className="flex items-center gap-1.5 truncate">
                              <Presentation className="h-3.5 w-3.5 text-seg-plum shrink-0" />
                              <span className="truncate">{att.fileName}</span>
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-destructive hover:text-destructive"
                              disabled={busyDayId === att.id}
                              onClick={() => handleDeleteAttachment(att.id, att.fileName)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
