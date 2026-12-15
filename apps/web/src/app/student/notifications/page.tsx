'use client';

import React, { useEffect, useState } from 'react';
import { StudentShell } from '@/components/student-layout/student-shell';
import { studentApiService } from '@/lib/api/student-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Bell, HelpCircle, Mail, Phone, Info } from 'lucide-react';

export default function StudentNotificationsPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await studentApiService.getNotifications();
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
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">Notifications & Support</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Important announcements, automated alerts, and academy support contact channels.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Notifications Feed */}
          <div className="md:col-span-2 space-y-4">
            <h2 className="text-sm font-bold text-foreground">Recent In-App Alerts</h2>
            <Card className="border border-border/80">
              <CardContent className="pt-4">
                {isLoading ? (
                  <div className="p-6 text-center text-xs text-muted-foreground">Loading notifications...</div>
                ) : data?.notifications && data.notifications.length > 0 ? (
                  <div className="divide-y divide-border/60">
                    {data.notifications.map((n: any) => (
                      <div key={n.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-semibold text-foreground">{n.title}</h4>
                          <span className="text-[10px] text-muted-foreground">
                            {new Date(n.createdAt).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">{n.body}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-muted-foreground space-y-1">
                    <Bell className="h-6 w-6 mx-auto text-muted-foreground/60 mb-2" />
                    <p>No new notifications at this time.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Academy Support Helpdesk */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-foreground">Helpdesk & Support</h2>
            <Card className="border border-border/80 p-5 space-y-4">
              <div className="flex items-start gap-2.5">
                <HelpCircle className="h-5 w-5 text-seg-plum shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-foreground">Need Assistance?</h4>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Our student support desk is available Monday through Saturday, 9:00 AM to 6:00 PM IST.
                  </p>
                </div>
              </div>

              <div className="border-t border-border/60 pt-3 space-y-2 text-xs">
                <div>
                  <span className="text-muted-foreground text-[10px] block">Academic Queries:</span>
                  <p className="font-medium text-foreground flex items-center gap-1.5 mt-0.5">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" /> academics@segacademy.com
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground text-[10px] block">Billing & Finance:</span>
                  <p className="font-medium text-foreground flex items-center gap-1.5 mt-0.5">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" /> billing@segacademy.com
                  </p>
                </div>

                <div>
                  <span className="text-muted-foreground text-[10px] block">Helpline Phone:</span>
                  <p className="font-medium text-foreground flex items-center gap-1.5 mt-0.5">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" /> +91 (080) 4567-8900
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
