import { AttendanceRecord, ClassSession } from '@/types';
import { INITIAL_ATTENDANCE, INITIAL_CLASSES, INITIAL_STUDENTS } from './mockData';

class AttendanceService {
  private classes: ClassSession[] = [...INITIAL_CLASSES];
  private records: AttendanceRecord[] = [...INITIAL_ATTENDANCE];

  async getAttendanceRecords(): Promise<AttendanceRecord[]> {
    await new Promise((r) => setTimeout(r, 80));
    return [...this.records];
  }

  async getClasses(batchId?: string): Promise<ClassSession[]> {
    await new Promise((r) => setTimeout(r, 80));
    if (batchId) {
      return this.classes.filter((c) => c.batchId === batchId);
    }
    return [...this.classes];
  }

  async getClassById(id: string): Promise<ClassSession | undefined> {
    await new Promise((r) => setTimeout(r, 60));
    return this.classes.find((c) => c.id === id);
  }

  async createClass(data: Partial<ClassSession>): Promise<ClassSession> {
    const newSession: ClassSession = {
      id: data.id || `cls_${Date.now()}`,
      batchId: data.batchId || '',
      batchName: data.batchName || '',
      title: data.title || 'Scheduled Session',
      instructorName: data.instructorName || '',
      date: data.date || new Date().toISOString().split('T')[0],
      time: data.time || '10:00 AM',
      durationMinutes: data.durationMinutes || 60,
      status: data.status || 'SCHEDULED',
      meetUrl: data.meetUrl,
      recordingUrl: data.recordingUrl,
      description: data.description,
      attendanceCount: data.attendanceCount ?? 0,
      totalStudents: data.totalStudents ?? 0,
    };
    this.classes.unshift(newSession);
    return newSession;
  }

  async updateClass(id: string, updates: Partial<ClassSession>): Promise<ClassSession> {
    const idx = this.classes.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Class session not found');
    this.classes[idx] = { ...this.classes[idx], ...updates };
    return this.classes[idx];
  }

  async deleteClass(id: string): Promise<boolean> {
    const before = this.classes.length;
    this.classes = this.classes.filter((c) => c.id !== id);
    return this.classes.length < before;
  }

  async getAttendanceForClass(classId: string): Promise<AttendanceRecord[]> {
    await new Promise((r) => setTimeout(r, 90));
    const existing = this.records.filter((r) => r.classId === classId);
    // If empty, generate default list from students
    if (existing.length === 0) {
      const cls = this.classes.find((c) => c.id === classId);
      return INITIAL_STUDENTS.map((st) => ({
        id: `att_${st.id}_${classId}`,
        studentId: st.id,
        studentName: st.name,
        studentEmail: st.email,
        batchId: cls?.batchId || 'batch_fsd_2025_01',
        classId,
        classTitle: cls?.title || 'Class Session',
        date: cls?.date || new Date().toISOString().split('T')[0],
        status: 'PRESENT',
        durationMinutes: 90,
      }));
    }
    return existing;
  }

  async updateAttendance(recordId: string, status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'): Promise<void> {
    await new Promise((r) => setTimeout(r, 80));
    const rec = this.records.find((r) => r.id === recordId);
    if (rec) {
      rec.status = status;
    }
  }

  async getStudentAttendance(studentId: string): Promise<AttendanceRecord[]> {
    await new Promise((r) => setTimeout(r, 80));
    return this.records.filter((r) => r.studentId === studentId);
  }

  async upsertRecords(entries: AttendanceRecord[]): Promise<void> {
    entries.forEach((entry) => {
      const idx = this.records.findIndex(
        (r) => r.classId === entry.classId && r.studentId === entry.studentId
      );
      if (idx >= 0) {
        this.records[idx] = { ...this.records[idx], ...entry };
      } else {
        this.records.unshift(entry);
      }
    });
  }
}

export const attendanceService = new AttendanceService();
