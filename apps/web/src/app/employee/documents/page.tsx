'use client';

import React, { useEffect, useState } from 'react';
import { EmployeeShell } from '@/components/employee-layout/employee-shell';
import { employeeApiService } from '@/lib/api/employee-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { FileText, CheckCircle2, ShieldCheck, Download } from 'lucide-react';

export default function EmployeeDocumentsPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await employeeApiService.getDocuments();
        setData(res);
      } catch (err) {
        // Fallback
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  return (
    <EmployeeShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Staff Documents & Agreements</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Employment contracts, confidentiality NDAs, experience certificates, and official academy records.
          </p>
        </div>

        <Card className="border border-border/80">
          <CardHeader className="pb-3 border-b border-border/60">
            <CardTitle className="text-sm font-bold text-foreground">Official Staff Paperwork</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <div className="p-6 text-center text-xs text-muted-foreground">Loading documents...</div>
            ) : data?.documents && data.documents.length > 0 ? (
              <div className="divide-y divide-border/60">
                {data.documents.map((doc: any) => (
                  <div key={doc.id} className="py-3 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-3">
                      <FileText className="h-4 w-4 text-seg-plum" />
                      <div>
                        <p className="font-semibold text-foreground">{doc.title}</p>
                        <p className="text-[11px] text-muted-foreground">Category: {doc.category}</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-500/10 text-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" /> {doc.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground text-center p-6">No staff documents on file.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </EmployeeShell>
  );
}
