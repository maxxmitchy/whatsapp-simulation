import { useState } from 'react';
import type { CSSProperties } from 'react';
import { ArrowRight, ArrowUpRight, ChevronDown, Globe, Menu, Search, X } from 'lucide-react';
import type { WebsiteContent, WebsiteItem, WebsiteSection, WebsiteSectionType, WebsiteTemplate } from '../lib/browserProject';
import { createDefaultWebsiteContent, WEBSITE_TEMPLATES } from '../lib/websiteScene';
import './websiteScene.css';

type UploadImageFieldProps = {
  label: string;
  value?: string;
  previewUrl?: string;
  onChange: (value?: string) => void;
  onUpload: (file: File) => Promise<string>;
};

function UploadImageField({ label, value, previewUrl, onChange, onUpload }: UploadImageFieldProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  return <div className="website-upload-field">
    <label>{label}</label>
    <div className="website-upload-row">
      <label className="website-upload-button">
        {uploading ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
        <input type="file" accept="image/*" disabled={uploading} onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (!file) return;
          setUploading(true);
          setError('');
          void onUpload(file)
            .then(onChange)
            .catch(reason => setError(reason instanceof Error ? reason.message : 'Image upload failed.'))
            .finally(() => setUploading(false));
        }}/>
      </label>
      {value && <button type="button" className="website-remove-button" disabled={uploading} onClick={() => { onChange(undefined); setError(''); }}>Remove</button>}
    </div>
    {previewUrl && <img className="website-upload-preview" src={previewUrl} alt="Uploaded website asset"/>}
    {value && !previewUrl && <small>Loading image preview…</small>}
    {error && <small className="website-upload-error" role="alert">{error}</small>}
  </div>;
}

function TextField({ label, value, onChange, placeholder = '' }: {
  label: string; value: string; onChange: (value: string) => void; placeholder?: string;
}) {
  return <label className="website-editor-field"><span>{label}</span><input value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)}/></label>;
}

function TextAreaField({ label, value, onChange, rows = 3 }: {
  label: string; value: string; onChange: (value: string) => void; rows?: number;
}) {
  return <label className="website-editor-field"><span>{label}</span><textarea rows={rows} value={value} onChange={event => onChange(event.target.value)}/></label>;
}

const sectionTypeLabels: Array<{ value: WebsiteSectionType; label: string }> = [
  { value: 'header', label: 'Header / navigation' }, { value: 'advertisement', label: 'Advertisement' },
  { value: 'hero', label: 'Hero banner' }, { value: 'search', label: 'Search bar' },
  { value: 'breadcrumb', label: 'Breadcrumbs' }, { value: 'category-grid', label: 'Category grid' },
  { value: 'product-grid', label: 'Product grid' }, { value: 'product-carousel', label: 'Product carousel' },
  { value: 'trust-bar', label: 'Trust / quality strip' }, { value: 'brand-row', label: 'Brand row' },
  { value: 'article-meta', label: 'Article heading / metadata' }, { value: 'featured-image', label: 'Featured image' },
  { value: 'article-body', label: 'Article body' }, { value: 'headline-list', label: 'Headline list' },
  { value: 'latest-news', label: 'Latest news feed' }, { value: 'pharmacy-list', label: 'Pharmacy listings' },
  { value: 'price-comparison', label: 'Price comparison' }, { value: 'drug-facts', label: 'Drug facts' },
  { value: 'callout', label: 'Promotion / callout' }, { value: 'services', label: 'Services' },
  { value: 'feature-grid', label: 'Features' }, { value: 'pricing', label: 'Pricing plans' },
  { value: 'testimonials', label: 'Testimonials' }, { value: 'faq', label: 'FAQ / accordion' },
  { value: 'stats', label: 'Statistics' }, { value: 'about', label: 'About section' },
  { value: 'contact', label: 'Contact / CTA' }, { value: 'author', label: 'Author profile' },
  { value: 'related-articles', label: 'Related articles' }, { value: 'product-detail', label: 'Product detail' },
  { value: 'reviews', label: 'Reviews' }, { value: 'tabs', label: 'Tabs / information panel' }, { value: 'footer', label: 'Footer' },
];

