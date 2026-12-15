'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/layout';
import { facultyApiService } from '@/lib/api/faculty';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, CheckCircle2, Search, Trash2, UserCheck, Layers } from 'lucide-react';

export default function AdminFacultyAssignmentsPage() {
  const [facultyMembers, setFacultyMembers] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedFacultyId, setSelectedFacultyId] = useState<string>('');
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [facultySearch, setFacultySearch] = useState('');
  const [batchSearch, setBatchSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [members, allBatches] = await Promise.all([
        facultyApiService.listAdminFacultyMembers(),
        facultyApiService.listAdminBatches(),
      ]);
      setFacultyMembers(members);
      setBatches(allBatches);
      if (!selectedFacultyId && members.length > 0) {
        setSelectedFacultyId(members[0].id);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load faculty batch assignments.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedFaculty = useMemo(
    () => facultyMembers.find((f) => f.id === selectedFacultyId) || null,
    [facultyMembers, selectedFacultyId],
  );

  const filteredFaculty = useMemo(() => {
    const q = facultySearch.trim().toLowerCase();
    if (!q) return facultyMembers;
    return facultyMembers.filter(
      (f) =>
        f.user?.fullName?.toLowerCase().includes(q) ||
        f.user?.email?.toLowerCase().includes(q) ||
        f.employeeCode?.toLowerCase().includes(q),
    );
  }, [facultyMembers, facultySearch]);

  const filteredBatches = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    if (!q) return batches;
    return batches.filter(
      (b) =>
        b.name?.toLowerCase().includes(q) ||
        b.batchCode?.toLowerCase().includes(q) ||
        b.course?.title?.toLowerCase().includes(q),
    );
  }, [batches, batchSearch]);

  const assignedBatches = useMemo(
    () => batches.filter((b) => b.instructorId === selectedFacultyId),
    [batches, selectedFacultyId],
  );

  const toggleBatchSelection = (batchId: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(batchId) ? prev.filter((id) => id !== batchId) : [...prev, batchId],
    );
  };

  const handleAssign = async () => {
    if (!selectedFacultyId || selectedBatchIds.length === 0) return;
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await facultyApiService.assignBatchesToFaculty(selectedFacultyId, selectedBatchIds);
      setSelectedBatchIds([]);
      setSuccess(`Assigned ${res.assignedCount} batch(es) to ${selectedFaculty?.user?.fullName}.`);
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to assign batches.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUnassign = async (batchId: string) => {
    if (!selectedFacultyId) return;
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await facultyApiService.unassignBatchFromFaculty(selectedFacultyId, batchId);
      setSuccess('Batch assignment removed.');
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to remove batch assignment.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell allowedRoles={['ADMIN', 'FOUNDER_SUPER_ADMIN']}>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Manage Faculty Batch Assignments</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Assign or remove batches for Faculty members. Faculty only access students and data in their assigned batches.
          </p>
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Faculty List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-seg-plum" /> Faculty Members
              </CardTitle>
              <div className="relative mt-2">
                <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                <Input
                  placeholder="Search faculty..."
                  value={facultySearch}
                  onChange={(e) => setFacultySearch(e.target.value)}
                  className="h-8 pl-8 text-xs"
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[500px] overflow-y-auto">
              {isLoading ? (
                <p className="text-xs text-muted-foreground">Loading faculty...</p>
              ) : filteredFaculty.length === 0 ? (
                <p className="text-xs text-muted-foreground">No faculty members found.</p>
              ) : (
                filteredFaculty.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setSelectedFacultyId(f.id);
                      setSelectedBatchIds([]);
                    }}
                    className={`w-full text-left rounded-lg border p-3 text-xs transition-colors ${
                      selectedFacultyId === f.id
                        ? 'border-seg-plum bg-seg-plum/5'
                        : 'hover:bg-muted/50'
                    }`}
                  >
                    <p className="font-semibold">{f.user?.fullName}</p>
                    <p className="text-muted-foreground">{f.employeeCode} • {f.user?.email}</p>
                    <Badge variant="outline" className="mt-1.5 text-[10px]">
                      {f.instructedBatches?.length ?? 0} assigned
                    </Badge>
                  </button>
                ))
              )}
            </CardContent>
          </Card>

          {/* Right: Assigned + Available Batches */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Layers className="h-4 w-4 text-seg-plum" />
                  Currently Assigned Batches {selectedFaculty ? `— ${selectedFaculty.user?.fullName}` : ''}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {assignedBatches.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No batches currently assigned to this faculty member.</p>
                ) : (
                  assignedBatches.map((b) => (
                    <div key={b.id} className="flex items-center justify-between rounded-lg border p-3 text-xs">
                      <div>
                        <p className="font-semibold">{b.name} ({b.batchCode})</p>
                        <p className="text-muted-foreground">{b.course?.title} • {b.status}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                        disabled={isSaving}
                        onClick={() => handleUnassign(b.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 mr-1" /> Remove
                      </Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <CardTitle className="text-sm">Assign Batches</CardTitle>
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="Search batches..."
                    value={batchSearch}
                    onChange={(e) => setBatchSearch(e.target.value)}
                    className="h-8 w-48 text-xs"
                  />
                  <Button
                    size="sm"
                    className="h-8 bg-seg-plum text-white text-xs"
                    disabled={isSaving || !selectedFacultyId || selectedBatchIds.length === 0}
                    onClick={handleAssign}
                  >
                    {isSaving ? 'Saving...' : `Assign Selected (${selectedBatchIds.length})`}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 max-h-[380px] overflow-y-auto">
                {filteredBatches.map((b) => {
                  const isAssignedHere = b.instructorId === selectedFacultyId;
                  const isChecked = selectedBatchIds.includes(b.id);
                  return (
                    <label
                      key={b.id}
                      className={`flex items-center justify-between rounded-lg border p-3 text-xs cursor-pointer ${
                        isAssignedHere ? 'opacity-60 bg-muted/30' : 'hover:bg-muted/40'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          disabled={isAssignedHere}
                          checked={isChecked}
                          onChange={() => toggleBatchSelection(b.id)}
                        />
                        <div>
                          <p className="font-semibold">{b.name} ({b.batchCode})</p>
                          <p className="text-muted-foreground">
                            {b.course?.title} • {b.status} • {b._count?.enrolments ?? 0} students
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {b.instructor ? `Assigned: ${b.instructor.user?.fullName}` : 'Unassigned'}
                      </span>
                    </label>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
