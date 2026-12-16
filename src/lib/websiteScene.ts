import type { WebsiteContent, WebsiteSection, WebsiteSectionType, WebsiteTemplate } from './browserProject';

export const WEBSITE_TEMPLATES: Array<{ value: WebsiteTemplate; label: string; description: string }> = [
  { value: 'news-article', label: 'News article', description: 'Editorial article, author, date, lead image and article body' },
  { value: 'healthcare-home', label: 'Healthcare homepage', description: 'Medication search, categories, offers and pharmacy services' },
  { value: 'medication-detail', label: 'Medication detail', description: 'Drug information, pharmacy pricing and prescription offers' },
  { value: 'ecommerce-home', label: 'E-commerce homepage', description: 'Storefront, promotions, categories and product collections' },
  { value: 'news-home', label: 'News homepage', description: 'Newspaper masthead, lead story, headlines and latest news' },
  { value: 'saas-landing', label: 'SaaS landing page', description: 'Product hero, features, pricing, testimonials and FAQs' },
  { value: 'blog-editorial', label: 'Blog / editorial', description: 'Long-form publishing, author profile and related articles' },
  { value: 'business-services', label: 'Business / services', description: 'Company introduction, services, proof points and contact CTA' },
  { value: 'shopping-product', label: 'Product detail / shopping', description: 'Product gallery, price, purchase CTA, variants and reviews' },
];

function item(title: string, description = '', extra: Partial<WebsiteSection['items'][number]> = {}): WebsiteSection['items'][number] {
  return { id: crypto.randomUUID(), title, description, price: '', label: '', meta: '', url: '', ...extra };
}

function section(type: WebsiteSectionType, title: string, values: Partial<WebsiteSection> = {}): WebsiteSection {
  return {
    id: crypto.randomUUID(),
    type,
    enabled: true,
    eyebrow: '',
    title,
    subtitle: '',
    body: '',
    buttonLabel: '',
    buttonUrl: '',
    backgroundColor: '#ffffff',
    textColor: '#202124',
    items: [],
    ...values,
  };
}

const defaultNavigation = (labels: string[]) => labels.map(label => ({
  id: crypto.randomUUID(),
  label,
  url: '',
}));

