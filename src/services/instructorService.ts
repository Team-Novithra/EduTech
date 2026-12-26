import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  Assessment,
  Assignment,
  AssignmentSubmission,
  AttendanceRecord,
  Batch,
  ClassSession,
  LiveClassRoom,
  Question,
  Submission,
  TestCase,
  User,
} from '@/types';
import { batchService } from './batchService';
import { userService } from './userService';
import { assessmentService } from './assessmentService';
import { assignmentService } from './assignmentService';
import { submissionService } from './submissionService';
import { attendanceService } from './attendanceService';
import { questionService } from './questionService';
import { notificationService } from './notificationService';

export interface InstructorAnnouncement {
  id: string;
  authorId: string;
  authorName: string;
  batchIds: string[];
  batchNames: string[];
  title: string;
  message: string;
  status: 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED';
  publishAt: string;
  createdAt: string;
}

export interface InstructorPreferences {
  emailOnSubmission: boolean;
  proctorChime: boolean;
  announcementDigest: boolean;
}

export interface InstructorPerformanceOverview {
  batches: Batch[];
  batchMetrics: {
    batchId: string;
    batchCode: string;
    batchName: string;
    studentsCount: number;
    avgScore: number;
    assignmentCompletionRate: number;
    acceptanceRate: number;
    submissionsCount: number;
  }[];
  studentMetrics: {
    studentId: string;
    name: string;
    email: string;
    batchNames: string[];
    avgScore: number;
    assignmentsCompleted: number;
    totalAssignments: number;
    codeSubmissions: number;
    acceptedSubmissions: number;
  }[];
  scoreDistribution: { bucket: string; count: number }[];
  topicBreakdown: { topic: string; avgScore: number; attempts: number; acceptanceRate: number }[];
  languageStats: { language: string; count: number; acceptanceRate: number }[];
  summary: {
    classAverage: number;
    assignmentCompletionRate: number;
    acceptanceRate: number;
    totalProblemsSolved: number;
    totalSubmissions: number;
  };
  dataSource: 'supabase' | 'local';
}

const localAnnouncementsStore: InstructorAnnouncement[] = [];
const PREFS_STORAGE_KEY = 'codepulse_instructor_preferences';

export interface InstructorBatchDetails extends Batch {
  departmentName: string;
  collegeName: string;
  enrolledStudents: User[];
  avgPerformanceScore: number;
  upcomingSessionsCount: number;
  activeAssessmentsCount: number;
}

export interface InstructorStudentSummary {
  student: User;
  enrolledBatches: { id: string; name: string; code: string }[];
  assessmentsCompleted: number;
  totalAssessmentsAssigned: number;
  assignmentsSubmitted: number;
  totalAssignmentsAssigned: number;
  avgScore: number;
  codeSubmissionsCount: number;
  acceptedSubmissionsCount: number;
  lastActiveAt?: string;
  recentSubmissions: Submission[];
  assignmentSubmissions: AssignmentSubmission[];
}

export interface InstructorActivityItem {
  id: string;
  type: 'CODE_SUBMISSION' | 'ASSIGNMENT_SUBMISSION';
  studentName: string;
  studentEmail: string;
  batchName: string;
  title: string;
  status: string;
  scoreLabel?: string;
  timestamp: string;
}

export interface InstructorScheduleItem {
  id: string;
  title: string;
  batchId: string;
  batchName: string;
  date: string;
  time: string;
  durationMinutes: number;
  status: 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
  source: 'LIVE_ROOM' | 'CLASS_SESSION';
  targetRoute: string;
}

export interface InstructorDashboardSnapshot {
  assignedBatchesCount: number;
  totalStudentsCount: number;
  upcomingClassesCount: number;
  activeAssessmentsCount: number;
  pendingEvaluationsCount: number;
  avgBatchScore: number;
  assignedBatches: InstructorBatchDetails[];
  todaysSchedule: InstructorScheduleItem[];
  upcomingClasses: InstructorScheduleItem[];
  activeAssessments: Assessment[];
  recentActivities: InstructorActivityItem[];
  batchPerformanceSeries: { name: string; avgScore: number; progress: number; students: number }[];
  dataSource: 'supabase' | 'local';
}

function isBatchAssignedToInstructor(batch: Batch, instructor: User): boolean {
  const emailLower = instructor.email?.trim().toLowerCase();
  return (
    batch.instructorId === instructor.id ||
    batch.coInstructorId === instructor.id ||
    Boolean(emailLower && batch.instructorEmail?.trim().toLowerCase() === emailLower)
  );
}

async function hasLiveSupabaseSession(): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  try {
    const { data } = await supabase.auth.getSession();
    return Boolean(data.session?.user);
  } catch {
    return false;
  }
}

