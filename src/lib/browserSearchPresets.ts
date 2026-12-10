import type { BrowserScene } from './browserProject';

type SearchResultsContent = Extract<BrowserScene['content'], { type: 'search-results' }>;

interface TopicPreset {
  keywords: string[];
  aiAnswer: string;
  sources: { name: string; url: string }[];
  results: SearchResultsContent['results'];
  paa: { question: string; answer: string }[];
  images: { title: string; source: string; caption: string; theme: string }[];
  videos: { title: string; channel: string; duration: string; theme: string }[];
  related: string[];
}

const SOUTH_KOREA_PRESET: TopicPreset = {
  keywords: ['south korea', 'korea population', 'population of south korea', 'seoul population'],
  aiAnswer:
    'The population of South Korea is approximately 51.7 million as of 2026, based on Statistics Korea (KOSTAT) and UN demographic estimates. Roughly half of the population lives in the Seoul Capital Area, while national demographic trends reflect low fertility rates and rapid aging.',
  sources: [
    { name: 'Statistics Korea (KOSTAT)', url: 'https://kostat.go.kr/en/population' },
    { name: 'World Bank Open Data', url: 'https://data.worldbank.org/indicator/SP.POP.TOTL?locations=KR' },
    { name: 'UN Population Division', url: 'https://population.un.org/wpp/' },
  ],
  results: [
    {
      id: 'sk-res-1',
      siteName: 'Statistics Korea (KOSTAT)',
      url: 'https://kostat.go.kr/en/population',
      title: 'Population Projections for Korea (2022–2072) — Official Census Data',
      snippet:
        'South Korea’s resident population stands near 51.71 million. Detailed breakdowns cover regional distribution, median age (45.6 years), and urban concentration across Seoul, Gyeonggi-do, and Busan.',
      publishedAt: '2026',
      sponsored: false,
    },
    {
      id: 'sk-res-2',
      siteName: 'World Bank Open Data',
      url: 'https://data.worldbank.org/country/korea-rep',
      title: 'Population, total - Korea, Rep. | World Bank Data',
      snippet:
        'Historical population series for the Republic of Korea from 1960 to present, including urbanization rates (81.4%), life expectancy at birth (83.5 years), and annual growth indicators.',
      publishedAt: 'Updated Jan 2026',
      sponsored: false,
    },
    {
      id: 'sk-res-3',
      siteName: 'Britannica',
      url: 'https://www.britannica.com/place/South-Korea/People',
      title: 'South Korea — People, Demographics & Urbanization',
      snippet:
        'With one of the highest population densities in Asia, South Korea concentrates over 26 million residents in the greater Seoul metropolitan corridor alongside major port cities such as Busan and Incheon.',
      publishedAt: 'Feb 2026',
      sponsored: false,
    },
  ],
  paa: [
    {
      question: 'What is the population of Seoul compared to all of South Korea?',
      answer: 'Seoul proper has about 9.4 million residents, while the wider Seoul Capital Area accounts for roughly 26 million people—about 50.5% of South Korea’s total population.',
    },
    {
      question: 'Why is South Korea’s population projected to decline?',
      answer: 'South Korea records one of the world’s lowest total fertility rates alongside high life expectancy, leading to an aging population and gradual natural decrease.',
    },
    {
      question: 'What are the largest cities in South Korea by population?',
      answer: 'The largest cities are Seoul (~9.4M), Busan (~3.3M), Incheon (~3.0M), Daegu (~2.4M), and Daejeon (~1.4M).',
    },
  ],
  images: [
    { title: 'South Korea population trend 1960–2050', source: 'Statistics Korea', caption: 'Demographic curve & median age', theme: 'chart-korea' },
    { title: 'Seoul skyline & metropolitan density', source: 'Korea Tourism', caption: 'Seoul Capital Area · 26M residents', theme: 'seoul-skyline' },
    { title: 'Regional population density map', source: 'World Bank Atlas', caption: 'Province-by-province distribution', theme: 'korea-map' },
    { title: 'Busan coastal metro population', source: 'Urban Studies', caption: 'Second largest city · 3.3M', theme: 'busan-coast' },
  ],
  videos: [
    { title: 'South Korea’s 51.7M Population Explained in 60 Seconds', channel: 'GeoData Brief', duration: '0:58', theme: 'chart-korea' },
    { title: 'Why Half of South Korea Lives in the Seoul Metro Area', channel: 'Urban Lens', duration: '1:14', theme: 'seoul-skyline' },
    { title: 'Korea Demographics 2026: Key Census Takeaways', channel: 'Asia Policy Watch', duration: '0:49', theme: 'korea-map' },
  ],
  related: [
    'seoul metropolitan area population 2026',
    'south korea population density per sq km',
    'south korea vs japan population',
    'largest cities in south korea',
  ],
};

