import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BASE = 'https://fitcalcify.com';
const ASSET_VER = '20261224-a1';
const TODAY = new Date().toISOString().slice(0, 10);

function ensureWrite(relPath, content) {
  const full = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function escapeJson(obj) {
  return JSON.stringify(obj, null, 2);
}

// ---------------------------------------------------------------------------
// 1. Migrate the 4 existing Metabolic & GLP-1 Flagship HTML pages from en/calculators/*.html
// ---------------------------------------------------------------------------
const METABOLIC_SLUGS = [
  'glp1-protein-calculator',
  'homa-ir-calculator',
  'a1c-to-eag-calculator',
  'glycemic-load-calculator',
];

function migrateMetabolicPages() {
  for (const slug of METABOLIC_SLUGS) {
    const srcPath = path.join(ROOT, 'en', 'calculators', `${slug}.html`);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing source page ${srcPath} (run before deleting en/)`);
    }
    let html = fs.readFileSync(srcPath, 'utf8');

    // Rewrite URLs and asset paths from /en/... to root clean trailing-slash paths
    for (const s of METABOLIC_SLUGS) {
      html = html.replaceAll(`${BASE}/en/calculators/${s}.html`, `${BASE}/calculators/${s}/`);
      html = html.replaceAll(`/en/calculators/${s}.html`, `/calculators/${s}/`);
    }
    html = html
      .replaceAll(`${BASE}/en/calculators/`, `${BASE}/calculators/`)
      .replaceAll(`${BASE}/en/`, `${BASE}/`)
      .replaceAll('/en/assets/', '/assets/')
      .replaceAll('href="/en/calculators/"', 'href="/calculators/"')
      .replaceAll('href="/en/disclaimer.html"', 'href="/disclaimer/"')
      .replaceAll('href="/en/about.html"', 'href="/about/"')
      .replaceAll('href="/en/privacy.html"', 'href="/privacy/"')
      .replaceAll('href="/en/terms.html"', 'href="/terms/"')
      .replaceAll('href="/en/contact.html"', 'href="/contact/"')
      .replaceAll('href="/en/"', 'href="/"')
      .replace(/\/assets\/styles\.css(?:\?[^"']*)?/g, `/assets/styles.css?v=${ASSET_VER}`)
      .replace(/\/assets\/css\/turnaround-tools\.css(?:\?[^"']*)?/g, `/assets/css/turnaround-tools.css?v=${ASSET_VER}`)
      .replace(/\/assets\/site\.js(?:\?[^"']*)?/g, `/assets/site.js?v=${ASSET_VER}`);

    // Remove any residual hreflang tags if present
    html = html.replace(/^[ \t]*<link\b[^>]*rel=["']alternate["'][^>]*>\r?\n?/gim, '');

    ensureWrite(`calculators/${slug}/index.html`, html);
  }
}

// ---------------------------------------------------------------------------
// 2. Shared HTML Shell Builder for the 4 Upgraded Core Body & Energy Calculators
// ---------------------------------------------------------------------------
function renderCalculatorPage({
  slug,
  shortName,
  title,
  description,
  appName,
  artKey,
  sideHeading,
  sideCopy,
  jumps,
  formHtml,
  idPrefix,
  guideHtml,
  faqs,
  citationsHtml,
  disclaimerText,
  relatedLinks,
  initModule,
  initFn,
}) {
  const canonical = `${BASE}/calculators/${slug}/`;
  const webAppSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: appName,
    description,
    url: canonical,
    applicationCategory: 'HealthApplication',
    operatingSystem: 'All',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  };
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE}/` },
      { '@type': 'ListItem', position: 2, name: 'All calculators', item: `${BASE}/calculators/` },
      { '@type': 'ListItem', position: 3, name: appName, item: canonical },
    ],
  };

  const faqDetailsHtml = faqs
    .map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`)
    .join('\n              ');

  const jumpsHtml = jumps
    .map(([href, label]) => `<a href="${href}">${label}</a>`)
    .join('\n            ');

  const relatedHtml = relatedLinks
    .map(([href, label]) => `<a href="${href}">${label} <span aria-hidden="true">→</span></a>`)
    .join('\n              ');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title>
    <meta name="description" content="${description}">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <link rel="canonical" href="${canonical}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Health Toolkit Lab">
    <meta property="og:locale" content="en_US">
    <meta property="og:url" content="${canonical}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta name="twitter:card" content="summary">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
    <link rel="stylesheet" href="/assets/styles.css?v=${ASSET_VER}">
    <link rel="stylesheet" href="/assets/css/turnaround-tools.css?v=${ASSET_VER}">
    <script type="application/ld+json">
${escapeJson(webAppSchema)}
    </script>
    <script type="application/ld+json">
${escapeJson(faqSchema)}
    </script>
    <script type="application/ld+json">
${escapeJson(breadcrumbSchema)}
    </script>
  </head>
  <body class="fc-page" data-english-tool>
    <header class="topbar">
      <div class="shell">
        <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span>Health Toolkit Lab</span></a>
        <nav class="nav-links" aria-label="Primary">
          <a href="/">Home</a>
          <a href="/calculators/">All calculators</a>
          <a href="/disclaimer/">Disclaimer</a>
        </nav>
      </div>
    </header>
    <main class="shell">
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <a href="/">Home</a><span>/</span><a href="/calculators/">All calculators</a><span>/</span><span aria-current="page">${shortName}</span>
      </nav>
      <div class="fc-layout">
        <div class="fc-main">
          <section class="fc-tool-card" aria-labelledby="tool-title">
            <h1 id="tool-title">${appName}</h1>
            ${formHtml}
            <div id="${idPrefix}-result" aria-live="polite" hidden></div>
          </section>
          <div id="${idPrefix}-tracker"></div>
          <article class="fc-guide-article" id="guide">
            ${guideHtml}

            <h2 id="questions">Frequently asked questions</h2>
            <div class="fc-faq-list">
              ${faqDetailsHtml}
            </div>

            <div class="fc-citations">
              <h3>Peer-reviewed research and clinical references</h3>
              <ul>
                ${citationsHtml}
              </ul>
            </div>
            <p class="fc-disclaimer-banner"><strong>Non-medical educational estimate.</strong> ${disclaimerText}</p>
          </article>
          <section class="fc-related">
            <h2>Related calculators</h2>
            <div class="fc-related-grid">
              ${relatedHtml}
            </div>
          </section>
        </div>
        <aside class="fc-side">
          <div class="fc-art fc-art-${artKey}"><img src="/assets/art/${artKey}.svg" alt="" width="180" height="110"></div>
          <h2>${sideHeading}</h2>
          <p>${sideCopy}</p>
          <nav aria-label="On this page" class="fc-jumps">
            ${jumpsHtml}
          </nav>
        </aside>
      </div>
      <div id="${idPrefix}-monetize"></div>
    </main>
    <script src="/assets/site.js?v=${ASSET_VER}"></script>
    <script type="module">
      import { ${initFn} } from '/assets/js/${initModule}';
      ${initFn}();
    </script>
  </body>
</html>
`;
}

