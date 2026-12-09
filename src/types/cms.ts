export type BuiltinPageId =
  | 'home'
  | 'designs'
  | 'software'
  | 'apps'
  | 'about'
  | 'entertainment'
  | 'contact';

export type PageId = string;

export interface SitePageConfig {
  id: PageId;
  navLabel: string;
  kind: 'builtin' | 'custom';
  visible: boolean;
}

export interface CustomPageData {
  id: string;
  kicker: string;
  title: string;
  description: string;
  coverImage?: string;
  bodyText?: string;
}

export interface BackdropPose {
  x: number;
  y: number;
  scale: number;
  rotate: number;
  blur: number;
  tintColor: string;
}

export interface PortfolioItem {
  id: string;
  section: string;
  category: string;
  title: string;
  subtitle: string;
  year: string;
  client: string;
  image?: string;
  liveUrl?: string;
  repoUrl?: string;
  visualType: 'image' | 'ui-grid' | 'architecture' | 'mobile-ui';
  accentTone: 'blue' | 'amber' | 'slate';
  summary: string;
  deliverables: string[];
  stack: string[];
  outcome: string;
  featured?: boolean;
}

export interface ExternalLink {
  id: string;
  label: string;
  url: string;
}

export interface MetricItem {
  value: string;
  label: string;
}

export interface TimelineItem {
  period: string;
  title: string;
  detail: string;
}

export interface CapabilityGroup {
  area: string;
  items: string[];
}

export interface SectionHeaderContent {
  kicker: string;
  title: string;
  description: string;
}

export interface HomeTopicCard {
  id: 'designs' | 'software' | 'apps';
  title: string;
  subtitle: string;
  meta: string;
}

export interface SiteContent {
  brandName: string;
  backdropImage: string;
  portraitImage: string;
  pages?: SitePageConfig[];
  customPages?: CustomPageData[];
  home: {
    kicker: string;
    headline: string;
    lead: string;
    primaryCta: string;
    secondaryCta: string;
    marqueeText: string;
    metrics: MetricItem[];
    topics?: HomeTopicCard[];
  };
  designsHeader: SectionHeaderContent;
  softwareHeader: SectionHeaderContent;
  appsHeader: SectionHeaderContent;
  about: {
    kicker: string;
    title: string;
    role: string;
    location: string;
    bioParagraphs: string[];
    timeline: TimelineItem[];
    capabilities: CapabilityGroup[];
  };
  contact: {
    kicker: string;
    title: string;
    description: string;
    email: string;
    location: string;
    workflowSteps: string[];
    socialLinks: ExternalLink[];
  };
  projects: PortfolioItem[];
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  projectType: string;
  message: string;
  createdAt: string;
}