export function WebsiteSceneEditor({ value, onChange, resolveImageSource, onUpload }: {
  value: WebsiteContent;
  onChange: (content: WebsiteContent) => void;
  resolveImageSource: (value?: string) => string;
  onUpload: (file: File) => Promise<string>;
}) {
  const patch = (changes: Partial<WebsiteContent>) => onChange({ ...value, ...changes });
  const patchSection = (sectionId: string, changes: Partial<WebsiteSection>) => patch({
    sections: value.sections.map(section => section.id === sectionId ? { ...section, ...changes } : section),
  });
  const patchItem = (sectionId: string, itemId: string, changes: Partial<WebsiteItem>) => patch({
    sections: value.sections.map(section => section.id === sectionId
      ? { ...section, items: section.items.map(item => item.id === itemId ? { ...item, ...changes } : item) }
      : section),
  });
  const moveSection = (index: number, direction: -1 | 1) => {
    const next = [...value.sections];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    patch({ sections: next });
  };
  const addSection = () => {
    if (value.sections.length >= 40) return;
    patch({
      sections: [...value.sections, {
        id: crypto.randomUUID(), type: 'feature-grid', enabled: true, eyebrow: '',
        title: 'New section', subtitle: '', body: '', buttonLabel: '', buttonUrl: '',
        backgroundColor: '#ffffff', textColor: '#202124', items: [],
      }],
    });
  };
  const changeTemplate = (template: WebsiteTemplate) => {
    const defaults = createDefaultWebsiteContent(template);
    patch({
      template,
      title: defaults.title,
      url: defaults.url,
      siteName: defaults.siteName,
      primaryColor: defaults.primaryColor,
      accentColor: defaults.accentColor,
      surfaceColor: defaults.surfaceColor,
      navigation: defaults.navigation,
      sections: defaults.sections,
    });
  };
  const addNavigation = () => {
    if (value.navigation.length >= 20) return;
    patch({ navigation: [...value.navigation, { id: crypto.randomUUID(), label: 'New link', url: '' }] });
  };

  return <div className="website-scene-editor">
    <section className="website-editor-group">
      <div className="website-editor-group-heading"><b>WEBSITE TEMPLATE</b><small>Switches the page structure and starter content</small></div>
      <label className="website-editor-field"><span>PAGE EXPERIENCE</span>
        <select value={value.template} onChange={event => changeTemplate(event.target.value as WebsiteTemplate)}>
          {WEBSITE_TEMPLATES.map(template => <option key={template.value} value={template.value}>{template.label}</option>)}
        </select>
      </label>
      <div className="website-template-description">{WEBSITE_TEMPLATES.find(item => item.value === value.template)?.description}</div>
    </section>

    <section className="website-editor-group">
      <div className="website-editor-group-heading"><b>WEBSITE IDENTITY</b><small>Brand, browser address and visual system</small></div>
      <TextField label="SITE / BRAND NAME" value={value.siteName} onChange={siteName => patch({ siteName })}/>
      <TextField label="PAGE TITLE" value={value.title} onChange={title => patch({ title })}/>
      <TextField label="WEBSITE ADDRESS" value={value.url} onChange={url => patch({ url })} placeholder="https://example.com"/>
      <UploadImageField label="SITE LOGO" value={value.logo} previewUrl={resolveImageSource(value.logo)} onUpload={onUpload} onChange={logo => patch({ logo })}/>
      <div className="website-color-fields">
        <label><span>Primary</span><input type="color" value={value.primaryColor} onChange={event => patch({ primaryColor: event.target.value })}/></label>
        <label><span>Accent</span><input type="color" value={value.accentColor} onChange={event => patch({ accentColor: event.target.value })}/></label>
        <label><span>Surface</span><input type="color" value={value.surfaceColor} onChange={event => patch({ surfaceColor: event.target.value })}/></label>
      </div>
      <div className="website-editor-subheading"><b>Navigation links</b><button type="button" onClick={addNavigation} disabled={value.navigation.length >= 20}>+ Add link</button></div>
      {value.navigation.map((link, index) => <div className="website-nav-editor-item" key={link.id}>
        <div className="website-nav-editor-head"><small>LINK {index + 1}</small><div>
          <button type="button" aria-label="Move navigation link up" disabled={index === 0} onClick={() => {
            const next = [...value.navigation]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; patch({ navigation: next });
          }}>↑</button>
          <button type="button" aria-label="Move navigation link down" disabled={index === value.navigation.length - 1} onClick={() => {
            const next = [...value.navigation]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; patch({ navigation: next });
          }}>↓</button>
          <button type="button" aria-label="Remove navigation link" onClick={() => patch({ navigation: value.navigation.filter(item => item.id !== link.id) })}>×</button>
        </div></div>
        <TextField label="LABEL" value={link.label} onChange={label => patch({ navigation: value.navigation.map(item => item.id === link.id ? { ...item, label } : item) })}/>
        <TextField label="DESTINATION URL" value={link.url} onChange={url => patch({ navigation: value.navigation.map(item => item.id === link.id ? { ...item, url } : item) })}/>
      </div>)}
    </section>

    <section className="website-editor-group">
      <div className="website-editor-group-heading"><b>PAGE SECTIONS</b><small>{value.sections.length} sections · drag-free ordering controls · maximum 40</small></div>
      <button type="button" className="website-add-section-button" onClick={addSection} disabled={value.sections.length >= 40}>+ Add section</button>
      {value.sections.map((section, index) => <details className="website-section-editor" key={section.id}>
        <summary>
          <span className="website-section-number">{String(index + 1).padStart(2, '0')}</span>
          <span className="website-section-summary"><b>{section.title || section.type}</b><small>{sectionTypeLabels.find(item => item.value === section.type)?.label || section.type}</small></span>
          <span className="website-section-summary-actions">
            <button type="button" aria-label="Move section up" disabled={index === 0} onClick={event => { event.preventDefault(); event.stopPropagation(); moveSection(index, -1); }}>↑</button>
            <button type="button" aria-label="Move section down" disabled={index === value.sections.length - 1} onClick={event => { event.preventDefault(); event.stopPropagation(); moveSection(index, 1); }}>↓</button>
          </span>
        </summary>
        <div className="website-section-editor-content">
          <label className="website-editor-toggle"><input type="checkbox" checked={section.enabled} onChange={event => patchSection(section.id, { enabled: event.target.checked })}/> Show this section</label>
          <label className="website-editor-field"><span>SECTION TYPE</span><select value={section.type} onChange={event => patchSection(section.id, { type: event.target.value as WebsiteSectionType })}>{sectionTypeLabels.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          <TextField label="EYEBROW / LABEL" value={section.eyebrow} onChange={eyebrow => patchSection(section.id, { eyebrow })}/>
          <TextField label="HEADING" value={section.title} onChange={title => patchSection(section.id, { title })}/>
          <TextField label="SUBHEADING" value={section.subtitle} onChange={subtitle => patchSection(section.id, { subtitle })}/>
          <TextAreaField label="BODY / DESCRIPTION" value={section.body} rows={5} onChange={body => patchSection(section.id, { body })}/>
          <UploadImageField label="SECTION IMAGE" value={section.image} previewUrl={resolveImageSource(section.image)} onUpload={onUpload} onChange={image => patchSection(section.id, { image })}/>
          <TextField label="BUTTON LABEL" value={section.buttonLabel} onChange={buttonLabel => patchSection(section.id, { buttonLabel })}/>
          <TextField label="BUTTON DESTINATION" value={section.buttonUrl} onChange={buttonUrl => patchSection(section.id, { buttonUrl })}/>
          <div className="website-color-fields">
            <label><span>Background</span><input type="color" value={section.backgroundColor} onChange={event => patchSection(section.id, { backgroundColor: event.target.value })}/></label>
            <label><span>Text</span><input type="color" value={section.textColor} onChange={event => patchSection(section.id, { textColor: event.target.value })}/></label>
          </div>
          {['category-grid','product-grid','product-carousel','brand-row','headline-list','latest-news','pharmacy-list','price-comparison','drug-facts','services','feature-grid','pricing','testimonials','faq','stats','related-articles','reviews','tabs','product-detail','trust-bar'].includes(section.type) && <>
            <div className="website-editor-subheading"><b>ITEMS ({section.items.length}/40)</b><button type="button" disabled={section.items.length >= 40} onClick={() => patchSection(section.id, { items: [...section.items, { id: crypto.randomUUID(), title: 'New item', description: '', price: '', label: '', meta: '', url: '' }] })}>+ Add item</button></div>
            {section.items.map((item, itemIndex) => <div className="website-item-editor" key={item.id}>
              <div className="website-item-editor-head"><b>Item {itemIndex + 1}</b><button type="button" aria-label="Remove item" onClick={() => patchSection(section.id, { items: section.items.filter(entry => entry.id !== item.id) })}>Remove</button></div>
              <TextField label="TITLE" value={item.title} onChange={title => patchItem(section.id, item.id, { title })}/>
              <TextField label="DESCRIPTION / SUBTITLE" value={item.description} onChange={description => patchItem(section.id, item.id, { description })}/>
              <div className="website-editor-two-col">
                <TextField label="PRICE / VALUE" value={item.price} onChange={price => patchItem(section.id, item.id, { price })}/>
                <TextField label="BADGE / LABEL" value={item.label} onChange={label => patchItem(section.id, item.id, { label })}/>
              </div>
              <TextField label="META / CATEGORY" value={item.meta} onChange={meta => patchItem(section.id, item.id, { meta })}/>
              <TextField label="LINK URL" value={item.url} onChange={url => patchItem(section.id, item.id, { url })}/>
              <UploadImageField label="ITEM IMAGE" value={item.image} previewUrl={resolveImageSource(item.image)} onUpload={onUpload} onChange={image => patchItem(section.id, item.id, { image })}/>
            </div>)}
          </>}
          <button type="button" className="website-delete-section" onClick={() => patch({ sections: value.sections.filter(item => item.id !== section.id) })}>Remove section</button>
        </div>
      </details>)}
    </section>
  </div>;
}

function safeColor(value: string, fallback: string): string {
  return /^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(value) ? value : fallback;
}

function getReadableButtonTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map(ch => ch + ch).join('')
    : clean;
  if (full.length !== 6) return '#ffffff';
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 0.58 ? '#182419' : '#ffffff';
}

