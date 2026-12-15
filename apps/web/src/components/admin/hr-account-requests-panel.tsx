'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { hrAccountRequestsApi, HrAccountRequestItem } from '@/lib/api/hr';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

export function HrAccountRequestsPanel() {
  const { user } = useAuth();
  const roleCode = user?.role?.code;
  const canManage = roleCode === 'ADMIN' || roleCode === 'FOUNDER_SUPER_ADMIN';

  const [requests, setRequests] = useState<HrAccountRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activationLink, setActivationLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const loadRequests = useCallback(async () => {
    if (!canManage) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await hrAccountRequestsApi.listPending();
      setRequests(data || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load pending HR account requests.');
    } finally {
      setIsLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  if (!canManage) return null;

  const handleApprove = async (item: HrAccountRequestItem) => {
    if (!window.confirm(`Approve HR account request for ${item.user.fullName} (${item.user.email})?`)) {
      return;
    }
    setIsProcessing(true);
    setError(null);
    setActivationLink(null);
    setCopied(false);
    try {
      const res = await hrAccountRequestsApi.approve(item.id);
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      setActivationLink(`${origin}/activate-employee?token=${res.activationToken}`);
      await loadRequests();
    } catch (err: any) {
      setError(err?.message || 'Failed to approve HR account request.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingId || !rejectionReason.trim()) return;
    if (!window.confirm('Confirm rejecting this HR account request?')) return;
    setIsProcessing(true);
    setError(null);
    try {
      await hrAccountRequestsApi.reject(rejectingId, rejectionReason.trim());
      setRejectingId(null);
      setRejectionReason('');
      await loadRequests();
    } catch (err: any) {
      setError(err?.message || 'Failed to reject HR account request.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!activationLink) return;
    await navigator.clipboard.writeText(activationLink);
    setCopied(true);
  };

  return (
    <Card className="border border-border/80">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-seg-plum" />
          Pending HR Account Requests
        </CardTitle>
        <Button size="sm" variant="outline" onClick={loadRequests} disabled={isLoading}>
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-xs text-destructive flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {activationLink && (
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs space-y-2">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-medium">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>HR Account Approved — Share this one-time password setup link:</span>
            </div>
            <div className="flex items-center gap-2">
              <Input readOnly value={activationLink} className="h-8 text-xs font-mono" />
              <Button size="sm" variant="outline" onClick={handleCopy} className="h-8 shrink-0">
                <Copy className="h-3.5 w-3.5 mr-1" />
                {copied ? 'Copied' : 'Copy Link'}
              </Button>
            </div>
          </div>
        )}

        {rejectingId && (
          <form onSubmit={handleRejectSubmit} className="rounded-lg border p-3 space-y-2 text-xs">
            <label className="font-medium block">Rejection Reason *</label>
            <div className="flex gap-2">
              <Input
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Reason for rejecting this HR request"
                required
              />
              <Button type="submit" size="sm" variant="destructive" disabled={isProcessing}>
                Confirm Reject
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setRejectingId(null);
                  setRejectionReason('');
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}

        {isLoading ? (
          <p className="text-xs text-muted-foreground py-4 text-center">Loading pending requests...</p>
        ) : requests.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">
            No pending HR account requests.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-3">Applicant</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Requested</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-medium">{r.user.fullName}</td>
                    <td className="py-2 pr-3">{r.user.email}</td>
                    <td className="py-2 pr-3">{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td className="py-2 pr-3">
                      <Badge variant="outline">{r.approvalStatus}</Badge>
                    </td>
                    <td className="py-2 text-right space-x-1">
                      <Button
                        size="sm"
                        className="h-7 text-xs"
                        disabled={isProcessing}
                        onClick={() => handleApprove(r)}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs text-destructive"
                        disabled={isProcessing}
                        onClick={() => setRejectingId(r.id)}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Reject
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
  );
}