// ---------------------------------------------------------------------------
// 3. Content Definitions for the 4 Upgraded Core Body & Energy Calculators (~1,000+ words each)
// ---------------------------------------------------------------------------
function buildCorePages() {
  // 3A. TDEE Calculator
  const tdeeHtml = renderCalculatorPage({
    slug: 'tdee-calculator',
    shortName: 'TDEE Calculator',
    appName: 'TDEE Calculator (Total Daily Energy Expenditure)',
    title: 'TDEE Calculator — Maintenance & Fat-Loss Calories (Mifflin-St Jeor & Katch-McArdle) | Health Toolkit Lab',
    description: 'Estimate your Total Daily Energy Expenditure (TDEE), resting BMR, and sustainable calorie deficit targets using Mifflin-St Jeor or Katch-McArdle lean-mass equations.',
    artKey: 'tdee',
    sideHeading: 'Calibrate with real trends',
    sideCopy: 'Treat any formula as a Week-1 starting point. Compare predicted expenditure against a 14- to 21-day moving weight average before making large calorie cuts.',
    jumps: [
      ['#guide', 'How TDEE works'],
      ['#reference', 'Activity multiplier chart'],
      ['#questions', 'Frequently asked questions'],
    ],
    idPrefix: 'tdee',
    initModule: 'calc-tdee.js',
    initFn: 'initTdeeCalculator',
    formHtml: `<p>Estimate daily maintenance calories and sustainable fat-loss or muscle-gain targets. Enter optional body fat percentage to switch automatically to the Katch-McArdle lean-mass equation.</p>
            <noscript>Enable JavaScript to run this calculator. The clinical guide and reference table below work without it.</noscript>
            <form id="tdee-form" autocomplete="off">
              <div class="fc-grid-2">
                <div class="fc-field"><label for="tdee-unit">Measurement units</label><select id="tdee-unit"><option value="imperial" selected>US / Imperial (lb, ft/in)</option><option value="metric">Metric (kg, cm)</option></select></div>
                <div class="fc-field"><label for="tdee-sex">Biological sex</label><select id="tdee-sex"><option value="female" selected>Female</option><option value="male">Male</option></select></div>
                <div class="fc-field"><label for="tdee-age">Age (years)</label><input type="number" inputmode="numeric" id="tdee-age" min="18" max="100" step="1" value="36" required></div>
                <div class="fc-field"><label for="tdee-weight">Body weight (lb)</label><input type="number" inputmode="decimal" id="tdee-weight" min="50" max="1500" step="0.1" value="175" required></div>
                <div class="fc-field" id="tdee-ft-wrap"><label for="tdee-ft">Height (feet)</label><input type="number" inputmode="numeric" id="tdee-ft" min="3" max="8" step="1" value="5" required></div>
                <div class="fc-field" id="tdee-in-wrap"><label for="tdee-in">Height (inches)</label><input type="number" inputmode="decimal" id="tdee-in" min="0" max="11.9" step="0.5" value="6"></div>
                <div class="fc-field" id="tdee-cm-wrap" hidden><label for="tdee-cm">Height (cm)</label><input type="number" inputmode="decimal" id="tdee-cm" min="100" max="250" step="0.5" value="168"></div>
                <div class="fc-field"><label for="tdee-activity">Weekly activity level</label><select id="tdee-activity">
                  <option value="sedentary">Sedentary (desk job, &lt; 5,000 steps/day)</option>
                  <option value="light">Lightly active (1–3 workouts/wk or 6,000–8,000 steps)</option>
                  <option value="moderate" selected>Moderately active (3–5 workouts/wk or 8,000–10,000 steps)</option>
                  <option value="active">Very active (hard training 6–7 days/wk)</option>
                  <option value="very_active">Manual labor or two-a-day athletic training</option>
                </select></div>
                <div class="fc-field"><label for="tdee-bf">Body fat % (optional — enables Katch-McArdle)</label><input type="number" inputmode="decimal" id="tdee-bf" min="3" max="70" step="0.5" placeholder="Leave blank for Mifflin-St Jeor"></div>
              </div>
              <div class="fc-form-actions">
                <button class="fc-btn-primary" type="submit">Calculate TDEE</button>
                <span class="fc-privacy-badge">100% browser-local · No account required</span>
              </div>
            </form>`,
    guideHtml: `<h2>How Total Daily Energy Expenditure shapes weight and metabolic health</h2>
            <p>Total Daily Energy Expenditure (TDEE) represents the total number of calories your body burns over a 24-hour period. Many people assume workouts drive most of their daily calorie burn, yet structured exercise usually accounts for the smallest slice of daily expenditure. Understanding how the four underlying compartments interact prevents the most common budgeting mistake in weight management: overestimating workout burn while underestimating resting needs and daily step volume.</p>
            <p>Physiologists divide daily human energy expenditure into four measurable components. First, <strong>Basal Metabolic Rate (BMR)</strong> typically accounts for 60% to 70% of total daily burn in most adults, fueling continuous organ function across the brain, liver, kidneys, heart, and skeletal muscle tissue even during complete bed rest. Second, <strong>Non-Exercise Activity Thermogenesis (NEAT)</strong> covers every movement outside formal workouts—walking from a parking lot, climbing stairs, cooking dinner, standing at a counter, and unconscious posture shifts—and can vary by 300 to 800 calories per day between two people of identical body weight. Third, the <strong>Thermic Effect of Food (TEF)</strong> consumes roughly 8% to 12% of total energy intake simply to digest, absorb, and store nutrients, with dietary protein requiring markedly more processing energy (20%–30%) than carbohydrates (5%–10%) or dietary fats (0%–3%). Finally, <strong>Exercise Activity Thermogenesis (EAT)</strong> reflects intentional gym sessions, runs, or cycling workouts, averaging 5% to 15% of weekly expenditure for recreational exercisers.</p>

            <h3>Mifflin-St Jeor versus Katch-McArdle: which equation is more accurate?</h3>
            <p>When an Evidence Analysis Library panel from the Academy of Nutrition and Dietetics compared predictive resting metabolic equations against indirect calorimetry in non-ventilated adults, the <strong>Mifflin-St Jeor equation (1990)</strong> predicted measured resting metabolic rate within 10% for more adults with normal weight and obesity than the older 1919 Harris-Benedict equation. Because Mifflin-St Jeor relies only on weight, height, age, and biological sex, it serves as the default clinical benchmark whenever body composition has not been measured.</p>
            <div class="fc-formula-box">
              <strong>Mifflin-St Jeor BMR &amp; Katch-McArdle Lean-Mass Equations</strong>
              <p>Men (Mifflin): (10 × kg) + (6.25 × cm) − (5 × age) + 5</p>
              <p>Women (Mifflin): (10 × kg) + (6.25 × cm) − (5 × age) − 161</p>
              <p>Katch-McArdle (sex-neutral): 370 + (21.6 × Lean Body Mass in kg)</p>
              <p>TDEE = Resting BMR × Physical Activity Level (PAL)</p>
            </div>
            <p>Standard weight-based formulas treat an extra 20 pounds of skeletal muscle identically to an extra 20 pounds of adipose tissue. In reality, fat-free mass burns roughly three times as many resting calories per pound as fat tissue. If you lift weights regularly and have a lower body fat percentage than average—or conversely, if you have higher body fat percentage alongside lower muscle mass—entering a reasonable body fat estimate allows this calculator to switch to the <strong>Katch-McArdle formula</strong>, anchoring your baseline directly to metabolically active lean mass.</p>

            <h3>Choosing an honest Physical Activity Level (PAL) multiplier</h3>
            <p>The single largest source of TDEE inflation comes from double-counting exercise. Most commercial activity multipliers already bake weekly workouts into a single 7-day average. If you sit at a computer eight hours a day, drive to work, average 4,500 steps, and lift weights for 45 minutes three times per week, selecting "Very Active (1.725)" can overestimate your maintenance intake by 350 to 500 calories per day—completely erasing a planned fat-loss deficit. Use the reference table below to match your combined daily step baseline and weekly training volume.</p>
            <div id="reference" class="fc-ref-table" role="region" aria-labelledby="pal-reference-caption" tabindex="0">
              <table>
                <caption id="pal-reference-caption">Physical Activity Level (PAL) Multipliers &amp; Real-World Daily Equivalents</caption>
                <thead><tr><th scope="col">Activity Tier</th><th scope="col">PAL Factor</th><th scope="col">Typical Daily Step Range</th><th scope="col">Weekly Structured Exercise</th><th scope="col">Common Real-World Profile</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Sedentary</th><td>1.20</td><td>Under 5,000 steps</td><td>0–1 light sessions</td><td>Remote desk work, car commute, minimal recreational walking</td></tr>
                  <tr><th scope="row">Lightly Active</th><td>1.375</td><td>5,500–7,900 steps</td><td>1–3 sessions (30–45 min)</td><td>Office worker walking the dog daily or lifting 2–3 days/week</td></tr>
                  <tr><th scope="row">Moderately Active</th><td>1.55</td><td>8,000–10,500 steps</td><td>3–5 sessions (45–60 min)</td><td>Teacher, retail/healthcare worker, or consistent 4-day gym routine</td></tr>
                  <tr><th scope="row">Very Active</th><td>1.725</td><td>11,000–14,000 steps</td><td>6–7 vigorous sessions</td><td>Daily endurance runner, hybrid athlete, or active on-feet trade</td></tr>
                  <tr><th scope="row">Extra Active</th><td>1.90</td><td>15,000+ steps</td><td>Hard daily training or labor</td><td>Construction/agricultural labor or competitive two-a-day athlete</td></tr>
                </tbody>
              </table>
            </div>

            <h3>How to set a sustainable deficit without sacrificing lean muscle</h3>
            <p>A 500-calorie daily deficit theoretically equates to roughly 3,500 calories per week, or approximately one pound (0.45 kg) of tissue energy. However, human metabolism is dynamic rather than static. As body weight drops—especially during rapid weight loss or GLP-1 receptor agonist therapy—total expenditure declines slightly because you are carrying less body mass during every step, and subconscious NEAT fidgeting often drops when energy intake is restricted. Research by Herman Pontzer and colleagues also demonstrates that adding extreme volumes of cardio hits diminishing returns due to metabolic compensation.</p>
            <p>To keep fat loss steady while preserving resting metabolic rate, prioritize three habits: keep daily protein intake anchored around 1.2 to 1.6 grams per kilogram of reference weight, include two to three weekly resistance-training sessions to signal muscle retention, and adjust your calorie target only after watching a 14- to 21-day rolling weight trend rather than reacting to overnight water fluctuations from sodium, menstrual cycle shifts, or sore muscles.</p>`,
    faqs: [
      ['Should I eat back the exercise calories shown on my smartwatch?', 'Usually no, if you already chose Lightly, Moderately, or Very Active. Those multipliers include weekly exercise across a 7-day average, and consumer wearables frequently overestimate workout calorie burn by 20% to 40%. Only add modest fuel on unusually long endurance days lasting over 90 minutes.'],
      ['Why did my weight stall even though I am eating 500 calories below my TDEE?', 'Predictive equations have a natural ±10% individual variance, and food label rounding or unweighed cooking oils, sauces, and coffee creamers easily add 250–350 hidden calories. Track portions with a digital food scale for two full weeks; if your 14-day average weight stays completely flat, your true maintenance TDEE is roughly equal to your current intake.'],
      ['Is it safe to eat below my BMR to lose weight faster?', 'Aggressive Very-Low-Calorie Diets below resting BMR increase fatigue, gallstone risk, micronutrient gaps, and lean muscle loss unless supervised by an obesity-medicine clinician. Most adults achieve better long-term body composition using a moderate 250–500 kcal deficit paired with adequate protein.'],
      ['How often should I recalculate my TDEE during weight loss?', 'Recalculate after every 10 to 15 pounds (4.5 to 7 kg) of sustained weight change, or whenever your daily routine shifts significantly—such as moving from an active summer schedule to a sedentary winter desk routine.'],
      ['Does taking Ozempic, Wegovy, or Zepbound change my TDEE formula?', 'Clinical trials show GLP-1 medications reduce weight primarily by lowering appetite and energy intake rather than speeding up basal metabolic rate. However, preserving skeletal muscle through adequate protein and resistance exercise helps prevent an excessive drop in resting expenditure as you lose weight.'],
    ],
    citationsHtml: `<li><a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" rel="noopener noreferrer" target="_blank">Mifflin MD et al., A new predictive equation for resting energy expenditure in healthy individuals</a> (<em>Am J Clin Nutr</em>, 1990)</li>
                <li><a href="https://pubmed.ncbi.nlm.nih.gov/15883556/" rel="noopener noreferrer" target="_blank">Frankenfield D et al., Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults</a> (<em>J Am Diet Assoc</em>, 2005)</li>
                <li><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4803033/" rel="noopener noreferrer" target="_blank">Pontzer H et al., Constrained total energy expenditure and metabolic adaptation to physical activity in adult humans</a> (<em>Current Biology</em>, 2016)</li>
                <li><a href="https://www.nal.usda.gov/human-nutrition-and-food-safety/dri-calculator" rel="noopener noreferrer" target="_blank">USDA National Agricultural Library — Dietary Reference Intakes (DRI) Energy Equations</a></li>`,
    disclaimerText: 'Predictive energy formulas estimate population averages and cannot account for thyroid disorders, PCOS, medications, or individual metabolic adaptation. Consult a registered dietitian or physician for clinical nutrition therapy.',
    relatedLinks: [
      ['/calculators/macro-calculator/', 'Daily Macro Calculator'],
      ['/calculators/bmr-calculator/', 'Resting BMR Calculator'],
      ['/calculators/glp1-protein-calculator/', 'GLP-1 Daily Protein'],
    ],
  });

  // 3B. BMR Calculator
  const bmrHtml = renderCalculatorPage({
    slug: 'bmr-calculator',
    shortName: 'BMR Calculator',
    appName: 'BMR Calculator (Basal Metabolic Rate)',
    title: 'BMR Calculator — Mifflin-St Jeor, Harris-Benedict & Katch-McArdle Compared | Health Toolkit Lab',
    description: 'Calculate your resting Basal Metabolic Rate (BMR) and hourly calorie burn across Mifflin-St Jeor, Revised Harris-Benedict, and Katch-McArdle lean-mass formulas.',
    artKey: 'bmr',
    sideHeading: 'Your resting baseline',
    sideCopy: 'BMR reflects energy spent at complete physical and digestive rest—not your full daily calorie budget. Multiply BMR by activity in the TDEE calculator to plan meals.',
    jumps: [
      ['#guide', 'What BMR measures'],
      ['#reference', 'Equation comparison table'],
      ['#questions', 'Frequently asked questions'],
    ],
    idPrefix: 'bmr',
    initModule: 'calc-bmr.js',
    initFn: 'initBmrCalculator',
    formHtml: `<p>Compare your resting 24-hour and hourly calorie baseline across three peer-reviewed metabolic equations.</p>
            <noscript>Enable JavaScript to run this calculator. The clinical guide and formula comparison table below work without it.</noscript>
            <form id="bmr-form" autocomplete="off">
              <div class="fc-grid-2">
                <div class="fc-field"><label for="bmr-unit">Measurement units</label><select id="bmr-unit"><option value="imperial" selected>US / Imperial (lb, ft/in)</option><option value="metric">Metric (kg, cm)</option></select></div>
                <div class="fc-field"><label for="bmr-sex">Biological sex</label><select id="bmr-sex"><option value="female" selected>Female</option><option value="male">Male</option></select></div>
                <div class="fc-field"><label for="bmr-age">Age (years)</label><input type="number" inputmode="numeric" id="bmr-age" min="18" max="100" step="1" value="36" required></div>
                <div class="fc-field"><label for="bmr-weight">Body weight (lb)</label><input type="number" inputmode="decimal" id="bmr-weight" min="50" max="1500" step="0.1" value="175" required></div>
                <div class="fc-field" id="bmr-ft-wrap"><label for="bmr-ft">Height (feet)</label><input type="number" inputmode="numeric" id="bmr-ft" min="3" max="8" step="1" value="5" required></div>
                <div class="fc-field" id="bmr-in-wrap"><label for="bmr-in">Height (inches)</label><input type="number" inputmode="decimal" id="bmr-in" min="0" max="11.9" step="0.5" value="6"></div>
                <div class="fc-field" id="bmr-cm-wrap" hidden><label for="bmr-cm">Height (cm)</label><input type="number" inputmode="decimal" id="bmr-cm" min="100" max="250" step="0.5" value="168"></div>
                <div class="fc-field"><label for="bmr-bf">Body fat % (optional — enables Katch-McArdle)</label><input type="number" inputmode="decimal" id="bmr-bf" min="3" max="70" step="0.5" placeholder="e.g. 28"></div>
              </div>
              <div class="fc-form-actions">
                <button class="fc-btn-primary" type="submit">Calculate BMR</button>
                <span class="fc-privacy-badge">100% browser-local · Save &amp; compare over time</span>
              </div>
            </form>`,
    guideHtml: `<h2>What Basal Metabolic Rate tells you about your cellular energy floor</h2>
            <p>Basal Metabolic Rate (BMR) is the minimum energy your body requires over 24 hours to keep you alive while awake, supine, fasted, and resting in a comfortable, thermoneutral room. Even if you never took a single step all day, your cells must continuously pump sodium and potassium ions across membranes, circulate blood, filter plasma through the kidneys, remodel bone and protein tissues, and maintain core body temperature near 98.6°F (37°C).</p>
            <p>In hospital and exercise-science laboratories, clinicians distinguish strict <strong>Basal Metabolic Rate</strong>—measured early in the morning after an overnight inpatient stay and a 12-hour fast—from <strong>Resting Metabolic Rate (RMR)</strong>, which is measured via a ventilated hood or metabolic cart after a person travels quietly to an outpatient clinic and rests for 20 to 30 minutes. Outpatient RMR typically runs about 5% to 10% higher than strict inpatient BMR because of light morning movement and residual digestive activity. Most modern predictive equations, including Mifflin-St Jeor, technically estimate outpatient RMR, though nutrition apps and clinicians routinely use the two terms interchangeably for meal planning.</p>

            <h3>Where your resting calories actually go</h3>
            <p>Popular fitness articles often claim that building five pounds of muscle turns your body into a "calorie-burning furnace" burning hundreds of extra resting calories per day. Organ-tissue modeling by Zhiming Wang and colleagues at Columbia University provides much clearer physiological numbers. High-metabolic-rate internal organs—the liver (~200 kcal/kg/day), brain (~240 kcal/kg/day), heart (~440 kcal/kg/day), and kidneys (~440 kcal/kg/day)—make up less than 6% of total adult body weight yet consume roughly 60% to 70% of resting energy.</p>
            <p>By comparison, resting skeletal muscle burns approximately <strong>13 kcal per kilogram per day</strong> (~6 kcal per pound), while adipose fat tissue burns roughly <strong>4.5 kcal per kilogram per day</strong> (~2 kcal per pound). Gaining or preserving 10 pounds (4.5 kg) of skeletal muscle adds about 60 calories per day to resting BMR—modest at rest, yet vital when combined with the extra energy muscles expend during movement, improved glucose disposal, and stronger insulin sensitivity.</p>

            <h3>Comparing the three major clinical BMR equations</h3>
            <p>No single regression formula fits every body type identically because equations were derived from different cohorts across a century of nutrition research. Reviewing all three side by side gives you a realistic confidence band rather than false single-calorie precision.</p>
            <div class="fc-formula-box">
              <strong>Three Peer-Reviewed Resting Metabolic Equations</strong>
              <p><strong>Mifflin-St Jeor (1990):</strong> 10W + 6.25H − 5A + 5 (men) or − 161 (women)</p>
              <p><strong>Revised Harris-Benedict (Roza &amp; Shizgal, 1984):</strong><br>Men: 88.362 + 13.397W + 4.799H − 5.677A · Women: 447.593 + 9.247W + 3.098H − 4.330A</p>
              <p><strong>Katch-McArdle (Lean Body Mass):</strong> 370 + (21.6 × Fat-Free Mass in kg)</p>
            </div>
            <div id="reference" class="fc-ref-table" role="region" aria-labelledby="bmr-equations-caption" tabindex="0">
              <table>
                <caption id="bmr-equations-caption">Clinical BMR / RMR Equation Comparison &amp; Best Use Cases</caption>
                <thead><tr><th scope="col">Equation</th><th scope="col">Required Inputs</th><th scope="col">Typical Tendency</th><th scope="col">Best Suited For</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Mifflin-St Jeor (1990)</th><td>Weight, height, age, sex</td><td>Closest match (±10%) in modern validation trials</td><td>General adult population across normal, overweight, and obese BMI bands when body fat % is unknown</td></tr>
                  <tr><th scope="row">Revised Harris-Benedict (1984)</th><td>Weight, height, age, sex</td><td>Reads ~4%–6% higher in many sedentary adults</td><td>Historical comparison with older hospital nutrition charts and younger active adults</td></tr>
                  <tr><th scope="row">Katch-McArdle</th><td>Total weight &amp; body fat %</td><td>Adjusts directly for high or low muscle-to-fat ratio</td><td>Strength athletes with high muscle mass, or individuals with DEXA / caliper body fat measurements</td></tr>
                  <tr><th scope="row">Cunningham (1980 / 1991)</th><td>Fat-free mass (500 + 22 × FFM kg)</td><td>Reads ~130–150 kcal higher than Katch-McArdle</td><td>Endurance and high-output competitive athletes with verified DXA lean body mass</td></tr>
                  <tr><th scope="row">Indirect Calorimetry (Lab Reference)</th><td>Measured O₂ consumption &amp; CO₂ output</td><td>Direct physiological measurement (gold standard)</td><td>Patients with thyroid disease, severe obesity, ICU nutrition, or unexplained weight plateaus</td></tr>
                </tbody>
              </table>
            </div>

            <h3>Why age, crash dieting, and sleep alter resting metabolism</h3>
            <p>Longitudinal doubly labeled water studies collected by Herman Pontzer and colleagues across more than 6,400 participants from 29 countries revealed a surprising finding: size-adjusted cellular metabolic rate remains remarkably stable between ages 20 and 60, before declining gradually by roughly 0.7% per year after age 60. Much of the "middle-age metabolic slowdown" people experience in their late 30s and 40s stems not from broken cellular aging, but from gradual loss of skeletal muscle (sarcopenia) combined with steep drops in daily walking and non-exercise movement.</p>
            <p>Conversely, prolonged severe calorie restriction below your BMR triggers <strong>adaptive thermogenesis</strong>—temporary reductions in circulating triiodothyronine (T3) thyroid hormone, sympathetic nervous system tone, and leptin signaling that trim resting burn by 5% to 15% beyond what weight loss alone predicts. Pairing a sensible deficit above your BMR with sufficient sleep, protein, and resistance training keeps adaptive slowdown minimal.</p>`,
    faqs: [
      ['Should I ever eat fewer calories than my BMR?', 'Your BMR is what your organs and tissues require at complete rest, before counting standing, walking, or digestion. Eating below BMR for extended periods without medical monitoring increases lean tissue breakdown, fatigue, hair shedding, and hormonal disruption. Set your fat-loss deficit from your TDEE—not by subtracting calories from your BMR.'],
      ['Why does Harris-Benedict give me a higher number than Mifflin-St Jeor?', 'The original Harris-Benedict cohort (1919) and its 1984 revision sampled leaner populations at a time when average body fat percentages at any given body weight were lower. Mifflin-St Jeor (1990) reflects modern adult body composition more accurately in clinical calorimetry trials.'],
      ['How accurate is entering body fat percentage from a home smart scale?', 'Consumer bioelectrical impedance (BIA) scales fluctuate by 2% to 5% depending on morning hydration, glycogen levels, and foot moisture. Unless you have a consistent DEXA scan or experienced skinfold assessment, Mifflin-St Jeor is usually more reliable than feeding a noisy BIA percentage into Katch-McArdle.'],
      ['Does thyroid condition or PCOS change my true BMR?', 'Yes. Untreated hypothyroidism can lower resting metabolic rate by 15% to 30%, while hyperthyroidism raises it substantially. Some studies in insulin-resistant PCOS phenotypes also report mild RMR differences. If your weight trend consistently diverges from predicted targets despite accurate food weighing, request formal lab evaluation—or indirect calorimetry—from your physician.'],
      ['Does muscle loss on GLP-1 medications lower my BMR?', 'Any significant weight reduction lowers total BMR because a smaller body requires less energy to maintain. Preserving lean skeletal muscle through 1.2–1.6 g/kg reference-weight protein and resistance training minimizes unnecessary drops in resting energy expenditure.'],
    ],
    citationsHtml: `<li><a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" rel="noopener noreferrer" target="_blank">Mifflin MD et al., A new predictive equation for resting energy expenditure in healthy individuals</a> (<em>Am J Clin Nutr</em>, 1990)</li>
                <li><a href="https://pubmed.ncbi.nlm.nih.gov/6741850/" rel="noopener noreferrer" target="_blank">Roza AM &amp; Shizgal HM, The Harris Benedict equation reevaluated</a> (<em>Am J Clin Nutr</em>, 1984)</li>
                <li><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC2980962/" rel="noopener noreferrer" target="_blank">Wang Z et al., Specific metabolic rates of major organs and tissues across adulthood</a> (<em>Am J Clin Nutr</em>, 2010)</li>
                <li><a href="https://pubmed.ncbi.nlm.nih.gov/34385400/" rel="noopener noreferrer" target="_blank">Pontzer H et al., Daily energy expenditure through the human life course</a> (<em>Science</em>, 2021)</li>`,
    disclaimerText: 'Resting metabolic formulas cannot diagnose thyroid, endocrine, or metabolic disorders. Never start a Very-Low-Calorie Diet below BMR without direct physician supervision.',
    relatedLinks: [
      ['/calculators/tdee-calculator/', 'TDEE Maintenance Calculator'],
      ['/calculators/macro-calculator/', 'Daily Macro Calculator'],
      ['/calculators/glp1-protein-calculator/', 'GLP-1 Daily Protein'],
    ],
  });

  // 3C. BMI & Waist-to-Height Calculator
  const bmiHtml = renderCalculatorPage({
    slug: 'bmi-calculator',
    shortName: 'BMI & Waist-to-Height',
    appName: 'BMI & Waist-to-Height Metabolic Screening Calculator',
    title: 'BMI & Waist-to-Height Ratio Calculator (WHO, CDC & Asian Cutoffs) | Health Toolkit Lab',
    description: 'Calculate Adult Body Mass Index (BMI), healthy reference weight range, and Waist-to-Height Ratio (WHtR) using standard WHO/CDC or WHO Asian metabolic cutoffs.',
    artKey: 'bmi',
    sideHeading: 'Pair BMI with waist ratio',
    sideCopy: 'UK NICE and cardiometabolic guidelines recommend checking that waist circumference stays under half your height (WHtR < 0.50) alongside standard BMI.',
    jumps: [
      ['#guide', 'BMI limits & visceral fat'],
      ['#reference', 'WHO & Asian cutoff chart'],
      ['#questions', 'Frequently asked questions'],
    ],
    idPrefix: 'bmi',
    initModule: 'calc-bmi.js',
    initFn: 'initBmiCalculator',
    formHtml: `<p>Screen adult BMI alongside optional Waist-to-Height Ratio (WHtR) and population-appropriate cardiometabolic thresholds.</p>
            <noscript>Enable JavaScript to run this calculator. The WHO/NICE reference table and clinical guide below work without it.</noscript>
            <form id="bmi-form" autocomplete="off">
              <div class="fc-grid-2">
                <div class="fc-field"><label for="bmi-unit">Measurement units</label><select id="bmi-unit"><option value="imperial" selected>US / Imperial (lb, ft/in)</option><option value="metric">Metric (kg, cm)</option></select></div>
                <div class="fc-field"><label for="bmi-cutoff">Metabolic cutoff standard</label><select id="bmi-cutoff">
                  <option value="who" selected>Standard Adult WHO / CDC (25.0 / 30.0)</option>
                  <option value="asian">WHO Asian / South Asian Metabolic (23.0 / 27.5)</option>
                </select></div>
                <div class="fc-field"><label for="bmi-weight">Body weight (lb)</label><input type="number" inputmode="decimal" id="bmi-weight" min="50" max="1500" step="0.1" value="175" required></div>
                <div class="fc-field"><label for="bmi-waist">Waist circumference (in, optional)</label><input type="number" inputmode="decimal" id="bmi-waist" min="15" max="220" step="0.25" placeholder="e.g. 34 (at navel / midpoint)"></div>
                <div class="fc-field" id="bmi-ft-wrap"><label for="bmi-ft">Height (feet)</label><input type="number" inputmode="numeric" id="bmi-ft" min="3" max="8" step="1" value="5" required></div>
                <div class="fc-field" id="bmi-in-wrap"><label for="bmi-in">Height (inches)</label><input type="number" inputmode="decimal" id="bmi-in" min="0" max="11.9" step="0.5" value="7"></div>
                <div class="fc-field" id="bmi-cm-wrap" hidden><label for="bmi-cm">Height (cm)</label><input type="number" inputmode="decimal" id="bmi-cm" min="100" max="250" step="0.5" value="170"></div>
              </div>
              <div class="fc-form-actions">
                <button class="fc-btn-primary" type="submit">Calculate BMI &amp; WHtR</button>
                <span class="fc-privacy-badge">100% browser-local · Optional local trend log</span>
              </div>
            </form>`,
    guideHtml: `<h2>Why clinicians now pair Body Mass Index with Waist-to-Height Ratio</h2>
            <p>Body Mass Index (BMI)—originally formulated as the Quetelet Index in the 1830s for population statistics—divides total body mass in kilograms by height in meters squared. Because it requires only a scale and a stadiometer, BMI remains the universal first-line screening index in epidemiology, primary care records, and GLP-1 or bariatric insurance eligibility criteria (commonly BMI ≥ 30, or ≥ 27 with a weight-related comorbidity).</p>
            <p>As an individual diagnostic tool, however, BMI has two well-documented blind spots. First, it cannot distinguish dense skeletal muscle from adipose tissue: a resistance-trained athlete at 5'9" and 195 pounds with 13% body fat registers an "Overweight" BMI of 28.8 despite optimal metabolic health. Second—and far more common clinically—BMI misses <strong>normal-weight central adiposity</strong>. An adult with low muscle mass and elevated visceral fat stored around the liver and pancreas can sit inside a "Normal" BMI of 23.8 while exhibiting elevated HOMA-IR insulin resistance, high triglycerides, and prediabetic A1C.</p>

            <h3>The 0.50 Waist-to-Height Ratio rule</h3>
            <p>To solve BMI's inability to detect abdominal visceral fat, the UK National Institute for Health and Care Excellence (NICE) updated its adult obesity identification guidelines to include <strong>Waist-to-Height Ratio (WHtR)</strong> for adults with a BMI under 35. Unlike fixed waist cutoffs (40 inches for men, 35 inches for women) that penalize tall individuals and miss shorter adults, dividing waist circumference by height scales proportionally across stature, sex, and ethnicity.</p>
            <div class="fc-formula-box">
              <strong>Adult BMI &amp; Waist-to-Height Ratio Equations</strong>
              <p>BMI (Metric) = Weight (kg) ÷ [Height (m)]²</p>
              <p>BMI (US Imperial) = 703 × Weight (lb) ÷ [Height (in)]²</p>
              <p>Waist-to-Height Ratio (WHtR) = Waist Circumference ÷ Height (in matching units)</p>
            </div>
            <p>To measure waist circumference reproducibly at home, stand upright, locate the midpoint halfway between the bottom of your lowest rib and the top of your hip bone (iliac crest)—roughly near navel level for most people—wrap a flexible non-stretch tape parallel to the floor without indenting the skin, and read the measurement at the end of a relaxed normal exhale.</p>

            <h3>Why WHO and ADA use lower BMI action points for Asian populations</h3>
            <p>Epidemiological cohorts across East Asian, Southeast Asian, and South Asian populations consistently show higher visceral fat percentage, liver fat accumulation, and type 2 diabetes incidence at significantly lower BMI values than European-ancestry cohorts. In response, a World Health Organization expert consultation and the American Diabetes Association (ADA) established lower metabolic screening action thresholds—flagging <strong>BMI ≥ 23.0 kg/m²</strong> (rather than 25.0) for overweight/diabetes screening in Asian adults, and <strong>BMI ≥ 27.5 kg/m²</strong> as high cardiometabolic obesity risk.</p>
            <div id="reference" class="fc-ref-table" role="region" aria-labelledby="bmi-cutoffs-caption" tabindex="0">
              <table>
                <caption id="bmi-cutoffs-caption">Adult BMI Screening Categories (Standard WHO/CDC vs. WHO Asian Action Cutoffs) &amp; NICE WHtR Bands</caption>
                <thead><tr><th scope="col">Screening Category</th><th scope="col">Standard WHO / CDC BMI</th><th scope="col">WHO Asian Metabolic BMI</th><th scope="col">NICE Waist-to-Height Ratio</th><th scope="col">Suggested Clinical Follow-Up</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Underweight</th><td>Below 18.5</td><td>Below 18.5</td><td>N/A</td><td>Assess nutritional sufficiency, unintentional weight loss, or bone density</td></tr>
                  <tr><th scope="row">Healthy / Lower Risk</th><td>18.5 – 24.9</td><td>18.5 – 22.9</td><td>0.40 – 0.49</td><td>Maintain regular resistance + aerobic activity; check routine labs per age</td></tr>
                  <tr><th scope="row">Overweight / Increased Risk</th><td>25.0 – 29.9</td><td>23.0 – 27.4</td><td>0.50 – 0.59</td><td>Check fasting glucose, A1C, lipid panel, blood pressure, and waist trend</td></tr>
                  <tr><th scope="row">Obesity Class I / High Risk</th><td>30.0 – 34.9</td><td>27.5 – 32.4</td><td>0.60 or above</td><td>Comprehensive cardiometabolic evaluation; discuss structured nutrition &amp; medical options</td></tr>
                  <tr><th scope="row">Obesity Class II &amp; III</th><td>35.0 and above</td><td>32.5 and above</td><td>0.60 or above</td><td>Multidisciplinary medical weight and cardiometabolic risk management</td></tr>
                </tbody>
              </table>
            </div>

            <h3>Looking beyond the scale: labs and aging considerations</h3>
            <p>A single height-to-weight ratio never tells the full story of metabolic health. Two individuals sharing a BMI of 27.5 can have completely opposite risk profiles depending on sleep quality, cardiorespiratory fitness, muscle mass, and visceral fat distribution. When evaluating whether a borderline BMI warrants intervention, clinicians look at concrete biomarkers: Hemoglobin A1C, fasting glucose and insulin (HOMA-IR), triglyceride-to-HDL cholesterol ratio, resting blood pressure, and liver enzymes (ALT/AST).</p>
            <p>Age also shifts how clinicians interpret lower BMI readings. In adults over age 65, involuntary loss of skeletal muscle and bone mineral density (osteosarcopenia) can pull scale weight down into a seemingly "optimal" BMI of 20 or 21 while masking frailty, fall risk, and declining metabolic reserve. Geriatric nutrition guidelines therefore emphasize preserving grip strength, walking speed, sufficient daily protein intake, and stable waist-to-height proportions rather than pursuing aggressive scale-weight reductions in older adulthood.</p>`,
    faqs: [
      ['Can this adult BMI calculator be used for children, teens, or pregnancy?', 'No. Children and adolescents aged 2 to 19 are evaluated using age- and sex-specific CDC or WHO BMI-for-age percentiles because healthy body composition shifts throughout growth. Pregnancy also invalidates standard adult BMI categories; clinicians use pre-pregnancy BMI only to guide gestational weight-gain ranges.'],
      ['What if my BMI is Overweight (26–28) but my Waist-to-Height Ratio is under 0.50?', 'That pattern is very common in people who lift weights or carry heavier lower-body musculature without excess abdominal visceral fat. When WHtR is under 0.50 and blood pressure, lipids, and A1C are healthy, elevated BMI rarely reflects central metabolic risk.'],
      ['What if my BMI is Normal (22–24) but my Waist-to-Height Ratio is above 0.50?', 'This pattern—often called central adiposity at normal weight—carries higher risk for insulin resistance and fatty liver than BMI alone suggests. Ask your clinician about fasting metabolic labs and focus on resistance training plus protein sufficiency rather than aggressive crash dieting.'],
      ['Why do GLP-1 prescriptions still rely on BMI cutoffs like 27 or 30?', 'FDA labeling and insurance formularies for weight-management medications (such as Wegovy and Zepbound) were approved around clinical trial inclusion criteria of BMI ≥ 30 kg/m², or BMI ≥ 27 kg/m² with at least one weight-related condition such as hypertension, dyslipidemia, or obstructive sleep apnea.'],
      ['How often should I measure BMI and waist circumference?', 'Checking every 2 to 4 weeks under consistent morning conditions (after using the restroom and before breakfast) captures meaningful tissue changes while filtering out daily water and digestive volume shifts.'],
    ],
    citationsHtml: `<li><a href="https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html" rel="noopener noreferrer" target="_blank">U.S. Centers for Disease Control and Prevention (CDC) — Adult BMI Categories</a></li>
                <li><a href="https://pubmed.ncbi.nlm.nih.gov/14726171/" rel="noopener noreferrer" target="_blank">WHO Expert Consultation, Appropriate body-mass index for Asian populations and its implications for policy</a> (<em>The Lancet</em>, 2004)</li>
                <li><a href="https://www.nice.org.uk/guidance/ng246" rel="noopener noreferrer" target="_blank">UK National Institute for Health and Care Excellence (NICE) — Overweight and Obesity Management (Waist-to-Height Ratio Guidance)</a></li>
                <li><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3250069/" rel="noopener noreferrer" target="_blank">Ashwell M, Gunn P &amp; Gibson S, Waist-to-height ratio is a better screening tool than waist circumference and BMI for adult cardiometabolic risk factors</a> (<em>Obes Rev</em>, 2012)</li>`,
    disclaimerText: 'BMI and Waist-to-Height Ratio are population screening tools for non-pregnant adults aged 18+ and cannot diagnose obesity-related disease or replace clinical examination.',
    relatedLinks: [
      ['/calculators/homa-ir-calculator/', 'HOMA-IR Insulin Resistance'],
      ['/calculators/a1c-to-eag-calculator/', 'A1C to eAG Converter'],
      ['/calculators/tdee-calculator/', 'TDEE Calorie Calculator'],
    ],
  });

  // 3D. Daily Macro Calculator
  const macroHtml = renderCalculatorPage({
    slug: 'macro-calculator',
    shortName: 'Macro Calculator',
    appName: 'Daily Macro & Calorie Deficit Calculator',
    title: 'Macro Calculator — Protein, Carbs & Fat by Goal (Weight-Anchored) | Health Toolkit Lab',
    description: 'Calculate daily protein, carbohydrate, fat, and fiber targets in grams for fat loss, body recomposition, blood-sugar-friendly lower-carb eating, or lean muscle gain.',
    artKey: 'macro',
    sideHeading: 'Grams beat fixed ratios',
    sideCopy: 'Instead of rigid 40/30/30 percentages, this tool anchors protein and essential fats to reference body weight first, then allocates carbohydrates to match your calorie goal.',
    jumps: [
      ['#guide', 'How weight-based macros work'],
      ['#reference', 'Macro ranges by goal'],
      ['#questions', 'Frequently asked questions'],
    ],
    idPrefix: 'macro',
    initModule: 'calc-macro.js',
    initFn: 'initMacroCalculator',
    formHtml: `<p>Build daily and per-meal protein, carbohydrate, fat, and fiber targets anchored to body weight rather than one-size-fits-all percentage splits.</p>
            <noscript>Enable JavaScript to run this calculator. The nutrition guide and macro range table below work without it.</noscript>
            <form id="macro-form" autocomplete="off">
              <div class="fc-grid-2">
                <div class="fc-field"><label for="macro-unit">Measurement units</label><select id="macro-unit"><option value="imperial" selected>US / Imperial (lb, ft/in)</option><option value="metric">Metric (kg, cm)</option></select></div>
                <div class="fc-field"><label for="macro-sex">Biological sex</label><select id="macro-sex"><option value="female" selected>Female</option><option value="male">Male</option></select></div>
                <div class="fc-field"><label for="macro-age">Age (years)</label><input type="number" inputmode="numeric" id="macro-age" min="18" max="100" step="1" value="36" required></div>
                <div class="fc-field"><label for="macro-weight">Body weight (lb)</label><input type="number" inputmode="decimal" id="macro-weight" min="50" max="1500" step="0.1" value="175" required></div>
                <div class="fc-field" id="macro-ft-wrap"><label for="macro-ft">Height (feet)</label><input type="number" inputmode="numeric" id="macro-ft" min="3" max="8" step="1" value="5" required></div>
                <div class="fc-field" id="macro-in-wrap"><label for="macro-in">Height (inches)</label><input type="number" inputmode="decimal" id="macro-in" min="0" max="11.9" step="0.5" value="6"></div>
                <div class="fc-field" id="macro-cm-wrap" hidden><label for="macro-cm">Height (cm)</label><input type="number" inputmode="decimal" id="macro-cm" min="100" max="250" step="0.5" value="168"></div>
                <div class="fc-field"><label for="macro-activity">Weekly activity level</label><select id="macro-activity">
                  <option value="sedentary">Sedentary (&lt; 5,000 steps/day)</option>
                  <option value="light">Lightly active (1–3 workouts/wk)</option>
                  <option value="moderate" selected>Moderately active (3–5 workouts/wk)</option>
                  <option value="active">Very active (6–7 hard workouts/wk)</option>
                </select></div>
                <div class="fc-field"><label for="macro-goal">Primary calorie goal</label><select id="macro-goal">
                  <option value="cut" selected>Moderate fat loss (−20% deficit)</option>
                  <option value="mild_cut">Gentle fat loss (−10% deficit)</option>
                  <option value="recomp">Body recomposition (−5%, higher protein)</option>
                  <option value="maintain">Weight maintenance (100% TDEE)</option>
                  <option value="lean_gain">Lean muscle gain (+10% surplus)</option>
                </select></div>
                <div class="fc-field"><label for="macro-style">Carbohydrate vs. fat preference</label><select id="macro-style">
                  <option value="balanced" selected>Balanced mixed diet (~30% fat)</option>
                  <option value="low_carb">Lower-carb / blood-sugar friendly (~40% fat)</option>
                  <option value="high_carb">Higher-carb training performance (~24% fat)</option>
                </select></div>
                <div class="fc-field"><label for="macro-meals">Meals per day</label><select id="macro-meals">
                  <option value="3" selected>3 meals per day</option>
                  <option value="4">4 meals / mini-meals per day</option>
                  <option value="5">5 smaller feedings per day</option>
                </select></div>
              </div>
              <div class="fc-form-actions">
                <button class="fc-btn-primary" type="submit">Calculate daily macros</button>
                <span class="fc-privacy-badge">100% browser-local · Save macro targets locally</span>
              </div>
            </form>`,
    guideHtml: `<h2>Why body-weight-anchored macros outperform fixed 40/30/30 percentage splits</h2>
            <p>Many older macro calculators simply slice your daily calorie budget into fixed percentages—such as 40% carbohydrates, 30% protein, and 30% fat. While percentages look tidy on a pie chart, human physiology does not regulate structural amino acids or essential fatty acids by calorie percentages. Someone eating 3,200 calories on a 30% protein split gets forced into 240 grams of protein they rarely need, whereas a smaller person cutting at 1,350 calories gets dropped to just 101 grams—often right when a steeper calorie deficit actually increases per-kilogram protein requirements to protect lean tissue.</p>
            <p>Sports nutritionists and registered dietitians build macronutrient plans from the ground up using <strong>Atwater energy equivalents</strong>—4 calories per gram of protein, 4 calories per gram of carbohydrate, and 9 calories per gram of dietary fat—in three sequential steps:</p>
            <div class="fc-formula-box">
              <strong>3-Step Weight-Anchored Macronutrient Method</strong>
              <p><strong>1. Anchor Protein:</strong> 1.6–1.75 g per kg of reference body weight (4 kcal/g)</p>
              <p><strong>2. Protect Essential Fat Floor:</strong> 24%–40% of target kcal, never below 0.65 g/kg (9 kcal/g)</p>
              <p><strong>3. Allocate Remaining Energy to Carbs:</strong> (Target kcal − Protein kcal − Fat kcal) ÷ 4</p>
            </div>
            <p>When BMI exceeds 30, multiplying total scale weight directly by 1.75 g/kg overestimates lean mass demands. Just like our dedicated GLP-1 protein planner, this calculator automatically transitions above BMI 30 to an adjusted reference weight so your daily protein target stays practical, digestible, and aligned with lean tissue mass.</p>

            <h3>Matching carbohydrate and fat shares to blood sugar and training volume</h3>
            <p>Once total calories and daily protein are held constant, metabolic ward trials show that overall fat loss over 6 to 12 months is virtually identical across moderate-carb and lower-carb fat-to-carbohydrate ratios—provided adherence remains strong. However, your day-to-day hunger, post-meal glucose swings, and gym performance feel very different across macro styles:</p>
            <ul>
              <li><strong>Lower-carb / blood-sugar-friendly split (~40% fat):</strong> Trims total daily carbohydrate load while pairing meals with unsaturated fats (olive oil, avocado, nuts, salmon) and viscous fiber. Many adults with elevated HOMA-IR, prediabetes, or afternoon reactive energy crashes find lower glycemic load meals keep hunger quieter.</li>
              <li><strong>Balanced mixed split (~30% fat):</strong> Leaves ample room for fruit, oats, legumes, potatoes, and whole grains alongside olive oil, eggs, and dairy—the easiest split for family meals and long-term adherence.</li>
              <li><strong>Higher-carb training split (~24% fat):</strong> Prioritizes muscle glycogen replenishment for lifters performing high-volume resistance sessions, CrossFit, running, or Zone 2 endurance training four or more days per week, while still honoring the 0.65 g/kg minimum dietary fat floor needed for steroid hormone synthesis and fat-soluble vitamins A, D, E, and K.</li>
            </ul>

            <div id="reference" class="fc-ref-table" role="region" aria-labelledby="macro-ranges-caption" tabindex="0">
              <table>
                <caption id="macro-ranges-caption">Evidence-Based Daily Macronutrient &amp; Fiber Guidelines by Goal</caption>
                <thead><tr><th scope="col">Primary Goal</th><th scope="col">Calorie Target vs. TDEE</th><th scope="col">Protein (g / kg ref. weight)</th><th scope="col">Dietary Fat Floor</th><th scope="col">Carbohydrates &amp; Fiber Focus</th></tr></thead>
                <tbody>
                  <tr><th scope="row">Moderate Fat Loss</th><td>−20% deficit</td><td>1.6 – 1.8 g/kg</td><td>≥ 0.65 g/kg (25%–40% kcal)</td><td>High-volume vegetables, berries, legumes; ≥ 14 g fiber per 1,000 kcal</td></tr>
                  <tr><th scope="row">Gentle Fat Loss</th><td>−10% deficit</td><td>1.6 – 1.7 g/kg</td><td>25%–35% of calories</td><td>Steady pre/post-workout carbs to preserve training intensity</td></tr>
                  <tr><th scope="row">Body Recomposition</th><td>−5% to Maintenance</td><td>1.7 – 2.0 g/kg</td><td>25%–30% of calories</td><td>Distribute 25–40 g protein across 3–4 feedings + progressive lifting</td></tr>
                  <tr><th scope="row">Metabolic Maintenance</th><td>100% of TDEE</td><td>1.4 – 1.6 g/kg</td><td>25%–35% of calories</td><td>Prioritize minimally processed low-to-medium glycemic load staples</td></tr>
                  <tr><th scope="row">Lean Muscle Gain</th><td>+10% surplus</td><td>1.6 – 1.8 g/kg</td><td>20%–30% of calories</td><td>Surplus directed mainly to carbohydrates to fuel progressive overload</td></tr>
                </tbody>
              </table>
            </div>

            <h3>Practical tracking accuracy without obsession</h3>
            <p>You do not need to hit every gram to zero decimal places for a macro plan to work. Aiming within <strong>±5 to 10 grams of your protein and fat targets</strong>—or keeping weekly average calories within ±100 kcal of your goal—delivers the same physiological result as perfectionism with a fraction of the stress. Remember that nutrition labels round values and dietary fiber contributes roughly 1.5 to 2 kcal/g from colonic fermentation rather than 4 full calories, so staying consistent with the same tracking method matters far more than chasing exact single-gram precision.</p>`,
    faqs: [
      ['Should I track net carbs or total carbs in my macro budget?', 'If you use a standard calorie-and-macro tracker, log total carbohydrates as listed on the label because total calorie counts already include fiber. If you are specifically monitoring post-meal blood glucose impact, check net carbs and portion Glycemic Load in our Meal Glycemic Load Calculator while still meeting at least 25–35 grams of daily fiber.'],
      ['What if I hit my calorie target and my protein target, but carbs and fats swap slightly day to day?', 'For body weight and lean mass retention, total calories and daily protein account for the vast majority of your results. Letting carbs run 20 grams higher on a lifting day and fats run ~9 grams lower (an equal 80-calorie trade) is completely fine as long as average dietary fat does not stay chronically below ~0.6 g/kg.'],
      ['Should I weigh meat and grains raw or cooked?', 'Either method works if you match the database entry, but weighing ingredients raw (dry oats, dry rice, raw chicken breast) is more consistent because cooking water evaporation changes cooked weight by 20% to 35% depending on pan heat and cook time.'],
      ['Is high protein harmful to healthy kidneys?', 'In adults with normal renal function, meta-analyses and ISSN position stands find no evidence that intakes of 1.6 to 2.2 g/kg harm kidney function. However, anyone with diagnosed chronic kidney disease (CKD), reduced eGFR, or albuminuria must follow the specific protein target prescribed by their nephrologist or renal dietitian.'],
      ['How do I adjust macros if I am taking a GLP-1 medication and cannot finish my calories?', 'When appetite is suppressed on semaglutide or tirzepatide, treat your daily protein target and 25g+ fiber/hydration floor as top priorities first. Use our dedicated GLP-1 Daily Protein Calculator to split protein into smaller, low-volume servings that are gentle on digestion.'],
    ],
    citationsHtml: `<li><a href="https://pubmed.ncbi.nlm.nih.gov/28642676/" rel="noopener noreferrer" target="_blank">Jäger R et al., International Society of Sports Nutrition Position Stand: protein and exercise</a> (<em>J Int Soc Sports Nutr</em>, 2017)</li>
                <li><a href="https://pubmed.ncbi.nlm.nih.gov/28765272/" rel="noopener noreferrer" target="_blank">Morton RW et al., Systematic review and meta-analysis of protein supplementation on resistance training-induced gains</a> (<em>Br J Sports Med</em>, 2018)</li>
                <li><a href="https://www.dietaryguidelines.gov/" rel="noopener noreferrer" target="_blank">U.S. Departments of Agriculture and Health &amp; Human Services — Dietary Guidelines for Americans (AMDR &amp; Fiber Benchmarks)</a></li>
                <li><a href="https://fdc.nal.usda.gov/" rel="noopener noreferrer" target="_blank">USDA FoodData Central — Atwater Specific &amp; General Energy Factors</a></li>`,
    disclaimerText: 'Macronutrient targets are general educational estimates for healthy adults. Individuals with diabetes, kidney disease, eating disorders, or pregnancy require individualized medical nutrition therapy.',
    relatedLinks: [
      ['/calculators/tdee-calculator/', 'TDEE Calorie Calculator'],
      ['/calculators/glp1-protein-calculator/', 'GLP-1 Daily Protein'],
      ['/calculators/glycemic-load-calculator/', 'Meal Glycemic Load'],
    ],
  });

  ensureWrite('calculators/tdee-calculator/index.html', tdeeHtml);
  ensureWrite('calculators/bmr-calculator/index.html', bmrHtml);
  ensureWrite('calculators/bmi-calculator/index.html', bmiHtml);
  ensureWrite('calculators/macro-calculator/index.html', macroHtml);
}

