'use client';

import React, { useEffect, useState } from 'react';
import { HrShell } from '@/components/hr-layout/hr-shell';
import { hrApiService, HrNotificationItem } from '@/lib/api/hr';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Bell, Clock, HelpCircle, Mail, Phone, Info, ShieldCheck } from 'lucide-react';

export default function HrNotificationsPage() {
  const [notifications, setNotifications] = useState<HrNotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await hrApiService.getNotifications();
        setNotifications(Array.isArray(res) ? res : []);
      } catch (err) {
        setNotifications([]);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  return (
    <HrShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            HR Announcements & Operational Alerts
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Personnel notifications, onboarding alerts, executive compliance bulletins, and internal staff communications.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Notifications Feed */}
          <div className="md:col-span-2 space-y-4">
            <h2 className="text-sm font-bold text-foreground">HR Management Alerts</h2>
            <Card className="border border-border/80">
              <CardContent className="pt-4">
                {isLoading ? (
                  <div className="p-8 text-center text-xs text-muted-foreground">Loading notifications...</div>
                ) : notifications && notifications.length > 0 ? (
                  <div className="divide-y divide-border/60">
                    {notifications.map((n) => (
                      <div key={n.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className={`h-2 w-2 rounded-full ${n.isRead ? 'bg-muted-foreground/30' : 'bg-seg-orange'}`} />
                            <h4 className="text-xs font-semibold text-foreground">{n.title}</h4>
                          </div>
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1 font-mono">
                            <Clock className="h-3 w-3" />
                            {new Date(n.createdAt).toLocaleDateString('en-IN', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed pl-4">{n.body}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-muted-foreground space-y-2">
                    <Bell className="h-6 w-6 mx-auto text-muted-foreground/60 mb-2" />
                    <p className="font-semibold text-foreground">No pending HR notifications</p>
                    <p className="text-[11px] text-muted-foreground">All staff onboarding and personnel queues are up to date.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* HR Broadcast & Helpdesk Contacts */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-foreground">Staff Communication Channels</h2>
            <Card className="border border-border/80">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-bold text-foreground flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-seg-plum" /> Leadership & Escalation
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-2 text-xs">
                <p className="text-muted-foreground text-[11px] leading-relaxed">
                  Official channels for academy-wide staff announcements, employment verifications, and compliance filings:
                </p>

                <div className="space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <Mail className="h-4 w-4 text-seg-orange shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-foreground text-[11px]">Human Resources Office</p>
                      <a href="mailto:hr@segacademy.com" className="text-seg-plum hover:underline text-[11px]">
                        hr@segacademy.com
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Mail className="h-4 w-4 text-seg-plum shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-foreground text-[11px]">Executive Leadership</p>
                      <a href="mailto:founder@segacademy.com" className="text-seg-plum hover:underline text-[11px]">
                        founder@segacademy.com
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Phone className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-foreground text-[11px]">HR Dedicated Line</p>
                      <p className="text-muted-foreground text-[11px]">+91 (080) 4123-5678 (Ext. 101)</p>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg bg-seg-plum/5 border border-seg-plum/10 p-3 mt-4">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="h-4 w-4 text-seg-plum shrink-0 mt-0.5" />
                    <div className="text-[10px] text-muted-foreground space-y-1">
                      <p className="font-semibold text-foreground">Statutory Compliance Notice</p>
                      <p>All official notices issued from this workstation are permanently preserved in the security compliance audit log.</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </HrShell>
  );
}
