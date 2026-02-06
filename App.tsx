import React, { useState, useEffect } from 'react';
import { User, UserRole, AccountStatus } from './types';
import { storage } from './services/storageService';
import Layout from './components/Layout';
import UserDashboard from './pages/UserDashboard';
import AdminDashboard from './pages/AdminDashboard';
import Profile from './pages/Profile';
import AttendanceForm from './pages/AttendanceForm';
import AdminUserManagement from './pages/AdminUserManagement';
import AdminPermitManagement from './pages/AdminPermitManagement';
import AdminSupervisorManagement from './pages/AdminSupervisorManagement';
import IzinForm from './pages/IzinForm';
import ReportPreviewPage from './pages/ReportPreviewPage';
import { Eye, EyeOff, Loader2, ArrowLeft, Mail, Lock } from 'lucide-react';
import Swal from 'sweetalert2';
import { APP_NAME, COMPANY_NAME, LOGO_SEMEN_PADANG } from './constants';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [activePage, setActivePage] = useState('dashboard');
  const [isLoading, setIsLoading] = useState(true);
  const [isLoginView, setIsLoginView] = useState(true);
  const [showPass, setShowPass] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [regData, setRegData] = useState({
    name: '', email: '', pass: '', phone: '', univ: '', major: '', div: '', start: '', end: ''
  });

  useEffect(() => {
    const session = storage.getSession();
    if (session) {
      setUser(session);
      setActivePage(session.role === UserRole.ADMIN ? 'admin-dashboard' : 'dashboard');
    }
    setIsLoading(false);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const { user: foundUser, token } = await storage.login(email.trim(), password);
      if (foundUser.accountStatus === AccountStatus.INACTIVE) throw new Error('Akun dinonaktifkan.');
      if (foundUser.accountStatus === AccountStatus.PENDING) throw new Error('Menunggu aktivasi Admin.');
      storage.setSession(foundUser, token);
      setUser(foundUser);
      setActivePage(foundUser.role === UserRole.ADMIN ? 'admin-dashboard' : 'dashboard');
    } catch (err: any) { Swal.fire('Gagal', err.message, 'error'); }
    finally { setIsLoading(false); }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regData.name || !regData.email || !regData.pass || !regData.univ || !regData.start || !regData.end) {
        return Swal.fire('Peringatan', 'Lengkapi seluruh data wajib (*).', 'warning');
    }
    setIsLoading(true);
    try {
        await storage.registerUser({
            id: `USR-${Date.now()}`,
            name: regData.name, email: regData.email, password: regData.pass,
            role: UserRole.USER, accountStatus: AccountStatus.PENDING, isActive: false,
            university: regData.univ, major: regData.major, division: regData.div,
            phone: regData.phone, startDate: regData.start, endDate: regData.end,
            supervisorId: '', supervisorName: '', createdAt: new Date().toISOString()
        });
        Swal.fire('Berhasil!', 'Pendaftaran terkirim. Tunggu aktivasi admin.', 'success');
        setIsLoginView(true);
    } catch (err: any) { Swal.fire('Gagal', err.message, 'error'); }
    finally { setIsLoading(false); }
  };

  if (isLoading) return <div className="h-screen flex items-center justify-center bg-slate-50"><Loader2 className="animate-spin text-rose-600" size={48} /></div>;

  if (!user) {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#F1F5F9] p-4">
          <div className={`w-full transition-all duration-500 bg-white rounded-[3rem] shadow-2xl overflow-hidden border border-slate-100 ${isLoginView ? 'max-w-md' : 'max-w-3xl'}`}>
            <div className="bg-black pt-12 pb-10 px-8 text-center border-b-8 border-rose-600">
               <div className="flex items-center justify-center bg-white rounded-full w-24 h-24 mx-auto overflow-hidden shadow-xl">
                  <img src={LOGO_SEMEN_PADANG} className="w-full h-full object-contain p-4" />
               </div>
               <h1 className="text-xl font-black text-white mt-6 uppercase tracking-tighter">{APP_NAME}</h1>
               <p className="text-[10px] text-rose-500 font-black uppercase tracking-[0.2em] mt-1">{COMPANY_NAME}</p>
            </div>
            
            <div className="p-8 md:p-12">
              {isLoginView ? (
                <form onSubmit={handleLogin} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-2"><Mail size={12}/> Alamat Email</label>
                    <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="w-full p-4 bg-slate-50 border-2 border-slate-50 rounded-2xl outline-none focus:border-rose-600 focus:bg-white transition-all font-bold text-sm" placeholder="user@email.com" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-2"><Lock size={12}/> Kata Sandi</label>
                    <div className="relative">
                        <input type={showPass ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} required className="w-full p-4 bg-slate-50 border-2 border-slate-50 rounded-2xl outline-none focus:border-rose-600 focus:bg-white transition-all font-bold text-sm" placeholder="••••••••" />
                        <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">
                            {showPass ? <EyeOff size={20}/> : <Eye size={20}/>}
                        </button>
                    </div>
                  </div>
                  <button type="submit" className="w-full py-5 bg-black text-white rounded-2xl font-black uppercase tracking-[0.2em] text-xs hover:bg-rose-600 transition-all shadow-xl">Masuk ke Sistem</button>
                  <p className="text-center text-[10px] font-bold text-slate-400 uppercase">
                    Belum punya akun? <button type="button" onClick={() => setIsLoginView(false)} className="text-rose-600 hover:underline">Daftar Magang Baru</button>
                  </p>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-8">
                  <div className="flex items-center gap-4 mb-4">
                     <button type="button" onClick={() => setIsLoginView(true)} className="p-3 bg-slate-100 text-slate-500 rounded-xl hover:bg-black hover:text-white transition-colors"><ArrowLeft size={18}/></button>
                     <h2 className="text-lg font-black uppercase tracking-tighter">Registrasi Peserta Baru</h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <RegInput label="Nama Lengkap *" value={regData.name} onChange={(v: string) => setRegData({...regData, name: v})} />
                    <RegInput label="Email Aktif *" type="email" value={regData.email} onChange={(v: string) => setRegData({...regData, email: v})} />
                    <RegInput label="Password *" type="password" value={regData.pass} onChange={(v: string) => setRegData({...regData, pass: v})} />
                    <RegInput label="WhatsApp *" value={regData.phone} onChange={(v: string) => setRegData({...regData, phone: v})} />
                    <RegInput label="Asal Kampus / Sekolah *" value={regData.univ} onChange={(v: string) => setRegData({...regData, univ: v})} />
                    <RegInput label="Jurusan *" value={regData.major} onChange={(v: string) => setRegData({...regData, major: v})} />
                    <RegInput label="Mulai Magang *" type="date" value={regData.start} onChange={(v: string) => setRegData({...regData, start: v})} />
                    <RegInput label="Selesai Magang *" type="date" value={regData.end} onChange={(v: string) => setRegData({...regData, end: v})} />
                    <div className="md:col-span-2">
                        <RegInput label="Divisi Penempatan (Opsional)" value={regData.div} onChange={(v: string) => setRegData({...regData, div: v})} />
                    </div>
                  </div>
                  <button type="submit" className="w-full py-5 bg-black text-white rounded-2xl font-black uppercase tracking-[0.2em] text-xs hover:bg-rose-600 transition-all shadow-xl">Kirim Pendaftaran</button>
                </form>
              )}
            </div>
          </div>
        </div>
    );
  }

  return <Layout user={user} activePage={activePage} setActivePage={setActivePage} onLogout={() => { storage.setSession(null); setUser(null); }}>{activePage === 'dashboard' ? <UserDashboard user={user} /> : activePage === 'admin-dashboard' ? <AdminDashboard /> : activePage === 'admin-users' ? <AdminUserManagement /> : activePage === 'admin-supervisors' ? <AdminSupervisorManagement /> : activePage === 'admin-permits' ? <AdminPermitManagement /> : activePage === 'absen-datang' ? <AttendanceForm user={user} type="in" onSuccess={() => setActivePage('dashboard')} /> : activePage === 'absen-pulang' ? <AttendanceForm user={user} type="out" onSuccess={() => setActivePage('dashboard')} /> : activePage === 'izin-sakit' ? <IzinForm user={user} onSuccess={() => setActivePage('dashboard')} /> : activePage === 'report-preview' ? <ReportPreviewPage user={user} /> : <Profile user={user} onUpdate={setUser} />}</Layout>;
};

const RegInput = ({ label, value, onChange, type = "text" }: { label: string, value: string, onChange: (v: string) => void, type?: string }) => (
  <div className="space-y-2">
    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">{label}</label>
    <input type={type} value={value} onChange={e => onChange(e.target.value)} required={label.includes('*')} className="w-full p-4 bg-slate-50 border-2 border-slate-50 rounded-2xl outline-none focus:border-rose-600 focus:bg-white font-bold text-xs transition-all" />
  </div>
);

export default App;