// ---------------------------------------------------------------------------
// 4. Homepage (/index.html), Calculators Hub (/calculators/index.html), 5 Legal Pages & 404.html
// ---------------------------------------------------------------------------
const FLAGSHIP_CARDS = [
  {
    group: 'metabolic',
    slug: 'glp1-protein-calculator',
    art: 'glp1',
    pill: 'Protein planning',
    title: 'GLP-1 Daily Protein',
    desc: 'Estimate lean-mass-protecting daily protein, 3- vs 4-meal splits, and hydration for low-appetite days.',
    cta: 'Calculate protein',
  },
  {
    group: 'metabolic',
    slug: 'homa-ir-calculator',
    art: 'homa',
    pill: 'Fasting labs',
    title: 'HOMA-IR',
    desc: 'Calculate fasting insulin resistance from glucose and insulin labs in mg/dL, mmol/L, µU/mL, or pmol/L.',
    cta: 'Check HOMA-IR',
  },
  {
    group: 'metabolic',
    slug: 'a1c-to-eag-calculator',
    art: 'a1c',
    pill: 'Blood glucose',
    title: 'A1C to eAG',
    desc: 'Convert Hemoglobin A1C (%) to estimated Average Glucose in mg/dL and mmol/L—or work back to A1C.',
    cta: 'Convert A1C',
  },
  {
    group: 'metabolic',
    slug: 'glycemic-load-calculator',
    art: 'gl',
    pill: 'Meal planning',
    title: 'Meal Glycemic Load',
    desc: 'Build a meal food-by-food and compare net carbohydrates and total glycemic load by real portion size.',
    cta: 'Build a meal',
  },
  {
    group: 'body',
    slug: 'tdee-calculator',
    art: 'tdee',
    pill: 'Daily calories',
    title: 'TDEE Calculator',
    desc: 'Estimate maintenance calories and sustainable fat-loss targets with Mifflin-St Jeor or Katch-McArdle.',
    cta: 'Calculate TDEE',
  },
  {
    group: 'body',
    slug: 'macro-calculator',
    art: 'macro',
    pill: 'Nutrition split',
    title: 'Daily Macro Calculator',
    desc: 'Anchor protein and essential fats to body weight for fat loss, lower-carb blood sugar balance, or recomp.',
    cta: 'Plan macros',
  },
  {
    group: 'body',
    slug: 'bmr-calculator',
    art: 'bmr',
    pill: 'Resting baseline',
    title: 'BMR Calculator',
    desc: 'Compare 24-hour and hourly resting burn across Mifflin-St Jeor, Harris-Benedict, and Katch-McArdle.',
    cta: 'Compare BMR',
  },
  {
    group: 'body',
    slug: 'bmi-calculator',
    art: 'bmi',
    pill: 'Body screening',
    title: 'BMI & Waist-to-Height',
    desc: 'Screen adult BMI alongside NICE Waist-to-Height Ratio (< 0.50) and WHO Asian metabolic cutoffs.',
    cta: 'Check BMI & WHtR',
  },
];