async function fetchAssignedFromSupabase(instructor: User): Promise<{
  batches: Batch[];
  students: User[];
  enrollments: { batchId: string; studentId: string; performanceScore: number }[];
  classes: ClassSession[];
  assessments: Assessment[];
  assignments: Assignment[];
  assignmentSubmissions: AssignmentSubmission[];
  submissions: Submission[];
} | null> {
  if (!supabase || !(await hasLiveSupabaseSession())) {
    return null;
  }

  try {
    const { data: batchRows, error: batchError } = await supabase
      .from('batches')
      .select('*')
      .or(`instructor_id.eq.${instructor.id},co_instructor_id.eq.${instructor.id}`)
      .order('created_at', { ascending: false });

    if (batchError) {
      return null;
    }

    const batches: Batch[] = (batchRows || []).map((b: any) => ({
      id: b.id,
      name: b.name,
      code: b.code,
      programTrack: b.program_track,
      academicTerm: b.academic_term,
      instructorId: b.instructor_id,
      instructorName: instructor.name,
      instructorAvatar: instructor.avatar,
      instructorEmail: instructor.email,
      coInstructorId: b.co_instructor_id ?? undefined,
      assignedBatchIds: [],
      assignedBatchNames: [],
      totalStudentCount: 0,
      studentCount: 0,
      maxCapacity: b.max_capacity ?? 60,
      startDate: b.start_date,
      endDate: b.end_date,
      schedule: b.schedule ?? '',
      status: b.status,
      progress: b.progress ?? 0,
      description: b.description ?? '',
      topics: Array.isArray(b.topics) ? b.topics : [],
      virtualRoomId: b.virtual_room_id ?? undefined,
      meetUrl: b.meet_url ?? undefined,
      createdAt: b.created_at,
    }));

    const batchIds = batches.map((b) => b.id);
    if (batchIds.length === 0) {
      return {
        batches: [],
        students: [],
        enrollments: [],
        classes: [],
        assessments: [],
        assignments: [],
        assignmentSubmissions: [],
        submissions: [],
      };
    }

    const [enrollRes, classRes, asmRes, asgRes, subRes] = await Promise.all([
      supabase.from('batch_enrollments').select('*').in('batch_id', batchIds),
      supabase.from('class_sessions').select('*').in('batch_id', batchIds),
      supabase.from('assessments').select('*').overlaps('batch_ids', batchIds),
      supabase.from('assignments').select('*').in('batch_id', batchIds),
      supabase.from('submissions').select('*').in('batch_id', batchIds).order('submitted_at', { ascending: false }),
    ]);

    const enrollments = (enrollRes.data || []).map((e: any) => ({
      batchId: e.batch_id as string,
      studentId: e.student_id as string,
      performanceScore: e.performance_score ?? 0,
    }));

    const studentIds = Array.from(new Set(enrollments.map((e) => e.studentId)));
    const studentProfilesRes =
      studentIds.length > 0
        ? await supabase.from('profiles').select('*').in('id', studentIds)
        : { data: [] as any[] };

    const students: User[] = (studentProfilesRes.data || []).map((p: any) => {
      const memberBatches = enrollments.filter((e) => e.studentId === p.id);
      const firstBatch = batches.find((b) => b.id === memberBatches[0]?.batchId);
      const avgPerf =
        memberBatches.length > 0
          ? Math.round(memberBatches.reduce((sum, e) => sum + e.performanceScore, 0) / memberBatches.length)
          : 0;
      return {
        id: p.id,
        name: p.name,
        email: p.email,
        role: p.role,
        avatar: p.avatar || '',
        collegeId: p.college_id ?? undefined,
        collegeName: p.college_name ?? undefined,
        departmentId: p.department_id ?? undefined,
        departmentName: p.department_name ?? undefined,
        status: p.status,
        joinedDate: p.joined_date,
        phone: p.phone ?? undefined,
        bio: p.bio ?? undefined,
        batchIds: memberBatches.map((e) => e.batchId),
        batchName: firstBatch?.name,
        performanceScore: avgPerf,
      };
    });

    batches.forEach((b) => {
      const enrolledHere = enrollments.filter((e) => e.batchId === b.id);
      b.totalStudentCount = enrolledHere.length;
      b.studentCount = enrolledHere.length;
    });

    const batchNameMap = new Map(batches.map((b) => [b.id, b.name]));
    const studentMap = new Map(students.map((s) => [s.id, s]));

    const classes: ClassSession[] = (classRes.data || []).map((c: any) => ({
      id: c.id,
      batchId: c.batch_id,
      batchName: batchNameMap.get(c.batch_id) || 'Assigned Batch',
      title: c.title,
      instructorName: instructor.name,
      date: c.scheduled_date,
      time: c.scheduled_time,
      durationMinutes: c.duration_minutes ?? 60,
      status: c.status,
      meetUrl: c.meet_url ?? undefined,
      recordingUrl: c.recording_url ?? undefined,
      description: c.description ?? undefined,
      attendanceCount: c.attendance_count ?? 0,
      totalStudents: batches.find((b) => b.id === c.batch_id)?.studentCount ?? 0,
    }));

    const assessments: Assessment[] = (asmRes.data || []).map((a: any) => ({
      id: a.id,
      title: a.title,
      description: a.description ?? '',
      batchIds: a.batch_ids || [],
      batchNames: (a.batch_ids || []).map((id: string) => batchNameMap.get(id) || id),
      questionIds: a.question_ids || [],
      durationMinutes: a.duration_minutes ?? 60,
      maxAttempts: a.max_attempts ?? 1,
      startTime: a.start_time,
      endTime: a.end_time,
      status: a.status,
      totalPoints: a.total_points ?? 100,
      passPercentage: a.pass_percentage ?? 70,
      settings: a.settings || {
        shuffleQuestions: false,
        shuffleOptions: true,
        negativeMarking: false,
        sectionTiming: false,
        allowedLanguages: ['javascript', 'python', 'cpp', 'java'],
        proctoring: {
          enableWebcam: true,
          fullscreenRequired: true,
          tabSwitchLimit: 3,
          blockCopyPaste: true,
          trackAudio: false,
        },
      },
      questionsCount: (a.question_ids || []).length,
      submissionsCount: 0,
      createdAt: a.created_at,
      authorName: a.author_name ?? instructor.name,
    }));

    const assignments: Assignment[] = (asgRes.data || []).map((a: any) => ({
      id: a.id,
      batchId: a.batch_id,
      batchName: batchNameMap.get(a.batch_id) || 'Assigned Batch',
      title: a.title,
      description: a.description ?? '',
      dueDate: a.due_date,
      totalPoints: a.total_points ?? 100,
      status: a.status,
      submissionsCount: 0,
      totalStudents: batches.find((b) => b.id === a.batch_id)?.studentCount ?? 0,
      tags: Array.isArray(a.tags) ? a.tags : [],
      attachments: Array.isArray(a.attachments) ? a.attachments : [],
      createdAt: a.created_at,
    }));

    const asgIds = assignments.map((a) => a.id);
    const asgSubRes =
      asgIds.length > 0
        ? await supabase.from('assignment_submissions').select('*').in('assignment_id', asgIds)
        : { data: [] as any[] };

    const assignmentSubmissions: AssignmentSubmission[] = (asgSubRes.data || []).map((s: any) => {
      const st = studentMap.get(s.student_id);
      return {
        id: s.id,
        assignmentId: s.assignment_id,
        studentId: s.student_id,
        studentName: st?.name || 'Student',
        studentEmail: st?.email || '',
        submittedAt: s.submitted_at,
        status: s.status,
        grade: s.grade ?? undefined,
        maxGrade: s.max_grade ?? 100,
        feedback: s.feedback ?? undefined,
        content: s.content ?? '',
        fileName: s.file_name ?? undefined,
      };
    });

    assignments.forEach((a) => {
      a.submissionsCount = assignmentSubmissions.filter((s) => s.assignmentId === a.id).length;
    });

    const submissions: Submission[] = (subRes.data || []).map((s: any) => {
      const st = studentMap.get(s.student_id);
      return {
        id: s.id,
        assessmentId: s.assessment_id ?? undefined,
        questionId: s.question_id,
        questionTitle: s.question_id,
        studentId: s.student_id,
        studentName: st?.name || 'Student',
        studentEmail: st?.email || '',
        batchId: s.batch_id ?? undefined,
        batchName: s.batch_id ? batchNameMap.get(s.batch_id) : undefined,
        language: s.language,
        code: s.code,
        status: s.status,
        score: s.score ?? 0,
        maxScore: s.max_score ?? 100,
        totalTests: s.total_tests ?? 0,
        passedTests: s.passed_tests ?? 0,
        executionTimeMs: s.execution_time_ms ?? 0,
        memoryUsedMb: Number(s.memory_used_mb ?? 0),
        submittedAt: s.submitted_at,
        testCaseResults: Array.isArray(s.test_case_results) ? s.test_case_results : [],
        compilerMessage: s.compiler_message ?? undefined,
        runtimeError: s.runtime_error ?? undefined,
        manualMarks: s.manual_marks ?? undefined,
        evaluatorFeedback: s.evaluator_feedback ?? undefined,
        evaluatedBy: s.evaluated_by ?? undefined,
        evaluatedAt: s.evaluated_at ?? undefined,
      };
    });

    return {
      batches,
      students,
      enrollments,
      classes,
      assessments,
      assignments,
      assignmentSubmissions,
      submissions,
    };
  } catch {
    return null;
  }
}

async function fetchAssignedContext(instructor: User, liveRooms: LiveClassRoom[] = []) {
  const remote = await fetchAssignedFromSupabase(instructor);
  if (remote) {
    return { ...remote, dataSource: 'supabase' as const, liveRooms };
  }

  const [allBatches, allStudents, allClasses, allAssessments, allAssignments, allSubmissions] =
    await Promise.all([
      batchService.getBatches(),
      userService.getStudents(),
      attendanceService.getClasses(),
      assessmentService.getAssessments(),
      assignmentService.getAssignments(),
      submissionService.getSubmissions(),
    ]);

  const batches = allBatches.filter((b) => isBatchAssignedToInstructor(b, instructor));
  const assignedBatchIds = new Set(batches.map((b) => b.id));

  const students = allStudents.filter((s) =>
    (s.batchIds || []).some((bid) => assignedBatchIds.has(bid))
  );
  const assignedStudentIds = new Set(students.map((s) => s.id));

  const classes = allClasses.filter((c) => assignedBatchIds.has(c.batchId));
  const assessments = allAssessments.filter((a) =>
    a.batchIds.some((bid) => assignedBatchIds.has(bid))
  );
  const assignments = allAssignments.filter((a) => assignedBatchIds.has(a.batchId));

  const asgSubGroups = await Promise.all(
    assignments.map((a) => assignmentService.getSubmissionsForAssignment(a.id))
  );
  const assignmentSubmissions = asgSubGroups.flat().filter((s) => assignedStudentIds.has(s.studentId));

  const submissions = allSubmissions.filter(
    (s) =>
      (s.batchId && assignedBatchIds.has(s.batchId)) ||
      assignedStudentIds.has(s.studentId)
  );

  const enrollments = students.flatMap((s) =>
    (s.batchIds || [])
      .filter((bid) => assignedBatchIds.has(bid))
      .map((batchId) => ({
        batchId,
        studentId: s.id,
        performanceScore: s.performanceScore ?? 0,
      }))
  );

  return {
    batches,
    students,
    enrollments,
    classes,
    assessments,
    assignments,
    assignmentSubmissions,
    submissions,
    liveRooms,
    dataSource: 'local' as const,
  };
}

