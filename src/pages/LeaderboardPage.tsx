import React, { useEffect, useState } from 'react';
import { Award, Medal, Trophy } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { supabase } from '@/lib/supabase';

interface LeaderboardEntry {
  student_id: string;
  student_name: string;
  avatar: string;
  batch_name: string;
  performance_score: number;
  rank: number;
  is_current_user: boolean;
}

export const LeaderboardPage: React.FC = () => {
  const [rankings, setRankings] = useState<LeaderboardEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const currentUser = rankings.find((student) => student.is_current_user);
  const podiumIcons = [Trophy, Medal, Award];

  useEffect(() => {
    let active = true;

    async function loadLeaderboard() {
      if (!supabase) {
        setError('Supabase is not configured. Set the required VITE_SUPABASE environment variables.');
        setIsLoading(false);
        return;
      }

      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!authData.user) throw new Error('Sign in to view the leaderboard.');

        const { data, error: leaderboardError } = await supabase.rpc('get_student_leaderboard');
        if (leaderboardError) throw leaderboardError;
        if (active) setRankings((data || []) as LeaderboardEntry[]);
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load the leaderboard.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadLeaderboard();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Student Leaderboard</h2>
        <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
          Compare performance scores with students in your authorized learning community.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}

      {currentUser && (
        <Card className="flex items-center justify-between gap-4 p-4">
          <div>
            <p className="text-xs text-[var(--text-muted)]">Your current rank</p>
            <p className="mt-1 text-lg font-bold text-[var(--text-primary)]">
              #{currentUser.rank}
              <span className="ml-2 text-xs font-normal text-[var(--text-muted)]">
                of {rankings.length} students
              </span>
            </p>
          </div>
          <Badge variant="primary" size="sm">
            {currentUser.performance_score} performance score
          </Badge>
        </Card>
      )}

      {rankings.length >= 3 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {rankings.slice(0, 3).map((student, index) => {
            const Icon = podiumIcons[index];
            return (
              <Card
                key={student.student_id}
                className={`p-5 text-center ${index === 0 ? 'md:-mt-2 md:mb-2 border-amber-500/40' : ''}`}
              >
                <Icon
                  className={`mx-auto h-7 w-7 ${
                    index === 0
                      ? 'text-amber-500'
                      : index === 1
                        ? 'text-slate-400'
                        : 'text-orange-700 dark:text-orange-400'
                  }`}
                />
                <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Rank #{student.rank}
                </p>
                <p className="mt-1 font-bold text-[var(--text-primary)]">
                  {student.student_name}{student.is_current_user ? ' (You)' : ''}
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{student.batch_name || 'Student'}</p>
                <p className="mt-3 font-mono text-lg font-bold text-[var(--text-primary)]">
                  {student.performance_score}
                  <span className="ml-1 text-xs font-normal text-[var(--text-muted)]">pts</span>
                </p>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-default)] bg-[var(--bg-surface-secondary)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Rank</th>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Batch</th>
                <th className="px-4 py-3 text-right font-semibold">Performance score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {rankings.map((student) => (
                <tr
                  key={student.student_id}
                  className={student.is_current_user ? 'bg-[var(--bg-surface-active)]' : 'hover:bg-[var(--bg-surface-hover)]'}
                >
                  <td className="px-4 py-3.5 font-mono font-bold text-[var(--text-primary)]">#{student.rank}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      {student.avatar ? (
                        <img src={student.avatar} alt="" className="h-8 w-8 rounded-full bg-[var(--bg-surface-secondary)] object-cover" />
                      ) : (
                        <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-surface-secondary)] font-semibold">
                          {student.student_name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <span className="font-semibold text-[var(--text-primary)]">
                        {student.student_name}
                        {student.is_current_user && <span className="ml-2 text-[10px] text-[var(--text-muted)]">(You)</span>}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-[var(--text-secondary)]">{student.batch_name || '—'}</td>
                  <td className="px-4 py-3.5 text-right font-mono font-bold text-[var(--text-primary)]">
                    {student.performance_score}
                  </td>
                </tr>
              ))}
              {isLoading && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-[var(--text-muted)]">
                    Loading student rankings...
                  </td>
                </tr>
              )}
              {!isLoading && !error && rankings.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-[var(--text-muted)]">
                    No students are enrolled in the batches available to your account.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
