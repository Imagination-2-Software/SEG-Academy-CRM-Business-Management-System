'use client';

import React, { useEffect, useState } from 'react';
import { EmployeeShell } from '@/components/employee-layout/employee-shell';
import { employeeApiService } from '@/lib/api/employee-portal';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckSquare, Clock, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function EmployeeTasksPage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadTasks() {
    try {
      const res = await employeeApiService.getTasks();
      setTasks(res || []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load assigned tasks.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, []);

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    try {
      await employeeApiService.updateTaskStatus(taskId, newStatus);
      loadTasks();
    } catch (err: any) {
      setError(err?.message || 'Failed to update task status.');
    }
  };

  return (
    <EmployeeShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">My Assigned Tasks</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Operational deliverables, priorities, deadlines, and workflow status progression.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="p-8 text-center text-xs text-muted-foreground">Loading your assigned tasks...</div>
        ) : tasks.length > 0 ? (
          <div className="space-y-3">
            {tasks.map((task) => (
              <Card key={task.id} className="border border-border/80 p-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          task.priority === 'HIGH' || task.priority === 'URGENT'
                            ? 'bg-destructive/10 text-destructive'
                            : task.priority === 'MEDIUM'
                            ? 'bg-amber-500/10 text-amber-600'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {task.priority}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        Assigned by: <strong className="text-foreground">{task.assignedBy}</strong>
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-foreground">{task.title}</h3>
                    {task.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed">{task.description}</p>
                    )}

                    {task.dueDate && (
                      <p className="text-[11px] text-muted-foreground flex items-center gap-1.5 pt-0.5">
                        <Clock className="h-3.5 w-3.5" /> Due:{' '}
                        {new Date(task.dueDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto pt-2 sm:pt-0">
                    <select
                      className="rounded-md border border-input bg-background px-2.5 py-1 text-xs shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring font-medium"
                      value={task.status}
                      onChange={(e) => handleStatusChange(task.id, e.target.value)}
                    >
                      <option value="TODO">To Do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="UNDER_REVIEW">Under Review</option>
                      <option value="DONE">Completed</option>
                    </select>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border border-dashed border-border/80 p-8 text-center">
            <CheckSquare className="h-8 w-8 mx-auto text-muted-foreground/60 mb-2" />
            <p className="text-xs text-muted-foreground">No tasks currently assigned to you.</p>
          </Card>
        )}
      </div>
    </EmployeeShell>
  );
}
