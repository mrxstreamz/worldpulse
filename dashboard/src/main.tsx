import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Globe, { type GlobeControls } from './Globe';
import Icon from './Icons';
import { categories, type Category, type Edition, type Location, type Story } from './types';
import places from '../../config/places.json';
import publishers from '../../config/publishers.json';
import './style.css';

const base = import.meta.env.BASE_URL;
const categoryKeys = Object.keys(categories) as Category[];
const publisherMap: Record<string, string> = publishers;
const getDate = (value: string) => new Date(value + 'T12:00:00Z').toLocaleDateString('en', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});
function publisherLocations(story: Story): Location[] {
  const names = new Set(story.sources.map(s => publisherMap[s.source]).filter(Boolean));
  return places.filter(p => names.has(p.name)).map(({ name, lat, lng, region }) => ({ name, lat, lng, region }));
}

function App() {
  const [edition, setEdition] = useState<Edition | null>(null);
  const [dates, setDates] = useState<string[]>([]);
  const [date, setDate] = useState('latest');
  const [error, setError] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'events' | 'publishers'>('events');
  const [selected, setSelected] = useState<string | null>(null);
  const controls = useRef<GlobeControls | null>(null);
  const dateSelect = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    let live = true;
    const file = date === 'latest' ? 'latest.json' : 'archive/' + date + '.json';
    setError('');
    fetch(base + 'data/' + file, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw new Error('Could not load this edition.');
      return r.json();
    }).then((data: Edition) => { if (live) { setEdition(data); setSelected(null); } })
      .catch(() => { if (live) setError('This edition could not be loaded. Select another date or refresh.'); });
    return () => { live = false; };
  }, [date]);
  useEffect(() => {
    fetch(base + 'data/index.json', { cache: 'no-cache' }).then(r => r.json())
      .then(data => setDates(Array.isArray(data.dates) ? data.dates : [])).catch(() => {});
  }, []);
  const stories = useMemo(() => (edition?.stories || []).filter(s => {
    const text = [s.headline, s.summary, s.category, ...s.locations.map(l => l.name), ...s.sources.map(x => x.source)].join(' ').toLowerCase();
    return (category === 'all' || s.category === category) && text.includes(query.trim().toLowerCase());
  }), [edition, category, query]);
  const globeStories = useMemo(() => mode === 'events' ? stories :
    stories.map(s => ({ ...s, locations: publisherLocations(s) })), [stories, mode]);
  const regions = new Set(globeStories.flatMap(s => s.locations.map(l => l.region))).size;
  const mapped = globeStories.filter(s => s.locations.length).length;
  function selectStory(id: string) {
    setSelected(id);
    requestAnimationFrame(() => document.getElementById('story-' + id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }
  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand"><span className="brand-mark"><Icon name="globe" size={25}/></span>
            <span>World<span className="brand-accent">Pulse</span></span></div>
          <div className="top-divider"/>
          <span className="top-label">NEWS INTELLIGENCE</span>
          <div className="top-spacer"/>
          <span className={"edition-pill " + (edition?.demo ? "sample-pill" : "")}><span className="status-dot"/> {edition?.demo ? "Fictional sample" : "Daily edition"}</span>
        </div>
      </header>
      <main className="main">
        <section className="intro">
          <div><div className="eyebrow"><span className="eyebrow-line"/> GLOBAL BRIEFING</div>
            <h1>World overview<span className="title-dot">.</span></h1>
            <p>Explore the stories shaping the world, one edition at a time.</p></div>
          <div className="date-wrap"><Icon name="calendar" size={17}/>
            <select ref={dateSelect} aria-label="Choose a daily edition" value={date} onChange={e => setDate(e.target.value)}>
              <option value="latest">Latest edition{edition ? ' · ' + getDate(edition.date) : ''}</option>
              {dates.map(d => <option value={d} key={d}>{getDate(d)}</option>)}
            </select><Icon name="chevron" size={15}/></div>
        </section>
        {edition && !edition.demo && edition.feed_failures.length > 0 && <div className="demo-note">
          <span className="demo-dot"/> Partial feed coverage · {edition.feed_failures.length} of {edition.feeds_total} feeds unavailable
        </div>}
        {error && <div className="error-note" role="alert">{error}</div>}
        <div className="filter-bar">
          <div className="tabs" aria-label="Filter by topic">
            <button className={'tab ' + (category === 'all' ? 'active' : '')} onClick={() => { setCategory('all'); setSelected(null); }}>
              <Icon name="layers" size={16}/> All topics</button>
            {categoryKeys.map(c => <button key={c} className={'tab ' + (category === c ? 'active' : '')}
              onClick={() => { setCategory(c); setSelected(null); }}><Icon name={c} size={16}/>{categories[c].label}</button>)}
          </div>
          <label className="search"><Icon name="search" size={17}/><input placeholder="Search stories" value={query}
            onChange={e => { setQuery(e.target.value); setSelected(null); }} aria-label="Search stories"/></label>
        </div>
        <div className="workspace">
          <section className="map-panel" aria-label="Interactive world map">
            <div className="panel-header map-header"><div className="panel-title"><span className="panel-icon"><Icon name="globe" size={19}/></span>
              <div><h2>Global view</h2><span className="subtext">Interactive Earth</span></div></div>
              <div className="mode-switch" aria-label="Map location mode">
                <button className={mode === 'events' ? 'chosen' : ''} onClick={() => setMode('events')}>Locations</button>
                <button className={mode === 'publishers' ? 'chosen' : ''} onClick={() => setMode('publishers')}>Publishers</button>
              </div>
            </div>
            <div className="stage">
              <div className="stage-grid"/>
              <div className="stage-coordinate"><span className="crosshair">+</span> {mode === 'events' ? 'STORY LOCATIONS' : 'PUBLISHER HQ'}</div>
              <Globe stories={globeStories} selectedId={selected} onSelect={selectStory} controlsRef={controls}/>
              <div className="stage-help"><Icon name="reset" size={15}/><span>Drag to rotate · Scroll to zoom</span></div>
              <div className="map-controls">
                <button aria-label="Zoom in" title="Zoom in" onClick={() => controls.current?.zoom(.8)}><Icon name="plus" size={17}/></button>
                <button aria-label="Zoom out" title="Zoom out" onClick={() => controls.current?.zoom(1.25)}><Icon name="minus" size={17}/></button>
                <button aria-label="Reset view" title="Reset view" onClick={() => controls.current?.reset()}><Icon name="reset" size={17}/></button>
              </div>
            </div>
            <div className="map-footer">
              <div className="stat"><span className="stat-value">{stories.length}</span><span>Stories</span></div>
              <div className="stat"><span className="stat-value">{mapped}</span><span>Mapped</span></div>
              <div className="stat"><span className="stat-value">{regions}</span><span>Regions</span></div>
              <div className="map-caption"><Icon name="pin" size={15}/>{mode === 'events' ? 'Approximate locations' : 'Publisher headquarters'}</div>
            </div>
          </section>
          <section className="feed-panel" aria-label="Top stories">
            <div className="panel-header feed-header"><div className="panel-title"><span className="panel-icon"><Icon name="list" size={19}/></span>
              <div><h2>Top stories</h2><span className="subtext">Daily briefing</span></div></div>
              <span className="count-badge">{stories.length}</span></div>
            <div className="story-list">
              {!edition && !error && <p className="empty">Loading edition…</p>}
              {edition && !stories.length && <p className="empty">No stories match these filters.</p>}
              {stories.map((s, i) => <article id={'story-' + s.id} key={s.id}
                className={'story-card ' + (selected === s.id ? 'selected' : '')}
                style={{ '--category-color': categories[s.category]?.color || '#68aaff' } as React.CSSProperties}>
                <button className="story-main" onClick={() => selected === s.id ? setSelected(null) : selectStory(s.id)}
                  aria-expanded={selected === s.id}>
                  <div className="story-meta"><span className="topic-tag"><Icon name={s.category} size={13}/>{categories[s.category]?.label}</span>
                    <span className="story-number">{String(i + 1).padStart(2, '0')}</span></div>
                  <h3>{s.headline}</h3><p>{s.summary}</p>
                  <div className="story-location"><Icon name="pin" size={14}/>{s.locations.map(l => l.name).join(' · ') || 'Global / unmapped'}</div>
                </button>
                {selected === s.id && <div className="source-links">
                  <p>Original sources</p>{s.sources.map(src => <a key={src.id} href={src.url} target="_blank" rel="noreferrer">
                    {src.source}<Icon name="arrow" size={14}/></a>)}
                </div>}
              </article>)}
            </div>
          </section>
        </div>
        <footer className="page-footer"><span>WorldPulse · Daily world briefing</span>
          <span>{edition ? (edition.mode === 'ai' ? 'AI-assisted edition' : 'Headline edition') + ' · ' + getDate(edition.date) : 'Waiting for edition'}</span></footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App/>);
