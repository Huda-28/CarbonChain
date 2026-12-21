import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Gauge,
  Globe,
  FileSearch,
  Award,
  TrendingUp,
  Menu,
  X,
  Download,
  Languages,
  Moon,
  Sun,
} from 'lucide-react';
import { Lang, TRANSLATIONS } from './lib/i18n';
import {
  INITIAL_SHIPMENT_LOGS,
  SavedShipmentLog,
} from './data/seedData';
import { OverviewView } from './components/OverviewView';
import { CarbonEngineView } from './components/CarbonEngineView';
import { RoutesView } from './components/RoutesView';
import { EsgAuditResponse, EsgAuditView } from './components/EsgAuditView';
import { SupplierRankingView } from './components/SupplierRankingView';
import { ForecastView } from './components/ForecastView';

type TabId =
  | 'overview'
  | 'carbon'
  | 'routes'
  | 'esg'
  | 'suppliers'
  | 'forecast';

const STORAGE_LOGS_KEY = 'ecosense_shipment_logs_v1';
const STORAGE_AUDITS_KEY = 'ecosense_esg_audits_v1';
const STORAGE_THEME_KEY = 'ecosense_theme_v1';

function csvSafeCell(val: string | number): string {
  const s = String(val);
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function BrandMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="26" height="26" rx="7" fill="url(#carbonChainMarkGrad)" />
      <defs>
        <linearGradient id="carbonChainMarkGrad" x1="0" y1="0" x2="26" y2="26">
          <stop offset="0%" stopColor="#17B584" />
          <stop offset="100%" stopColor="#0D6B4F" />
        </linearGradient>
      </defs>
      <path
        d="M7.5 17C7.5 11.4 12.1 7.8 18.5 7.5C18.2 13.9 14.6 18.5 9 18.5C8.4 18.5 7.9 18.4 7.5 18.2M7.5 18.2L13.6 12.4"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [lang, setLang] = useState<Lang>('en');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [shipmentLogs, setShipmentLogs] = useState<SavedShipmentLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LOGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_SHIPMENT_LOGS;
  });

  const [esgHistory, setEsgHistory] = useState<EsgAuditResponse[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AUDITS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, dark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [dark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(shipmentLogs));
    } catch {
      // ignore storage quota errors
    }
  }, [shipmentLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUDITS_KEY, JSON.stringify(esgHistory.slice(0, 12)));
    } catch {
      // ignore storage quota errors
    }
  }, [esgHistory]);

  const t = TRANSLATIONS[lang];

  const navItems: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: t.nav.overview, icon: LayoutDashboard },
    { id: 'carbon', label: t.nav.carbon, icon: Gauge },
    { id: 'routes', label: t.nav.routes, icon: Globe },
    { id: 'esg', label: t.nav.esg, icon: FileSearch },
    { id: 'suppliers', label: t.nav.suppliers, icon: Award },
    { id: 'forecast', label: t.nav.forecast, icon: TrendingUp },
  ];

  const handleExportLogsCsv = () => {
    const headers = [
      'ID',
      'Date',
      'Route',
      'Mode',
      'Fuel',
      'Weight_kg',
      'Routed_Distance_km',
      'WTW_CO2e_kg',
      'Uncertainty_Pct',
    ];
    const lines = [
      headers.join(','),
      ...shipmentLogs.map((r) =>
        [
          r.id,
          r.date,
          r.routeLabel,
          r.mode,
          r.fuelLabel,
          r.weightKg,
          r.distanceKm,
          r.totalKgCo2e,
          r.uncertaintyPct,
        ]
          .map(csvSafeCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carbonchain-shipments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navigate = (tab: string) => {
    setActiveTab(tab as TabId);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const pageMeta = t.pageTitles[activeTab];
  const savedShipmentsKg = shipmentLogs.reduce((acc, s) => acc + s.totalKgCo2e, 0);

  return (
    <div className="min-h-screen flex bg-[#F3F5F4] dark:bg-[#08110F] text-[#0C1815] dark:text-[#E8F0ED]">
      {/* Executive Obsidian-Emerald Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0B1714] border-e border-[#1A2D27] text-[#C5D8D1] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-white/8">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="text-lg font-bold tracking-tight text-white inline-flex items-center gap-2.5 whitespace-nowrap cursor-pointer"
          >
            <BrandMark />
            <span>{t.brand}</span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#152D26] text-white ring-1 ring-inset ring-[#245143]'
                    : 'text-[#9CB3AA] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-[#2BD49B]' : 'text-[#738F85]'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/8 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDark((prev) => !prev)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 rounded-md text-[#DCE8E3] transition-colors cursor-pointer whitespace-nowrap"
            >
              {dark ? <Sun className="w-3.5 h-3.5" aria-hidden="true" /> : <Moon className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{dark ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 rounded-md text-[#DCE8E3] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.actions.languageSwitch}</span>
            </button>
          </div>
          <p className="text-[11px] text-[#6D867C] leading-snug text-center">
            ISO 14083 · GLEC v3.0 · TOPSIS
          </p>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0B1714] text-[#C5D8D1] h-full shadow-2xl flex flex-col z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-white/8">
              <span className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-white">
                <BrandMark />
                <span>{t.brand}</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 text-[#9CB3AA] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#152D26] text-white ring-1 ring-inset ring-[#245143]'
                        : 'text-[#9CB3AA] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#2BD49B]' : 'text-[#738F85]'}`} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/8 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDark((prev) => !prev)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium bg-white/5 border border-white/10 rounded-md text-[#DCE8E3] cursor-pointer"
              >
                {dark ? <Sun className="w-3.5 h-3.5" aria-hidden="true" /> : <Moon className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{dark ? 'Light' : 'Dark'}</span>
              </button>
              <button
                type="button"
                onClick={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium bg-white/5 border border-white/10 rounded-md text-[#DCE8E3] cursor-pointer"
              >
                <Languages className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.actions.languageSwitch}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Frosted Header */}
        <header className="h-16 bg-white/85 dark:bg-[#0B1714]/85 backdrop-blur-md border-b border-[#DCE2E0] dark:border-[#1D302B] px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#4D5E59] dark:text-[#96ABA4] hover:text-[#0C1815] dark:hover:text-white rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="hidden sm:inline text-[#4D5E59] dark:text-[#96ABA4] whitespace-nowrap">
                {t.brand}
              </span>
              <span className="hidden sm:inline text-[#B0BEB9] dark:text-[#334B44]" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-[#0C1815] dark:text-[#E8F0ED] truncate">
                {pageMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeTab === 'carbon' ? (
              <button
                type="button"
                onClick={handleExportLogsCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0C1815] dark:text-[#E8F0ED] border border-[#DCE2E0] dark:border-[#243B34] hover:bg-[#EDF1F0] dark:hover:bg-[#142621] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.actions.exportCsv}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('esg')}
                className="inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-[#0D6B4F] hover:bg-[#0A543E] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.actions.analyzeReport}
              </button>
            )}
          </div>
        </header>

        {/* Active View Canvas */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1380px] w-full mx-auto">
          {activeTab !== 'overview' && (
            <p className="text-sm text-[#4D5E59] dark:text-[#96ABA4] mb-5">
              {pageMeta.subtitle}
            </p>
          )}

          {activeTab === 'overview' && (
            <OverviewView
              onNavigate={navigate}
              savedShipmentsCount={shipmentLogs.length}
              savedShipmentsKg={savedShipmentsKg}
              dark={dark}
            />
          )}

          {activeTab === 'carbon' && (
            <CarbonEngineView
              logs={shipmentLogs}
              onSaveLog={(entry) => setShipmentLogs((prev) => [entry, ...prev])}
              onDeleteLog={(id) =>
                setShipmentLogs((prev) => prev.filter((item) => item.id !== id))
              }
              dark={dark}
            />
          )}

          {activeTab === 'routes' && <RoutesView dark={dark} />}

          {activeTab === 'esg' && (
            <EsgAuditView
              history={esgHistory}
              onSaveAudit={(item) =>
                setEsgHistory((prev) => [item, ...prev].slice(0, 12))
              }
              dark={dark}
            />
          )}

          {activeTab === 'suppliers' && <SupplierRankingView dark={dark} />}

          {activeTab === 'forecast' && <ForecastView dark={dark} />}
        </main>
      </div>
    </div>
  );
}
