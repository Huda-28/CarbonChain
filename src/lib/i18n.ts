export type Lang = 'en' | 'ar';

export interface Translations {
  brand: string;
  nav: {
    overview: string;
    carbon: string;
    routes: string;
    esg: string;
    suppliers: string;
    forecast: string;
  };
  actions: {
    analyzeReport: string;
    exportCsv: string;
    languageSwitch: string;
  };
  pageTitles: {
    overview: { title: string; subtitle: string };
    carbon: { title: string; subtitle: string };
    routes: { title: string; subtitle: string };
    esg: { title: string; subtitle: string };
    suppliers: { title: string; subtitle: string };
    forecast: { title: string; subtitle: string };
  };
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  en: {
    brand: 'CarbonChain',
    nav: {
      overview: 'Overview',
      carbon: 'Carbon Engine',
      routes: 'Route Map',
      esg: 'ESG & Greenwashing',
      suppliers: 'Supplier Ranking',
      forecast: 'Emissions Forecast',
    },
    actions: {
      analyzeReport: 'Audit ESG Report',
      exportCsv: 'Export CSV',
      languageSwitch: 'العربية',
    },
    pageTitles: {
      overview: {
        title: 'Supply Chain Overview',
        subtitle: 'Consolidated Scope 3 logistics emissions, active audit risk, and supplier sustainability posture.',
      },
      carbon: {
        title: 'Carbon Emission Engine',
        subtitle: 'Physics-informed Well-to-Wheel calculation per ISO 14083:2023 and GLEC Framework v3.0.',
      },
      routes: {
        title: 'Global Route & Hotspot Map',
        subtitle: 'Intercontinental shipping corridors shaded by carbon intensity (g CO₂e / t·km).',
      },
      esg: {
        title: 'ESG Report & Greenwashing Audit',
        subtitle: 'Structured claim extraction and EU Directive 2024/825 anti-greenwashing risk scoring.',
      },
      suppliers: {
        title: 'Supplier Sustainability Ranking',
        subtitle: 'Entropy-Weighted TOPSIS multi-criteria ranking compared side-by-side against KMeans clustering.',
      },
      forecast: {
        title: 'Emissions Forecasting',
        subtitle: 'Damped Holt-Winters ETS vs. Fourier additive baseline with 6-month holdout backtesting.',
      },
    },
  },
  ar: {
    brand: 'CarbonChain',
    nav: {
      overview: 'نظرة عامة',
      carbon: 'محرك الكربون',
      routes: 'خريطة المسارات',
      esg: 'التقارير والغسل الأخضر',
      suppliers: 'تصنيف الموردين',
      forecast: 'التنبؤ بالانبعاثات',
    },
    actions: {
      analyzeReport: 'فحص تقرير ESG',
      exportCsv: 'تصدير CSV',
      languageSwitch: 'English',
    },
    pageTitles: {
      overview: {
        title: 'نظرة عامة على سلسلة الإمداد',
        subtitle: 'ملخص انبعاثات الشحن (Scope 3)، مخاطر الغسل الأخضر، ومستوى استدامة الموردين.',
      },
      carbon: {
        title: 'محرك حساب انبعاثات الكربون',
        subtitle: 'حساب فيزيائي شامل من البئر إلى العجلة (WTW) وفق معيار ISO 14083:2023 وإطار GLEC v3.0.',
      },
      routes: {
        title: 'خريطة المسارات وبؤر الكربون',
        subtitle: 'الممرات الملاحية والجوية العالمية مصنفة حسب كثافة الانبعاثات (جرام CO₂e / طن·كم).',
      },
      esg: {
        title: 'تحليل تقارير ESG وكشف الغسل الأخضر',
        subtitle: 'استخراج الادعاءات البيئية وتقييم مصداقيتها وفق معايير ClimateBERT والتوجيه الأوروبي 2024/825.',
      },
      suppliers: {
        title: 'تصنيف استدامة الموردين',
        subtitle: 'ترتيب متعدد المعايير باستخدام Entropy-Weighted TOPSIS مقارنةً بخوارزمية KMeans.',
      },
      forecast: {
        title: 'التنبؤ بالانبعاثات المستقبلية',
        subtitle: 'مقارنة بين نموذج Holt-Winters ETS ونموذج Prophet/Fourier مع اختبار دقة على آخر 6 أشهر.',
      },
    },
  },
};
