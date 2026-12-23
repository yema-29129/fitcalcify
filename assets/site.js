// Pure-English shared header & footer enhancer for Health Toolkit Lab (fitcalcify.com)
(function () {
  document.documentElement.lang = "en";

  if (!document.querySelector(".topbar")) {
    const header = document.createElement("header");
    header.className = "topbar";
    header.innerHTML = `
      <div class="shell">
        <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span>Health Toolkit Lab</span></a>
        <nav class="nav-links" aria-label="Primary">
          <a href="/">Home</a>
          <a href="/calculators/">All calculators</a>
          <a href="/disclaimer/">Disclaimer</a>
        </nav>
      </div>
    `;
    document.body.prepend(header);
  }

  if (!document.querySelector(".site-footer")) {
    const footer = document.createElement("footer");
    footer.className = "site-footer";
    footer.innerHTML = `
      <div class="shell">
        <div class="footer-panels">
          <div class="footer-brand">
            <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span>Health Toolkit Lab</span></a>
            <p>Evidence-informed calculators for GLP-1 protein planning, insulin sensitivity labs, A1C conversion, meal glycemic load, and daily metabolic energy targets.</p>
            <p>All calculations run locally in your browser. Results are educational estimates and never replace a diagnosis or personalized advice from a qualified clinician.</p>
            <div class="footer-meta">
              <span>100% browser-local</span>
              <span>Not medical advice</span>
              <span>Peer-reviewed formulas</span>
            </div>
          </div>
          <div class="footer-links-block">
            <h3>Site Info</h3>
            <a href="/about/">About</a>
            <a href="/terms/">Terms</a>
            <a href="/privacy/">Privacy</a>
            <a href="/disclaimer/">Disclaimer</a>
            <a href="/contact/">Contact</a>
          </div>
        </div>
        <div class="footer-bottom">
          <p>Copyright © 2026 Health Toolkit Lab (fitcalcify.com). All rights reserved.</p>
          <p>Educational reference only. Consult a physician or registered dietitian before changing diet, exercise, or medication.</p>
        </div>
      </div>
    `;
    document.body.appendChild(footer);
  }
})();