const MAGNESIUM_PRESET: TopicPreset = {
  keywords: ['magnesium', 'glycinate', 'supplement', 'sleep mineral'],
  aiAnswer:
    'Magnesium glycinate is a chelated form of magnesium bound to the amino acid glycine. It is widely preferred for gentle digestion, high bioavailability, and evening relaxation support, with typical adult supplemental doses ranging between 200 mg and 350 mg of elemental magnesium.',
  sources: [
    { name: 'NIH Office of Dietary Supplements', url: 'https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/' },
    { name: 'Sleep Foundation', url: 'https://www.sleepfoundation.org/magnesium' },
    { name: 'Cleveland Clinic Health Essentials', url: 'https://health.clevelandclinic.org/magnesium-glycinate' },
  ],
  results: [
    {
      id: 'mg-res-1',
      siteName: 'NIH Office of Dietary Supplements',
      url: 'https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/',
      title: 'Magnesium — Health Professional Fact Sheet (Absorption & RDA)',
      snippet:
        'Overview of recommended daily magnesium intakes (310–420 mg/day for adults), absorption differences across glycinate, citrate, and oxide forms, and upper intake guidelines.',
      publishedAt: '2026',
      sponsored: false,
    },
    {
      id: 'mg-res-2',
      siteName: 'Cleveland Clinic',
      url: 'https://health.clevelandclinic.org/magnesium-glycinate',
      title: 'Magnesium Glycinate: Benefits, Side Effects & Best Time to Take',
      snippet:
        'Registered dietitians explain why magnesium bound to glycine is less likely to cause digestive upset and how evening dosing pairs with sleep hygiene routines.',
      publishedAt: 'Jan 2026',
      sponsored: false,
    },
    {
      id: 'mg-res-3',
      siteName: 'Sleep Foundation',
      url: 'https://www.sleepfoundation.org/magnesium',
      title: 'Using Magnesium for Better Sleep: Evidence & Dosage Guide',
      snippet:
        'Clinical review comparing magnesium glycinate and L-threonate for sleep latency, nighttime awakenings, and muscle recovery without morning grogginess.',
      publishedAt: 'Feb 2026',
      sponsored: false,
    },
  ],
  paa: [
    {
      question: 'When is the best time to take magnesium glycinate?',
      answer: 'Most clinicians suggest taking magnesium glycinate 30 to 60 minutes before bedtime, or split with an evening meal if you have a sensitive stomach.',
    },
    {
      question: 'How is magnesium glycinate different from magnesium citrate?',
      answer: 'Magnesium glycinate is gentle on the stomach and favored for calm and sleep, whereas magnesium citrate draws more water into the digestive tract.',
    },
    {
      question: 'How much elemental magnesium should I look for on a label?',
      answer: 'Check the Supplement Facts panel for elemental magnesium—typically 100–200 mg per serving—rather than total compound weight.',
    },
  ],
  images: [
    { title: 'Magnesium forms comparison chart', source: 'Nutrition Review', caption: 'Bioavailability & gentleness', theme: 'wellness-chart' },
    { title: 'Reading elemental magnesium labels', source: 'NIH Guide', caption: 'Serving size vs elemental mg', theme: 'wellness-capsule' },
    { title: 'Evening sleep routine & minerals', source: 'Sleep Foundation', caption: 'Calm nervous system support', theme: 'evening-calm' },
    { title: 'Dietary sources of magnesium', source: 'Cleveland Clinic', caption: 'Leafy greens, nuts & seeds', theme: 'nutrition-food' },
  ],
  videos: [
    { title: 'Magnesium Glycinate vs Citrate in 45 Seconds', channel: 'Clinical Nutrition Lab', duration: '0:46', theme: 'wellness-chart' },
    { title: 'How to Read Elemental Magnesium on Any Bottle', channel: 'Pharmacist Notes', duration: '1:05', theme: 'wellness-capsule' },
    { title: 'Evening Magnesium Routine: What Studies Actually Show', channel: 'Sleep Science Daily', duration: '1:18', theme: 'evening-calm' },
  ],
  related: [
    'magnesium glycinate dosage for sleep',
    'magnesium glycinate vs magnesium l-threonate',
    'best time to take magnesium glycinate',
    'magnesium glycinate side effects',
  ],
};

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'topic';
}

