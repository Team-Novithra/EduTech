import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Code2, Plus, Search, Tag } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { questionService } from '@/services/questionService';
import { studentService } from '@/services/studentService';
import { Difficulty, Question } from '@/types';

interface ProblemLibraryPageProps {
  role: 'INSTRUCTOR' | 'STUDENT';
}

export const ProblemLibraryPage: React.FC<ProblemLibraryPageProps> = ({ role }) => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [solvedIds, setSolvedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty | 'ALL'>('ALL');
  const [topic, setTopic] = useState('ALL');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const publishedQuestions = role === 'STUDENT'
          ? await studentService.getPublishedQuestions()
          : await questionService.getQuestions({ status: 'PUBLISHED' });
        if (!active) return;
        setQuestions(publishedQuestions);
        if (role === 'STUDENT') {
          const submissions = await studentService.getSubmissions();
          if (!active) return;
          setSolvedIds(
            new Set(
              submissions
                .filter((submission) => submission.status === 'ACCEPTED')
                .map((submission) => submission.questionId)
            )
          );
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load the problem library.');
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [role]);

  const topics = useMemo(
    () => ['ALL', ...Array.from(new Set(questions.map((question) => question.topic)))],
    [questions]
  );

  const filteredQuestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return questions.filter((question) => {
      const matchesSearch =
        !query ||
        question.title.toLowerCase().includes(query) ||
        question.topic.toLowerCase().includes(query) ||
        question.description.toLowerCase().includes(query);
      const matchesDifficulty = difficulty === 'ALL' || question.difficulty === difficulty;
      const matchesTopic = topic === 'ALL' || question.topic === topic;
      return matchesSearch && matchesDifficulty && matchesTopic;
    });
  }, [questions, search, difficulty, topic]);

  const basePath = role === 'INSTRUCTOR' ? '/instructor/problem-library' : '/student/problem-library';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">Problem Library</h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">
            Browse coding problems, practice solutions, and track submissions.
          </p>
        </div>
        {role === 'INSTRUCTOR' && (
          <Link to="/instructor/questions/new">
            <Button variant="primary" size="sm">
              <Plus className="w-4 h-4 mr-1.5" />
              Create Problem
            </Button>
          </Link>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search problems by title, topic, or description..."
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl pl-9 pr-4 py-2.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-hover)]"
          />
        </div>
        <select
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl px-3 py-2.5 text-xs text-[var(--text-primary)]"
        >
          {topics.map((item) => (
            <option key={item} value={item}>{item === 'ALL' ? 'All Topics' : item}</option>
          ))}
        </select>
        <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-default)] p-1 rounded-xl">
          {(['ALL', 'EASY', 'MEDIUM', 'HARD'] as const).map((item) => (
            <button
              key={item}
              onClick={() => setDifficulty(item)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                difficulty === item
                  ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {item === 'ALL' ? 'All' : item.charAt(0) + item.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden shadow-[var(--card-shadow)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[var(--text-secondary)]">
            <thead className="bg-[var(--bg-surface-secondary)] text-[11px] uppercase tracking-wider border-b border-[var(--border-default)]">
              <tr>
                {role === 'STUDENT' && <th className="py-3 px-4 font-semibold">Status</th>}
                <th className="py-3 px-4 font-semibold">Title</th>
                <th className="py-3 px-4 font-semibold">Topic</th>
                <th className="py-3 px-4 font-semibold">Difficulty</th>
                <th className="py-3 px-4 font-semibold">Test Cases</th>
                <th className="py-3 px-4 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-default)]">
              {filteredQuestions.map((question) => (
                <tr key={question.id} className="hover:bg-[var(--bg-surface-hover)] transition">
                  {role === 'STUDENT' && (
                    <td className="py-4 px-4">
                      {solvedIds.has(question.id) ? (
                        <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-4 h-4" />
                          Solved
                        </span>
                      ) : (
                        <span className="w-2 h-2 rounded-full bg-[var(--text-muted)] block" />
                      )}
                    </td>
                  )}
                  <td className="py-4 px-4">
                    <Link to={`${basePath}/${question.id}`} className="font-semibold text-[var(--text-primary)] hover:underline">
                      {question.title}
                    </Link>
                  </td>
                  <td className="py-4 px-4">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface-secondary)] border border-[var(--border-default)]">
                      <Tag className="w-3 h-3" />
                      {question.topic}
                    </span>
                  </td>
                  <td className="py-4 px-4">
                    <Badge
                      variant={question.difficulty === 'EASY' ? 'success' : question.difficulty === 'MEDIUM' ? 'warning' : 'danger'}
                      size="sm"
                    >
                      {question.difficulty}
                    </Badge>
                  </td>
                  <td className="py-4 px-4 font-mono">{question.testCases?.length || 0}</td>
                  <td className="py-4 px-4 text-right">
                    <Link to={`${basePath}/${question.id}`}>
                      <Button variant="outline" size="sm">
                        <Code2 className="w-3.5 h-3.5 mr-1.5" />
                        {role === 'INSTRUCTOR' ? 'Preview' : 'Solve'}
                        <ArrowRight className="w-3 h-3 ml-1" />
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
              {filteredQuestions.length === 0 && (
                <tr>
                  <td colSpan={role === 'STUDENT' ? 6 : 5} className="py-10 text-center text-[var(--text-muted)]">
                    No problems match your search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
