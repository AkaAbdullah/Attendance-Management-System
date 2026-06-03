import React, { useState, useEffect, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell,
} from 'recharts';
import {
  Users, UserCheck, UserX, CalendarOff, CheckCircle2, Clock, TrendingUp,
} from 'lucide-react';
import {
  getDashboardStats,
  getMonthlyLeaveData,
  getLeaveStatusDistribution,
  getLeaves,
} from '../db/database';
import type { DashboardStats, Leave } from '../types';

interface StatCardProps {
  label: string;
  value: number;
  icon: React.ElementType;
  color: string;
  bg: string;
}

function StatCard({ label, value, icon: Icon, color, bg }: StatCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-100 p-5 flex items-center gap-4 shadow-sm">
      <div className={`flex items-center justify-center w-12 h-12 rounded-xl ${bg}`}>
        <Icon className={`w-6 h-6 ${color}`} />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-800">{value}</p>
        <p className="text-xs text-slate-500 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const today = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(today);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [monthlyData, setMonthlyData] = useState<{ day: string; approved: number; pending: number; rejected: number }[]>([]);
  const [pieData, setPieData] = useState<{ name: string; value: number; color: string }[]>([]);
  const [recentLeaves, setRecentLeaves] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const selectedMonthLabel = new Date(`${selectedDate}T00:00:00`).toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  });
  const monthStart = `${selectedDate.slice(0, 8)}01`;
  const selectedDateObject = new Date(`${selectedDate}T00:00:00`);
  const lastDay = new Date(selectedDateObject.getFullYear(), selectedDateObject.getMonth() + 1, 0).getDate();
  const monthEnd = `${selectedDate.slice(0, 8)}${String(lastDay).padStart(2, '0')}`;
  const hasMonthlyData = monthlyData.some(day => day.approved > 0 || day.pending > 0 || day.rejected > 0);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [s, monthly, pie, leaves] = await Promise.all([
        getDashboardStats(selectedDate),
        getMonthlyLeaveData(selectedDate),
        getLeaveStatusDistribution(selectedDate),
        getLeaves({ fromDate: monthStart, toDate: monthEnd }),
      ]);
      setStats(s);
      setMonthlyData(monthly);
      setPieData(pie);
      setRecentLeaves(leaves.slice(0, 5));
    } finally {
      setLoading(false);
    }
  }, [monthEnd, monthStart, selectedDate]);

  useEffect(() => { loadData(); }, [loadData]);

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      approved: 'bg-green-100 text-green-700',
      pending: 'bg-amber-100 text-amber-700',
      rejected: 'bg-red-100 text-red-700',
    };
    return (
      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${map[status] ?? 'bg-slate-100 text-slate-600'}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">Overview of attendance and leaves for {selectedMonthLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-500">Date</label>
          <input
            type="date"
            value={selectedDate}
            onChange={e => setSelectedDate(e.target.value)}
            className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-6 h-6 border-2 border-sky-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <>
          {/* Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatCard label="Total Students" value={stats?.totalStudents ?? 0} icon={Users} color="text-sky-600" bg="bg-sky-50" />
            <StatCard label="Present Today" value={stats?.presentToday ?? 0} icon={UserCheck} color="text-green-600" bg="bg-green-50" />
            <StatCard label="On Leave Today" value={stats?.onLeaveToday ?? 0} icon={UserX} color="text-red-500" bg="bg-red-50" />
            <StatCard label="Leaves This Month" value={stats?.totalLeaves ?? 0} icon={CalendarOff} color="text-slate-600" bg="bg-slate-100" />
            <StatCard label="Approved This Month" value={stats?.approvedLeaves ?? 0} icon={CheckCircle2} color="text-teal-600" bg="bg-teal-50" />
            <StatCard label="Pending This Month" value={stats?.pendingLeaves ?? 0} icon={Clock} color="text-amber-600" bg="bg-amber-50" />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Monthly Bar Chart */}
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="w-4 h-4 text-sky-600" />
                <h2 className="text-sm font-semibold text-slate-700">Leave Days in {selectedMonthLabel}</h2>
              </div>
              {!hasMonthlyData ? (
                <div className="flex items-center justify-center h-48 text-slate-400 text-sm">No leaves this month</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={monthlyData} barSize={18}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                      cursor={{ fill: '#f8fafc' }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11, paddingTop: 8 }} />
                    <Bar dataKey="approved" name="Approved" fill="#16a34a" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="pending" name="Pending" fill="#d97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="rejected" name="Rejected" fill="#dc2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Pie Chart */}
            <div className="bg-white rounded-xl border border-slate-100 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <CalendarOff className="w-4 h-4 text-sky-600" />
                <h2 className="text-sm font-semibold text-slate-700">Status in {selectedMonthLabel}</h2>
              </div>
              {pieData.length === 0 ? (
                <div className="flex items-center justify-center h-48 text-slate-400 text-sm">No leaves recorded</div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {pieData.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="mt-2 space-y-1.5">
                    {pieData.map((entry, i) => (
                      <div key={i} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                          <span className="text-xs text-slate-600">{entry.name}</span>
                        </div>
                        <span className="text-xs font-semibold text-slate-700">{entry.value}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Recent Leaves */}
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-700">Recent Leaves in {selectedMonthLabel}</h2>
            </div>
            {recentLeaves.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-400">No leaves recorded yet</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-slate-500 border-b border-slate-100">
                      <th className="text-left px-5 py-3 font-medium">Student</th>
                      <th className="text-left px-5 py-3 font-medium">Period</th>
                      <th className="text-left px-5 py-3 font-medium">Remarks</th>
                      <th className="text-left px-5 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {recentLeaves.map(leave => (
                      <tr key={leave.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-3 font-medium text-slate-700">{leave.student_name}</td>
                        <td className="px-5 py-3 text-slate-500">
                          {leave.start_date} — {leave.end_date}
                        </td>
                        <td className="px-5 py-3 text-slate-500 max-w-xs truncate">{leave.remarks ?? '—'}</td>
                        <td className="px-5 py-3">{statusBadge(leave.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
