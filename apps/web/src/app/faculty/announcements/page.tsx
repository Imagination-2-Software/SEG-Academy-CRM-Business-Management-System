'use client';

import React, { useEffect, useState } from 'react';
import { FacultyShell } from '@/components/faculty-layout/faculty-shell';
import { facultyApiService } from '@/lib/api/faculty';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export default function FacultyAnnouncementsPage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const [b, a] = await Promise.all([
        facultyApiService.getMyBatches(),
        facultyApiService.getAnnouncements(),
      ]);
      setBatches(b);
      setAnnouncements(a);
      if (b.length > 0 && !batchId) setBatchId(b[0].id);
    } catch (err: any) {
      setError(err?.message || 'Failed to load announcements.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const res = await facultyApiService.createAnnouncement({ batchId, title, message });
      setTitle('');
      setMessage('');
      setSuccess(`Announcement published to ${res.sentCount} enrolled student(s).`);
      loadAll();
    } catch (err: any) {
      setError(err?.message || 'Failed to publish announcement.');
    }
  };

  return (
    <FacultyShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Faculty Announcements</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Publish academic announcements exclusively to students enrolled in your assigned batches.
          </p>
        </div>

        {error && <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex gap-2"><AlertCircle className="h-4 w-4" />{error}</div>}
        {success && <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 flex gap-2"><CheckCircle2 className="h-4 w-4" />{success}</div>}

        <Card>
          <CardHeader><CardTitle className="text-sm">Publish Batch Announcement</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handlePublish} className="space-y-3 text-xs">
              <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="h-9 w-full sm:w-80 rounded-md border bg-background px-3">
                {batches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.batchCode})</option>)}
              </select>
              <Input placeholder="Announcement title *" value={title} onChange={(e) => setTitle(e.target.value)} required />
              <Input placeholder="Announcement message *" value={message} onChange={(e) => setMessage(e.target.value)} required />
              <Button type="submit" size="sm" className="bg-seg-plum text-white">Publish Announcement</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Recent Announcements</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {announcements.length === 0 ? (
              <p className="text-xs text-muted-foreground">No announcements published yet.</p>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="rounded-lg border p-3 text-xs">
                  <div className="flex justify-between">
                    <p className="font-semibold">{a.title}</p>
                    <span className="text-muted-foreground">{new Date(a.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="text-muted-foreground mt-1">{a.message}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </FacultyShell>
  );
}
