import { useState, useEffect, useCallback } from 'react';
import { CalendarCheck2, UserCheck, UserX, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { getAttendanceForDate, getStudents } from '../db/database';
import type { AttendanceRecord, Student } from '../types';

function getInitials(name: string) {
  return name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });
}

function shiftDate(dateStr: string, days: number) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export default function Attendance() {
  const today = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(today);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'present' | 'on_leave'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r, s] = await Promise.all([getAttendanceForDate(selectedDate), getStudents()]);
      setRecords(r);
      setStudents(s);
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => { load(); }, [load]);

  const filtered = records.filter(r => filter === 'all' || r.status === filter);
  const presentCount = records.filter(r => r.status === 'present').length;
  const onLeaveCount = records.filter(r => r.status === 'on_leave').length;
  const attendanceRate = records.length > 0 ? Math.round((presentCount / records.length) * 100) : 100;

  const exportCsv = () => {
    const rows = [
      ['Student Name', 'CNIC', 'Status', 'Remarks'],
      ...records.map(r => [
        r.full_name,
        r.cnic,
        r.status === 'present' ? 'Present' : 'On Leave',
        r.remarks ?? '',
      ]),
    ];
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Attendance</h1>
          <p className="text-sm text-slate-500 mt-0.5">Daily attendance view — students without an approved leave are present</p>
        </div>
        {records.length > 0 && (
          <button
            onClick={exportCsv}
            className="flex items-center gap-2 px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-lg text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        )}
      </div>

      {/* Date Navigator */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm px-5 py-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setSelectedDate(d => shiftDate(d, -1))}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
            className="flex-1 sm:flex-none border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            onClick={() => setSelectedDate(d => shiftDate(d, 1))}
            disabled={selectedDate >= today}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="hidden sm:block text-sm font-medium text-slate-600">{formatDate(selectedDate)}</span>
          {selectedDate !== today && (
            <button
              onClick={() => setSelectedDate(today)}
              className="text-xs text-sky-600 hover:underline font-medium"
            >
              Today
            </button>
          )}
        </div>
        <p className="sm:hidden text-xs text-slate-500 mt-2">{formatDate(selectedDate)}</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-6 h-6 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : students.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 bg-white rounded-xl border border-slate-100 text-slate-400">
          <CalendarCheck2 className="w-10 h-10 mb-2 opacity-30" />
          <p className="text-sm">No students registered yet</p>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4 text-center">
              <p className="text-2xl font-bold text-slate-800">{records.length}</p>
              <p className="text-xs text-slate-500 mt-0.5">Total</p>
            </div>
            <div className="bg-white rounded-xl border border-green-100 shadow-sm p-4 text-center">
              <p className="text-2xl font-bold text-green-600">{presentCount}</p>
              <p className="text-xs text-slate-500 mt-0.5">Present</p>
            </div>
            <div className="bg-white rounded-xl border border-red-100 shadow-sm p-4 text-center">
              <p className="text-2xl font-bold text-red-500">{onLeaveCount}</p>
              <p className="text-xs text-slate-500 mt-0.5">On Leave</p>
            </div>
          </div>

          {/* Attendance Rate */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-slate-700">Attendance Rate</span>
              <span className="text-sm font-bold text-slate-800">{attendanceRate}%</span>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${attendanceRate}%`,
                  backgroundColor: attendanceRate >= 80 ? '#16a34a' : attendanceRate >= 60 ? '#d97706' : '#dc2626',
                }}
              />
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex gap-1 bg-white rounded-xl border border-slate-100 shadow-sm p-1 w-fit">
            {[
              { key: 'all', label: `All (${records.length})` },
              { key: 'present', label: `Present (${presentCount})` },
              { key: 'on_leave', label: `On Leave (${onLeaveCount})` },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key as typeof filter)}
                className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  filter === tab.key
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-500 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Student List */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
            {filtered.length === 0 ? (
              <div className="flex items-center justify-center h-32 text-slate-400 text-sm">
                No students in this category
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {filtered.map(record => (
                  <div
                    key={record.student_id}
                    className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                        record.status === 'present' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
                      }`}>
                        {getInitials(record.full_name)}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-700">{record.full_name}</p>
                        <p className="text-xs text-slate-400 font-mono">{record.cnic}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {record.status === 'on_leave' && record.remarks && (
                        <span className="hidden sm:block text-xs text-slate-400 max-w-xs truncate">{record.remarks}</span>
                      )}
                      <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
                        record.status === 'present'
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-600'
                      }`}>
                        {record.status === 'present' ? (
                          <><UserCheck className="w-3.5 h-3.5" /> Present</>
                        ) : (
                          <><UserX className="w-3.5 h-3.5" /> On Leave</>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
