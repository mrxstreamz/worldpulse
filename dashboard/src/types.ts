export type Category = 'world' | 'technology' | 'finance' | 'science' | 'health' | 'climate';
export type Location = { name: string; lat: number; lng: number; region: string };
export type Source = { id: string; source: string; url: string; title: string };
export type Story = {
  id: string;
  headline: string;
  summary: string;
  category: Category;
  published_at: string;
  locations: Location[];
  sources: Source[];
};
export type Edition = {
  date: string;
  generated_at: string;
  mode: 'ai' | 'headlines';
  demo: boolean;
  feed_failures: string[];
  feeds_total: number;
  stories: Story[];
};
export const categories: Record<Category, { label: string; color: string }> = {
  world: { label: 'World', color: '#68aaff' },
  technology: { label: 'Technology', color: '#bc91ff' },
  finance: { label: 'Finance', color: '#53dbab' },
  science: { label: 'Science', color: '#65dce9' },
  health: { label: 'Health', color: '#f294b8' },
  climate: { label: 'Climate', color: '#d4d97d' },
};