class InstructorService {
  async getAssignedBatches(
    instructor: User,
    liveRooms: LiveClassRoom[] = []
  ): Promise<{ batches: InstructorBatchDetails[]; dataSource: 'supabase' | 'local' }> {
    const ctx = await fetchAssignedContext(instructor, liveRooms);

    const batches: InstructorBatchDetails[] = ctx.batches.map((batch) => {
      const enrolledStudents = ctx.students.filter((st) =>
        (st.batchIds || []).includes(batch.id)
      );
      const batchSubs = ctx.submissions.filter(
        (sub) => sub.batchId === batch.id || enrolledStudents.some((st) => st.id === sub.studentId)
      );

      const avgScore =
        enrolledStudents.length > 0
          ? Math.round(
              enrolledStudents.reduce((sum, st) => sum + (st.performanceScore ?? 0), 0) /
                enrolledStudents.length
            )
          : batchSubs.length > 0
          ? Math.round(batchSubs.reduce((sum, s) => sum + s.score, 0) / batchSubs.length)
          : batch.progress;

      const upcomingFromClasses = ctx.classes.filter(
        (c) => c.batchId === batch.id && (c.status === 'SCHEDULED' || c.status === 'LIVE')
      ).length;
      const upcomingFromRooms = ctx.liveRooms.filter(
        (r) =>
          (r.batchId === batch.id || r.instructorId === instructor.id) &&
          (r.status === 'SCHEDULED' || r.status === 'LIVE')
      ).length;

      const activeAssessmentsCount = ctx.assessments.filter(
        (a) =>
          a.batchIds.includes(batch.id) &&
          (a.status === 'IN_PROGRESS' || a.status === 'UPCOMING')
      ).length;

      return {
        ...batch,
        studentCount: enrolledStudents.length > 0 ? enrolledStudents.length : batch.studentCount,
        totalStudentCount: enrolledStudents.length > 0 ? enrolledStudents.length : batch.totalStudentCount,
        departmentName: instructor.departmentName || 'Computer Science & Engineering',
        collegeName: instructor.collegeName || 'Apex College of Engineering & Technology',
        enrolledStudents,
        avgPerformanceScore: avgScore,
        upcomingSessionsCount: upcomingFromClasses + upcomingFromRooms,
        activeAssessmentsCount,
      };
    });

    return { batches, dataSource: ctx.dataSource };
  }

  async getAssignedStudents(
    instructor: User
  ): Promise<{
    students: InstructorStudentSummary[];
    batches: Batch[];
    dataSource: 'supabase' | 'local';
  }> {
    const ctx = await fetchAssignedContext(instructor);

    const batchMap = new Map(ctx.batches.map((b) => [b.id, b]));

    const summaries: InstructorStudentSummary[] = ctx.students.map((student) => {
      const enrolledBatches = (student.batchIds || [])
        .map((bid) => batchMap.get(bid))
        .filter((b): b is Batch => Boolean(b))
        .map((b) => ({ id: b.id, name: b.name, code: b.code }));

      const studentSubs = ctx.submissions.filter((s) => s.studentId === student.id);
      const acceptedCount = studentSubs.filter((s) => s.status === 'ACCEPTED').length;
      const studentAsgSubs = ctx.assignmentSubmissions.filter((s) => s.studentId === student.id);

      const assignedAsgCount = ctx.assignments.filter((a) =>
        (student.batchIds || []).includes(a.batchId)
      ).length;
      const assignedAsmCount = ctx.assessments.filter((a) =>
        a.batchIds.some((bid) => (student.batchIds || []).includes(bid))
      ).length;

      const completedAssessmentIds = new Set(
        studentSubs.map((s) => s.assessmentId).filter(Boolean)
      );

      const scores: number[] = [
        ...studentSubs.map((s) => (s.maxScore > 0 ? Math.round((s.score / s.maxScore) * 100) : s.score)),
        ...studentAsgSubs
          .filter((a) => typeof a.grade === 'number')
          .map((a) => (a.maxGrade > 0 ? Math.round(((a.grade || 0) / a.maxGrade) * 100) : a.grade || 0)),
      ];

      const computedAvg =
        scores.length > 0
          ? Math.round(scores.reduce((sum, val) => sum + val, 0) / scores.length)
          : student.performanceScore ?? 0;

      const latestTimestamp = [
        ...studentSubs.map((s) => s.submittedAt),
        ...studentAsgSubs.map((s) => s.submittedAt),
      ].sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

      return {
        student,
        enrolledBatches,
        assessmentsCompleted: completedAssessmentIds.size,
        totalAssessmentsAssigned: assignedAsmCount,
        assignmentsSubmitted: studentAsgSubs.length,
        totalAssignmentsAssigned: assignedAsgCount,
        avgScore: computedAvg,
        codeSubmissionsCount: studentSubs.length,
        acceptedSubmissionsCount: acceptedCount,
        lastActiveAt: latestTimestamp,
        recentSubmissions: studentSubs,
        assignmentSubmissions: studentAsgSubs,
      };
    });

    return {
      students: summaries,
      batches: ctx.batches,
      dataSource: ctx.dataSource,
    };
  }

  async getDashboardSnapshot(
    instructor: User,
    liveRooms: LiveClassRoom[] = []
  ): Promise<InstructorDashboardSnapshot> {
    const [ctx, batchesResult] = await Promise.all([
      fetchAssignedContext(instructor, liveRooms),
      this.getAssignedBatches(instructor, liveRooms),
    ]);

    const assignedBatchIds = new Set(ctx.batches.map((b) => b.id));
    const todayIso = new Date().toISOString().split('T')[0];

    const scheduleFromRooms: InstructorScheduleItem[] = ctx.liveRooms
      .filter(
        (room) =>
          room.instructorId === instructor.id ||
          assignedBatchIds.has(room.batchId)
      )
      .map((room) => ({
        id: room.id,
        title: room.title,
        batchId: room.batchId,
        batchName: room.batchName,
        date: room.scheduledDate,
        time: room.scheduledTime,
        durationMinutes: room.durationMinutes,
        status: room.status === 'ENDED' ? 'COMPLETED' : room.status,
        source: 'LIVE_ROOM' as const,
        targetRoute: `/instructor/live-classroom/${room.id}`,
      }));

    const scheduleFromClasses: InstructorScheduleItem[] = ctx.classes
      .filter((cls) => cls.status !== 'CANCELLED')
      .map((cls) => ({
      id: cls.id,
      title: cls.title,
      batchId: cls.batchId,
      batchName: cls.batchName,
      date: cls.date,
      time: cls.time,
      durationMinutes: cls.durationMinutes,
      status: cls.status,
      source: 'CLASS_SESSION' as const,
      targetRoute: '/instructor/classes',
    }));

    const allSchedule = [...scheduleFromRooms, ...scheduleFromClasses];
    const upcomingClasses = allSchedule.filter(
      (item) => item.status === 'LIVE' || item.status === 'SCHEDULED'
    );

    const todaysSchedule = allSchedule.filter(
      (item) => item.date === todayIso || item.status === 'LIVE'
    );

    const activeAssessments = ctx.assessments.filter(
      (a) => a.status === 'IN_PROGRESS' || a.status === 'UPCOMING'
    );

    const pendingAssignments = ctx.assignmentSubmissions.filter(
      (sub) => sub.status === 'SUBMITTED' || sub.status === 'LATE'
    ).length;
    const pendingCodeEvaluations = ctx.submissions.filter(
      (sub) => sub.status === 'PENDING'
    ).length;

    const batchNameMap = new Map(ctx.batches.map((b) => [b.id, b.name]));
    const asgMap = new Map(ctx.assignments.map((a) => [a.id, a]));

    const codeActivities: InstructorActivityItem[] = ctx.submissions.map((sub) => ({
      id: `act_sub_${sub.id}`,
      type: 'CODE_SUBMISSION',
      studentName: sub.studentName,
      studentEmail: sub.studentEmail,
      batchName: sub.batchName || 'Assigned Batch',
      title: sub.questionTitle,
      status: sub.status,
      scoreLabel: `${sub.score}/${sub.maxScore} pts`,
      timestamp: sub.submittedAt,
    }));

    const assignmentActivities: InstructorActivityItem[] = ctx.assignmentSubmissions.map((asub) => {
      const asg = asgMap.get(asub.assignmentId);
      return {
        id: `act_asg_${asub.id}`,
        type: 'ASSIGNMENT_SUBMISSION',
        studentName: asub.studentName,
        studentEmail: asub.studentEmail,
        batchName: asg ? batchNameMap.get(asg.batchId) || asg.batchName : 'Assigned Batch',
        title: asg?.title || 'Assignment Submission',
        status: asub.status,
        scoreLabel: typeof asub.grade === 'number' ? `${asub.grade}/${asub.maxGrade}` : 'Pending Review',
        timestamp: asub.submittedAt,
      };
    });

    const recentActivities = [...codeActivities, ...assignmentActivities]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);

    const batchPerformanceSeries = batchesResult.batches.map((b) => ({
      name: b.code,
      avgScore: b.avgPerformanceScore,
      progress: b.progress,
      students: b.studentCount,
    }));

    const avgBatchScore =
      batchesResult.batches.length > 0
        ? Math.round(
            batchesResult.batches.reduce((sum, b) => sum + b.avgPerformanceScore, 0) /
              batchesResult.batches.length
          )
        : 0;

