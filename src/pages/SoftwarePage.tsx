import {PortfolioGridView} from '../components/PortfolioGridView';
import type {PortfolioItem, SiteContent} from '../data/portfolioData';

interface SoftwarePageProps {
  content: SiteContent;
  onSelectProject: (item: PortfolioItem) => void;
}

export function SoftwarePage({content, onSelectProject}: SoftwarePageProps) {
  const items = content.projects.filter((p) => p.section === 'software');
  return (
    <PortfolioGridView
      kicker={content.softwareHeader.kicker}
      title={content.softwareHeader.title}
      description={content.softwareHeader.description}
      items={items}
      onSelectProject={onSelectProject}
    />
  );
}
