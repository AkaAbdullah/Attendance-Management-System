export interface Admin {
  id: number;
  username: string;
  password: string;
}

export interface Student {
  id: number;
  full_name: string;
  cnic: string;
  joining_date: string | null;
  phone_number: string | null;
  image_url: string | null;
  created_at: string;
}

export interface Leave {
  id: number;
  student_id: number;
  start_date: string;
  end_date: string;
  remarks: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  student_name?: string;
  student_cnic?: string;
}

export interface AttendanceRecord {
  student_id: number;
  full_name: string;
  cnic: string;
  status: 'present' | 'on_leave';
  leave_id?: number;
  leave_status?: string;
  remarks?: string;
}

export interface DashboardStats {
  totalStudents: number;
  presentToday: number;
  onLeaveToday: number;
  totalLeaves: number;
  approvedLeaves: number;
  pendingLeaves: number;
}
