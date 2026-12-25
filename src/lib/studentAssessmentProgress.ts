export function getAssessmentTimerStorageKey(studentId: string, assessmentId: string): string {
  return `student-assessment-start:${studentId}:${assessmentId}`;
}

export function getAssessmentDeadline(
  startedAt: number,
  durationMinutes: number,
  assessmentEndTime: string
): number {
  const durationDeadline = startedAt + Math.max(0, durationMinutes) * 60_000;
  const assessmentDeadline = new Date(assessmentEndTime).getTime();
  return Number.isFinite(assessmentDeadline)
    ? Math.min(durationDeadline, assessmentDeadline)
    : durationDeadline;
}
