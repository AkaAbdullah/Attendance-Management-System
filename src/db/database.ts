import initSqlJs from 'sql.js';
import type { Database } from 'sql.js';
import type { Student, Leave, Admin, AttendanceRecord, DashboardStats } from '../types';

const DB_KEY = 'nursetrack_db_v1';
const ADMIN_PASSWORD_SECRET_KEY = 'esemble3gs';
let db: Database | null = null;
let sqlPromise: Promise<any> | null = null;

function getMonthRange(date?: string) {
  const source = date ? new Date(`${date}T00:00:00`) : new Date();
  const year = source.getFullYear();
  const month = source.getMonth();
  const monthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const monthEnd = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

  return { year, month, monthStart, monthEnd, lastDay };
}

async function getSql() {
  if (sqlPromise) return sqlPromise;

  sqlPromise = initSqlJs({
    locateFile: () => '/sql-wasm.wasm',
  });

  return sqlPromise;
}

async function getDatabase(): Promise<Database> {
  if (db) return db;

  const SQL = await getSql();

  const saved = localStorage.getItem(DB_KEY);
  let database: Database;
  if (saved) {
    const binary = atob(saved);
    const buf = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) buf[i] = binary.charCodeAt(i);
    database = new SQL.Database(buf);
  } else {
    database = new SQL.Database();
  }

  db = database;
  initSchema(database);
  persist();

  return database;
}

function initSchema(database: Database) {
  database.run(`
    CREATE TABLE IF NOT EXISTS admin (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      cnic TEXT NOT NULL UNIQUE,
      joining_date TEXT,
      phone_number TEXT,
      image_url TEXT,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS leaves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      remarks TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT DEFAULT (datetime('now','localtime')),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );
  `);

  const result = database.exec('SELECT COUNT(*) as cnt FROM admin');
  const count = result[0]?.values[0][0] as number;
  if (count === 0) {
    database.run(`INSERT INTO admin (username, password) VALUES ('admin', 'admin123')`);
  }

  const studentColumns = new Set(
    rowsToObjects<{ name: string }>(database.exec('PRAGMA table_info(students)')).map(column => column.name)
  );
  if (!studentColumns.has('joining_date')) database.run('ALTER TABLE students ADD COLUMN joining_date TEXT');
  if (!studentColumns.has('phone_number')) database.run('ALTER TABLE students ADD COLUMN phone_number TEXT');
  if (!studentColumns.has('image_url')) database.run('ALTER TABLE students ADD COLUMN image_url TEXT');
  if (!studentColumns.has('created_at')) {
    database.run('ALTER TABLE students ADD COLUMN created_at TEXT');
    database.run(`UPDATE students SET created_at = datetime('now','localtime') WHERE created_at IS NULL`);
  }
}

function persist() {
  if (!db) return;
  const data = db.export();
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < data.length; i += chunkSize) {
    binary += String.fromCharCode(...data.subarray(i, i + chunkSize));
  }
  localStorage.setItem(DB_KEY, btoa(binary));
}

function rowsToObjects<T>(result: ReturnType<Database['exec']>): T[] {
  if (!result.length) return [];
  const { columns, values } = result[0];
  return values.map(row => {
    const obj: Record<string, unknown> = {};
    columns.forEach((col, i) => { obj[col] = row[i]; });
    return obj as T;
  });
}

// Auth
export async function loginAdmin(username: string, password: string): Promise<Admin | null> {
  const database = await getDatabase();
  const result = database.exec(
    `SELECT * FROM admin WHERE username = ? AND password = ?`,
    [username, password]
  );
  const rows = rowsToObjects<Admin>(result);
  return rows[0] ?? null;
}

export async function updateAdminPassword(adminId: number, newPassword: string, secretKey: string): Promise<Admin | null> {
  if (secretKey !== ADMIN_PASSWORD_SECRET_KEY) return null;

  const database = await getDatabase();
  database.run(`UPDATE admin SET password = ? WHERE id = ?`, [newPassword, adminId]);
  persist();

  const result = database.exec(`SELECT * FROM admin WHERE id = ?`, [adminId]);
  const rows = rowsToObjects<Admin>(result);
  return rows[0] ?? null;
}