function titleCase(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .map(word => (word.length ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ');
}

function buildGenericPreset(rawQuery: string): TopicPreset {
  const cleanQuery = rawQuery.trim() || 'top productivity workflows';
  const titled = titleCase(cleanQuery);
  const slug = toSlug(cleanQuery);
  return {
    keywords: [],
    aiAnswer: `${titled} is best understood by looking at verified primary data, practical context, and recent 2026 updates. Key sources below summarize definitions, real-world benchmarks, and common follow-up questions around ${cleanQuery}.`,
    sources: [
      { name: 'Reference Overview', url: `https://www.britannica.com/search?query=${encodeURIComponent(cleanQuery)}` },
      { name: 'Research Digest', url: `https://researchdigest.org/topics/${slug}` },
      { name: 'Fact & Data Hub', url: `https://datahub.org/explore/${slug}` },
    ],
    results: [
      {
        id: `${slug}-res-1`,
        siteName: 'Reference Overview',
        url: `https://referenceoverview.org/guide/${slug}`,
        title: `${titled}: Complete 2026 Overview, Facts & Key Figures`,
        snippet: `An up-to-date breakdown of ${cleanQuery}, covering core context, verified numbers, recent developments, and answers to the most frequently searched questions.`,
        publishedAt: '2026',
        sponsored: false,
      },
      {
        id: `${slug}-res-2`,
        siteName: 'Data & Research Journal',
        url: `https://datajournal.org/analysis/${slug}`,
        title: `${titled} Explained — Trends, Benchmarks & Comparisons`,
        snippet: `Side-by-side analysis of ${cleanQuery} with historical trends, practical takeaways, and citations from leading public datasets and field experts.`,
        publishedAt: 'Feb 2026',
        sponsored: false,
      },
      {
        id: `${slug}-res-3`,
        siteName: 'Practical Guide Network',
        url: `https://practicalguide.io/topics/${slug}`,
        title: `What to Know About ${titled} Right Now`,
        snippet: `Clear, jargon-free explainer on ${cleanQuery}—what matters most, common misconceptions, and quick next steps for deeper research.`,
        publishedAt: 'Jan 2026',
        sponsored: false,
      },
    ],
    paa: [
      {
        question: `What are the most important facts about ${cleanQuery}?`,
        answer: `Current 2026 summaries emphasize verified baseline figures, recent year-over-year shifts, and practical context specific to ${cleanQuery}.`,
      },
      {
        question: `How has ${cleanQuery} changed recently?`,
        answer: `Over the past few years, updated datasets and clearer standards have reshaped how analysts and everyday readers evaluate ${cleanQuery}.`,
      },
      {
        question: `Where can I find official data on ${cleanQuery}?`,
        answer: `Primary reference portals, peer-reviewed digests, and open statistical hubs publish updated annual tables for ${cleanQuery}.`,
      },
    ],
    images: [
      { title: `${titled} visual summary`, source: 'Data Journal', caption: 'Key 2026 metrics overview', theme: 'editorial-chart' },
      { title: `${titled} infographic`, source: 'Reference Overview', caption: 'Step-by-step visual guide', theme: 'editorial-geo' },
      { title: `${titled} comparison`, source: 'Research Digest', caption: 'Side-by-side highlights', theme: 'editorial-tech' },
      { title: `${titled} quick reference`, source: 'Practical Guide', caption: 'Essential facts at a glance', theme: 'editorial-warm' },
    ],
    videos: [
      { title: `${titled} Explained in Under 60 Seconds`, channel: 'Quick Briefings', duration: '0:54', theme: 'editorial-chart' },
      { title: `Top 3 Things to Know About ${titled} (2026)`, channel: 'Modern Explainer', duration: '1:12', theme: 'editorial-tech' },
      { title: `${titled}: Fast Data Breakdown`, channel: 'Visual Insights', duration: '0:48', theme: 'editorial-geo' },
    ],
    related: [
      `${cleanQuery} 2026`,
      `${cleanQuery} statistics`,
      `${cleanQuery} explained`,
      `${cleanQuery} latest updates`,
    ],
  };
}

function matchPreset(query: string): TopicPreset {
  const normalized = query.trim().toLowerCase();
  for (const preset of [SOUTH_KOREA_PRESET, MAGNESIUM_PRESET]) {
    if (preset.keywords.some(keyword => normalized.includes(keyword))) {
      return preset;
    }
  }
  return buildGenericPreset(query);
}

/**
 * Build a 100% topic-coherent Google Search Results scene for any user query.
 * Prevents cross-topic leakage between AI Overview, organic listings, PAA,
 * Images, Short Videos, and Related Searches.
 */
export function buildCoherentSearchResultsContent(
  query: string,
  activeCategory: SearchResultsContent['activeCategory'] = 'All',
): SearchResultsContent {
  const cleanQuery = query.trim() || 'population of South Korea';
  const preset = matchPreset(cleanQuery);

  return {
    type: 'search-results',
    query: cleanQuery,
    activeCategory,
    aiOverview: {
      enabled: true,
      answer: preset.aiAnswer,
      expanded: false,
      sources: preset.sources.map(source => ({ ...source })),
    },
    results: preset.results.map(result => ({ ...result })),
    sections: [
      {
        id: 'sec-paa',
        type: 'people-also-ask',
        enabled: true,
        title: 'People also ask',
        items: preset.paa.map(item => ({ question: item.question, answer: item.answer })),
      },
      {
        id: 'sec-images',
        type: 'images',
        enabled: true,
        title: 'Images',
        items: preset.images.map(item => ({
          title: item.title,
          source: item.source,
          caption: item.caption,
          theme: item.theme,
        })),
      },
      {
        id: 'sec-videos',
        type: 'videos',
        enabled: true,
        title: 'Short videos',
        items: preset.videos.map(item => ({
          title: item.title,
          channel: item.channel,
          duration: item.duration,
          theme: item.theme,
        })),
      },
      {
        id: 'sec-related',
        type: 'related-searches',
        enabled: true,
        title: 'Related searches',
        items: preset.related.map(text => ({ text })),
      },
    ],
  };
}
