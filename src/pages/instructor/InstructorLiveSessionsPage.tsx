import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Video,
  Radio,
  Plus,
  Play,
  Users,
  Calendar,
  Clock,
  CodeXml,
  Sparkles,
  Share2,
  CheckCircle2,
  Download,
  BookOpen,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useLiveClassStore } from '@/stores/useLiveClassStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { instructorService } from '@/services/instructorService';
import { Batch } from '@/types';

export const InstructorLiveSessionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { classes, startLiveClass, getLiveClasses, getScheduledClasses, getEndedClasses } = useLiveClassStore();

  const [assignedBatches, setAssignedBatches] = useState<Batch[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newDate, setNewDate] = useState(new Date().toISOString().split('T')[0]);
  const [newTime, setNewTime] = useState('16:00 EST');
  const [newDuration, setNewDuration] = useState('90');

  useEffect(() => {
    if (!user) return;
    instructorService.getAssignedBatches(user).then((res) => {
      setAssignedBatches(res.batches);
      if (res.batches.length > 0) {
        setSelectedBatchId((prev) => prev || res.batches[0].id);
      }
    });
  }, [user]);

  const assignedBatchIds = new Set(assignedBatches.map((b) => b.id));
  const liveClasses = getLiveClasses().filter(
    (c) => !c.batchId || assignedBatchIds.has(c.batchId) || c.instructorId === user?.id
  );
  const scheduledClasses = getScheduledClasses().filter(
    (c) => !c.batchId || assignedBatchIds.has(c.batchId) || c.instructorId === user?.id
  );
  const endedClasses = getEndedClasses().filter(
    (c) => !c.batchId || assignedBatchIds.has(c.batchId) || c.instructorId === user?.id
  );
  const activeClass = liveClasses[0];

  const handleLaunchInstantClass = () => {
    const batch = assignedBatches.find((b) => b.id === selectedBatchId) || assignedBatches[0];
    const launched = startLiveClass({
      batchId: batch?.id || '',
      batchName: batch?.name || 'Assigned Cohort',
      title: 'Live Lab: Interactive Coding & Algorithms Session',
      topic: 'Live Problem Solving & Code Walkthrough',
      description: 'Live interactive coding lecture with real-time sandbox execution and student Q&A.',
      instructorId: user?.id || '',
      instructorName: user?.name || 'Instructor',
      instructorAvatar: user?.avatar || '',
      durationMinutes: 90,
      tags: ['LiveClass', 'Algorithms', 'CodingLab'],
    });

    navigate(`/instructor/live-classroom/${launched.id}`);
  };

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const batch = assignedBatches.find((b) => b.id === selectedBatchId) || assignedBatches[0];

    const launched = startLiveClass({
      batchId: batch?.id || '',
      batchName: batch?.name || 'Assigned Cohort',
      title: newTitle.trim(),
      topic: newTopic.trim() || 'Live Interactive Workshop',
      description: 'Scheduled live lecture for cohort students with interactive shared Monaco code editor.',
      instructorId: user?.id || '',
      instructorName: user?.name || 'Instructor',
      instructorAvatar: user?.avatar || '',
      scheduledDate: newDate,
      scheduledTime: newTime,
      durationMinutes: parseInt(newDuration, 10) || 90,
      tags: ['LiveClass', 'Lecture'],
    });

    setShowScheduleModal(false);
    navigate(`/instructor/live-classroom/${launched.id}`);
  };

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Faculty Studio</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold font-mono bg-[var(--bg-muted)] text-[var(--text-primary)] border border-[var(--border-default)]">
              Live Classroom Management
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight mt-1">
            Live Coding Lab & Classroom Studio
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Host live interactive lectures with HD video stage, Monaco code broadcast, canvas whiteboard, and live quizzes.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowScheduleModal(true)}
            className="bg-[var(--bg-surface)] border-[var(--border-default)] hover:border-[var(--border-hover)] text-[var(--text-primary)] text-xs"
          >
            <Calendar className="w-3.5 h-3.5 mr-1 text-[var(--text-primary)]" />
            Schedule Class
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleLaunchInstantClass}
            className="font-bold text-xs shadow-sm"
          >
            <Radio className="w-3.5 h-3.5 mr-1.5 animate-pulse text-rose-300" />
            Launch Instant Live Class
          </Button>
        </div>
      </div>

      {/* Schedule Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-[var(--bg-muted)] text-[var(--text-primary)] border border-[var(--border-default)]">
                  <Video className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">Schedule Live Class</h3>
              </div>
              <button
                onClick={() => setShowScheduleModal(false)}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleScheduleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[var(--text-primary)] font-semibold mb-1">Assigned Batch</label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                  required={assignedBatches.length > 0}
                  className="w-full bg-[var(--bg-muted)] border border-[var(--border-default)] focus:border-[var(--border-hover)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                >
                  {assignedBatches.length === 0 ? (
                    <option value="">Personal Studio Session</option>
                  ) : (
                    assignedBatches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[var(--text-primary)] font-semibold mb-1">Class Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Masterclass: Dijkstra Algorithm & Min-Heap Optimization"
                  className="w-full bg-[var(--bg-muted)] border border-[var(--border-default)] focus:border-[var(--border-hover)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-[var(--text-primary)] font-semibold mb-1">Key Topic / Subject</label>
                <input
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="e.g. Graph Theory, Priority Queues, Greedy Algorithms"
                  className="w-full bg-[var(--bg-muted)] border border-[var(--border-default)] focus:border-[var(--border-hover)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--text-primary)] font-semibold mb-1">Date</label>
                  <input
                    type="date"
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full bg-[var(--bg-muted)] border border-[var(--border-default)] focus:border-[var(--border-hover)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-primary)] font-semibold mb-1">Time & Timezone</label>
                  <input
                    type="text"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="w-full bg-[var(--bg-muted)] border border-[var(--border-default)] focus:border-[var(--border-hover)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[var(--text-primary)] font-semibold mb-1">Duration (Minutes)</label>
                <select
                  value={newDuration}
                  onChange={(e) => setNewDuration(e.target.value)}
                  className="w-full bg-[var(--bg-muted)] border border-[var(--border-default)] focus:border-[var(--border-hover)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                >
                  <option value="60">60 Minutes (1 Hour)</option>
                  <option value="90">90 Minutes (1.5 Hours)</option>
                  <option value="120">120 Minutes (2 Hours)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-default)]">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowScheduleModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Start Broadcast Studio
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Featured Active Live Class Studio Card */}
      {activeClass && (
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex items-center gap-2">
              <Badge variant="danger" size="sm" className="bg-rose-950/90 text-rose-300 border-rose-800 font-mono">
                <Radio className="w-3 h-3 mr-1 animate-ping text-rose-400" />
                BROADCASTING LIVE
              </Badge>
              <span className="text-xs text-[var(--text-muted)] font-mono">Batch 2025-A Active Room</span>
            </div>

            <h3 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">{activeClass.title}</h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">{activeClass.description}</p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)] pt-1">
              <span className="flex items-center gap-1 font-mono text-emerald-500 dark:text-emerald-400">
                <Users className="w-3.5 h-3.5" />
                {activeClass.participants.length} Active Students Connected
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 font-mono text-[var(--text-primary)]">
                <Clock className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                {activeClass.durationMinutes} mins scheduled
              </span>
            </div>
          </div>

          <Link to={`/instructor/live-classroom/${activeClass.id}`}>
            <Button
              variant="primary"
              size="lg"
              className="w-full md:w-auto font-bold px-8 py-3 shadow-sm"
            >
              <Video className="w-4 h-4 mr-2" />
              Enter Broadcast Studio
            </Button>
          </Link>
        </div>
      )}

      {/* Scheduled & Past Sessions Section */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-[var(--text-primary)]">Live Lectures & Course Archives</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classes.map((cls) => {
            const isLive = cls.status === 'LIVE';
            const isScheduled = cls.status === 'SCHEDULED';

            return (
              <Card
                key={cls.id}
                className={`p-5 flex flex-col justify-between space-y-4 border rounded-2xl transition-all ${
                  isLive
                    ? 'border-[var(--border-hover)] bg-[var(--bg-surface)] shadow-md ring-1 ring-[var(--border-hover)]/50'
                    : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-hover)]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge
                      variant={isLive ? 'danger' : isScheduled ? 'default' : 'outline'}
                      size="sm"
                    >
                      {isLive ? 'LIVE NOW' : isScheduled ? 'SCHEDULED' : 'ENDED'}
                    </Badge>
                    <span className="text-[11px] text-[var(--text-muted)] font-mono">{cls.scheduledTime}</span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">{cls.title}</h4>
                    <p className="text-xs text-[var(--text-muted)] line-clamp-2 mt-1">{cls.description}</p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {cls.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded-md bg-[var(--bg-muted)] border border-[var(--border-default)] text-[10px] text-[var(--text-muted)] font-mono"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-[var(--border-default)]">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span>{cls.batchName.split('(')[0]}</span>
                    <span className="font-mono">{cls.durationMinutes}m</span>
                  </div>

                  {isLive ? (
                    <Link to={`/instructor/live-classroom/${cls.id}`} className="block">
                      <Button variant="primary" size="sm" className="w-full font-bold">
                        <Video className="w-3.5 h-3.5 mr-1" />
                        Host Studio
                      </Button>
                    </Link>
                  ) : isScheduled ? (
                    <Link to={`/instructor/live-classroom/${cls.id}`} className="block">
                      <Button variant="outline" size="sm" className="w-full bg-[var(--bg-muted)] border-[var(--border-default)] text-xs">
                        <Play className="w-3.5 h-3.5 mr-1 text-emerald-500 dark:text-emerald-400" />
                        Start Live Broadcast
                      </Button>
                    </Link>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => alert('Opening class archive stream...')}
                        className="flex-1 bg-[var(--bg-muted)] border-[var(--border-default)] text-xs text-[var(--text-secondary)]"
                      >
                        <Video className="w-3.5 h-3.5 mr-1 text-emerald-500 dark:text-emerald-400" />
                        Archive
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const blob = new Blob([cls.code], { type: 'text/plain;charset=utf-8' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `lecture_${cls.id}_code.ts`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        title="Download Lecture Code"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const InstructorReportsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [exporting, setExporting] = useState(false);

  const handleDownloadGradebook = async () => {
    if (!user) return;
    setExporting(true);
    try {
      const overview = await instructorService.getPerformanceAnalytics(user, 'ALL');
      const headers = [
        'Student Name',
        'Email',
        'Assigned Batches',
        'Average Score (%)',
        'Assignments Completed',
        'Total Assignments',
        'Accepted Submissions',
        'Total Code Submissions',
      ];
      const rows = overview.studentMetrics.map((s) => [
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.email}"`,
        `"${s.batchNames.join('; ').replace(/"/g, '""')}"`,
        s.avgScore,
        s.assignmentsCompleted,
        s.totalAssignments,
        s.acceptedSubmissions,
        s.codeSubmissions,
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `instructor_gradebook_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
          Instructor Gradebooks & Reports
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
          Download real-time CSV summaries of student scores, assignment completion, and coding submissions across your assigned batches.
        </p>
      </div>
      <Card className="p-6 text-xs text-[var(--text-secondary)] space-y-4">
        <p>Export a complete gradebook snapshot scoped strictly to students enrolled in your assigned batches.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" onClick={handleDownloadGradebook} isLoading={exporting}>
            <Download className="w-3.5 h-3.5 mr-1.5" />
            Download Scoped Gradebook CSV
          </Button>
          <Link to="/instructor/performance">
            <Button variant="outline" size="sm">
              Open Performance Charts
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
};

export const InstructorNotificationsPage: React.FC = () => {
  const [items, setItems] = useState<{ id: string; title: string; message: string; createdAt: string }[]>([]);

  useEffect(() => {
    import('@/services/notificationService').then((m) =>
      m.notificationService.getNotifications('INSTRUCTOR').then(setItems)
    );
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Instructor Notifications
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Submission alerts, proctor violation notifications, and student inquiries.
          </p>
        </div>
        <Link to="/instructor/announcements">
          <Button variant="outline" size="sm">
            Manage Announcements
          </Button>
        </Link>
      </div>
      <Card className="p-4 space-y-3 text-xs">
        {items.length === 0 ? (
          <p className="p-4 text-center text-[var(--text-muted)]">No notifications at the moment.</p>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className="p-3.5 bg-[var(--bg-surface-secondary)] rounded-xl border border-[var(--border-default)]"
            >
              <span className="font-bold text-[var(--text-primary)] block">{n.title}</span>
              <p className="text-[var(--text-secondary)] mt-0.5">{n.message}</p>
            </div>
          ))
        )}
      </Card>
    </div>
  );
};
