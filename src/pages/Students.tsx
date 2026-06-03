import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus, Search, Pencil, Trash2, X, User, Phone, Calendar, CreditCard, Image, Users,
} from 'lucide-react';
import { getStudents, createStudent, updateStudent, deleteStudent } from '../db/database';
import type { Student } from '../types';

const emptyForm = {
  full_name: '',
  cnic: '',
  joining_date: '',
  phone_number: '',
  image_url: '',
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const PHOTO_SIZE = 320;

function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = document.createElement('img');

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      const size = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - size) / 2;
      const sy = (img.naturalHeight - size) / 2;

      canvas.width = PHOTO_SIZE;
      canvas.height = PHOTO_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not prepare image'));
        return;
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
      ctx.drawImage(img, sx, sy, size, size, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read image'));
    };

    img.src = objectUrl;
  });
}

function Modal({
  open,
  onClose,
  editing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  editing: Student | null;
  onSaved: () => void;
}) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (editing) {
      setForm({
        full_name: editing.full_name,
        cnic: editing.cnic,
        joining_date: editing.joining_date ?? '',
        phone_number: editing.phone_number ?? '',
        image_url: editing.image_url ?? '',
      });
    } else {
      setForm(emptyForm);
    }
    setErrors({});
  }, [editing, open]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.full_name.trim()) e.full_name = 'Full name is required';
    if (!form.cnic.trim()) e.cnic = 'CNIC is required';
    return e;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSaving(true);
    try {
      const data = {
        full_name: form.full_name.trim(),
        cnic: form.cnic.trim(),
        joining_date: form.joining_date || null,
        phone_number: form.phone_number.trim() || null,
        image_url: form.image_url.trim() || null,
      };
      if (editing) {
        await updateStudent(editing.id, data);
      } else {
        await createStudent(data);
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('UNIQUE')) {
        setErrors({ cnic: 'A student with this CNIC already exists' });
      } else if (err instanceof DOMException && err.name === 'QuotaExceededError') {
        setErrors({ general: 'Browser storage is full. Remove a photo or choose a smaller image.' });
      } else {
        setErrors({ general: 'Failed to save student. Please try again.' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrors(current => ({ ...current, image_url: 'Please choose an image file' }));
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setErrors(current => ({ ...current, image_url: 'Image must be 5 MB or smaller' }));
      e.target.value = '';
      return;
    }

    try {
      const imageUrl = await resizeImage(file);
      setForm(current => ({ ...current, image_url: imageUrl }));
      setErrors(current => {
        const rest = { ...current };
        delete rest.image_url;
        return rest;
      });
    } catch {
      setErrors(current => ({ ...current, image_url: 'Failed to read image file' }));
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">{editing ? 'Edit Student' : 'Add New Student'}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {errors.general && (
            <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{errors.general}</p>
          )}

          {/* Full Name */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Full Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={form.full_name}
                onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))}
                placeholder="e.g. Sara Ahmed"
                className={`w-full pl-10 pr-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                  errors.full_name ? 'border-red-300' : 'border-slate-200'
                }`}
              />
            </div>
            {errors.full_name && <p className="text-xs text-red-500 mt-1">{errors.full_name}</p>}
          </div>

          {/* CNIC */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              CNIC <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={form.cnic}
                onChange={e => setForm(f => ({ ...f, cnic: e.target.value }))}
                placeholder="e.g. 42201-1234567-1"
                className={`w-full pl-10 pr-4 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
                  errors.cnic ? 'border-red-300' : 'border-slate-200'
                }`}
              />
            </div>
            {errors.cnic && <p className="text-xs text-red-500 mt-1">{errors.cnic}</p>}
          </div>

          {/* Joining Date */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Joining Date</label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="date"
                value={form.joining_date}
                onChange={e => setForm(f => ({ ...f, joining_date: e.target.value }))}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* Phone */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Phone Number</label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="tel"
                value={form.phone_number}
                onChange={e => setForm(f => ({ ...f, phone_number: e.target.value }))}
                placeholder="e.g. 0300-1234567"
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* Student Photo */}
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Student Photo</label>
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                {form.image_url ? (
                  <img src={form.image_url} alt="Student preview" className="w-full h-full object-cover" />
                ) : (
                  <Image className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-sky-50 file:text-sky-700 file:text-sm file:font-medium hover:file:bg-sky-100"
                />
                {form.image_url && (
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, image_url: '' }))}
                    className="mt-2 text-xs font-medium text-slate-500 hover:text-red-600"
                  >
                    Remove photo
                  </button>
                )}
              </div>
            </div>
            {errors.image_url && <p className="text-xs text-red-500 mt-1">{errors.image_url}</p>}
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              {saving && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              {editing ? 'Update' : 'Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteConfirmModal({
  student,
  onConfirm,
  onCancel,
}: {
  student: Student;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex items-center justify-center w-12 h-12 bg-red-100 rounded-full mx-auto mb-4">
          <Trash2 className="w-5 h-5 text-red-600" />
        </div>
        <h3 className="text-center font-semibold text-slate-800 mb-1">Delete Student</h3>
        <p className="text-center text-sm text-slate-500 mb-5">
          Are you sure you want to delete <strong>{student.full_name}</strong>? All their leave records will also be removed.
        </p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 px-4 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50">
            Cancel
          </button>
          <button onClick={onConfirm} className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors">
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Students() {
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getStudents();
      setStudents(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = students.filter(s =>
    s.full_name.toLowerCase().includes(search.toLowerCase()) ||
    s.cnic.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await deleteStudent(deleteTarget.id);
    setDeleteTarget(null);
    load();
  };

  const getInitials = (name: string) =>
    name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Students</h1>
          <p className="text-sm text-slate-500 mt-0.5">{students.length} registered students</p>
        </div>
        <button
          onClick={() => { setEditing(null); setModalOpen(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-sm font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Student
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search by name or CNIC..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="w-6 h-6 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-400">
            <Users className="w-10 h-10 mb-2 opacity-30" />
            <p className="text-sm">{search ? 'No students match your search' : 'No students added yet'}</p>
            {!search && (
              <button
                onClick={() => { setEditing(null); setModalOpen(true); }}
                className="mt-3 text-sky-600 text-sm font-medium hover:underline"
              >
                Add the first student
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500 border-b border-slate-100 bg-slate-50">
                  <th className="text-left px-5 py-3 font-medium">Student</th>
                  <th className="text-left px-5 py-3 font-medium">CNIC</th>
                  <th className="text-left px-5 py-3 font-medium">Phone</th>
                  <th className="text-left px-5 py-3 font-medium">Joining Date</th>
                  <th className="text-left px-5 py-3 font-medium">Enrolled</th>
                  <th className="text-right px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map(student => (
                  <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {student.image_url ? (
                          <img
                            src={student.image_url}
                            alt={student.full_name}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200"
                            onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-sky-100 flex items-center justify-center text-sky-700 text-xs font-bold">
                            {getInitials(student.full_name)}
                          </div>
                        )}
                        <span className="font-medium text-slate-700">{student.full_name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-500 font-mono text-xs">{student.cnic}</td>
                    <td className="px-5 py-3 text-slate-500">{student.phone_number ?? '—'}</td>
                    <td className="px-5 py-3 text-slate-500">{student.joining_date ?? '—'}</td>
                    <td className="px-5 py-3 text-slate-500 text-xs">
                      {new Date(student.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => { setEditing(student); setModalOpen(true); }}
                          className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(student)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        onSaved={load}
      />

      {deleteTarget && (
        <DeleteConfirmModal
          student={deleteTarget}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
