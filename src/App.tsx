import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PortalProvider } from './context/PortalContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ProfilePage, StructurePage } from './pages/ProfileAndStructurePages';
import { DirectoryPage } from './pages/DirectoryPage';
import { SchoolsPage } from './pages/SchoolsPage';
import {
  ActivitiesPage,
  DocumentsPage,
  GalleryPage,
  NewsPage,
  ProgramPage,
} from './pages/ContentCollectionPages';
import { MemberUpdatePage } from './pages/MemberUpdatePage';
import { ConfirmationFormPage } from './pages/ConfirmationFormPage';
import { AttendancePage } from './pages/AttendancePage';
import { ContactPage } from './pages/ContactPage';
import { AdminPage } from './pages/AdminPage';
import { DeveloperProfilePage } from './pages/DeveloperProfilePage';

function AnimatedRoutes() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname, location.search]);

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/profil" element={<ProfilePage />} />
          <Route path="/struktur" element={<StructurePage />} />
          <Route path="/direktori" element={<DirectoryPage />} />
          <Route path="/sekolah" element={<SchoolsPage />} />
          <Route path="/kehadiran" element={<AttendancePage />} />
          <Route path="/program" element={<ProgramPage />} />
          <Route path="/kegiatan" element={<ActivitiesPage />} />
          <Route path="/berita" element={<NewsPage />} />
          <Route path="/dokumentasi" element={<GalleryPage />} />
          <Route path="/unduhan" element={<DocumentsPage />} />
          <Route path="/pemutakhiran" element={<MemberUpdatePage />} />
          <Route path="/formulir-keaktifan" element={<ConfirmationFormPage />} />
          <Route path="/kontak" element={<ContactPage />} />
          <Route path="/ikhwans" element={<DeveloperProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <PortalProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Layout>
              <AnimatedRoutes />
            </Layout>
          </BrowserRouter>
        </PortalProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