function PlaceholderImage({ label }: { label: string }) {
  const initial = label.trim().charAt(0).toLocaleUpperCase() || '•';
  return <div className="website-image-placeholder" role="img" aria-label={label + ' image not supplied'}>
    <span className="website-image-placeholder-mark" aria-hidden="true">{initial}</span>
    <span>{label}</span>
  </div>;
}

function WebsiteImage({ value, resolveImageSource, label, className = '' }: {
  value?: string; resolveImageSource: (value?: string) => string; label: string; className?: string;
}) {
  const src = resolveImageSource(value);
  return src ? <img className={className} src={src} alt={label}/> : <PlaceholderImage label={label}/>;
}

function ActionButton({ label, url, onNavigate, onToast, accent }: {
  label: string;
  url: string;
  onNavigate: (url: string, title: string) => void;
  onToast: (message: string) => void;
  accent: string;
}) {
  if (!label) return null;
  const textColor = getReadableButtonTextColor(accent);
  return <button type="button" className="website-action-button" style={{ backgroundColor: accent, color: textColor }} onClick={() => {
    if (url) onNavigate(url, label);
    else onToast('Add a destination URL for this button in the website section editor.');
  }}><span className="website-action-button-label">{label}</span><ArrowRight size={15} className="website-action-button-icon" aria-hidden="true"/></button>;
}