function renderCardGrid(cards, headingTag = 'h2') {
  return cards
    .map(
      (c) => `<a class="fc-featured-card" href="/calculators/${c.slug}/">
            <div class="fc-art fc-art-${c.art}"><img src="/assets/art/${c.art}.svg" alt="" width="180" height="110"></div>
            <div class="fc-card-content">
              <span class="fc-pill">${c.pill}</span>
              <${headingTag}>${c.title}</${headingTag}>
              <p>${c.desc}</p>
              <span class="fc-card-link">${c.cta} <span aria-hidden="true">→</span></span>
            </div>
          </a>`
    )
    .join('\n          ');
}

function buildHomepageAndDirectory() {
  const metabolicCards = FLAGSHIP_CARDS.filter((c) => c.group === 'metabolic');
  const bodyCards = FLAGSHIP_CARDS.filter((c) => c.group === 'body');

  const homeSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${BASE}/#website`,
        url: `${BASE}/`,
        name: 'Health Toolkit Lab',
        inLanguage: 'en',
      },
      {
        '@type': 'WebPage',
        '@id': `${BASE}/#webpage`,
        url: `${BASE}/`,
        name: 'Metabolic, GLP-1 & Body Composition Calculators | Health Toolkit Lab',
        description: 'Evidence-informed calculators for GLP-1 daily protein, HOMA-IR insulin resistance, A1C to eAG conversion, meal glycemic load, TDEE, BMR, BMI, and weight-anchored macros.',
        isPartOf: { '@id': `${BASE}/#website` },
        inLanguage: 'en',
      },
    ],
  };

  const homeHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Metabolic, GLP-1 &amp; Body Composition Calculators | Health Toolkit Lab</title>
    <meta name="description" content="Evidence-informed calculators for GLP-1 daily protein, HOMA-IR insulin resistance, A1C to eAG conversion, meal glycemic load, TDEE, BMR, BMI &amp; waist-to-height ratio, and macros.">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <link rel="canonical" href="${BASE}/">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Health Toolkit Lab">
    <meta property="og:locale" content="en_US">
    <meta property="og:title" content="Metabolic, GLP-1 &amp; Body Composition Calculators | Health Toolkit Lab">
    <meta property="og:description" content="Evidence-informed calculators for GLP-1 daily protein, HOMA-IR, A1C to eAG, meal glycemic load, TDEE, BMR, BMI, and macros. 100% private in your browser.">
    <meta property="og:url" content="${BASE}/">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="Metabolic, GLP-1 &amp; Body Composition Calculators | Health Toolkit Lab">
    <meta name="twitter:description" content="Evidence-informed calculators for GLP-1 protein, HOMA-IR, A1C to eAG, glycemic load, TDEE, and macros.">
    <link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
    <script type="application/ld+json">
