'use client';

/**
 * src/app/admin/dashboard/page.tsx
 * ─────────────────────────────────────────────────────────────
 * Admin Dashboard – connected to real backend API.
 *
 * Features:
 *  • Auth guard: redirects to /admin/login if not authenticated
 *  • Live dashboard stats from /api/admin/dashboard
 *  • CSV upload via /api/courses/upload (authenticated)
 *  • Template download (unchanged from original)
 * ─────────────────────────────────────────────────────────────
 */

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  Upload, FileText, Building2, CheckCircle, Download,
  LogOut, BookOpen, Users, BarChart2, RefreshCw
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { adminApi, coursesApi, type DashboardData } from '@/lib/api';

// ── UploadCard component (unchanged UI, real upload logic) ────

function UploadCard({
  title,
  description,
  onUpload,
  onDownloadTemplate,
}: {
  title: string;
  description: string;
  onUpload: (file: File) => Promise<void>;
  onDownloadTemplate?: () => void;
}) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      if (file.name.endsWith('.csv')) {
        setSelectedFile(file);
      } else {
        toast({ variant: 'destructive', title: 'Invalid File Type', description: 'Please select a .csv file.' });
        setSelectedFile(null);
        event.target.value = '';
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    try {
      await onUpload(selectedFile);
      setSelectedFile(null);
      const fileInput = document.getElementById(`file-upload-${title}`) as HTMLInputElement;
      if (fileInput) fileInput.value = '';
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-start gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 font-headline text-2xl">
              {title === 'Universities' ? <Building2 className="text-accent"/> : <FileText className="text-accent"/>}
              {title} Data
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          {onDownloadTemplate && (
            <Button variant="outline" size="sm" onClick={onDownloadTemplate}>
              <Download className="mr-2 h-4 w-4" />
              Template
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Input
          id={`file-upload-${title}`}
          type="file"
          accept=".csv"
          onChange={handleFileChange}
          disabled={isUploading}
          className="file:text-primary file:font-semibold"
        />
        {selectedFile && <p className="text-sm text-muted-foreground">Selected: {selectedFile.name}</p>}
        <Button onClick={handleUpload} disabled={!selectedFile || isUploading} className="w-full">
          {isUploading ? 'Uploading…' : <><Upload className="mr-2 h-4 w-4" /> Upload CSV</>}
        </Button>
      </CardContent>
    </Card>
  );
}

// ── Stat Card ─────────────────────────────────────────────────

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string | number; color: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-6">
        <div className={`p-3 rounded-full ${color}`}>{icon}</div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-3xl font-bold text-primary">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main Dashboard ────────────────────────────────────────────

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading, admin, logout } = useAuth();

  const [stats, setStats] = useState<DashboardData | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // ── Auth guard ─────────────────────────────────────────────
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/admin/login');
    }
  }, [isAuthenticated, authLoading, router]);

  // ── Fetch dashboard stats ──────────────────────────────────
  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const { data } = await adminApi.getDashboard();
      setStats(data);
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Could not load stats',
        description: err instanceof Error ? err.message : 'Backend may be offline.',
      });
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchStats();
    }
  }, [isAuthenticated]);

  // ── Upload handlers ────────────────────────────────────────
  const handleCourseUpload = async (file: File) => {
    try {
      const result = await coursesApi.uploadCSV(file);
      toast({
        title: <div className="flex items-center gap-2"><CheckCircle className="text-green-500" /> Upload Complete</div>,
        description: `${result.stats.inserted} inserted, ${result.stats.updated} updated from "${file.name}".`,
      });
      // Refresh stats after upload
      await fetchStats();
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: err instanceof Error ? err.message : 'Something went wrong.',
      });
    }
  };

  const handleUniversityUpload = async (file: File) => {
    // University upload would follow the same pattern; backend route not yet implemented
    toast({
      title: <div className="flex items-center gap-2"><CheckCircle className="text-green-500" /> Received</div>,
      description: `University CSV "${file.name}" received. Add a dedicated backend route to process it.`,
    });
  };

  // ── Template downloads (unchanged) ────────────────────────
  const handleUniversityTemplateDownload = () => {
    const headers = ["University Name","Unique Code","Image URL","Location (City, Country)","Full Address","Established Year","Type","Partner University (Yes/No)","Description","Long Description","Official Website","Email","Contact Number","Application Fee Waived (Yes/No)","US News & World Report","QS Ranking","THE (Times Higher Education)","ARWU (Shanghai Ranking)","Our Ranking","Fields of Study (comma-separated)","Program Offerings (IDs) (comma-separated IDs)","Tuition Fees Min","Tuition Fees Max","Tuition Fees Currency","Tuition Fees Notes","Admission Requirements (use \"\" for multiline)","Campus Life (use \"\" for multiline)"];
    const csvHeader = headers.map(h => `"${h.replace(/"/g, '""')}"`).join(',');
    const blob = new Blob([csvHeader], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', 'university_template.csv');
    link.click();
  };

  const handleCourseTemplateDownload = () => {
    const headers = ["Unique ID","Course Name","Course Code","University Code","University Name","Department/School","Discipline/Major","Specialization","Course Level","Overview/Description","Summary","Prerequisites (comma-separated)","Learning Outcomes (comma-separated)","Teaching Methodology","Assessment Methods (comma-separated)","Credits","Duration (Months)","Language of Instruction","Syllabus URL","Keywords (comma-separated)","Professor Name","Professor Email","Office Location","Open for Intake (Year/Semester)","Admission Open Years","Attendance Type","1st Year Tuition Fee","Total Tuition Fee","Tuition Fee Currency","Application Fee Amount","Application Fee Currency","Application Fee Waived (Yes/No)","Required Application Materials","12th Grade Requirement","Undergraduate Degree Requirement","Minimum IELTS Score","Minimum TOEFL Score","Minimum PTE Score","Minimum Duolingo Score","Minimum Cambridge English Score","Other English Tests Accepted","GRE Required (Yes/No)","GRE Score","GMAT Required (Yes/No)","GMAT Score","SAT Required (Yes/No)","SAT Score","ACT Required (Yes/No)","ACT Score","Waiver Options","Partner Course (Yes/No)","FT Ranking 2024","Acceptance Rate","Domestic Application Deadline","International Application Deadline","Course URL"];
    const csvHeader = headers.map(h => `"${h.replace(/"/g, '""')}"`).join(',');
    const blob = new Blob([csvHeader], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.setAttribute('href', URL.createObjectURL(blob));
    link.setAttribute('download', 'course_template.csv');
    link.click();
  };

  // ── Render loading / guard states ─────────────────────────
  if (authLoading) {
    return <div className="flex min-h-screen items-center justify-center"><p className="text-muted-foreground">Checking authentication…</p></div>;
  }

  if (!isAuthenticated) return null;

  return (
    <div className="container mx-auto py-12 px-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <h1 className="font-headline text-4xl font-bold text-primary">Admin Dashboard</h1>
          <p className="text-muted-foreground">Welcome back, {admin?.name || 'Admin'}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchStats} disabled={statsLoading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${statsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="destructive" size="sm" onClick={() => { logout(); router.push('/admin/login'); }}>
            <LogOut className="mr-2 h-4 w-4" /> Logout
          </Button>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">
          <StatCard icon={<BookOpen className="h-6 w-6 text-blue-600" />} label="Total Courses" value={stats.totalCourses} color="bg-blue-100" />
          <StatCard icon={<Users className="h-6 w-6 text-purple-600" />} label="Total Admins" value={stats.totalAdmins} color="bg-purple-100" />
          <StatCard icon={<BarChart2 className="h-6 w-6 text-green-600" />} label="Course Levels" value={stats.coursesByLevel.length} color="bg-green-100" />
        </div>
      )}

      {/* Upload Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <UploadCard
          title="Universities"
          description="Upload a CSV file with university information."
          onUpload={handleUniversityUpload}
          onDownloadTemplate={handleUniversityTemplateDownload}
        />
        <UploadCard
          title="Courses"
          description="Upload a CSV file with course information. Parsed and stored in MongoDB."
          onUpload={handleCourseUpload}
          onDownloadTemplate={handleCourseTemplateDownload}
        />
      </div>
    </div>
  );
}
