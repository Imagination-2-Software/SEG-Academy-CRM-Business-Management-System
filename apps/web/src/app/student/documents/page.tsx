'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { ApiClientError } from '@/lib/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  FileText,
  Download,
  AlertCircle,
  Loader2,
  BookOpen,
  ArrowRight,
} from 'lucide-react';

interface StudentDoc {
  id: string;
  documentType: string;
  documentName: string;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  rejectionReason?: string | null;
  createdAt: string;
}

export default function StudentDocumentsPage() {
  const [documents, setDocuments] = useState<StudentDoc[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await studentApiService.getDocuments();
      setDocuments(res?.documents || []);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Failed to load your KYC and verification documents. Please try again.');
      }
      setDocuments([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const handleDownload = async (doc: StudentDoc) => {
    setDownloadingId(doc.id);
    setError(null);
    try {
      await studentApiService.downloadDocument(doc.id, doc.documentName || 'document');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to download document.');
    } finally {
      setDownloadingId(null);
    }
  };

  const getStatusBadge = (status: StudentDoc['verificationStatus']) => {
    switch (status) {
      case 'VERIFIED':
        return <Badge variant="success">Verified</Badge>;
      case 'REJECTED':
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge variant="warning">Pending Verification</Badge>;
    }
  };

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Documents &amp; KYC
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              View verification status and download your submitted KYC and academic records.
            </p>
          </div>
          <Link href="/student/materials">
            <Button variant="outline" size="sm" className="text-xs">
              <BookOpen className="mr-1.5 h-3.5 w-3.5 text-seg-plum" />
              Course Study Materials
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs font-medium text-destructive"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="outline" onClick={loadDocuments}>
              Retry
            </Button>
          </div>
        )}

        <Card className="border-border/70">
          <CardHeader className="border-b border-border/60 bg-muted/20 py-3.5">
            <CardTitle className="text-sm font-semibold">
              Uploaded Student &amp; KYC Records ({documents.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex min-h-[180px] items-center justify-center p-8 text-xs text-muted-foreground gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-seg-plum" />
                Loading your documents...
              </div>
            ) : documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 text-center space-y-2">
                <FileText className="h-8 w-8 text-muted-foreground/50" />
                <p className="text-sm font-semibold text-foreground">No KYC documents uploaded</p>
                <p className="text-xs text-muted-foreground max-w-sm">
                  Your academic and identity documents uploaded by admissions will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-foreground truncate">
                          {doc.documentName}
                        </span>
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {doc.documentType.replace(/_/g, ' ')}
                        </span>
                        {getStatusBadge(doc.verificationStatus)}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Uploaded on {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                      {doc.verificationStatus === 'REJECTED' && doc.rejectionReason && (
                        <p className="text-xs font-medium text-destructive">
                          Rejection Reason: {doc.rejectionReason}
                        </p>
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      disabled={downloadingId === doc.id}
                      onClick={() => handleDownload(doc)}
                      className="h-8 text-xs self-start sm:self-auto shrink-0"
                    >
                      {downloadingId === doc.id ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Download
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </StudentShell>
  );
}