export function createDefaultWebsiteContent(template: WebsiteTemplate = 'news-article'): WebsiteContent {
  const siteName =
    template === 'ecommerce-home' ? 'iHerb' :
    template === 'healthcare-home' || template === 'medication-detail' ? 'GoodRx' :
    template === 'news-home' ? 'PUNCH' :
    template === 'news-article' ? 'Channels TV' :
    template === 'saas-landing' ? 'Northstar' :
    template === 'blog-editorial' ? 'The Journal' :
    template === 'business-services' ? 'Acme Studio' :
    template === 'shopping-product' ? 'Shopwell' : 'Example website';

  const navigation = defaultNavigation(
    template === 'news-home' || template === 'news-article'
      ? ['Home', 'News', 'Politics', 'Business', 'Entertainment']
      : template === 'ecommerce-home'
        ? ['Supplements', 'Sports', 'Beauty', 'Personal Care']
        : template === 'healthcare-home' || template === 'medication-detail'
          ? ['Drug Prices', 'Conditions', 'Savings', 'Care']
          : ['Home', 'About', 'Services', 'Contact'],
  );

  const templates: Record<WebsiteTemplate, WebsiteSection[]> = {
    'news-article': [
      section('header', siteName, { backgroundColor: '#ffffff', textColor: '#142b4a' }),
      section('advertisement', 'Advertisement', { eyebrow: 'ADVERTISEMENT', body: 'Reserved placement for a banner, sponsor message or campaign creative.', backgroundColor: '#f2f3f4' }),
      section('breadcrumb', 'Headlines  /  Politics', { eyebrow: 'Headlines  /  Politics' }),
      section('article-meta', 'Peter Obi Will Win 2027 Election, What Happened In 2023 Won’t Repeat Itself — Babachir Lawal', {
        eyebrow: 'Headlines  /  Politics',
        subtitle: 'By Alexander Okere · Updated November 20, 2026',
        body: 'A former Secretary to the Government of the Federation (SGF) and chieftain of the Nigeria Democratic Congress (NDC), Babachir Lawal, has reiterated that the party’s presidential candidate, Peter Obi, will win the 2027 general election, insisting that the circumstances surrounding the 2023 presidential poll will not be repeated.',
      }),
      section('featured-image', 'Lead photograph', { body: 'Upload the lead photograph for this story.' }),
      section('article-body', 'Article', { body: 'Write the full story here. Use separate paragraphs to control the rhythm of the article.\n\nAdd another paragraph with the next part of the report.\n\nContinue with supporting details, context and attributed quotes.' }),
      section('latest-news', 'Latest News', { items: [
        item('N1,800/kg cooking gas forces Abuja residents back to firewood', 'Metro Plus · 26 minutes ago'),
        item('Gombe Central needs agricultural, industrial revival', 'Politics · 39 minutes ago'),
        item('Naira-for-Crude and the power of government-industry collaboration', 'Business'),
      ] }),
      section('footer', siteName, { backgroundColor: '#142b4a', textColor: '#ffffff', body: 'News, analysis and reporting.' }),
    ],
    'healthcare-home': [
      section('header', siteName, { backgroundColor: '#ffffff', textColor: '#1c4d29' }),
      section('search', 'Find a medication or pharmacy', { subtitle: 'Compare prices and discover savings near you.', buttonLabel: 'Search' }),
      section('hero', 'Save on medication with GoodRx', { eyebrow: 'HEALTHCARE SAVINGS', subtitle: 'Find trusted medication information, compare pharmacy prices and discover prescription savings.', buttonLabel: 'Find medication', buttonUrl: '' , backgroundColor: '#fff8d8' }),
      section('product-carousel', 'Recently viewed', { items: [
        item('Furosemide', 'Generic Lasix', { price: 'Compare prices', label: 'Medication' }),
        item('Dexamethasone', 'Medication details and savings', { price: 'Compare prices', label: 'Medication' }),
      ] }),
      section('category-grid', 'How we can help you', { items: [
        item('Save on medication', 'Compare prescription prices'),
        item('Get prescriptions and care', 'Find convenient care options'),
        item('See if your meds can be FREE', 'Explore eligible savings'),
      ] }),
      section('callout', 'GoodRx Companion', { eyebrow: 'MEMBERSHIP', body: 'A member offer or service benefit can be promoted here.', buttonLabel: 'Start your free trial', backgroundColor: '#101010', textColor: '#ffffff' }),
      section('footer', siteName, { backgroundColor: '#f4f5f2' }),
    ],
    'medication-detail': [
      section('header', siteName, { backgroundColor: '#ffffff', textColor: '#1c4d29' }),
      section('breadcrumb', 'Home  /  Drugs  /  Medication prices', { eyebrow: 'Home  /  Drugs  /  Medication prices' }),
      section('article-meta', 'Furosemide', { eyebrow: 'Generic Lasix', subtitle: 'Used for cirrhosis, edema, heart failure, hypertension and other conditions.' }),
      section('tabs', 'Medication information', { items: [item('Drug Info', 'General information, common uses and how the medication works.'), item('Side Effects', 'Common and serious side effects to discuss with a healthcare professional.'), item('Dosage', 'Dosage details and instructions from the prescribing professional.'), item('Medicare', 'Coverage information and plan considerations.')] }),
      section('price-comparison', 'Choose your pharmacy', { eyebrow: 'COMPARE PRICES', items: [
        item('CVS Pharmacy', 'With Companion', { price: '$0.00', label: 'Best price' }),
        item('Kroger Pharmacy', 'With Companion', { price: '$0.00' }),
        item('Target (CVS)', 'With Companion', { price: '$0.00' }),
      ] }),
      section('callout', 'Prescription savings', { eyebrow: 'CHECK YOUR PRESCRIPTION', body: 'Pricing is calculated based on your prescription details.', buttonLabel: 'Edit prescription', backgroundColor: '#fff7d1' }),
      section('drug-facts', 'Drug facts', { items: [
        item('Common brands', 'Lasix'),
        item('Drug class', 'Diuretic (water pill)'),
        item('Generic status', 'Lower-cost generic available'),
        item('Availability', 'Prescription only'),
      ] }),
      section('article-body', 'What is Furosemide (Lasix)?', { body: 'Furosemide is a loop diuretic, a type of water pill. Add an explanation of the medication, how it works and important considerations here.' }),
      section('related-articles', 'More on medication essentials', { items: [
        item('What is the best water pill for you?', 'Review common types of diuretics and questions to ask your clinician.'),
      ] }),
      section('footer', siteName, { backgroundColor: '#f4f5f2' }),
    ],
    'ecommerce-home': [
      section('header', siteName, { backgroundColor: '#ffffff', textColor: '#356b24' }),
      section('advertisement', 'Always authentic products', { eyebrow: 'STORE PROMOTION', body: 'A slim campaign strip or trust message above the storefront.' , backgroundColor: '#457a00', textColor: '#ffffff' }),
      section('hero', '20% Off Nutricost', { eyebrow: 'LIMITED-TIME DEAL', subtitle: 'Select customer favourites. Add a campaign image and destination.', buttonLabel: 'Shop offers', backgroundColor: '#e2efe7' }),
      section('category-grid', 'Shop by category', { items: [
        item('Supplements'), item('Sports'), item('Bath & Personal Care'), item('Beauty'), item('Grocery'), item('Home'), item('Baby & Kids'), item('Pets'),
      ] }),
      section('product-carousel', 'Recently viewed', { items: [
        item('Vitamin C', 'Immune support', { price: '₦8,500' }),
        item('Omega-3 Premium Fish Oil', '90 softgels', { price: '₦16,937.83' }),
        item('Magnesium Glycinate', '90 capsules', { price: '₦12,500' }),
      ] }),
      section('product-grid', 'Best sellers', { items: [
        item('High Absorption Magnesium', 'Doctor’s Best', { price: '₦35,774.36', label: 'Best seller' }),
        item('Omega-3 Premium Fish Oil', 'California Gold Nutrition', { price: '₦16,937.83' }),
      ] }),
      section('trust-bar', 'iHerb Quality Promise', { backgroundColor: '#ffffff', items: [
        item('Authentic products'), item('Tested ingredients'), item('Preserved freshness'), item('Easy shopping'),
      ] }),
      section('brand-row', 'Professional brands', { items: [item('THORNE'), item('California Gold Nutrition'), item('Garden of Life')] }),
      section('footer', siteName, { backgroundColor: '#dfeae1' }),
    ],
    'news-home': [
      section('header', siteName, { backgroundColor: '#ffffff', textColor: '#c8102e' }),
      section('advertisement', 'Advertisement', { eyebrow: 'ADVERTISEMENT', body: 'Reserved display-ad placement.', backgroundColor: '#f1f1f1' }),
      section('headline-list', 'Top Stories', { items: [
        item('Shettima explains why Ogun APC rally holds despite Plateau killings', 'Politics'),
        item('VIDEO: Desmond Elliot campaigns for APC rival ahead of 2027', 'Politics'),
        item('NDC withholds Obi’s manifesto, fears opposition may copy ideas', 'Politics'),
      ] }),
      section('advertisement', 'Advertisement', { eyebrow: 'ADVERTISEMENT', body: 'A responsive ad placement between story feeds.', backgroundColor: '#f1f1f1' }),
      section('latest-news', 'Latest News', { items: [
        item('N1,800/kg cooking gas forces Abuja residents back to firewood', '26 minutes ago'),
        item('Gombe Central needs agricultural, industrial revival', '39 minutes ago'),
        item('Naira-for-Crude and the power of government-industry collaboration'),
      ] }),
      section('footer', siteName, { backgroundColor: '#f7f7f7' }),
    ],
    'saas-landing': [
      section('header', siteName, { backgroundColor: '#ffffff' }),
      section('hero', 'The workspace for your next big idea', { eyebrow: 'INTRODUCING NORTHSTAR', subtitle: 'Bring your team, tools and most important work together in one simple place.', buttonLabel: 'Start free', buttonUrl: '', backgroundColor: '#eff3ff' }),
      section('feature-grid', 'Everything your team needs', { items: [
        item('Plan clearly', 'Bring tasks and priorities into focus.'),
        item('Work together', 'Keep your team aligned in one place.'),
        item('Measure progress', 'Understand what is moving forward.'),
      ] }),
      section('stats', 'Trusted by ambitious teams', { items: [item('10k+', 'Active teams'), item('98%', 'Customer satisfaction'), item('4.9/5', 'Average rating')] }),
      section('pricing', 'Simple, transparent pricing', { items: [
        item('Starter', 'For individuals', { price: '$0 / month' }),
        item('Pro', 'For growing teams', { price: '$19 / month', label: 'Popular' }),
        item('Business', 'For larger organisations', { price: 'Let’s talk' }),
      ] }),
      section('testimonials', 'What customers say', { items: [item('“A clear, calm way to work as a team.”', 'A customer story · Product lead')] }),
      section('faq', 'Frequently asked questions', { items: [
        item('Can I try it for free?', 'Yes. Start with the free plan and upgrade when ready.'),
        item('Can I change my plan?', 'You can change plans as your team grows.'),
      ] }),
      section('footer', siteName, { backgroundColor: '#171c2e', textColor: '#ffffff' }),
    ],
    'blog-editorial': [
      section('header', siteName, { backgroundColor: '#ffffff' }),
      section('breadcrumb', 'Journal  /  Ideas', { eyebrow: 'Journal  /  Ideas' }),
      section('article-meta', 'A more thoughtful way to build what matters', { eyebrow: 'IDEAS', subtitle: 'By Alex Morgan · 8 minute read' }),
      section('featured-image', 'Featured story image', { body: 'Upload a wide editorial photograph.' }),
      section('article-body', 'The story', { body: 'Begin with a strong opening paragraph.\n\nAdd the next section of your story here. Long-form content is displayed with comfortable reading width and line spacing.\n\nContinue with supporting examples, quotes and practical detail.' }),
      section('author', 'About the author', { body: 'Alex writes about product, creativity and the teams shaping what comes next.' }),
      section('related-articles', 'Keep reading', { items: [item('The craft of a great first impression', 'A practical guide to editorial design.'), item('Building a consistent publishing rhythm', 'How to make room for good work.')] }),
      section('footer', siteName),
    ],
    'business-services': [
      section('header', siteName, { backgroundColor: '#ffffff' }),
      section('hero', 'Make your next move with confidence', { eyebrow: 'ACME STUDIO', subtitle: 'A practical partner for strategy, design and digital delivery.', buttonLabel: 'Talk to our team', backgroundColor: '#edf4f0' }),
      section('services', 'What we do', { items: [
        item('Strategy', 'Find the right direction and make a plan.'),
        item('Design', 'Create clear, useful customer experiences.'),
        item('Technology', 'Build digital products that move work forward.'),
      ] }),
      section('about', 'A partner from idea to impact', { body: 'Tell visitors who you are, how you work and what makes your approach different.' }),
      section('testimonials', 'Trusted by our clients', { items: [item('“The team made a complex project feel straightforward.”', 'Client testimonial')] }),
      section('contact', 'Let’s talk about your project', { subtitle: 'Tell us what you are building and where you need help.', buttonLabel: 'Get in touch' }),
      section('footer', siteName),
    ],
    'shopping-product': [
      section('header', siteName),
      section('breadcrumb', 'Home  /  Supplements  /  Product'),
      section('product-detail', 'Omega-3 Premium Fish Oil', { eyebrow: 'CALIFORNIA GOLD NUTRITION', subtitle: 'Premium fish oil · 90 softgels', body: 'A product description with key features, usage information and delivery notes.', buttonLabel: 'Add to cart', buttonUrl: '', items: [
        item('90 softgels', 'Selected option', { price: '₦16,937.83', label: 'In stock' }),
        item('180 softgels', 'Value size', { price: '₦28,500.00', label: 'In stock' }),
      ] }),
      section('reviews', 'Customer reviews', { items: [item('4.8 out of 5', 'Based on customer ratings'), item('Verified purchase', 'Reviews from customers who purchased this product.')] }),
      section('article-body', 'Product information', { body: 'Add the full product details, ingredients, product specifications and shipping information.' }),
      section('product-carousel', 'You may also like', { items: [
        item('Magnesium Glycinate', '90 capsules', { price: '₦12,500' }),
        item('Vitamin D3', '120 softgels', { price: '₦9,200' }),
      ] }),
      section('footer', siteName),
    ],
  };

  const templateColor =
    template === 'news-home' || template === 'news-article' ? '#142b4a' :
    template === 'ecommerce-home' ? '#4f8500' :
    template === 'healthcare-home' || template === 'medication-detail' ? '#2d7a23' :
    template === 'saas-landing' ? '#4856a8' : '#116d55';

  return {
    type: 'website',
    title: template === 'news-home' ? 'News homepage' :
      template === 'news-article' ? 'News article' :
      template === 'healthcare-home' ? 'Healthcare homepage' :
      template === 'medication-detail' ? 'Medication detail' :
      template === 'ecommerce-home' ? 'E-commerce homepage' :
      template === 'saas-landing' ? 'SaaS landing page' :
      template === 'blog-editorial' ? 'Blog / editorial' :
      template === 'business-services' ? 'Business / services' : 'Product detail',
    url: template === 'news-home' ? 'https://punchng.com/' :
      template === 'news-article' ? 'https://www.channelstv.com/' :
      template === 'ecommerce-home' ? 'https://www.iherb.com/' :
      template === 'healthcare-home' || template === 'medication-detail' ? 'https://www.goodrx.com/' :
      'https://example.com/',
    body: '',
    template,
    siteName,
    primaryColor: templateColor,
    accentColor: template === 'healthcare-home' || template === 'medication-detail' ? '#f5d300' : template === 'ecommerce-home' ? '#f2c200' : '#e6b900',
    surfaceColor: template === 'ecommerce-home' || template === 'healthcare-home' || template === 'medication-detail' || template === 'shopping-product' ? '#edf2ee' : '#eff2f6',
    navigation,
    sections: templates[template],
  };
}