    return {
      assignedBatchesCount: batchesResult.batches.length,
      totalStudentsCount: ctx.students.length,
      upcomingClassesCount: upcomingClasses.length,
      activeAssessmentsCount: activeAssessments.length,
      pendingEvaluationsCount: pendingAssignments + pendingCodeEvaluations,
      avgBatchScore,
      assignedBatches: batchesResult.batches,
      todaysSchedule: todaysSchedule.length > 0 ? todaysSchedule : upcomingClasses.slice(0, 4),
      upcomingClasses,
      activeAssessments,
      recentActivities,
      batchPerformanceSeries,
      dataSource: ctx.dataSource,
    };
  }

  private async logAudit(
    instructor: User,
    action: string,
    entityType: string,
    entityId: string,
    details: Record<string, unknown> = {}
  ): Promise<void> {
    if (!(await hasLiveSupabaseSession()) || !supabase) return;
    await supabase
      .from('audit_logs')
      .insert({
        actor_id: instructor.id,
        actor_role: instructor.role,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details,
      })
      .then(() => undefined, () => undefined);
  }

  // ---------------------------------------------------------------------------
  // Module 4: Class Schedule Management (Instructor-Scoped)
  // ---------------------------------------------------------------------------
  async getClassSessions(
    instructor: User,
    liveRooms: LiveClassRoom[] = []
  ): Promise<{ sessions: ClassSession[]; batches: Batch[]; dataSource: 'supabase' | 'local' }> {
    const ctx = await fetchAssignedContext(instructor, liveRooms);
    const batchNameMap = new Map(ctx.batches.map((b) => [b.id, b.name]));
    const assignedIds = new Set(ctx.batches.map((b) => b.id));

    const fromRooms: ClassSession[] = ctx.liveRooms
      .filter((r) => r.instructorId === instructor.id || assignedIds.has(r.batchId))
      .map((r) => ({
        id: r.id,
        batchId: r.batchId,
        batchName: r.batchName || batchNameMap.get(r.batchId) || 'Assigned Batch',
        title: r.title,
        instructorName: r.instructorName || instructor.name,
        date: r.scheduledDate,
        time: r.scheduledTime,
        durationMinutes: r.durationMinutes,
        status: r.status === 'ENDED' ? 'COMPLETED' : r.status,
        description: r.description,
        attendanceCount: r.participants?.length || 0,
        totalStudents: ctx.batches.find((b) => b.id === r.batchId)?.studentCount ?? 0,
      }));

    const mergedMap = new Map<string, ClassSession>();
    [...ctx.classes, ...fromRooms].forEach((cls) => {
      if (!mergedMap.has(cls.id)) {
        mergedMap.set(cls.id, cls);
      }
    });

    const sessions = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    return { sessions, batches: ctx.batches, dataSource: ctx.dataSource };
  }

  async createClassSession(
    instructor: User,
    payload: {
      batchId: string;
      title: string;
      topic?: string;
      description?: string;
      date: string;
      time: string;
      durationMinutes: number;
      meetUrl?: string;
    }
  ): Promise<ClassSession> {
    const { batches } = await this.getAssignedBatches(instructor);
    const targetBatch = batches.find((b) => b.id === payload.batchId);
    if (!targetBatch) {
      throw new Error('Selected batch is not assigned to your instructor account.');
    }

    const id = `cls_${Date.now()}`;
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('class_sessions').insert({
        id,
        batch_id: targetBatch.id,
        instructor_id: instructor.id,
        title: payload.title.trim(),
        topic: payload.topic?.trim() || '',
        description: payload.description?.trim() || '',
        scheduled_date: payload.date,
        scheduled_time: payload.time.trim(),
        duration_minutes: payload.durationMinutes,
        status: 'SCHEDULED',
        meet_url: payload.meetUrl?.trim() || null,
      });
      if (error) throw new Error(error.message);
    }

    const created = await attendanceService.createClass({
      id,
      batchId: targetBatch.id,
      batchName: targetBatch.name,
      title: payload.title.trim(),
      instructorName: instructor.name,
      date: payload.date,
      time: payload.time.trim(),
      durationMinutes: payload.durationMinutes,
      status: 'SCHEDULED',
      description: payload.description?.trim() || '',
      meetUrl: payload.meetUrl?.trim() || undefined,
      totalStudents: targetBatch.studentCount,
    });

    await this.logAudit(instructor, 'CREATE_CLASS_SESSION', 'class_session', created.id, {
      batchId: targetBatch.id,
      date: payload.date,
    });
    return created;
  }

  async updateClassSession(
    instructor: User,
    classId: string,
    updates: Partial<ClassSession> & { topic?: string }
  ): Promise<ClassSession> {
    if (updates.batchId) {
      const { batches } = await this.getAssignedBatches(instructor);
      if (!batches.some((b) => b.id === updates.batchId)) {
        throw new Error('Cannot reassign class to an unassigned batch.');
      }
    }

    if (supabase && (await hasLiveSupabaseSession())) {
      const dbUpdates: Record<string, unknown> = {};
      if (updates.title !== undefined) dbUpdates.title = updates.title;
      if (updates.description !== undefined) dbUpdates.description = updates.description;
      if (updates.topic !== undefined) dbUpdates.topic = updates.topic;
      if (updates.date !== undefined) dbUpdates.scheduled_date = updates.date;
      if (updates.time !== undefined) dbUpdates.scheduled_time = updates.time;
      if (updates.durationMinutes !== undefined) dbUpdates.duration_minutes = updates.durationMinutes;
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.batchId !== undefined) dbUpdates.batch_id = updates.batchId;
      if (updates.meetUrl !== undefined) dbUpdates.meet_url = updates.meetUrl;

      const { error } = await supabase.from('class_sessions').update(dbUpdates).eq('id', classId);
      if (error) throw new Error(error.message);
    }

    const existing = await attendanceService.getClassById(classId);
    const updated = existing
      ? await attendanceService.updateClass(classId, updates)
      : {
          id: classId,
          batchId: updates.batchId || '',
          batchName: updates.batchName || '',
          title: updates.title || '',
          instructorName: instructor.name,
          date: updates.date || '',
          time: updates.time || '',
          durationMinutes: updates.durationMinutes || 60,
          status: updates.status || 'SCHEDULED',
        };

    await this.logAudit(instructor, 'UPDATE_CLASS_SESSION', 'class_session', classId, {
      status: updated.status,
    });
    return updated;
  }

  // ---------------------------------------------------------------------------
  // Module 6: Assessment Management (Instructor-Scoped)
  // ---------------------------------------------------------------------------
  async getScopedAssessments(
    instructor: User
  ): Promise<{ assessments: Assessment[]; batches: Batch[]; submissions: Submission[]; dataSource: 'supabase' | 'local' }> {
    const ctx = await fetchAssignedContext(instructor);
    return {
      assessments: ctx.assessments,
      batches: ctx.batches,
      submissions: ctx.submissions,
      dataSource: ctx.dataSource,
    };
  }

  async createScopedAssessment(
    instructor: User,
    payload: Partial<Assessment> & { batchIds: string[] }
  ): Promise<Assessment> {
    const { batches } = await this.getAssignedBatches(instructor);
    const allowedMap = new Map(batches.map((b) => [b.id, b.name]));
    const validBatchIds = payload.batchIds.filter((id) => allowedMap.has(id));
    if (validBatchIds.length === 0) {
      throw new Error('Select at least one batch assigned to your instructor account.');
    }

    const id = `asm_${Date.now()}`;
    const validBatchNames = validBatchIds.map((bid) => allowedMap.get(bid) || bid);

    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('assessments').insert({
        id,
        title: payload.title || 'Untitled Assessment',
        description: payload.description || '',
        batch_ids: validBatchIds,
        question_ids: payload.questionIds || [],
        duration_minutes: payload.durationMinutes ?? 60,
        max_attempts: payload.maxAttempts ?? 1,
        start_time: payload.startTime || new Date().toISOString(),
        end_time: payload.endTime || new Date(Date.now() + 7 * 86400000).toISOString(),
        status: payload.status || 'UPCOMING',
        total_points: payload.totalPoints ?? 100,
        pass_percentage: payload.passPercentage ?? 70,
        settings: payload.settings || {},
        author_id: instructor.id,
        author_name: instructor.name,
      });
      if (error) throw new Error(error.message);
    }

    const created = await assessmentService.createAssessment({
      ...payload,
      id,
      batchIds: validBatchIds,
      batchNames: validBatchNames,
      authorName: instructor.name,
    });

    await this.logAudit(instructor, 'CREATE_ASSESSMENT', 'assessment', created.id, {
      batchIds: validBatchIds,
    });
    return created;
  }

  async updateScopedAssessment(
    instructor: User,
    assessmentId: string,
    updates: Partial<Assessment>
  ): Promise<Assessment> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const dbUpdates: Record<string, unknown> = {};
      if (updates.title !== undefined) dbUpdates.title = updates.title;
      if (updates.description !== undefined) dbUpdates.description = updates.description;
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.durationMinutes !== undefined) dbUpdates.duration_minutes = updates.durationMinutes;
      if (updates.maxAttempts !== undefined) dbUpdates.max_attempts = updates.maxAttempts;
      if (updates.startTime !== undefined) dbUpdates.start_time = updates.startTime;
      if (updates.endTime !== undefined) dbUpdates.end_time = updates.endTime;
      if (updates.batchIds !== undefined) dbUpdates.batch_ids = updates.batchIds;
      if (updates.questionIds !== undefined) dbUpdates.question_ids = updates.questionIds;
      if (updates.totalPoints !== undefined) dbUpdates.total_points = updates.totalPoints;
      if (updates.passPercentage !== undefined) dbUpdates.pass_percentage = updates.passPercentage;
      if (updates.settings !== undefined) dbUpdates.settings = updates.settings;

      const { error } = await supabase.from('assessments').update(dbUpdates).eq('id', assessmentId);
      if (error) throw new Error(error.message);
    }

    const updated = await assessmentService.updateAssessment(assessmentId, updates);
    await this.logAudit(instructor, 'UPDATE_ASSESSMENT', 'assessment', assessmentId, {
      status: updated.status,
    });
    return updated;
  }

  async deleteScopedAssessment(instructor: User, assessmentId: string): Promise<boolean> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('assessments').delete().eq('id', assessmentId);
      if (error) throw new Error(error.message);
    }
    const deleted = await assessmentService.deleteAssessment(assessmentId);
    await this.logAudit(instructor, 'DELETE_ASSESSMENT', 'assessment', assessmentId);
    return deleted;
  }

  // ---------------------------------------------------------------------------
  // Module 7: Assignment Management & Evaluation (Instructor-Scoped)
  // ---------------------------------------------------------------------------
  async getScopedAssignments(instructor: User): Promise<{
    assignments: Assignment[];
    submissions: AssignmentSubmission[];
    batches: Batch[];
    dataSource: 'supabase' | 'local';
  }> {
    const ctx = await fetchAssignedContext(instructor);
    return {
      assignments: ctx.assignments,
      submissions: ctx.assignmentSubmissions,
      batches: ctx.batches,
      dataSource: ctx.dataSource,
    };
  }

  async createScopedAssignment(
    instructor: User,
    payload: {
      batchId: string;
      title: string;
      description: string;
      dueDate: string;
      totalPoints: number;
      status?: 'ACTIVE' | 'DRAFT' | 'CLOSED';
      tags?: string[];
    }
  ): Promise<Assignment> {
    const { batches } = await this.getAssignedBatches(instructor);
    const targetBatch = batches.find((b) => b.id === payload.batchId);
    if (!targetBatch) {
      throw new Error('Selected batch is not assigned to your instructor account.');
    }

    const id = `asg_${Date.now()}`;
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('assignments').insert({
        id,
        batch_id: targetBatch.id,
        instructor_id: instructor.id,
        title: payload.title.trim(),
        description: payload.description.trim(),
        due_date: new Date(payload.dueDate).toISOString(),
        total_points: payload.totalPoints,
        status: payload.status || 'ACTIVE',
        tags: payload.tags || ['Coding Lab'],
      });
      if (error) throw new Error(error.message);
    }

    const created = await assignmentService.createAssignment({
      id,
      batchId: targetBatch.id,
      batchName: targetBatch.name,
      title: payload.title.trim(),
      description: payload.description.trim(),
      dueDate: payload.dueDate,
      totalPoints: payload.totalPoints,
      status: payload.status || 'ACTIVE',
      totalStudents: targetBatch.studentCount,
      tags: payload.tags || ['Coding Lab'],
    });

    await this.logAudit(instructor, 'CREATE_ASSIGNMENT', 'assignment', created.id, {
      batchId: targetBatch.id,
    });
    return created;
  }

  async updateScopedAssignment(
    instructor: User,
    assignmentId: string,
    updates: Partial<Assignment>
  ): Promise<Assignment> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const dbUpdates: Record<string, unknown> = {};
      if (updates.title !== undefined) dbUpdates.title = updates.title;
      if (updates.description !== undefined) dbUpdates.description = updates.description;
      if (updates.dueDate !== undefined) dbUpdates.due_date = new Date(updates.dueDate).toISOString();
      if (updates.totalPoints !== undefined) dbUpdates.total_points = updates.totalPoints;
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.batchId !== undefined) dbUpdates.batch_id = updates.batchId;

      const { error } = await supabase.from('assignments').update(dbUpdates).eq('id', assignmentId);
      if (error) throw new Error(error.message);
    }

    const updated = await assignmentService.updateAssignment(assignmentId, updates);
    await this.logAudit(instructor, 'UPDATE_ASSIGNMENT', 'assignment', assignmentId, {
      status: updated.status,
    });
    return updated;
  }

  async deleteScopedAssignment(instructor: User, assignmentId: string): Promise<boolean> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('assignments').delete().eq('id', assignmentId);
      if (error) throw new Error(error.message);
    }
    const deleted = await assignmentService.deleteAssignment(assignmentId);
    await this.logAudit(instructor, 'DELETE_ASSIGNMENT', 'assignment', assignmentId);
    return deleted;
  }

  async evaluateAssignmentSubmission(
    instructor: User,
    submissionId: string,
    grade: number,
    feedback: string
  ): Promise<AssignmentSubmission> {
    const evaluatedAt = new Date().toISOString();
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase
        .from('assignment_submissions')
        .update({
          grade,
          feedback: feedback.trim(),
          status: 'GRADED',
          evaluated_by: instructor.id,
          evaluated_at: evaluatedAt,
        })
        .eq('id', submissionId);
      if (error) throw new Error(error.message);
    }

    const updated = await assignmentService.evaluateSubmission(submissionId, {
      grade,
      feedback: feedback.trim(),
    });
    await this.logAudit(instructor, 'GRADE_ASSIGNMENT', 'assignment_submission', submissionId, {
      grade,
    });
    return updated;
  }

  // ---------------------------------------------------------------------------
  // Module 5: Live Classroom Attendance Tracking
  // ---------------------------------------------------------------------------
  async recordLiveAttendance(
    instructor: User,
    room: LiveClassRoom,
    statuses?: Record<string, 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'>
  ): Promise<number> {
    const entries: AttendanceRecord[] = room.participants
      .filter((p) => p.role === 'STUDENT')
      .map((p) => ({
        id: `att_${p.id}_${room.id}`,
        studentId: p.id,
        studentName: p.name,
        studentEmail: p.email || '',
        batchId: room.batchId || '',
        classId: room.id,
        classTitle: room.title,
        date: room.scheduledDate || new Date().toISOString().split('T')[0],
        status: statuses?.[p.id] || 'PRESENT',
        durationMinutes: room.durationMinutes,
      }));

    if (entries.length > 0) {
      await attendanceService.upsertRecords(entries);
    }

    if (supabase && (await hasLiveSupabaseSession())) {
      await supabase
        .from('class_sessions')
        .update({
          attendance_count: entries.filter((e) => e.status === 'PRESENT' || e.status === 'LATE').length,
          ...(room.recordingUrl ? { recording_url: room.recordingUrl } : {}),
        })
        .eq('id', room.id)
        .then(() => undefined, () => undefined);
    }

    await this.logAudit(instructor, 'RECORD_LIVE_ATTENDANCE', 'live_class', room.id, {
      count: entries.length,
    });
    return entries.length;
  }

  // ---------------------------------------------------------------------------
  // Modules 8 & 9: Question Bank & Coding Challenge Management
  // ---------------------------------------------------------------------------
  async getScopedQuestions(
    instructor: User,
    opts?: { isChallenge?: boolean }
  ): Promise<{ questions: Question[]; dataSource: 'supabase' | 'local' }> {
    if (supabase && (await hasLiveSupabaseSession())) {
      let query = supabase
        .from('questions')
        .select('*, question_test_cases(*)')
        .order('created_at', { ascending: false });

      if (opts?.isChallenge !== undefined) {
        query = query.eq('is_challenge', opts.isChallenge);
      }

      const { data: qRows, error } = await query;
      if (!error && Array.isArray(qRows)) {
        const mapped: Question[] = qRows.map((q: any) => ({
          id: q.id,
          title: q.title,
          slug: q.slug,
          type: q.type,
          topic: q.topic,
          subtopic: q.subtopic ?? undefined,
          difficulty: q.difficulty,
          languages: Array.isArray(q.languages) ? q.languages : ['typescript', 'javascript', 'python'],
          points: q.points ?? 100,
          isChallenge: Boolean(q.is_challenge),
          timeLimitMs: q.time_limit_ms ?? 2000,
          memoryLimitMb: q.memory_limit_mb ?? 256,
          authorId: q.author_id ?? undefined,
          authorName: q.author_name ?? undefined,
          status: q.status,
          description: q.description,
          examples: Array.isArray(q.examples) ? q.examples : [],
          constraints: Array.isArray(q.constraints) ? q.constraints : [],
          starterCode: q.starter_code || {},
          testCases: Array.isArray(q.question_test_cases)
            ? q.question_test_cases
                .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                .map((tc: any) => ({
                  id: tc.id,
                  input: tc.input,
                  expectedOutput: tc.expected_output,
                  isHidden: Boolean(tc.is_hidden),
                  explanation: tc.explanation ?? undefined,
                }))
            : [],
          createdAt: q.created_at,
          updatedAt: q.updated_at,
        }));
        return { questions: mapped, dataSource: 'supabase' };
      }
    }

    const all = await questionService.getQuestions();
    const filtered =
      opts?.isChallenge === undefined
        ? all
        : all.filter((q) => Boolean(q.isChallenge) === opts.isChallenge);
    return { questions: filtered, dataSource: 'local' };
  }

  async createScopedQuestion(instructor: User, payload: Partial<Question>): Promise<Question> {
    const id = payload.id || `q_${Date.now()}`;
    const slug = (payload.title || 'untitled-problem')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + `-${id.slice(-4)}`;

    const testCases: TestCase[] = payload.testCases || [];

    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('questions').insert({
        id,
        title: payload.title || 'Untitled Problem',
        slug,
        type: payload.type || 'CODING',
        topic: payload.topic || 'Algorithms',
        subtopic: payload.subtopic || null,
        difficulty: payload.difficulty || 'MEDIUM',
        languages: payload.languages || Object.keys(payload.starterCode || {}),
        points: payload.points ?? 100,
        is_challenge: Boolean(payload.isChallenge),
        status: payload.status || 'PUBLISHED',
        description: payload.description || '',
        examples: payload.examples || [],
        constraints: payload.constraints || [],
        starter_code: payload.starterCode || {},
        time_limit_ms: payload.timeLimitMs ?? 2000,
        memory_limit_mb: payload.memoryLimitMb ?? 256,
        author_id: instructor.id,
        author_name: instructor.name,
      });
      if (error) throw new Error(error.message);

      if (testCases.length > 0) {
        const tcRows = testCases.map((tc, idx) => ({
          id: tc.id || `tc_${id}_${idx}`,
          question_id: id,
          input: tc.input,
          expected_output: tc.expectedOutput,
          is_hidden: Boolean(tc.isHidden),
          explanation: tc.explanation || null,
          time_limit_ms: payload.timeLimitMs ?? 2000,
          memory_limit_mb: payload.memoryLimitMb ?? 256,
          sort_order: idx,
        }));
        const { error: tcError } = await supabase.from('question_test_cases').insert(tcRows);
        if (tcError) throw new Error(tcError.message);
      }
    }

    const created = await questionService.createQuestion({
      ...payload,
      id,
      slug,
      authorId: instructor.id,
      authorName: instructor.name,
    });
    await this.logAudit(
      instructor,
      payload.isChallenge ? 'CREATE_CHALLENGE' : 'CREATE_QUESTION',
      'question',
      created.id,
      { difficulty: created.difficulty, testCasesCount: testCases.length }
    );
    return created;
  }

  async updateScopedQuestion(
    instructor: User,
    questionId: string,
    updates: Partial<Question>
  ): Promise<Question> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const dbUpdates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (updates.title !== undefined) dbUpdates.title = updates.title;
      if (updates.topic !== undefined) dbUpdates.topic = updates.topic;
      if (updates.difficulty !== undefined) dbUpdates.difficulty = updates.difficulty;
      if (updates.points !== undefined) dbUpdates.points = updates.points;
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.description !== undefined) dbUpdates.description = updates.description;
      if (updates.examples !== undefined) dbUpdates.examples = updates.examples;
      if (updates.constraints !== undefined) dbUpdates.constraints = updates.constraints;
      if (updates.starterCode !== undefined) dbUpdates.starter_code = updates.starterCode;
      if (updates.languages !== undefined) dbUpdates.languages = updates.languages;
      if (updates.timeLimitMs !== undefined) dbUpdates.time_limit_ms = updates.timeLimitMs;
      if (updates.memoryLimitMb !== undefined) dbUpdates.memory_limit_mb = updates.memoryLimitMb;
      if (updates.isChallenge !== undefined) dbUpdates.is_challenge = updates.isChallenge;

      const { error } = await supabase.from('questions').update(dbUpdates).eq('id', questionId);
      if (error) throw new Error(error.message);

      if (updates.testCases) {
        await supabase.from('question_test_cases').delete().eq('question_id', questionId);
        if (updates.testCases.length > 0) {
          await supabase.from('question_test_cases').insert(
            updates.testCases.map((tc, idx) => ({
              id: tc.id || `tc_${questionId}_${idx}`,
              question_id: questionId,
              input: tc.input,
              expected_output: tc.expectedOutput,
              is_hidden: Boolean(tc.isHidden),
              explanation: tc.explanation || null,
              time_limit_ms: updates.timeLimitMs ?? 2000,
              memory_limit_mb: updates.memoryLimitMb ?? 256,
              sort_order: idx,
            }))
          );
        }
      }
    }

    const existing = await questionService.getQuestionById(questionId);
    const updated = existing
      ? await questionService.updateQuestion(questionId, updates)
      : ({ ...(updates as Question), id: questionId } as Question);
    await this.logAudit(instructor, 'UPDATE_QUESTION', 'question', questionId);
    return updated;
  }

  async deleteScopedQuestion(instructor: User, questionId: string): Promise<boolean> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('questions').delete().eq('id', questionId);
      if (error) throw new Error(error.message);
    }
    const deleted = await questionService.deleteQuestion(questionId);
    await this.logAudit(instructor, 'DELETE_QUESTION', 'question', questionId);
    return deleted;
  }

  // ---------------------------------------------------------------------------
  // Module 10: Student Code Submission Inspection & Manual Evaluation
  // ---------------------------------------------------------------------------
  async getScopedSubmissions(instructor: User): Promise<{
    submissions: Submission[];
    batches: Batch[];
    students: User[];
    dataSource: 'supabase' | 'local';
  }> {
    const ctx = await fetchAssignedContext(instructor);
    return {
      submissions: ctx.submissions,
      batches: ctx.batches,
      students: ctx.students,
      dataSource: ctx.dataSource,
    };
  }

  async evaluateCodeSubmission(
    instructor: User,
    submissionId: string,
    manualMarks: number,
    evaluatorFeedback: string
  ): Promise<Submission> {
    const evaluatedAt = new Date().toISOString();
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase
        .from('submissions')
        .update({
          manual_marks: manualMarks,
          score: manualMarks,
          evaluator_feedback: evaluatorFeedback.trim(),
          evaluated_by: instructor.id,
          evaluated_at: evaluatedAt,
        })
        .eq('id', submissionId);
      if (error) throw new Error(error.message);
    }

    const existing = await submissionService.getSubmissionById(submissionId);
    const updated = existing
      ? await submissionService.evaluateSubmission(submissionId, {
          manualMarks,
          evaluatorFeedback: evaluatorFeedback.trim(),
          evaluatedBy: instructor.name,
        })
      : ({
          id: submissionId,
          manualMarks,
          score: manualMarks,
          evaluatorFeedback: evaluatorFeedback.trim(),
          evaluatedBy: instructor.name,
          evaluatedAt,
        } as Submission);

    await this.logAudit(instructor, 'EVALUATE_CODE_SUBMISSION', 'submission', submissionId, {
      manualMarks,
    });
    return updated;
  }

  // ---------------------------------------------------------------------------
  // Module 11: Student Performance Analytics (Instructor-Scoped)
  // ---------------------------------------------------------------------------
  async getPerformanceAnalytics(
    instructor: User,
    batchFilterId: string = 'ALL'
  ): Promise<InstructorPerformanceOverview> {
    const [ctx, batchesRes, qRes] = await Promise.all([
      fetchAssignedContext(instructor),
      this.getAssignedBatches(instructor),
      this.getScopedQuestions(instructor),
    ]);

    const batches = batchesRes.batches;
    const filteredBatches =
      batchFilterId === 'ALL' ? batches : batches.filter((b) => b.id === batchFilterId);
    const activeBatchIds = new Set(filteredBatches.map((b) => b.id));

    const scopedStudents = ctx.students.filter((st) =>
      (st.batchIds || []).some((bid) => activeBatchIds.has(bid))
    );
    const scopedStudentIds = new Set(scopedStudents.map((s) => s.id));

    const scopedSubs = ctx.submissions.filter(
      (s) =>
        (s.batchId && activeBatchIds.has(s.batchId)) ||
        scopedStudentIds.has(s.studentId)
    );

    const scopedAssignments = ctx.assignments.filter((a) => activeBatchIds.has(a.batchId));
    const scopedAsgIds = new Set(scopedAssignments.map((a) => a.id));
    const scopedAsgSubs = ctx.assignmentSubmissions.filter(
      (s) => scopedAsgIds.has(s.assignmentId) && scopedStudentIds.has(s.studentId)
    );

    const batchMetrics = filteredBatches.map((b) => {
      const bStudentIds = new Set(b.enrolledStudents.map((s) => s.id));
      const bSubs = scopedSubs.filter(
        (s) => s.batchId === b.id || bStudentIds.has(s.studentId)
      );
      const bAsgs = ctx.assignments.filter((a) => a.batchId === b.id);
      const bAsgIds = new Set(bAsgs.map((a) => a.id));
      const bAsgSubs = ctx.assignmentSubmissions.filter((s) => bAsgIds.has(s.assignmentId));

      const expectedAsgTurnIns = bAsgs.length * Math.max(1, b.enrolledStudents.length);
      const assignmentCompletionRate =
        bAsgs.length > 0 && b.enrolledStudents.length > 0
          ? Math.min(100, Math.round((bAsgSubs.length / expectedAsgTurnIns) * 100))
          : 0;

      const acceptedCount = bSubs.filter((s) => s.status === 'ACCEPTED').length;
      const acceptanceRate =
        bSubs.length > 0 ? Math.round((acceptedCount / bSubs.length) * 100) : 0;

      return {
        batchId: b.id,
        batchCode: b.code,
        batchName: b.name,
        studentsCount: b.enrolledStudents.length || b.studentCount,
        avgScore: b.avgPerformanceScore,
        assignmentCompletionRate,
        acceptanceRate,
        submissionsCount: bSubs.length,
      };
    });

    const batchNameMap = new Map(batches.map((b) => [b.id, b.name]));

    const studentMetrics = scopedStudents.map((st) => {
      const stBatchIds = (st.batchIds || []).filter((bid) => activeBatchIds.has(bid));
      const stSubs = scopedSubs.filter((s) => s.studentId === st.id);
      const stAsgCount = scopedAssignments.filter((a) => stBatchIds.includes(a.batchId)).length;
      const stAsgSubs = scopedAsgSubs.filter((s) => s.studentId === st.id);
      const acceptedCount = stSubs.filter((s) => s.status === 'ACCEPTED').length;

      const avgScore =
        stSubs.length > 0
          ? Math.round(
              stSubs.reduce(
                (sum, s) => sum + (s.maxScore > 0 ? (s.score / s.maxScore) * 100 : 0),
                0
              ) / stSubs.length
            )
          : st.performanceScore ?? 0;

      return {
        studentId: st.id,
        name: st.name,
        email: st.email,
        batchNames: stBatchIds.map((bid) => batchNameMap.get(bid) || bid),
        avgScore,
        assignmentsCompleted: stAsgSubs.length,
        totalAssignments: stAsgCount,
        codeSubmissions: stSubs.length,
        acceptedSubmissions: acceptedCount,
      };
    });

    const buckets = { '90-100%': 0, '75-89%': 0, '60-74%': 0, '<60%': 0 };
    studentMetrics.forEach((m) => {
      if (m.avgScore >= 90) buckets['90-100%'] += 1;
      else if (m.avgScore >= 75) buckets['75-89%'] += 1;
      else if (m.avgScore >= 60) buckets['60-74%'] += 1;
      else buckets['<60%'] += 1;
    });
    const scoreDistribution = Object.entries(buckets).map(([bucket, count]) => ({ bucket, count }));

    const questionTopicMap = new Map(qRes.questions.map((q) => [q.id, q.topic]));
    const topicAgg = new Map<string, { scoreSum: number; total: number; accepted: number }>();
    scopedSubs.forEach((sub) => {
      const topic = questionTopicMap.get(sub.questionId) || 'General Coding';
      const curr = topicAgg.get(topic) || { scoreSum: 0, total: 0, accepted: 0 };
      const pct = sub.maxScore > 0 ? (sub.score / sub.maxScore) * 100 : 0;
      curr.scoreSum += pct;
      curr.total += 1;
      if (sub.status === 'ACCEPTED') curr.accepted += 1;
      topicAgg.set(topic, curr);
    });

    const topicBreakdown = Array.from(topicAgg.entries())
      .map(([topic, agg]) => ({
        topic,
        avgScore: Math.round(agg.scoreSum / agg.total),
        attempts: agg.total,
        acceptanceRate: Math.round((agg.accepted / agg.total) * 100),
      }))
      .sort((a, b) => b.avgScore - a.avgScore);

    const langAgg = new Map<string, { count: number; accepted: number }>();
    scopedSubs.forEach((sub) => {
      const lang = sub.language.toUpperCase();
      const curr = langAgg.get(lang) || { count: 0, accepted: 0 };
      curr.count += 1;
      if (sub.status === 'ACCEPTED') curr.accepted += 1;
      langAgg.set(lang, curr);
    });
    const languageStats = Array.from(langAgg.entries()).map(([language, agg]) => ({
      language,
      count: agg.count,
      acceptanceRate: Math.round((agg.accepted / agg.count) * 100),
    }));

    const classAverage =
      studentMetrics.length > 0
        ? Math.round(
            studentMetrics.reduce((sum, s) => sum + s.avgScore, 0) / studentMetrics.length
          )
        : 0;

    const totalExpectedAsgs = studentMetrics.reduce((sum, s) => sum + s.totalAssignments, 0);
    const totalDoneAsgs = studentMetrics.reduce((sum, s) => sum + s.assignmentsCompleted, 0);
    const assignmentCompletionRate =
      totalExpectedAsgs > 0 ? Math.min(100, Math.round((totalDoneAsgs / totalExpectedAsgs) * 100)) : 0;

    const totalAccepted = scopedSubs.filter((s) => s.status === 'ACCEPTED').length;
    const acceptanceRate =
      scopedSubs.length > 0 ? Math.round((totalAccepted / scopedSubs.length) * 100) : 0;

    return {
      batches,
      batchMetrics,
      studentMetrics,
      scoreDistribution,
      topicBreakdown,
      languageStats,
      summary: {
        classAverage,
        assignmentCompletionRate,
        acceptanceRate,
        totalProblemsSolved: totalAccepted,
        totalSubmissions: scopedSubs.length,
      },
      dataSource: ctx.dataSource,
    };
  }

  // ---------------------------------------------------------------------------
  // Module 12: Announcements & Communication (Instructor-Scoped)
  // ---------------------------------------------------------------------------
  async getAnnouncements(instructor: User): Promise<{
    announcements: InstructorAnnouncement[];
    batches: Batch[];
    dataSource: 'supabase' | 'local';
  }> {
    const { batches, dataSource } = await this.getAssignedBatches(instructor);
    const batchNameMap = new Map(batches.map((b) => [b.id, b.name]));

    if (supabase && (await hasLiveSupabaseSession())) {
      const { data, error } = await supabase
        .from('announcements')
        .select('*')
        .eq('author_id', instructor.id)
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        const mapped: InstructorAnnouncement[] = data.map((a: any) => ({
          id: a.id,
          authorId: a.author_id,
          authorName: a.author_name,
          batchIds: a.batch_ids || [],
          batchNames: (a.batch_ids || []).map((bid: string) => batchNameMap.get(bid) || bid),
          title: a.title,
          message: a.message,
          status: a.status,
          publishAt: a.publish_at,
          createdAt: a.created_at,
        }));
        return { announcements: mapped, batches, dataSource: 'supabase' };
      }
    }

    const scoped = localAnnouncementsStore.filter((a) => a.authorId === instructor.id);
    return { announcements: scoped, batches, dataSource };
  }

  async createAnnouncement(
    instructor: User,
    payload: {
      title: string;
      message: string;
      batchIds: string[];
      status: 'PUBLISHED' | 'SCHEDULED';
      publishAt?: string;
      notifyStudents?: boolean;
    }
  ): Promise<InstructorAnnouncement> {
    const { batches } = await this.getAssignedBatches(instructor);
    const batchMap = new Map(batches.map((b) => [b.id, b.name]));
    const validBatchIds = payload.batchIds.filter((id) => batchMap.has(id));
    if (validBatchIds.length === 0) {
      throw new Error('Select at least one assigned batch for this announcement.');
    }

    const id = `ann_${Date.now()}`;
    const nowIso = new Date().toISOString();
    const publishAtIso = payload.publishAt ? new Date(payload.publishAt).toISOString() : nowIso;

    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('announcements').insert({
        id,
        author_id: instructor.id,
        author_name: instructor.name,
        batch_ids: validBatchIds,
        title: payload.title.trim(),
        message: payload.message.trim(),
        status: payload.status,
        publish_at: publishAtIso,
      });
      if (error) throw new Error(error.message);
    }

    const created: InstructorAnnouncement = {
      id,
      authorId: instructor.id,
      authorName: instructor.name,
      batchIds: validBatchIds,
      batchNames: validBatchIds.map((bid) => batchMap.get(bid) || bid),
      title: payload.title.trim(),
      message: payload.message.trim(),
      status: payload.status,
      publishAt: publishAtIso,
      createdAt: nowIso,
    };

    localAnnouncementsStore.unshift(created);

    if (payload.status === 'PUBLISHED' && payload.notifyStudents !== false) {
      await notificationService.sendBroadcast({
        title: `[Announcement] ${created.title}`,
        message: `${created.message} (${created.batchNames.join(', ')})`,
        type: 'SYSTEM',
        role: 'STUDENT',
      });
    }

    await this.logAudit(instructor, 'CREATE_ANNOUNCEMENT', 'announcement', id, {
      batchIds: validBatchIds,
      status: payload.status,
    });
    return created;
  }

  async updateAnnouncement(
    instructor: User,
    id: string,
    updates: Partial<InstructorAnnouncement>
  ): Promise<void> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const dbUpdates: Record<string, unknown> = {};
      if (updates.title !== undefined) dbUpdates.title = updates.title;
      if (updates.message !== undefined) dbUpdates.message = updates.message;
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.batchIds !== undefined) dbUpdates.batch_ids = updates.batchIds;
      if (updates.publishAt !== undefined) dbUpdates.publish_at = updates.publishAt;
      const { error } = await supabase.from('announcements').update(dbUpdates).eq('id', id);
      if (error) throw new Error(error.message);
    }

    const idx = localAnnouncementsStore.findIndex((a) => a.id === id);
    if (idx >= 0) {
      localAnnouncementsStore[idx] = { ...localAnnouncementsStore[idx], ...updates };
    }
    await this.logAudit(instructor, 'UPDATE_ANNOUNCEMENT', 'announcement', id, {
      status: updates.status,
    });
  }

  async deleteAnnouncement(instructor: User, id: string): Promise<void> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('announcements').delete().eq('id', id);
      if (error) throw new Error(error.message);
    }
    const idx = localAnnouncementsStore.findIndex((a) => a.id === id);
    if (idx >= 0) localAnnouncementsStore.splice(idx, 1);
    await this.logAudit(instructor, 'DELETE_ANNOUNCEMENT', 'announcement', id);
  }

  // ---------------------------------------------------------------------------
  // Module 13: Instructor Profile Editing
  // ---------------------------------------------------------------------------
  async updateInstructorProfile(
    instructor: User,
    updates: { name: string; phone?: string; bio?: string; avatar?: string; designation?: string }
  ): Promise<void> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase
        .from('profiles')
        .update({
          name: updates.name.trim(),
          phone: updates.phone?.trim() || null,
          bio: updates.bio?.trim() || null,
          avatar: updates.avatar?.trim() || '',
          designation: updates.designation?.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', instructor.id);
      if (error) throw new Error(error.message);
    }

    await this.logAudit(instructor, 'UPDATE_PROFILE', 'profile', instructor.id);
  }

  // ---------------------------------------------------------------------------
  // Module 14: Instructor Preferences
  // ---------------------------------------------------------------------------
  async getPreferences(instructor: User): Promise<InstructorPreferences> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const { data } = await supabase
        .from('instructor_preferences')
        .select('*')
        .eq('user_id', instructor.id)
        .maybeSingle();

      if (data) {
        return {
          emailOnSubmission: Boolean(data.email_on_submission),
          proctorChime: Boolean(data.proctor_chime),
          announcementDigest: Boolean(data.announcement_digest),
        };
      }
    }

    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`${PREFS_STORAGE_KEY}_${instructor.id}`);
        if (raw) return JSON.parse(raw);
      } catch {
        // Ignore storage errors
      }
    }

    return {
      emailOnSubmission: true,
      proctorChime: true,
      announcementDigest: true,
    };
  }

  async savePreferences(instructor: User, prefs: InstructorPreferences): Promise<void> {
    if (supabase && (await hasLiveSupabaseSession())) {
      const { error } = await supabase.from('instructor_preferences').upsert({
        user_id: instructor.id,
        email_on_submission: prefs.emailOnSubmission,
        proctor_chime: prefs.proctorChime,
        announcement_digest: prefs.announcementDigest,
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(error.message);
    }

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`${PREFS_STORAGE_KEY}_${instructor.id}`, JSON.stringify(prefs));
      } catch {
        // Ignore storage errors
      }
    }

    await this.logAudit(instructor, 'UPDATE_PREFERENCES', 'instructor_preferences', instructor.id);
  }

  // ---------------------------------------------------------------------------
  // Module 15: Self-Service Batch Creation & Student Enrollment
  // ---------------------------------------------------------------------------
  async createInstructorBatch(
    instructor: User,
    payload: {
      name: string;
      code: string;
      programTrack?: string;
      academicTerm?: string;
      schedule?: string;
      maxCapacity?: number;
      description?: string;
    }
  ): Promise<{ id: string; name: string; code: string }> {
    const cleanName = payload.name.trim();
    const cleanCode = payload.code.trim().toUpperCase();
    if (!cleanName || !cleanCode) {
      throw new Error('Batch name and code are required.');
    }

    if (supabase && (await hasLiveSupabaseSession())) {
      const { data, error } = await supabase.rpc('instructor_create_batch', {
        p_name: cleanName,
        p_code: cleanCode,
        p_program_track: payload.programTrack?.trim() || 'Full-Stack & DSA',
        p_academic_term: payload.academicTerm?.trim() || '2026',
        p_schedule: payload.schedule?.trim() || 'Mon / Wed / Fri',
        p_max_capacity: payload.maxCapacity ?? 60,
        p_description: payload.description?.trim() || '',
      });
      if (error) throw new Error(error.message);
      const createdRow = Array.isArray(data) ? data[0] : data;
      if (!createdRow?.id) throw new Error('Supabase did not return the created batch.');
      await this.logAudit(instructor, 'CREATE_BATCH', 'batch', createdRow.id, {
        code: createdRow.code,
      });
      return { id: createdRow.id, name: createdRow.name, code: createdRow.code };
    }

    const created = await batchService.createBatch({
      name: cleanName,
      code: cleanCode,
      programTrack: payload.programTrack?.trim() || 'Full-Stack & DSA',
      academicTerm: payload.academicTerm?.trim() || '2026',
      instructorId: instructor.id,
      instructorName: instructor.name,
      instructorEmail: instructor.email,
      schedule: payload.schedule?.trim() || 'Mon / Wed / Fri',
      maxCapacity: payload.maxCapacity ?? 60,
      description: payload.description?.trim() || '',
      status: 'ACTIVE',
    });
    return { id: created.id, name: created.name, code: created.code };
  }

  async enrollStudentInBatchByEmail(
    instructor: User,
    batchId: string,
    studentEmail: string
  ): Promise<{ studentId: string; studentName: string; studentEmail: string; batchId: string }> {
    const cleanEmail = studentEmail.trim().toLowerCase();
    if (!cleanEmail) {
      throw new Error('Enter a student email address.');
    }

    if (supabase && (await hasLiveSupabaseSession())) {
      const { data, error } = await supabase.rpc('instructor_enroll_student_by_email', {
        p_batch_id: batchId,
        p_student_email: cleanEmail,
      });
      if (error) throw new Error(error.message);
      const row = Array.isArray(data) ? data[0] : data;
      if (!row?.student_id) throw new Error('Enrollment did not return a student record.');
      await this.logAudit(instructor, 'ENROLL_STUDENT', 'batch_enrollment', batchId, {
        studentId: row.student_id,
        studentEmail: row.student_email,
      });
      return {
        studentId: row.student_id,
        studentName: row.student_name,
        studentEmail: row.student_email,
        batchId: row.batch_id,
      };
    }

    const students = await userService.getStudents();
    const match = students.find((s) => s.email.toLowerCase() === cleanEmail);
    if (!match) {
      throw new Error('Student not found in local demo users. Sign in with Supabase to enroll real students.');
    }
    const existing = match.batchIds || [];
    if (!existing.includes(batchId)) {
      await userService.updateStudent(match.id, { batchIds: [...existing, batchId] });
    }
    return {
      studentId: match.id,
      studentName: match.name,
      studentEmail: match.email,
      batchId,
    };
  }
}

export const instructorService = new InstructorService();