// Students
export async function getStudents(): Promise<Student[]> {
  const database = await getDatabase();
  const result = database.exec(`SELECT * FROM students ORDER BY full_name ASC`);
  return rowsToObjects<Student>(result);
}

export async function getStudentById(id: number): Promise<Student | null> {
  const database = await getDatabase();
  const result = database.exec(`SELECT * FROM students WHERE id = ?`, [id]);
  const rows = rowsToObjects<Student>(result);
  return rows[0] ?? null;
}

export async function createStudent(data: Omit<Student, 'id' | 'created_at'>): Promise<void> {
  const database = await getDatabase();
  database.run(
    `INSERT INTO students (full_name, cnic, joining_date, phone_number, image_url) VALUES (?, ?, ?, ?, ?)`,
    [data.full_name, data.cnic, data.joining_date ?? null, data.phone_number ?? null, data.image_url ?? null]
  );
  persist();
}

export async function updateStudent(id: number, data: Omit<Student, 'id' | 'created_at'>): Promise<void> {
  const database = await getDatabase();
  database.run(
    `UPDATE students SET full_name = ?, cnic = ?, joining_date = ?, phone_number = ?, image_url = ? WHERE id = ?`,
    [data.full_name, data.cnic, data.joining_date ?? null, data.phone_number ?? null, data.image_url ?? null, id]
  );
  persist();
}

export async function deleteStudent(id: number): Promise<void> {
  const database = await getDatabase();
  database.run(`DELETE FROM leaves WHERE student_id = ?`, [id]);
  database.run(`DELETE FROM students WHERE id = ?`, [id]);
  persist();
}

// Leaves
export async function getLeaves(filters?: { studentId?: number; status?: string; fromDate?: string; toDate?: string }): Promise<Leave[]> {
  const database = await getDatabase();
  let query = `
    SELECT l.*, s.full_name as student_name, s.cnic as student_cnic
    FROM leaves l
    JOIN students s ON l.student_id = s.id
    WHERE 1=1
  `;
  const params: (string | number)[] = [];

  if (filters?.studentId) {
    query += ` AND l.student_id = ?`;
    params.push(filters.studentId);
  }
  if (filters?.status) {
    query += ` AND l.status = ?`;
    params.push(filters.status);
  }
  if (filters?.fromDate) {
    query += ` AND l.end_date >= ?`;
    params.push(filters.fromDate);
  }
  if (filters?.toDate) {
    query += ` AND l.start_date <= ?`;
    params.push(filters.toDate);
  }

  query += ` ORDER BY l.created_at DESC`;
  const result = database.exec(query, params);
  return rowsToObjects<Leave>(result);
}

export async function createLeave(data: Pick<Leave, 'student_id' | 'start_date' | 'end_date' | 'remarks' | 'status'>): Promise<void> {
  const database = await getDatabase();
  database.run(
    `INSERT INTO leaves (student_id, start_date, end_date, remarks, status) VALUES (?, ?, ?, ?, ?)`,
    [data.student_id, data.start_date, data.end_date, data.remarks ?? null, data.status]
  );
  persist();
}

export async function updateLeave(id: number, data: Pick<Leave, 'student_id' | 'start_date' | 'end_date' | 'remarks' | 'status'>): Promise<void> {
  const database = await getDatabase();
  database.run(
    `UPDATE leaves SET student_id = ?, start_date = ?, end_date = ?, remarks = ?, status = ? WHERE id = ?`,
    [data.student_id, data.start_date, data.end_date, data.remarks ?? null, data.status, id]
  );
  persist();
}

export async function deleteLeave(id: number): Promise<void> {
  const database = await getDatabase();
  database.run(`DELETE FROM leaves WHERE id = ?`, [id]);
  persist();
}

