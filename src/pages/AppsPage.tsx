import {PortfolioGridView} from '../components/PortfolioGridView';
import type {PortfolioItem, SiteContent} from '../data/portfolioData';

interface AppsPageProps {
  content: SiteContent;
  onSelectProject: (item: PortfolioItem) => void;
}

export function AppsPage({content, onSelectProject}: AppsPageProps) {
  const items = content.projects.filter((p) => p.section === 'apps');
  return (
    <PortfolioGridView
      kicker={content.appsHeader.kicker}
      title={content.appsHeader.title}
      description={content.appsHeader.description}
      items={items}
      onSelectProject={onSelectProject}
    />
  );
}
