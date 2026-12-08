import { useEffect, useState } from 'react';
import { AcademyNewsSection } from './components/AcademyNewsSection';
import {
  AcademyPortalTab,
  AcademyRegistrationPortal,
} from './components/AcademyRegistrationPortal';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminDashboard } from './components/AdminDashboard';
import { ArticleModal } from './components/ArticleModal';
import { ContactModal } from './components/ContactModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { MatchCenterSection } from './components/MatchCenterSection';
import { Navbar } from './components/Navbar';
import { SquadSection } from './components/SquadSection';
import { ClubGallerySection } from './components/ClubGallerySection';
import { TeamPersonalitiesSection } from './components/TeamPersonalitiesSection';
import { ClubProvider, useClubStore } from './context/ClubContext';

function getAcademyTabFromHash(hash: string): AcademyPortalTab | null {
  if (hash === '#academy-track') return 'track';
  if (hash === '#academy-requests') return 'requests';
  if (hash === '#academy-portal') return 'apply';
  return null;
}

function AppShell() {
  const { newsArticles } = useClubStore();
  const [isAdminView, setIsAdminView] = useState(() => window.location.hash === '#admin');
  const [academyPortalTab, setAcademyPortalTab] = useState<AcademyPortalTab | null>(() =>
    getAcademyTabFromHash(window.location.hash)
  );
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactSubject, setContactSubject] = useState('استفسار عام لإدارة النادي');
  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);

  const activeArticle = activeArticleId
    ? newsArticles.find((a) => a.id === activeArticleId) || null
    : null;

  useEffect(() => {
    const onHashChange = () => {
      setIsAdminView(window.location.hash === '#admin');
      setAcademyPortalTab(getAcademyTabFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openContact = (subject = 'استفسار عام لإدارة النادي') => {
    setContactSubject(subject);
    setContactModalOpen(true);
  };

  const openAcademyPortal = (tab: AcademyPortalTab = 'apply') => {
    const targetHash =
      tab === 'track'
        ? '#academy-track'
        : tab === 'requests'
          ? '#academy-requests'
          : '#academy-portal';
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
    setIsAdminView(false);
    setAcademyPortalTab(tab);
    window.scrollTo({ top: 0 });
  };

  const exitAcademyPortal = () => {
    if (getAcademyTabFromHash(window.location.hash)) {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
    }
    setAcademyPortalTab(null);
    window.scrollTo({ top: 0 });
  };

  const openAdmin = () => {
    if (window.location.hash !== '#admin') {
      window.history.replaceState(null, '', '#admin');
    }
    setAcademyPortalTab(null);
    setIsAdminView(true);
    window.scrollTo({ top: 0 });
  };

  const exitAdmin = () => {
    if (window.location.hash === '#admin') {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search
      );
    }
    setIsAdminView(false);
    window.scrollTo({ top: 0 });
  };

  if (isAdminView) {
    return (
      <AdminAuthGate onExitAdmin={exitAdmin}>
        <AdminDashboard onExitAdmin={exitAdmin} />
      </AdminAuthGate>
    );
  }

  if (academyPortalTab) {
    return (
      <AcademyRegistrationPortal
        initialTab={academyPortalTab}
        onExitPortal={exitAcademyPortal}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#171717]">
      <Navbar onOpenContact={() => openContact()} />

      <main className="flex-1">
        <HeroSection onOpenContact={() => openContact()} />
        <MatchCenterSection onOpenContact={(subject) => openContact(subject)} />
        <SquadSection />
        <ClubGallerySection />
        <TeamPersonalitiesSection />
        <AcademyNewsSection
          onSelectArticle={(article) => setActiveArticleId(article.id)}
          onOpenAcademyPortal={openAcademyPortal}
        />
      </main>

      <Footer onOpenAdmin={openAdmin} onOpenAcademyPortal={openAcademyPortal} />

      <ContactModal
        isOpen={contactModalOpen}
        defaultSubject={contactSubject}
        onClose={() => setContactModalOpen(false)}
      />

      <ArticleModal
        article={activeArticle}
        onClose={() => setActiveArticleId(null)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ClubProvider>
        <AppShell />
      </ClubProvider>
    </ErrorBoundary>
  );
}
