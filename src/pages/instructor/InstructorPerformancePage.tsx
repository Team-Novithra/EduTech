import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Download,
  RefreshCw,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatCard } from '@/components/ui/StatCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/stores/useAuthStore';
import { useThemeStore } from '@/stores/useThemeStore';
import {
  InstructorPerformanceOverview,
  instructorService,
} from '@/services/instructorService';

export const InstructorPerformancePage: React.FC = () => {
  const { user } = useAuthStore();
  const { theme } = useThemeStore();

  const [overview, setOverview] = useState<InstructorPerformanceOverview | null>(null);
  const [batchFilter, setBatchFilter] = useState('ALL');
  const [studentSearch, setStudentSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await instructorService.getPerformanceAnalytics(user, batchFilter);
      setOverview(data);
    } catch (err: any) {
      setError(err?.message || 'Unable to compute performance analytics.');
    } finally {
      setLoading(false);
    }
  }, [user, batchFilter]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const filteredStudents = useMemo(() => {
    if (!overview) return [];
    const q = studentSearch.trim().toLowerCase();
    if (!q) return overview.studentMetrics;
    return overview.studentMetrics.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.batchNames.some((b) => b.toLowerCase().includes(q))
    );
  }, [overview, studentSearch]);

  const handleExportCsv = () => {
    if (!overview) return;
    const headers = [
      'Student Name',
      'Email',
      'Assigned Batches',
      'Average Score (%)',
      'Assignments Completed',
      'Total Assignments',
      'Code Submissions',
      'Accepted Submissions',
    ];
    const rows = filteredStudents.map((s) => [
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.email}"`,
      `"${s.batchNames.join('; ').replace(/"/g, '""')}"`,
      s.avgScore,
      s.assignmentsCompleted,
      s.totalAssignments,
      s.codeSubmissions,
      s.acceptedSubmissions,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `instructor_performance_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isDark = theme === 'dark';
  const gridStroke = isDark ? '#27272A' : '#E4E4E7';
  const textFill = isDark ? '#A1A1AA' : '#52525B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#18181B' : '#FFFFFF',
    borderColor: isDark ? '#27272A' : '#E4E4E7',
    borderRadius: '10px',
    fontSize: '12px',
    color: isDark ? '#F4F4F5' : '#18181B',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
            Student Performance Analytics
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Batch-wise outcomes, score distributions, assignment completion, topic strengths, and coding activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            aria-label="Filter analytics by batch"
            className="bg-[var(--input-bg)] border border-[var(--border-default)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="ALL">All Assigned Batches ({overview?.batches.length || 0})</option>
            {(overview?.batches || []).map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={!overview || filteredStudents.length === 0}
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>

          <Button variant="ghost" size="icon" onClick={loadAnalytics} title="Refresh">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        </div>
      ) : error || !overview ? (
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {error || 'Unable to load analytics.'}
          </p>
          <Button variant="primary" size="sm" onClick={loadAnalytics}>
            Retry
          </Button>
        </Card>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Class Average"
              value={`${overview.summary.classAverage}%`}
              change={`${overview.studentMetrics.length} students`}
              changeType="positive"
              icon={<TrendingUp className="w-5 h-5" />}
              subtitle="Mean score across cohort"
            />
            <StatCard
              title="Assignment Completion"
              value={`${overview.summary.assignmentCompletionRate}%`}
              change="Turn-in rate"
              changeType="neutral"
              icon={<CheckCircle2 className="w-5 h-5" />}
              subtitle="Completed vs assigned labs"
            />
            <StatCard
              title="Code Acceptance Rate"
              value={`${overview.summary.acceptanceRate}%`}
              change={`${overview.summary.totalSubmissions} runs`}
              changeType={overview.summary.acceptanceRate >= 65 ? 'positive' : 'neutral'}
              icon={<BarChart3 className="w-5 h-5" />}
              subtitle="Accepted code evaluations"
            />
            <StatCard
              title="Problems Solved"
              value={overview.summary.totalProblemsSolved}
              change="Accepted"
              changeType="positive"
              icon={<Users className="w-5 h-5" />}
              subtitle="Verified passing submissions"
            />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6">
              <CardHeader className="pb-4">
                <CardTitle>Batch-Wise Performance & Completion</CardTitle>
              </CardHeader>
              {overview.batchMetrics.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-default)] rounded-xl">
                  No assigned batch metrics available yet.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.batchMetrics} barGap={6}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="batchCode" stroke={textFill} fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke={textFill} fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="avgScore" name="Avg Score (%)" fill="#6366F1" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="acceptanceRate" name="Acceptance (%)" fill="#10B981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="p-6">
              <CardHeader className="pb-4">
                <CardTitle>Student Score Distribution</CardTitle>
              </CardHeader>
              {overview.studentMetrics.length === 0 ? (
                <div className="h-60 flex items-center justify-center text-xs text-[var(--text-muted)] border border-dashed border-[var(--border-default)] rounded-xl">
                  No student score data available yet.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={overview.scoreDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="bucket" stroke={textFill} fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke={textFill} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" name="Students" fill="#10B981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Topic Strengths/Weaknesses + Language Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6 space-y-4">
              <CardHeader className="pb-2">
                <CardTitle>Topic Strengths & Weaknesses</CardTitle>
              </CardHeader>
              {overview.topicBreakdown.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Topic breakdown will populate once students submit coding solutions.
                </p>
              ) : (
                <div className="space-y-3">
                  {overview.topicBreakdown.map((t) => (
                    <div key={t.topic} className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--text-primary)]">{t.topic}</span>
                        <span className="font-mono text-[var(--text-secondary)]">
                          {t.avgScore}% avg · {t.acceptanceRate}% AC ({t.attempts} runs)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-surface-secondary)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            t.avgScore >= 75
                              ? 'bg-emerald-500'
                              : t.avgScore >= 55
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(4, t.avgScore))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-6 space-y-4">
              <CardHeader className="pb-2">
                <CardTitle>Coding Activity by Language</CardTitle>
              </CardHeader>
              {overview.languageStats.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  Language usage stats will populate once code submissions are logged.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {overview.languageStats.map((l) => (
                    <div
                      key={l.language}
                      className="p-3.5 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-default)] flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-mono font-bold text-[var(--text-primary)]">{l.language}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{l.count} submissions</p>
                      </div>
                      <Badge variant={l.acceptanceRate >= 70 ? 'success' : 'warning'} size="sm">
                        {l.acceptanceRate}% AC
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Individual Student Performance Table */}
          <Card className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <CardTitle>Individual Student Performance</CardTitle>
              <div className="w-full sm:w-64">
                <Input
                  placeholder="Filter students..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  icon={<Search className="w-4 h-4 text-[var(--text-muted)]" />}
                />
              </div>
            </div>

            {filteredStudents.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                No students match the selected batch or search query.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[var(--border-default)] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--bg-surface-secondary)] border-b border-[var(--border-default)] text-[11px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Batches</th>
                      <th className="py-3 px-4">Avg Score</th>
                      <th className="py-3 px-4">Assignments</th>
                      <th className="py-3 px-4">Code Submissions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-default)]">
                    {filteredStudents.map((s) => (
                      <tr key={s.studentId} className="hover:bg-[var(--bg-surface-hover)]">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[var(--text-primary)]">{s.name}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">{s.email}</div>
                        </td>
                        <td className="py-3 px-4 text-[var(--text-secondary)]">
                          {s.batchNames.join(', ')}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold">
                          <Badge
                            variant={s.avgScore >= 75 ? 'success' : s.avgScore >= 50 ? 'warning' : 'danger'}
                            size="sm"
                          >
                            {s.avgScore}%
                          </Badge>
                        </td>
                        <td className="py-3 px-4 font-mono text-[var(--text-primary)]">
                          {s.assignmentsCompleted} / {s.totalAssignments}
                        </td>
                        <td className="py-3 px-4 font-mono text-[var(--text-primary)]">
                          {s.acceptedSubmissions} AC / {s.codeSubmissions} total
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
};
