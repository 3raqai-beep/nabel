import {PortfolioGridView} from '../components/PortfolioGridView';
import type {PortfolioItem, SiteContent} from '../data/portfolioData';

interface DesignsPageProps {
  content: SiteContent;
  onSelectProject: (item: PortfolioItem) => void;
}

export function DesignsPage({content, onSelectProject}: DesignsPageProps) {
  const items = content.projects.filter((p) => p.section === 'designs');
  return (
    <PortfolioGridView
      kicker={content.designsHeader.kicker}
      title={content.designsHeader.title}
      description={content.designsHeader.description}
      items={items}
      onSelectProject={onSelectProject}
    />
  );
}