function TextContent({ text }: { text: string }) {
  return <div className="website-rich-text">{(text || '').split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>;
}

function ItemCards({ items, resolveImageSource, onNavigate, onToast, accent, mode = 'grid' }: {
  items: WebsiteItem[];
  resolveImageSource: (value?: string) => string;
  onNavigate: (url: string, title: string) => void;
  onToast: (message: string) => void;
  accent: string;
  mode?: 'grid' | 'list' | 'carousel';
}) {
  return <div className={`website-item-cards ${mode}`}>
    {items.map(item => <article className="website-item-card" key={item.id}>
      <button type="button" className="website-item-card-image" onClick={() => item.url ? onNavigate(item.url, item.title) : onToast(item.title)}>
        <WebsiteImage value={item.image} resolveImageSource={resolveImageSource} label={item.title || 'Website image'}/>
      </button>
      {item.label && <small className="website-item-label">{item.label}</small>}
      <h3>{item.title || 'Untitled item'}</h3>
      {item.description && <p>{item.description}</p>}
      {item.meta && <small className="website-item-meta">{item.meta}</small>}
      {item.price && <strong className="website-item-price">{item.price}</strong>}
      {mode === 'grid' || mode === 'carousel' ? <button type="button" className="website-item-link" onClick={() => item.url ? onNavigate(item.url, item.title) : onToast(item.price ? `${item.title}: ${item.price}` : item.title)}><span className="website-item-link-label">{item.price ? 'View details' : 'Learn more'}</span><ArrowRight size={13} aria-hidden="true"/></button> : <button type="button" className="website-item-link" onClick={() => item.url ? onNavigate(item.url, item.title) : onToast(item.title)}><span className="website-item-link-label">View</span><ArrowRight size={13} aria-hidden="true"/></button>}
    </article>)}
  </div>;
}

function WebsiteSectionPreview({ section, content, resolveImageSource, onNavigate, onToast, onSearch }: {
  section: WebsiteSection;
  content: WebsiteContent;
  resolveImageSource: (value?: string) => string;
  onNavigate: (url: string, title: string) => void;
  onToast: (message: string) => void;
  onSearch: (query: string) => void;
}) {
  const [searchText, setSearchText] = useState('');
  const [selectedTabId, setSelectedTabId] = useState(section.items[0]?.id ?? '');
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaqIds, setOpenFaqIds] = useState<Set<string>>(() => new Set());
  const accent = safeColor(content.accentColor, '#e6b900');
  const primary = safeColor(content.primaryColor, '#116d55');
  const background = safeColor(section.backgroundColor, '#ffffff');
  const foreground = safeColor(section.textColor, '#202124');
  const style: CSSProperties = { backgroundColor: background, color: foreground };
  const itemList = section.items;

  if (section.type === 'header') return <header className="website-header" style={style}>
    <button type="button" className="website-brand" onClick={() => onToast(content.siteName)}>
      {content.logo && <WebsiteImage value={content.logo} resolveImageSource={resolveImageSource} label={content.siteName}/>}
      <strong>{content.siteName}</strong>
    </button>
    <nav className={menuOpen ? 'open' : ''}>{content.navigation.map(link => <button key={link.id} type="button" onClick={() => {
      setMenuOpen(false);
      if (link.url) onNavigate(link.url, link.label);
      else onToast('Add a destination URL for ' + link.label + ' in the website navigation editor.');
    }}>{link.label}</button>)}</nav>
    <button type="button" className="website-header-menu" aria-label="Toggle website menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(value => !value)}>{menuOpen ? <X size={20}/> : <Menu size={20}/>}</button>
  </header>;

  if (section.type === 'advertisement') return <aside className="website-advertisement" style={style}>
    <span>{section.eyebrow || 'ADVERTISEMENT'}</span>
    {section.image ? <button type="button" onClick={() => section.buttonUrl ? onNavigate(section.buttonUrl, section.title) : onToast('Add a destination URL for this advertisement in the website section editor.')}><WebsiteImage value={section.image} resolveImageSource={resolveImageSource} label={section.title || 'Advertisement'}/></button> : <div className="website-ad-placeholder"><b>{section.title || 'Your sponsored message'}</b><p>{section.body}</p></div>}
    <ActionButton label={section.buttonLabel} url={section.buttonUrl} onNavigate={onNavigate} onToast={onToast} accent={accent}/>
  </aside>;

  if (section.type === 'hero') {
    const heroStyle: CSSProperties = background.toLowerCase() === '#ffffff' || background.toLowerCase() === '#fff'
      ? { color: foreground }
      : style;
    return <section className="website-hero" style={heroStyle}>
      <div className="website-hero-copy">
        {section.eyebrow && <span className="website-eyebrow" style={{ color: primary }}>{section.eyebrow}</span>}
        <h1>{section.title}</h1>
        {section.subtitle && <p className="website-hero-subtitle">{section.subtitle}</p>}
        {section.body && <TextContent text={section.body}/>}
        <ActionButton label={section.buttonLabel} url={section.buttonUrl} onNavigate={onNavigate} onToast={onToast} accent={accent}/>
      </div>
      {section.image && <div className="website-hero-image"><WebsiteImage value={section.image} resolveImageSource={resolveImageSource} label={section.title || 'Hero image'}/></div>}
    </section>;
  }

  if (section.type === 'search') return <form className="website-search" style={style} onSubmit={event => { event.preventDefault(); onSearch(searchText); }}>
    <Search size={18}/><input aria-label={section.title || 'Search website'} placeholder={section.subtitle || 'Search medicines, products or services'} value={searchText} onChange={event => setSearchText(event.target.value)}/>
    <button type="submit"><span className="website-search-submit-label">{section.buttonLabel || 'Search'}</span></button>
  </form>;

  if (section.type === 'breadcrumb') return <div className="website-breadcrumb" style={style}>{section.eyebrow || section.title}</div>;

  if (section.type === 'article-meta') return <header className="website-article-meta" style={style}>
    {section.eyebrow && <span>{section.eyebrow}</span>}
    <h1>{section.title || content.title}</h1>
    {section.subtitle && <small>{section.subtitle}</small>}
    {section.body && <p>{section.body}</p>}
    <div className="website-share-row"><button type="button" onClick={() => onToast('Article link copied in this simulation')}>Share</button><button type="button" onClick={() => onToast('Article saved')}>Save</button></div>
  </header>;

  if (section.type === 'featured-image') return <figure className="website-featured-image" style={style}>
    <WebsiteImage value={section.image} resolveImageSource={resolveImageSource} label={section.title || 'Featured image'}/>
    {section.body && <figcaption>{section.body}</figcaption>}
  </figure>;

  if (section.type === 'article-body') return <section className="website-article-body" style={style}>
    {section.title && <h2>{section.title}</h2>}
    {section.image && <WebsiteImage value={section.image} resolveImageSource={resolveImageSource} label={section.title || 'Article image'}/>}
    <TextContent text={section.body || 'Add your article content in the Content editor.'}/>
  </section>;

  if (section.type === 'headline-list' || section.type === 'latest-news' || section.type === 'related-articles') return <section className="website-content-section" style={style}>
    <SectionHeading section={section}/>
    <div className="website-headline-list">{itemList.map(item => <button type="button" key={item.id} onClick={() => item.url ? onNavigate(item.url, item.title) : onToast(item.title)}>
      <span>{item.meta || item.label || 'News'}</span><b>{item.title}</b>{item.description && <small>{item.description}</small>}
    </button>)}</div>
  </section>;

  if (section.type === 'category-grid' || section.type === 'brand-row' || section.type === 'trust-bar' || section.type === 'stats') return <section className={`website-content-section website-${section.type}`} style={style}>
    <SectionHeading section={section}/>
    <div className="website-simple-cards">{itemList.map(item => {
      const initial = item.title.trim().charAt(0).toLocaleUpperCase() || '•';
      return <button type="button" key={item.id} onClick={() => item.url ? onNavigate(item.url, item.title) : onToast(item.title)}>
        {item.image
          ? <WebsiteImage value={item.image} resolveImageSource={resolveImageSource} label={item.title}/>
          : section.type === 'category-grid' && <span className="website-category-badge" aria-hidden="true">{initial}</span>}
        <span className="website-simple-card-copy"><b>{item.title}</b>{item.description && <small>{item.description}</small>}{item.price && <strong>{item.price}</strong>}</span>
      </button>;
    })}</div>
  </section>;

  if (section.type === 'product-grid' || section.type === 'product-carousel' || section.type === 'services' || section.type === 'feature-grid' || section.type === 'pricing' || section.type === 'testimonials' || section.type === 'reviews') return <section className={`website-content-section website-${section.type}`} style={style}>
    <SectionHeading section={section}/>
    <ItemCards items={itemList} resolveImageSource={resolveImageSource} onNavigate={onNavigate} onToast={onToast} accent={accent} mode={section.type === 'product-carousel' ? 'carousel' : 'grid'}/>
  </section>;

  if (section.type === 'pharmacy-list' || section.type === 'price-comparison') return <section className="website-content-section website-pricing-list" style={style}>
    <SectionHeading section={section}/>
    {itemList.map((item, index) => <button type="button" key={item.id} onClick={() => item.url ? onNavigate(item.url, item.title) : onToast(item.title + (item.price ? ': ' + item.price : ''))}>
      <span className="website-pharmacy-icon">{item.label || index + 1}</span><span><b>{item.title}</b><small>{item.description}</small></span><strong>{item.price}</strong><ArrowRight size={15}/>
    </button>)}
    {section.buttonLabel && <ActionButton label={section.buttonLabel} url={section.buttonUrl} onNavigate={onNavigate} onToast={onToast} accent={accent}/>}
  </section>;

  if (section.type === 'drug-facts') return <section className="website-content-section" style={style}>
    <SectionHeading section={section}/>
    <div className="website-drug-facts">{itemList.map(item => <div key={item.id}><b>{item.title}</b><span>{item.description}</span></div>)}</div>
  </section>;

  if (section.type === 'callout') return <section className="website-callout" style={style}>
    {section.eyebrow && <span>{section.eyebrow}</span>}<h2>{section.title}</h2>{section.body && <TextContent text={section.body}/>}
    {section.image && <WebsiteImage value={section.image} resolveImageSource={resolveImageSource} label={section.title}/>}
    <ActionButton label={section.buttonLabel} url={section.buttonUrl} onNavigate={onNavigate} onToast={onToast} accent={accent}/>
  </section>;

  if (section.type === 'product-detail') return <section className="website-product-detail" style={style}>
    <div className="website-product-detail-image"><WebsiteImage value={section.image} resolveImageSource={resolveImageSource} label={section.title || 'Product image'}/></div>
    <div className="website-product-detail-copy">
      {section.eyebrow && <span>{section.eyebrow}</span>}<h1>{section.title}</h1>
      {section.subtitle && <p>{section.subtitle}</p>}{section.body && <TextContent text={section.body}/>}
      {itemList.map(item => <button type="button" className="website-variant" key={item.id} onClick={() => onToast('Selected ' + item.title)}><span><b>{item.title}</b><small>{item.description}</small></span><strong>{item.price}</strong></button>)}
      <ActionButton label={section.buttonLabel || 'Add to cart'} url={section.buttonUrl} onNavigate={onNavigate} onToast={onToast} accent={accent}/>
    </div>
  </section>;

  if (section.type === 'tabs') {
    const selectedTab = itemList.find(item => item.id === selectedTabId) ?? itemList[0];
    return <section className="website-content-section website-tabs-section" style={style}>
      <SectionHeading section={section}/>
      <div className="website-tabs" role="tablist" aria-label={section.title || 'Website information tabs'}>
        {itemList.map(item => <button type="button" role="tab" aria-selected={selectedTab?.id === item.id} className={selectedTab?.id === item.id ? 'active' : ''} key={item.id} onClick={() => setSelectedTabId(item.id)}>{item.title}</button>)}
      </div>
      {selectedTab && <div className="website-tab-panel" role="tabpanel"><h3>{selectedTab.title}</h3><p>{selectedTab.description}</p>{selectedTab.meta && <small>{selectedTab.meta}</small>}</div>}
    </section>;
  }

  if (section.type === 'faq') return <section className="website-content-section" style={style}>
    <SectionHeading section={section}/>
    <div className="website-faq">{itemList.map(item => {
      const isOpen = openFaqIds.has(item.id);
      return <div className="website-faq-item" key={item.id}>
        <button
          type="button"
          className={`website-faq-question${isOpen ? ' open' : ''}`}
          aria-expanded={isOpen}
          onClick={() => setOpenFaqIds(current => {
            const next = new Set(current);
            if (next.has(item.id)) next.delete(item.id);
            else next.add(item.id);
            return next;
          })}
        >
          <span>{item.title}</span>
          <ChevronDown size={17} aria-hidden="true"/>
        </button>
        {isOpen && <p className="website-faq-answer">{item.description}</p>}
      </div>;
    })}</div>
  </section>;

  if (section.type === 'about' || section.type === 'author' || section.type === 'contact') return <section className={`website-content-section website-${section.type}`} style={style}>
    <SectionHeading section={section}/>
    {section.image && <WebsiteImage value={section.image} resolveImageSource={resolveImageSource} label={section.title}/>}
    <TextContent text={section.body || section.subtitle}/>
    <ActionButton label={section.buttonLabel} url={section.buttonUrl} onNavigate={onNavigate} onToast={onToast} accent={accent}/>
  </section>;

  if (section.type === 'footer') return <footer className="website-footer" style={style}>
    <strong>{section.title || content.siteName}</strong>{section.body && <p>{section.body}</p>}
    <nav>{content.navigation.map(link => <button key={link.id} type="button" onClick={() => link.url && onNavigate(link.url, link.label)}>{link.label}</button>)}</nav>
    <small>© {new Date().getFullYear()} {content.siteName}. All rights reserved.</small>
  </footer>;

  return <section className="website-content-section" style={style}><SectionHeading section={section}/>{section.body && <TextContent text={section.body}/>}</section>;
}