${escapeJson(homeSchema)}
    </script>
    <link rel="stylesheet" href="/assets/styles.css?v=${ASSET_VER}">
    <link rel="stylesheet" href="/assets/css/turnaround-tools.css?v=${ASSET_VER}">
  </head>
  <body class="fc-page">
    <header class="topbar">
      <div class="shell">
        <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span>Health Toolkit Lab</span></a>
        <nav class="nav-links" aria-label="Primary">
          <a href="/">Home</a>
          <a href="/calculators/">All calculators</a>
          <a href="/disclaimer/">Disclaimer</a>
        </nav>
      </div>
    </header>
    <main>
      <section class="hero fc-featured-section shell" aria-labelledby="featured-title">
        <span class="eyebrow">100% Browser-Local · Peer-Reviewed Equations · No Sign-Up</span>
        <h1 id="featured-title">Metabolic, GLP-1 &amp; Energy Calculators</h1>
        <p class="fc-lead">Make sense of fasting lab numbers, protect lean muscle during weight loss, and plan realistic calorie and macro targets—with optional local browser logs you can print for clinic visits.</p>
        <div class="fc-featured-grid">
          ${renderCardGrid(metabolicCards, 'h2')}
        </div>
      </section>

      <section class="section-wrap">
        <div class="shell">
          <section class="fc-featured-section" style="padding-top:8px;" aria-labelledby="core-body-title">
            <h2 id="core-body-title" class="section-title">Core Energy &amp; Body Composition Tools</h2>
            <p class="fc-lead">Pair metabolic lab context with evidence-based resting expenditure, daily calorie budgets, weight-anchored macros, and central adiposity screening.</p>
            <div class="fc-featured-grid">
              ${renderCardGrid(bodyCards, 'h3')}
            </div>
          </section>
        </div>
      </section>

      <section class="section-wrap">
        <div class="shell">
          <section class="section full panel">
            <h2>Why Health Toolkit Lab is built differently</h2>
            <div class="article-grid">
              <article class="article-card">
                <strong>Transparent peer-reviewed equations</strong>
                <p>Every calculator cites the exact published formula—such as Matthews HOMA1 (1985), ADA ADAG (2008), Mifflin-St Jeor (1990), Katch-McArdle, and NICE Waist-to-Height guidelines—alongside its clinical limits.</p>
                <a class="tool-card-link" href="/about/">Read our methodology →</a>
              </article>
              <article class="article-card">
                <strong>Private local logs &amp; doctor PDFs</strong>
                <p>No account walls or cloud uploads. Optional saved readings stay exclusively inside your browser's local storage so you can plot trends, export CSVs, or print a clean single-page lab log.</p>
                <a class="tool-card-link" href="/privacy/">Review local privacy →</a>
              </article>
              <article class="article-card">
                <strong>Clear non-diagnostic boundaries</strong>
                <p>Calculator outputs help you prepare better questions for your physician or registered dietitian—never to self-diagnose conditions or alter prescribed medication doses.</p>
                <a class="tool-card-link" href="/disclaimer/">Read medical disclaimer →</a>
              </article>
            </div>
          </section>
        </div>
      </section>
    </main>
    <script src="/assets/site.js?v=${ASSET_VER}"></script>
  </body>
