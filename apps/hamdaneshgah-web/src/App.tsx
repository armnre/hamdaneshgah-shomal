import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@project/components/ui/sonner';
import PublicLayout from './components/site/PublicLayout';
import Home from './pages/Home';
import Associations from './pages/Associations';
import AssociationDetail from './pages/AssociationDetail';
import Faculties from './pages/Faculties';
import NewsList from './pages/NewsList';
import NewsDetail from './pages/NewsDetail';
import Events from './pages/Events';
import EventDetail from './pages/EventDetail';
import Contact from './pages/Contact';
import Structure from './pages/Structure';
import Legal, { NotFound } from './pages/Legal';
import AdminLogin from './admin/AdminLogin';
import { ElectionsList, ElectionDetail, VotePage } from './pages/Elections';

// Admin panel is code-split so public visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'));
const Dashboard = lazy(() => import('./admin/Dashboard'));
const ResourcePage = lazy(() => import('./admin/ResourcePage'));
const VoterImport = lazy(() => import('./admin/VoterImport'));
const ElectionTally = lazy(() => import('./admin/ElectionTally'));
const ElectionReports = lazy(() => import('./admin/ElectionReports'));
const AuditPage = lazy(() => import('./admin/OtherPages').then((m) => ({ default: m.AuditPage })));
const MessagesPage = lazy(() => import('./admin/OtherPages').then((m) => ({ default: m.MessagesPage })));
const ProposalsPage = lazy(() => import('./admin/proposals/ProposalsPage'));
const ProposalForm = lazy(() => import('./admin/proposals/ProposalForm'));
const ProposalDetail = lazy(() => import('./admin/proposals/ProposalDetail'));
const ActivityReports = lazy(() => import('./admin/governance/ActivityReports'));
const ArchivePage = lazy(() => import('./admin/governance/ArchivePage'));
const DecreesPage = lazy(() => import('./admin/governance/DecreesPage'));
const DecreeDetail = lazy(() => import('./admin/governance/DecreeDetail'));
const AdvisorsPage = lazy(() => import('./admin/governance/AdvisorsPage'));
const AssocReportsPage = lazy(() => import('./admin/governance/AssocReportsPage'));
const CertificatesPage = lazy(() => import('./admin/governance/CertificatesPage'));
const RankingPage = lazy(() => import('./admin/governance/RankingPage'));
const HarekatDossier = lazy(() => import('./admin/governance/HarekatDossier'));
const VerifyDocument = lazy(() => import('./pages/VerifyDocument'));
const SettingsPage = lazy(() => import('./admin/OtherPages').then((m) => ({ default: m.SettingsPage })));
const Loading = () => <div className="flex min-h-screen items-center justify-center text-muted-foreground" role="status">در حال بارگذاری…</div>;

const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } });

export default function App() {
  useEffect(() => {
    document.documentElement.lang = 'fa';
    document.documentElement.dir = 'rtl';
  }, []);
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/associations" element={<Associations />} />
            <Route path="/associations/:slug" element={<AssociationDetail />} />
            <Route path="/faculties" element={<Faculties />} />
            <Route path="/structure" element={<Structure />} />
            <Route path="/news" element={<NewsList />} />
            <Route path="/news/:slug" element={<NewsDetail />} />
            <Route path="/events" element={<Events />} />
            <Route path="/events/:slug" element={<EventDetail />} />
            <Route path="/courses" element={<Navigate to="/events" replace />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privacy" element={<Legal kind="privacy" />} />
            <Route path="/terms" element={<Legal kind="terms" />} />
            <Route path="/elections" element={<ElectionsList />} />
            <Route path="/elections/:slug" element={<ElectionDetail />} />
            <Route path="/vote" element={<VotePage />} />
            <Route path="/verify/:code" element={<VerifyDocument />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/login" element={<Navigate to="/admin/login" replace />} />
          <Route path="/signin" element={<Navigate to="/admin/login" replace />} />
          <Route path="/panel/login" element={<AdminLogin variant="panel" />} />
          <Route path="/dabir" element={<Navigate to="/panel" replace />} />
          <Route path="/panel" element={<AdminApp />}>
            <Route index element={<Dashboard />} />
            <Route path="proposals" element={<ProposalsPage />} />
            <Route path="proposals/new" element={<ProposalForm />} />
            <Route path="proposals/:id" element={<ProposalDetail />} />
            <Route path="proposals/:id/edit" element={<ProposalForm />} />
            <Route path="decrees" element={<DecreesPage />} />
            <Route path="decrees/:id" element={<DecreeDetail />} />
            <Route path="advisors" element={<AdvisorsPage />} />
            <Route path="assoc-reports" element={<AssocReportsPage />} />
            <Route path="certificates" element={<CertificatesPage />} />
            <Route path=":entity" element={<ResourcePage />} />
          </Route>
          <Route path="/admin" element={<AdminApp />}>
            <Route index element={<Dashboard />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="proposals" element={<ProposalsPage />} />
            <Route path="proposals/new" element={<ProposalForm />} />
            <Route path="proposals/:id" element={<ProposalDetail />} />
            <Route path="proposals/:id/edit" element={<ProposalForm />} />
            <Route path="audit" element={<AuditPage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="voter-import" element={<VoterImport />} />
            <Route path="tally" element={<ElectionTally />} />
            <Route path="reports" element={<ElectionReports />} />
            <Route path="activity-reports" element={<ActivityReports />} />
            <Route path="archive" element={<ArchivePage />} />
            <Route path="decrees" element={<DecreesPage />} />
            <Route path="decrees/:id" element={<DecreeDetail />} />
            <Route path="advisors" element={<AdvisorsPage />} />
            <Route path="assoc-reports" element={<AssocReportsPage />} />
            <Route path="certificates" element={<CertificatesPage />} />
            <Route path="ranking" element={<RankingPage />} />
            <Route path="harekat" element={<HarekatDossier />} />
            <Route path=":entity" element={<ResourcePage />} />
          </Route>
        </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="top-center" dir="rtl" />
    </QueryClientProvider>
  );
}
