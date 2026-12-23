export const MONETIZATION_CONFIG = {
  amazonTag: '[YOUR_AMAZON_TAG]', // Example: fitcalcify-20
  adsenseClient: '[YOUR_ADSENSE_CLIENT_ID]', // Example: ca-pub-xxxxxxxxxxxxxxxx
  pdfUpsells: {
    glp1: {
      title: '7-Day High-Protein GLP-1 Meal Plan & Grocery Checklist (PDF)',
      price: '$4.99',
      subtitle: 'Designed for low-appetite days: 100g+ protein/day, nausea-friendly portions, and printable doctor log.',
      url: '[YOUR_GUMROAD_GLP1_PDF_URL]',
    },
    metabolic: {
      title: 'Prediabetes & Insulin Resistance 14-Day Low-GL Meal Guide (PDF)',
      price: '$4.99',
      subtitle: 'Printable low-glycemic meal swaps, fasting lab tracker, and clinic visit question checklist.',
      url: '[YOUR_GUMROAD_METABOLIC_PDF_URL]',
    },
    body: {
      title: '4-Week Calorie Deficit & High-Protein Macro Meal Prep Workbook (PDF)',
      price: '$4.99',
      subtitle: 'Printable weekly weight trend tracker, 30g-protein meal templates, and plateau troubleshooting sheet.',
      url: '[YOUR_GUMROAD_BODY_PDF_URL]',
    },
  },
  amazonPicks: {
    glp1: [
      { name: 'Unflavored Whey Protein Isolate (Low Carb)', query: 'unflavored whey protein isolate zero sugar' },
      { name: 'Zero-Sugar Electrolyte Hydration Packets', query: 'sugar free electrolyte powder packets' },
      { name: 'Digital Food Scale (Grams & Ounces)', query: 'digital kitchen food scale grams ounces' },
    ],
    metabolic: [
      { name: 'At-Home Blood Glucose Monitor Kit', query: 'blood glucose monitor kit strips' },
      { name: 'CGM Waterproof Overpatches (Dexcom / Libre)', query: 'cgm adhesive overpatches waterproof' },
      { name: 'Soluble Prebiotic Fiber Supplement (Sugar-Free)', query: 'sugar free soluble fiber supplement' },
    ],
    body: [
      { name: 'Digital Kitchen Food Scale (Grams & Ounces)', query: 'digital kitchen food scale grams ounces' },
      { name: 'Smart Body Weight & Composition Scale', query: 'smart body weight scale bluetooth' },
      { name: 'Retractable Soft Waist & Body Tape Measure', query: 'retractable body measuring tape waist' },
    ],
  },
};

export function renderMonetizationBlock(containerId, category = 'metabolic') {
  const el = document.getElementById(containerId);
  if (!el) return;

  const client = MONETIZATION_CONFIG.adsenseClient;
  if (/^ca-pub-\d{16}$/.test(client) && !document.getElementById('fc-adsense')) {
    const script = document.createElement('script');
    script.id = 'fc-adsense';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
    document.head.append(script);
  }

  const upsell = MONETIZATION_CONFIG.pdfUpsells[category] || MONETIZATION_CONFIG.pdfUpsells.metabolic;
  const picks = MONETIZATION_CONFIG.amazonPicks[category] || MONETIZATION_CONFIG.amazonPicks.metabolic;
  const tagParam = MONETIZATION_CONFIG.amazonTag && !MONETIZATION_CONFIG.amazonTag.startsWith('[')
    ? `&tag=${encodeURIComponent(MONETIZATION_CONFIG.amazonTag)}`
    : '';

  const pdfAvailable = /^https:\/\//.test(upsell.url) && URL.canParse(upsell.url);
  const productCards = picks
    .map(
      (item) => `
      <a class="fc-aff-card" target="_blank" rel="nofollow sponsored noopener" referrerpolicy="no-referrer"
         href="https://www.amazon.com/s?k=${encodeURIComponent(item.query)}${tagParam}">
        <span class="fc-aff-title">${item.name}</span>
        <span class="fc-aff-cta">Check price on Amazon →</span>
      </a>`
    )
    .join('');

  el.innerHTML = `
    <div class="fc-monetize-wrap">
      <div class="fc-upsell-box">
        <div class="fc-upsell-badge">Optional Printable Guide · ${upsell.price}</div>
        <h3>${upsell.title}</h3>
        <p>${upsell.subtitle}</p>
        ${pdfAvailable
          ? `<a class="fc-upsell-btn" target="_blank" rel="noopener noreferrer">Get Instant PDF (${upsell.price})</a>`
          : '<span class="fc-upsell-pending">PDF coming soon</span>'}
      </div>
      <div class="fc-aff-section">
        <h4>Everyday tools on Amazon</h4>
        <div class="fc-aff-grid">${productCards}</div>
        <p class="fc-aff-disclosure">
          ${tagParam
            ? 'As an Amazon Associate, Health Toolkit Lab earns from qualifying purchases at no extra cost to you.'
            : 'These links open Amazon search results. No affiliate tag is currently applied.'}
        </p>
      </div>
    </div>
  `;
  if (pdfAvailable) el.querySelector('.fc-upsell-btn').href = upsell.url;
}