</html>
`;

  const dirSchema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${BASE}/calculators/#webpage`,
        url: `${BASE}/calculators/`,
        name: 'All Metabolic, GLP-1 & Body Composition Calculators | Health Toolkit Lab',
        description: 'Browse all 8 peer-reviewed calculators for GLP-1 protein planning, HOMA-IR, A1C to eAG conversion, meal glycemic load, TDEE, BMR, BMI & waist-to-height ratio, and macros.',
        inLanguage: 'en',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE}/` },
          { '@type': 'ListItem', position: 2, name: 'All calculators', item: `${BASE}/calculators/` },
        ],
      },
    ],
  };

  const dirHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>All Metabolic, GLP-1 &amp; Body Composition Calculators | Health Toolkit Lab</title>
    <meta name="description" content="Browse all 8 evidence-informed calculators: GLP-1 daily protein, HOMA-IR insulin resistance, A1C to eAG, meal glycemic load, TDEE, BMR, BMI &amp; waist-to-height ratio, and macros.">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <link rel="canonical" href="${BASE}/calculators/">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Health Toolkit Lab">
    <meta property="og:locale" content="en_US">
    <meta property="og:title" content="All Metabolic, GLP-1 &amp; Body Composition Calculators">
    <meta property="og:description" content="Browse all 8 evidence-informed calculators with published equations, reference tables, and private local tracking.">
    <meta property="og:url" content="${BASE}/calculators/">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="All Metabolic, GLP-1 &amp; Body Composition Calculators">
    <meta name="twitter:description" content="Browse all 8 evidence-informed calculators with published equations, reference tables, and private local tracking.">
    <link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
    <script type="application/ld+json">
${escapeJson(dirSchema)}
    </script>
    <link rel="stylesheet" href="/assets/styles.css?v=${ASSET_VER}">
    <link rel="stylesheet" href="/assets/css/turnaround-tools.css?v=${ASSET_VER}">
  </head>
  <body class="fc-page">
    <header class="topbar">
      <div class="shell">
        <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span>Health Toolkit Lab</span></a>
        <nav class="nav-links" aria-label="Primary">
          <a href="/">Home</a>
          <a href="/calculators/">All calculators</a>
          <a href="/disclaimer/">Disclaimer</a>
        </nav>
      </div>
    </header>
    <main class="shell fc-directory">
      <h1>All Metabolic &amp; Body Composition Calculators</h1>
      <p class="fc-lead">Every calculator below includes peer-reviewed equations, static clinical reference tables, and optional browser-only tracking—with zero account sign-up.</p>

      <section class="fc-featured-section" aria-labelledby="featured-metabolic">
        <h2 id="featured-metabolic">Metabolic, Glucose &amp; GLP-1 Tools</h2>
        <div class="fc-featured-grid">
          ${renderCardGrid(metabolicCards, 'h3')}
        </div>
      </section>

      <section class="fc-featured-section" aria-labelledby="featured-body">
        <h2 id="featured-body">Energy Expenditure, Macros &amp; Body Screening</h2>
        <div class="fc-featured-grid">
          ${renderCardGrid(bodyCards, 'h3')}
        </div>
      </section>
    </main>
    <script src="/assets/site.js?v=${ASSET_VER}"></script>
  </body>
</html>
`;

  ensureWrite('index.html', homeHtml);
  ensureWrite('calculators/index.html', dirHtml);
}