// Attendance for a specific date
export async function getAttendanceForDate(date: string): Promise<AttendanceRecord[]> {
  const database = await getDatabase();
  const result = database.exec(`
    SELECT
      s.id as student_id,
      s.full_name,
      s.cnic,
      CASE WHEN l.id IS NOT NULL THEN 'on_leave' ELSE 'present' END as status,
      l.id as leave_id,
      l.status as leave_status,
      l.remarks
    FROM students s
    LEFT JOIN leaves l ON l.student_id = s.id
      AND l.status = 'approved'
      AND ? BETWEEN l.start_date AND l.end_date
    ORDER BY s.full_name ASC
  `, [date]);
  return rowsToObjects<AttendanceRecord>(result);
}

// Dashboard stats
export async function getDashboardStats(date?: string): Promise<DashboardStats> {
  const database = await getDatabase();
  const targetDate = date ?? new Date().toISOString().split('T')[0];
  const { monthStart, monthEnd } = getMonthRange(targetDate);

  const studentsResult = database.exec(`SELECT COUNT(*) as cnt FROM students`);
  const totalStudents = (studentsResult[0]?.values[0][0] as number) ?? 0;

  const onLeaveResult = database.exec(`
    SELECT COUNT(DISTINCT student_id) as cnt FROM leaves
    WHERE status = 'approved' AND ? BETWEEN start_date AND end_date
  `, [targetDate]);
  const onLeaveToday = (onLeaveResult[0]?.values[0][0] as number) ?? 0;

  const leavesResult = database.exec(`
    SELECT COUNT(*) as cnt FROM leaves
    WHERE start_date <= ? AND end_date >= ?
  `, [monthEnd, monthStart]);
  const totalLeaves = (leavesResult[0]?.values[0][0] as number) ?? 0;

  const approvedResult = database.exec(`
    SELECT COUNT(*) as cnt FROM leaves
    WHERE status = 'approved' AND start_date <= ? AND end_date >= ?
  `, [monthEnd, monthStart]);
  const approvedLeaves = (approvedResult[0]?.values[0][0] as number) ?? 0;

  const pendingResult = database.exec(`
    SELECT COUNT(*) as cnt FROM leaves
    WHERE status = 'pending' AND start_date <= ? AND end_date >= ?
  `, [monthEnd, monthStart]);
  const pendingLeaves = (pendingResult[0]?.values[0][0] as number) ?? 0;

  return {
    totalStudents,
    presentToday: totalStudents - onLeaveToday,
    onLeaveToday,
    totalLeaves,
    approvedLeaves,
    pendingLeaves,
  };
}

// Daily leave chart data for the selected month
export async function getMonthlyLeaveData(date?: string): Promise<{ day: string; approved: number; pending: number; rejected: number }[]> {
  const database = await getDatabase();
  const { year, month, lastDay } = getMonthRange(date);
  const days: { day: string; approved: number; pending: number; rejected: number }[] = [];

  for (let day = 1; day <= lastDay; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const result = database.exec(`
      SELECT status, COUNT(*) as cnt FROM leaves
      WHERE ? BETWEEN start_date AND end_date
      GROUP BY status
    `, [dateStr]);
    const counts = rowsToObjects<{ status: Leave['status']; cnt: number }>(result).reduce<Record<Leave['status'], number>>((acc, row) => {
      acc[row.status] = row.cnt;
      return acc;
    }, { approved: 0, pending: 0, rejected: 0 });

    days.push({
      day: String(day),
      approved: counts.approved,
      pending: counts.pending,
      rejected: counts.rejected,
    });
  }

  return days;
}

export async function getLeaveStatusDistribution(date?: string): Promise<{ name: string; value: number; color: string }[]> {
  const database = await getDatabase();
  const { monthStart, monthEnd } = getMonthRange(date);
  const result = database.exec(`
    SELECT status, COUNT(*) as cnt FROM leaves
    WHERE start_date <= ? AND end_date >= ?
    GROUP BY status
  `, [monthEnd, monthStart]);
  const rows = rowsToObjects<{ status: string; cnt: number }>(result);

  const colorMap: Record<string, string> = {
    approved: '#16a34a',
    pending: '#d97706',
    rejected: '#dc2626',
  };

  return rows.map(r => ({
    name: r.status.charAt(0).toUpperCase() + r.status.slice(1),
    value: r.cnt,
    color: colorMap[r.status] ?? '#6b7280',
  }));
}

export { getDatabase };
