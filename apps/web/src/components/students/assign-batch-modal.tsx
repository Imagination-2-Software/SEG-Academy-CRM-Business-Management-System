'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { apiClient } from '@/lib/api/client';
import { academicService, BatchSummary } from '@/lib/api/academic';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, CheckCircle2, Layers, X } from 'lucide-react';

interface AssignBatchModalProps {
  studentId: string;
  studentName: string;
  currentBatchId?: string | null;
  onClose: () => void;
  onAssigned: () => void;
}

export function AssignBatchModal({
  studentId,
  studentName,
  currentBatchId,
  onClose,
  onAssigned,
}: AssignBatchModalProps) {
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [search, setSearch] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState(currentBatchId || '');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    academicService
      .listBatches({ limit: 100 })
      .then((res) => {
        const active = (res.data || []).filter(
          (b) => b.status === 'UPCOMING' || b.status === 'ONGOING',
        );
        setBatches(active);
        if (!selectedBatchId && active.length > 0) {
          setSelectedBatchId(active[0].id);
        }
      })
      .catch((err: any) => setError(err?.message || 'Failed to load batches.'))
      .finally(() => setIsLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.batchCode.toLowerCase().includes(q) ||
        b.course?.title?.toLowerCase().includes(q),
    );
  }, [batches, search]);

  const handleSave = async () => {
    if (!selectedBatchId) {
      setError('Please select a batch.');
      return;
    }
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await apiClient.post(`/students/${studentId}/assign-batch`, {
        batchId: selectedBatchId,
      });
      setSuccess('Batch assigned successfully.');
      onAssigned();
      setTimeout(onClose, 600);
    } catch (err: any) {
      setError(err?.message || 'Failed to assign batch.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl border bg-card p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Layers className="h-4 w-4 text-seg-plum" /> Assign Batch — {studentName}
          </h3>
          <button onClick={onClose} className="rounded p-1 hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive flex gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}
        {success && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-700 flex gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" /><span>{success}</span>
          </div>
        )}

        <Input
          placeholder="Search batches by name, code, or course..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-8 text-xs"
        />

        {isLoading ? (
          <p className="text-xs text-muted-foreground">Loading active batches...</p>
        ) : (
          <select
            value={selectedBatchId}
            onChange={(e) => setSelectedBatchId(e.target.value)}
            className="h-9 w-full rounded-md border bg-background px-3 text-xs"
          >
            <option value="">Select a batch...</option>
            {filtered.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.batchCode}) — {b.course?.title} [{b.status}]
              </option>
            ))}
          </select>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={isSaving || !selectedBatchId}
            onClick={handleSave}
            className="bg-seg-plum text-white text-xs"
          >
            {isSaving ? 'Saving...' : 'Assign Batch'}
          </Button>
        </div>
      </div>
    </div>
  );
}
