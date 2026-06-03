import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus, Search, Pencil, Trash2, X, CalendarRange, MessageSquare, Filter,
} from 'lucide-react';
import { getLeaves, createLeave, updateLeave, deleteLeave, getStudents } from '../db/database';
import type { Leave, Student } from '../types';

type LeaveStatus = 'pending' | 'approved' | 'rejected';

const statusOptions: { value: LeaveStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

function statusBadge(status: string) {
  const map: Record<string, string> = {
    approved: 'bg-green-100 text-green-700',
    pending: 'bg-amber-100 text-amber-700',
    rejected: 'bg-red-100 text-red-700',
  };
  return (
    <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium ${map[status] ?? 'bg-slate-100 text-slate-600'}`}>
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

function getDaysCount(start: string, end: string) {
  const diff = new Date(end).getTime() - new Date(start).getTime();
  return Math.max(1, Math.round(diff / (1000 * 60 * 60 * 24)) + 1);
}

function LeaveModal({
  open,
  onClose,
  editing,
  students,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editing: Leave | null;
  students: Student[];
  onSaved: () => void;
}) {
  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    student_id: '',
    start_date: today,
    end_date: today,
    remarks: '',
    status: 'pending' as LeaveStatus,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) {
      setForm({
        student_id: String(editing.student_id),
        start_date: editing.start_date,
        end_date: editing.end_date,
        remarks: editing.remarks ?? '',
        status: editing.status,
      });
    } else {
      setForm({ student_id: '', start_date: today, end_date: today, remarks: '', status: 'pending' });
    }
    setErrors({});
  }, [editing, open, today]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.student_id) e.student_id = 'Please select a student';
    if (!form.start_date) e.start_date = 'Start date is required';
    if (!form.end_date) e.end_date = 'End date is required';
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      e.end_date = 'End date must be on or after start date';
    }
    return e;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSaving(true);
    try {
      const data = {
        student_id: Number(form.student_id),
        start_date: form.start_date,
        end_date: form.end_date,
        remarks: form.remarks.trim() || null,
        status: form.status,
      };
      if (editing) {
        await updateLeave(editing.id, data);
      } else {
        await createLeave(data);
      }
      onSaved();
      onClose();
    } catch {
      setErrors({ general: 'Failed to save leave. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">{editing ? 'Edit Leave' : 'Add Leave'}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {errors.general && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{errors.general}</p>
          )}

          {/* Student */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Student <span className="text-red-500">*</span>
            </label>
            <select
              value={form.student_id}
              onChange={e => setForm(f => ({ ...f, student_id: e.target.value }))}
              className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white ${
                errors.student_id ? 'border-red-300' : 'border-slate-200'
              }`}
            >
              <option value="">Select a student</option>
              {students.map(s => (
                <option key={s.id} value={s.id}>{s.full_name} — {s.cnic}</option>
              ))}
            </select>
            {errors.student_id && <p className="text-xs text-red-500 mt-1">{errors.student_id}</p>}
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={form.start_date}
                onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))}
                className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                  errors.start_date ? 'border-red-300' : 'border-slate-200'
                }`}
              />
              {errors.start_date && <p className="text-xs text-red-500 mt-1">{errors.start_date}</p>}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                End Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={form.end_date}
                onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))}
                min={form.start_date}
                className={`w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                  errors.end_date ? 'border-red-300' : 'border-slate-200'
                }`}
              />
              {errors.end_date && <p className="text-xs text-red-500 mt-1">{errors.end_date}</p>}
            </div>
          </div>

          {form.start_date && form.end_date && form.end_date >= form.start_date && (
            <p className="text-xs text-sky-600 bg-sky-50 px-3 py-1.5 rounded-lg">
              Duration: {getDaysCount(form.start_date, form.end_date)} day(s)
            </p>
          )}

          {/* Status */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Status</label>
            <div className="flex gap-2">
              {statusOptions.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, status: opt.value }))}
                  className={`flex-1 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    form.status === opt.value
                      ? opt.value === 'approved'
                        ? 'bg-green-600 border-green-600 text-white'
                        : opt.value === 'rejected'
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-amber-500 border-amber-500 text-white'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Remarks</label>
            <textarea
              value={form.remarks}
              onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))}
              placeholder="Optional notes about this leave..."
              rows={3}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              {saving && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {editing ? 'Update Leave' : 'Add Leave'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteLeaveModal({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex items-center justify-center w-12 h-12 bg-red-100 rounded-full mx-auto mb-4">
          <Trash2 className="w-5 h-5 text-red-600" />
        </div>
        <h3 className="text-center font-semibold text-slate-800 mb-1">Delete Leave</h3>
        <p className="text-center text-sm text-slate-500 mb-5">This leave record will be permanently removed.</p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
          <button onClick={onConfirm} className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium">Delete</button>
        </div>
      </div>
    </div>
  );
}

export default function Leaves() {
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Leave | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterStudent, setFilterStudent] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [l, s] = await Promise.all([
        getLeaves({
          studentId: filterStudent ? Number(filterStudent) : undefined,
          status: filterStatus || undefined,
          fromDate: filterFrom || undefined,
          toDate: filterTo || undefined,
        }),
        getStudents(),
      ]);
      setLeaves(l);
      setStudents(s);
    } finally {
      setLoading(false);
    }
  }, [filterStudent, filterStatus, filterFrom, filterTo]);

  useEffect(() => { load(); }, [load]);

  const filtered = leaves.filter(l =>
    !search || l.student_name?.toLowerCase().includes(search.toLowerCase()) || l.student_cnic?.includes(search)
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteLeave(deleteTarget);
    setDeleteTarget(null);
    load();
  };

  const clearFilters = () => {
    setFilterStatus('');
    setFilterFrom('');
    setFilterTo('');
    setFilterStudent('');
    setSearch('');
  };

  const hasFilters = filterStatus || filterFrom || filterTo || filterStudent || search;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Leave Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">{filtered.length} leave records</p>
        </div>
        <button
          onClick={() => { setEditing(null); setModalOpen(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Leave
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs font-medium text-slate-500">Filters</span>
          {hasFilters && (
            <button onClick={clearFilters} className="ml-auto text-xs text-sky-600 hover:underline">
              Clear all
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          <div className="relative sm:col-span-2 xl:col-span-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search student..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <select
            value={filterStudent}
            onChange={e => setFilterStudent(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white text-slate-600"
          >
            <option value="">All Students</option>
            {students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white text-slate-600"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <input
            type="date"
            value={filterFrom}
            onChange={e => setFilterFrom(e.target.value)}
            placeholder="From date"
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <input
            type="date"
            value={filterTo}
            onChange={e => setFilterTo(e.target.value)}
            min={filterFrom}
            placeholder="To date"
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-6 h-6 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-400">
            <CalendarRange className="w-10 h-10 mb-2 opacity-30" />
            <p className="text-sm">{hasFilters ? 'No leaves match your filters' : 'No leaves recorded yet'}</p>
            {!hasFilters && (
              <button
                onClick={() => { setEditing(null); setModalOpen(true); }}
                className="mt-3 text-sky-600 text-sm font-medium hover:underline"
              >
                Add the first leave
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500 border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-5 py-3 font-medium">Student</th>
                  <th className="text-left px-5 py-3 font-medium">Period</th>
                  <th className="text-left px-5 py-3 font-medium">Days</th>
                  <th className="text-left px-5 py-3 font-medium">Remarks</th>
                  <th className="text-left px-5 py-3 font-medium">Status</th>
                  <th className="text-left px-5 py-3 font-medium">Added</th>
                  <th className="text-right px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map(leave => (
                  <tr key={leave.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-700">{leave.student_name}</p>
                      <p className="text-xs text-slate-400 font-mono">{leave.student_cnic}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                      {leave.start_date} — {leave.end_date}
                    </td>
                    <td className="px-5 py-3 text-slate-500">
                      {getDaysCount(leave.start_date, leave.end_date)}d
                    </td>
                    <td className="px-5 py-3 text-slate-500 max-w-xs">
                      {leave.remarks ? (
                        <div className="flex items-start gap-1.5">
                          <MessageSquare className="w-3 h-3 mt-0.5 text-slate-300 flex-shrink-0" />
                          <span className="truncate">{leave.remarks}</span>
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3">{statusBadge(leave.status)}</td>
                    <td className="px-5 py-3 text-slate-400 text-xs whitespace-nowrap">
                      {new Date(leave.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => { setEditing(leave); setModalOpen(true); }}
                          className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(leave.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <LeaveModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        students={students}
        onSaved={load}
      />

      {deleteTarget !== null && (
        <DeleteLeaveModal
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