function SectionHeading({ section }: { section: WebsiteSection }) {
  return <div className="website-section-heading">{section.eyebrow && <span>{section.eyebrow}</span>}<h2>{section.title}</h2>{section.subtitle && <p>{section.subtitle}</p>}</div>;
}

export function WebsiteScenePreview({ content, resolveImageSource, onNavigate, onSearch, onToast }: {
  content: WebsiteContent;
  resolveImageSource: (value?: string) => string;
  onNavigate: (url: string, title: string) => void;
  onSearch: (query: string) => void;
  onToast: (message: string) => void;
}) {
  const sections = content.sections.length ? content.sections : [{
    id: 'legacy-header', type: 'header', enabled: true, eyebrow: '', title: content.title,
    subtitle: '', body: '', buttonLabel: '', buttonUrl: '', backgroundColor: '#ffffff',
    textColor: '#202124', items: [],
  }, {
    id: 'legacy-body', type: 'article-body', enabled: true, eyebrow: '', title: content.title,
    subtitle: '', body: content.body, buttonLabel: '', buttonUrl: '', backgroundColor: '#ffffff',
    textColor: '#202124', items: [],
  }] as WebsiteSection[];
  const rawSurface = safeColor(content.surfaceColor, '#ffffff').toLowerCase();
  const isNeutralCanvas = rawSurface === '#ffffff' || rawSurface === '#fff';
  const defaultCanvas =
    content.template === 'ecommerce-home' || content.template === 'healthcare-home' || content.template === 'medication-detail' || content.template === 'shopping-product'
      ? '#edf2ee'
      : '#eff2f6';
  const style = {
    '--website-primary': safeColor(content.primaryColor, '#116d55'),
    '--website-accent': safeColor(content.accentColor, '#e6b900'),
    '--website-surface': isNeutralCanvas ? defaultCanvas : rawSurface,
  } as CSSProperties;
  return <div className={`website-scene website-template-${content.template}`} style={style}>
    {sections.filter(section => section.enabled).map(section => <div key={section.id} style={{ display: 'contents' }}>
      <WebsiteSectionPreview
        section={section}
        content={content}
        resolveImageSource={resolveImageSource}
        onNavigate={onNavigate}
        onToast={onToast}
        onSearch={onSearch}
      />
    </div>)}
    <div className="website-scene-end"/>
  </div>;
}