function renderLegalPage({ slug, title, description, bodyHtml }) {
  const canonical = `${BASE}/${slug}/`;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: title,
        description,
        inLanguage: 'en',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE}/` },
          { '@type': 'ListItem', position: 2, name: title, item: canonical },
        ],
      },
    ],
  };

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title} | Health Toolkit Lab</title>
    <meta name="description" content="${description}">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <link rel="canonical" href="${canonical}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Health Toolkit Lab">
    <meta property="og:locale" content="en_US">
    <meta property="og:title" content="${title} | Health Toolkit Lab">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${canonical}">
    <link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
    <script type="application/ld+json">
${escapeJson(schema)}
    </script>
    <link rel="stylesheet" href="/assets/styles.css?v=${ASSET_VER}">
    <link rel="stylesheet" href="/assets/css/turnaround-tools.css?v=${ASSET_VER}">
  </head>
  <body class="fc-page">
    <header class="topbar">
      <div class="shell">
        <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span>Health Toolkit Lab</span></a>
        <nav class="nav-links" aria-label="Primary">
          <a href="/">Home</a>
          <a href="/calculators/">All calculators</a>
          <a href="/disclaimer/">Disclaimer</a>
        </nav>
      </div>
    </header>
    <main class="shell section-wrap" style="padding-top:28px;">
      <section class="legal panel">
        ${bodyHtml}
        <p class="legal-updated">Last updated: December 24, 2026</p>
        <p><a href="/">← Back to home</a></p>
      </section>
    </main>
    <script src="/assets/site.js?v=${ASSET_VER}"></script>
  </body>
</html>
`;
}

