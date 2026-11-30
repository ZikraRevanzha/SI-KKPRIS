import { Navigate, Route, Routes } from 'react-router';
import { AppShell } from '@/components/layout/AppShell';
import { getHomePathByRole } from '@/components/layout/navigation';
import { AjukanPengunduranDiriPage } from '@/features/anggota/pages/AjukanPengunduranDiriPage';
import { DataAnggotaPage } from '@/features/anggota/pages/DataAnggotaPage';
import { VerifikasiPengunduranDiriPage } from '@/features/anggota/pages/VerifikasiPengunduranDiriPage';
import { KelolaAngsuranPage } from '@/features/angsuran/pages/KelolaAngsuranPage';
import { NotifikasiTagihanPage } from '@/features/angsuran/pages/NotifikasiTagihanPage';
import { RekapPotongGajiPage } from '@/features/angsuran/pages/RekapPotongGajiPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { BerandaAnggotaPage } from '@/features/dashboard/pages/BerandaAnggotaPage';
import { DashboardPengurusPage } from '@/features/dashboard/pages/DashboardPengurusPage';
import { AjukanPembiayaanPage } from '@/features/pembiayaan/pages/AjukanPembiayaanPage';
import { DaftarPembiayaanPage } from '@/features/pembiayaan/pages/DaftarPembiayaanPage';
import { DetailPembiayaanPage } from '@/features/pembiayaan/pages/DetailPembiayaanPage';
import { PembiayaanSayaPage } from '@/features/pembiayaan/pages/PembiayaanSayaPage';
import { PersetujuanKasPage } from '@/features/pembiayaan/pages/PersetujuanKasPage';
import { KelolaSimpananPage } from '@/features/simpanan/pages/KelolaSimpananPage';
import { SimpananSayaPage } from '@/features/simpanan/pages/SimpananSayaPage';
import { ForbiddenPage } from '@/features/system/pages/ForbiddenPage';
import { ModulTerjadwalPage } from '@/features/system/pages/ModulTerjadwalPage';
import { NotFoundPage } from '@/features/system/pages/NotFoundPage';
import { useAuth } from './authContext';
import { ProtectedRoute, RoleRoute } from './guards';

function RedirectBerandaPeran() {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getHomePathByRole(user.peran)} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<RedirectBerandaPeran />} />

        <Route element={<AppShell />}>
          {/* Area Pengurus: Bendahara & Ketua */}
          <Route element={<RoleRoute allowedRoles={['BENDAHARA', 'KETUA']} />}>
            <Route path="/dashboard" element={<DashboardPengurusPage />} />
            <Route path="/anggota" element={<DataAnggotaPage />} />
            <Route path="/anggota/verifikasi-resign" element={<VerifikasiPengunduranDiriPage />} />
            <Route path="/simpanan" element={<KelolaSimpananPage />} />
            <Route path="/pembiayaan" element={<DaftarPembiayaanPage />} />
            <Route path="/rekap-gaji" element={<RekapPotongGajiPage />} />
            <Route
              path="/laporan"
              element={
                <ModulTerjadwalPage
                  judul="Laporan Keuangan"
                  tahap="Tahap 14A"
                  deskripsi="Laporan simpanan, pembiayaan, arus kas, dan ikhtisar RAT."
                />
              }
            />
          </Route>

          {/* Area Khusus Bendahara */}
          <Route element={<RoleRoute allowedRoles={['BENDAHARA']} />}>
            <Route path="/angsuran" element={<KelolaAngsuranPage />} />
            <Route path="/notifikasi" element={<NotifikasiTagihanPage />} />
          </Route>

          {/* Area Khusus Ketua */}
          <Route element={<RoleRoute allowedRoles={['KETUA']} />}>
            <Route path="/persetujuan-kas" element={<PersetujuanKasPage />} />
          </Route>

          {/* Area Khusus Anggota */}
          <Route element={<RoleRoute allowedRoles={['ANGGOTA']} />}>
            <Route path="/beranda" element={<BerandaAnggotaPage />} />
            <Route path="/simpanan-saya" element={<SimpananSayaPage />} />
            <Route path="/pembiayaan-saya" element={<PembiayaanSayaPage />} />
            <Route path="/pembiayaan/ajukan" element={<AjukanPembiayaanPage />} />
            <Route path="/pengunduran-diri" element={<AjukanPengunduranDiriPage />} />
          </Route>

          {/* Detail Pembiayaan — Bendahara, Ketua, dan Anggota pemilik (otorisasi dijaga server) */}
          <Route path="/pembiayaan/:pembiayaanId" element={<DetailPembiayaanPage />} />
        </Route>
      </Route>

      <Route path="/403" element={<ForbiddenPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