function buildLegalAnd404() {
  ensureWrite(
    'about/index.html',
    renderLegalPage({
      slug: 'about',
      title: 'About & Editorial Methodology',
      description: 'Learn how Health Toolkit Lab selects peer-reviewed metabolic, GLP-1, and energy equations, verifies reference tables, and protects user privacy.',
      bodyHtml: `<h1>About Health Toolkit Lab</h1>
        <p>Health Toolkit Lab (<strong>fitcalcify.com</strong>) publishes focused, browser-local calculators for metabolic lab literacy, GLP-1 lean-mass nutrition planning, glycemic load comparison, and daily energy budgeting.</p>
        <section class="legal-section">
          <h2>Our Formula &amp; Citation Standards</h2>
          <ul>
            <li><strong>Published clinical equations only:</strong> Every tool states the exact peer-reviewed mathematical model it runs—including Matthews HOMA1 (<em>Diabetologia</em>, 1985), the ADA ADAG Study equation (<em>Diabetes Care</em>, 2008), Mifflin-St Jeor (<em>Am J Clin Nutr</em>, 1990), Katch-McArdle, International Glycemic Index Tables, and UK NICE Waist-to-Height screening thresholds.</li>
            <li><strong>Transparent limitations:</strong> Population equations carry individual biological variance and assay differences. Each calculator highlights where a formula does not apply (such as pregnancy, pediatric growth charts, kidney disease, or hemoglobin variants) so you can have clearer discussions with your physician or registered dietitian.</li>
            <li><strong>Privacy by architecture:</strong> Inputs are computed in your browser and never transmitted to an application database. Optional local history stays strictly in your browser profile's <code>localStorage</code> until you clear it.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>Advertising &amp; Affiliate Independence</h2>
          <ul>
            <li>To keep all calculators free and un-gated without login walls, pages may feature display advertising or clearly labeled Amazon Associates search links and optional printable PDF guides.</li>
            <li>Commercial links never alter calculator math, reference cutoffs, or clinical citations.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>Contact</h2>
          <p>Questions about formula implementation, citation updates, or feedback can be sent to <a href="mailto:mashuya29129@gmail.com">mashuya29129@gmail.com</a>.</p>
        </section>`,
    })
  );

  ensureWrite(
    'disclaimer/index.html',
    renderLegalPage({
      slug: 'disclaimer',
      title: 'Medical & Affiliate Disclaimer',
      description: 'Important non-medical educational disclaimer and FTC affiliate disclosure for Health Toolkit Lab (fitcalcify.com).',
      bodyHtml: `<h1>Medical &amp; Affiliate Disclaimer</h1>
        <p>Please read this disclaimer carefully before using any calculator, reference table, or printable log on <strong>Health Toolkit Lab (https://fitcalcify.com)</strong>.</p>
        <section class="legal-section">
          <h2>1. Not Medical Advice or Clinical Diagnosis</h2>
          <ul>
            <li>All calculators, equations, reference bands, food glycemic values, and educational articles on this site are provided strictly for <strong>general informational and educational purposes</strong>.</li>
            <li>Nothing on this website constitutes medical advice, clinical diagnosis, laboratory interpretation, treatment prescription, or medical nutrition therapy, nor does use of this site establish a clinician-patient relationship.</li>
            <li>Never start, stop, or change the dose of any prescription medication (including insulin, GLP-1 receptor agonists, or oral diabetes agents) based on an online calculator estimate. Always consult your physician, endocrinologist, pharmacist, or registered dietitian.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>2. Emergency Situations</h2>
          <ul>
            <li>If you are experiencing symptoms of severe hypoglycemia, diabetic ketoacidosis, persistent vomiting, chest pain, or any medical emergency, call 911 (or your local emergency number) immediately.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>3. Formula &amp; Food Database Limitations</h2>
          <ul>
            <li>Lab assays (particularly fasting insulin in µU/mL versus pmol/L), red blood cell lifespan factors affecting A1C, cooking methods affecting glycemic index, and individual resting metabolic rates vary substantially across individuals and laboratories.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>4. FTC Affiliate &amp; Advertising Disclosure</h2>
          <ul>
            <li>Health Toolkit Lab participates in affiliate marketing programs, including the Amazon Services LLC Associates Program. When an affiliate tag is active and you purchase products through links marked as sponsored/affiliate, we may earn a small commission at no additional cost to you.</li>
            <li>Pages may also display third-party advertisements (such as Google AdSense) when enabled.</li>
          </ul>
        </section>`,
    })
  );

  ensureWrite(
    'privacy/index.html',
    renderLegalPage({
      slug: 'privacy',
      title: 'Privacy Policy',
      description: 'Privacy Policy for Health Toolkit Lab (fitcalcify.com), covering browser-only calculator storage, cookies, analytics, and advertising.',
      bodyHtml: `<h1>Privacy Policy</h1>
        <p>Health Toolkit Lab (<strong>https://fitcalcify.com</strong>) is designed so that your personal body metrics and lab numbers remain on your own device.</p>
        <section class="legal-section">
          <h2>1. Calculator Inputs &amp; Browser Local Storage</h2>
          <ul>
            <li>All 8 calculators execute client-side in your web browser. We do not operate a user account system or store your weight, glucose, insulin, or A1C inputs on our servers.</li>
            <li>When you click "Save Result Locally", up to 50 entries per calculator are stored in your browser's <code>localStorage</code> on that specific device and browser profile. Anyone with access to your unlocked browser profile can view them until you click <strong>Clear</strong> inside the tool or clear your browser's site data.</li>
            <li>Exported CSV files and printed/saved PDFs exist solely wherever you save or share them on your device.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>2. Server Logs, Cookies &amp; Advertising</h2>
          <ul>
            <li>Our hosting and CDN provider (Cloudflare) automatically processes standard HTTP request metadata (IP address, user-agent, requested URL, and security headers) to deliver pages securely and mitigate abuse.</li>
            <li>When Google AdSense or similar third-party advertising services are active, Google and its partners may use cookies or similar identifiers to serve and measure ads in accordance with <a href="https://policies.google.com/technologies/ads" rel="noopener noreferrer" target="_blank">Google's Advertising Privacy &amp; Terms</a>. Users in applicable jurisdictions can manage ad personalization via Google Ad Settings or browser cookie controls.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>3. External Links</h2>
          <ul>
            <li>Clicking external links to PubMed, NIH, USDA, Amazon, or digital guide checkouts takes you to third-party sites governed by their respective privacy policies.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>4. Contact &amp; Privacy Inquiries</h2>
          <ul>
            <li>If you email us voluntarily at <a href="mailto:mashuya29129@gmail.com">mashuya29129@gmail.com</a>, we use your email address solely to reply to your inquiry and delete correspondence upon request.</li>
          </ul>
        </section>`,
    })
  );

  ensureWrite(
    'terms/index.html',
    renderLegalPage({
      slug: 'terms',
      title: 'Terms of Use',
      description: 'Terms of Use governing access to Health Toolkit Lab (fitcalcify.com) calculators, reference guides, and content.',
      bodyHtml: `<h1>Terms of Use</h1>
        <p>By accessing or using <strong>Health Toolkit Lab (https://fitcalcify.com)</strong>, you agree to these Terms of Use and our <a href="/disclaimer/">Medical &amp; Affiliate Disclaimer</a>.</p>
        <section class="legal-section">
          <h2>1. Permitted Educational Use</h2>
          <ul>
            <li>You may use our calculators, charts, and printable local logs free of charge for personal, non-commercial educational reference.</li>
            <li>Automated scraping, bulk republication of our editorial guides, or framing our calculators inside misleading medical-claim pages without written permission is prohibited.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>2. No Warranties &amp; Limitation of Liability</h2>
          <ul>
            <li>The site and all calculations are provided "as is" and "as available" without warranties of completeness, clinical fitness for a particular purpose, or error-free operation.</li>
            <li>To the maximum extent permitted by applicable law, Health Toolkit Lab shall not be liable for any direct, indirect, or consequential damages arising from reliance on calculator estimates or third-party links.</li>
          </ul>
        </section>
        <section class="legal-section">
          <h2>3. Updates to Terms</h2>
          <ul>
            <li>We may update these Terms periodically to reflect new tools or regulatory requirements. Continued use of the site after updates constitutes acceptance of the revised Terms.</li>
          </ul>
        </section>`,
    })
  );

  ensureWrite(
    'contact/index.html',
    renderLegalPage({
      slug: 'contact',
      title: 'Contact Us',
      description: 'Contact Health Toolkit Lab regarding formula citations, bug reports, or partnership inquiries.',
      bodyHtml: `<h1>Contact Health Toolkit Lab</h1>
        <p>We welcome feedback on calculator usability, peer-reviewed citation updates, accessibility improvements, or partnership inquiries.</p>
        <section class="legal-section">
          <h2>Email</h2>
          <ul>
            <li><strong>Editorial &amp; Technical Support:</strong> <a href="mailto:mashuya29129@gmail.com">mashuya29129@gmail.com</a></li>
          </ul>
          <p><em>Please note:</em> We cannot answer personal medical questions, interpret individual laboratory reports, or recommend medication adjustments by email. Please contact your healthcare provider for personal medical care.</p>
        </section>`,
    })
  );

  const html404 = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Page Not Found | Health Toolkit Lab</title>
    <meta name="robots" content="noindex, nofollow">
    <link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
    <link rel="stylesheet" href="/assets/styles.css?v=${ASSET_VER}">
    <link rel="stylesheet" href="/assets/css/turnaround-tools.css?v=${ASSET_VER}">
  </head>
  <body class="fc-page">
    <header class="topbar">
      <div class="shell">
        <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span>Health Toolkit Lab</span></a>
        <nav class="nav-links" aria-label="Primary">
          <a href="/">Home</a>
          <a href="/calculators/">All calculators</a>
          <a href="/disclaimer/">Disclaimer</a>
        </nav>
      </div>
    </header>
    <main class="shell section-wrap" style="padding-top:36px;">
      <section class="legal panel">
        <h1>Page not found (404)</h1>
        <p>The page you requested has moved or been retired as part of our focus on evidence-based metabolic, GLP-1, and core body composition calculators.</p>
        <p><a class="fc-btn-primary" style="display:inline-block;text-decoration:none;" href="/calculators/">Browse all 8 calculators →</a></p>
      </section>
    </main>
    <script src="/assets/site.js?v=${ASSET_VER}"></script>
  </body>
</html>
`;
  ensureWrite('404.html', html404);
}

// ---------------------------------------------------------------------------
// 5. Generate Sitemap (15 Pure-Static Canonical English URLs), _redirects & _headers
// ---------------------------------------------------------------------------
function buildSitemapAndCloudflareConfigs() {
  const routes = [
    { path: '/', priority: '1.0' },
    { path: '/calculators/', priority: '0.9' },
    { path: '/calculators/glp1-protein-calculator/', priority: '1.0' },
    { path: '/calculators/homa-ir-calculator/', priority: '1.0' },
    { path: '/calculators/a1c-to-eag-calculator/', priority: '1.0' },
    { path: '/calculators/glycemic-load-calculator/', priority: '1.0' },
    { path: '/calculators/tdee-calculator/', priority: '0.9' },
    { path: '/calculators/macro-calculator/', priority: '0.9' },
    { path: '/calculators/bmr-calculator/', priority: '0.9' },
    { path: '/calculators/bmi-calculator/', priority: '0.9' },
    { path: '/about/', priority: '0.5' },
    { path: '/disclaimer/', priority: '0.5' },
    { path: '/privacy/', priority: '0.4' },
    { path: '/terms/', priority: '0.4' },
    { path: '/contact/', priority: '0.4' },
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
    .map(
      (r) => `  <url>\n    <loc>${BASE}${r.path}</loc>\n    <lastmod>${TODAY}</lastmod>\n    <priority>${r.priority}</priority>\n  </url>`
    )
    .join('\n')}\n</urlset>\n`;
  ensureWrite('sitemap.xml', xml);

  // Build _redirects:
  // 1) Dynamic locale prefix stripping (22 rules total — well below Cloudflare's 100-dynamic-rule limit)
  const retiredLocales = ['en', 'zh', 'zh-Hans', 'es', 'fr', 'de', 'ja', 'ar', 'pt', 'ru', 'hi'];
  const redirectLines = [
    '# 1. Consolidate /en/* and all 10 retired multilingual directories to root English canonicals',
    ...retiredLocales.flatMap((loc) => [`/${loc} / 301`, `/${loc}/* /:splat 301`]),
    '',
    '# 2. Root legal .html legacy paths to clean trailing-slash directories',
    '/about.html /about/ 301',
    '/terms.html /terms/ 301',
    '/privacy.html /privacy/ 301',
    '/disclaimer.html /disclaimer/ 301',
    '/contact.html /contact/ 301',
    '',
    '# 3. Flagship & semantically matched legacy calculator slugs (.html and extensionless)',
  ];

  const slugMapping = {
    'glp1-protein-calculator': '/calculators/glp1-protein-calculator/',
    'protein-intake': '/calculators/glp1-protein-calculator/',
    'homa-ir-calculator': '/calculators/homa-ir-calculator/',
    'a1c-to-eag-calculator': '/calculators/a1c-to-eag-calculator/',
    'sugar-intake': '/calculators/a1c-to-eag-calculator/',
    'glycemic-load-calculator': '/calculators/glycemic-load-calculator/',
    'carb-intake': '/calculators/glycemic-load-calculator/',
    'fiber-intake': '/calculators/glycemic-load-calculator/',
    'portion-size': '/calculators/glycemic-load-calculator/',
    'tdee-calculator': '/calculators/tdee-calculator/',
    'tdee': '/calculators/tdee-calculator/',
    'tdee-meal-planner': '/calculators/tdee-calculator/',
    'calorie-needs': '/calculators/tdee-calculator/',
    'walking-calories': '/calculators/tdee-calculator/',
    'cycling-calories': '/calculators/tdee-calculator/',
    'bmr-calculator': '/calculators/bmr-calculator/',
    'bmr': '/calculators/bmr-calculator/',
    'bmi-calculator': '/calculators/bmi-calculator/',
    'bmi': '/calculators/bmi-calculator/',
    'waist-height-ratio': '/calculators/bmi-calculator/',
    'healthy-weight-range': '/calculators/bmi-calculator/',
    'ideal-weight': '/calculators/bmi-calculator/',
    'body-fat': '/calculators/bmi-calculator/',
    'lean-body-mass': '/calculators/bmi-calculator/',
    'body-shape': '/calculators/bmi-calculator/',
    'macro-calculator': '/calculators/macro-calculator/',
    'calorie-deficit': '/calculators/macro-calculator/',
    'calorie-surplus': '/calculators/macro-calculator/',
    'fat-intake': '/calculators/macro-calculator/',
    'meal-calorie-split': '/calculators/macro-calculator/',
    'daily-nutrition-tracker': '/calculators/macro-calculator/',
    'weekly-diet-planner': '/calculators/macro-calculator/',
    'weight-loss-timeline': '/calculators/macro-calculator/',
  };

  const keptCanonicalSlugs = new Set(FLAGSHIP_CARDS.map((c) => c.slug));

  for (const [oldSlug, target] of Object.entries(slugMapping)) {
    redirectLines.push(`/calculators/${oldSlug}.html ${target} 301`);
    if (!keptCanonicalSlugs.has(oldSlug)) {
      redirectLines.push(`/calculators/${oldSlug} ${target} 301`);
      redirectLines.push(`/calculators/${oldSlug}/ ${target} 301`);
    }
  }

  const retiredToDirectory = [
    'bedtime-calculator',
    'burnout-self-assessment',
    'caffeine-intake',
    'cheat-meal-planner',
    'conception-date-estimator',
    'cycle-length-calculator',
    'cycle-regularity-checker',
    'daily-energy-score',
    'due-date-calculator',
    'fasting-window-timer',
    'fertility-window-calculator',
    'healthy-eating-score',
    'healthy-habit-score',
    'heart-rate-zones',
    'hydration-level-checker',
    'intermittent-fasting',
    'jet-lag-recovery',
    'nap-calculator',
    'one-rep-max',
    'ovulation-calculator',
    'period-calculator',
    'pms-symptom-tracker',
    'pregnancy-week-calculator',
    'pregnancy-weight-gain-calculator',
    'running-pace',
    'screen-time-health-risk',
    'sitting-time-risk',
    'sleep-consistency-tracker',
    'sleep-cycle',
    'sleep-debt',
    'sodium-intake',
    'stress-level-self-check',
    'target-heart-rate',
    'vo2-max',
    'wake-up-time',
    'water-intake',
    'workout-volume',
  ];

  redirectLines.push('', '# 4. Retired generic lifestyle/sleep/cycle shells -> main calculator directory');
  for (const slug of retiredToDirectory) {
    redirectLines.push(`/calculators/${slug}.html /calculators/ 301`);
    redirectLines.push(`/calculators/${slug} /calculators/ 301`);
    redirectLines.push(`/calculators/${slug}/ /calculators/ 301`);
  }

  const retiredHubs = [
    'womens-health-tools',
    'health-calculators',
    'sleep-tools',
    'nutrition-tools',
    'fitness-tools',
    'habit-trackers',
    'blog',
    'faq',
  ];
  redirectLines.push('', '# 5. Retired category/blog hubs');
  for (const hub of retiredHubs) {
    redirectLines.push(`/${hub} /calculators/ 301`);
    redirectLines.push(`/${hub}/ /calculators/ 301`);
    redirectLines.push(`/${hub}/* /calculators/ 301`);
  }

  ensureWrite('_redirects', redirectLines.join('\n') + '\n');

  const headers = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/sitemap.xml
  Cache-Control: public, max-age=300, must-revalidate
  Content-Type: application/xml; charset=utf-8

/robots.txt
  Cache-Control: public, max-age=300, must-revalidate

/ads.txt
  Cache-Control: public, max-age=3600, must-revalidate
`;
  ensureWrite('_headers', headers);

  ensureWrite(
    'robots.txt',
    `User-agent: *\nAllow: /\n\nSitemap: https://fitcalcify.com/sitemap.xml\n`
  );
}

// ---------------------------------------------------------------------------
// 6. Physically Delete All 11 Old Locale Directories, Empty-Shell JS & Legacy Root .html
// ---------------------------------------------------------------------------
function pruneLegacyBloat() {
  const dirsToRemove = ['en', 'zh', 'zh-Hans', 'es', 'fr', 'de', 'ja', 'ar', 'pt', 'ru', 'hi'];
  for (const d of dirsToRemove) {
    const p = path.join(ROOT, d);
    if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
  }

  const filesToRemove = [
    'about.html',
    'terms.html',
    'privacy.html',
    'disclaimer.html',
    'contact.html',
    'assets/app.js',
    'scripts/generate_legal_pages.py',
    'scripts/generate_nonzh_homepages.py',
    'scripts/generate_seo.py',
    'scripts/generate_tdee_meal_planner_pages.py',
    'scripts/generate_women_tools.py',
    'scripts/apply-seo-consolidation.mjs',
    'scripts/update-sitemap.mjs',
  ];
  for (const f of filesToRemove) {
    const p = path.join(ROOT, f);
    if (fs.existsSync(p)) fs.rmSync(p, { force: true });
  }
}

migrateMetabolicPages();
buildCorePages();
buildHomepageAndDirectory();
buildLegalAnd404();
buildSitemapAndCloudflareConfigs();
pruneLegacyBloat();
console.log('Option A pure-English boutique build completed successfully.');
