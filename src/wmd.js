/**
 * WMD — Wizard Markdown
 *
 * Main entry point. Parses a WMD source string or fetches a .wmd file,
 * then renders an interactive wizard into the target container.
 *
 * Usage:
 *   WMD.render('#wizard', { src: '/form.wmd' });
 *   WMD.render('#wizard', { source: '---\ntitle: ...\n---\n# Step 1\n...' });
 *   WMD.render('#wizard', { src: '/form.wmd', locale: { back: 'Zurück', ... } });
 *   WMD.render('#wizard', { src: '/form.wmd', locale_url: '/locales/de.json' });
 */

import { parse } from './parser.js';
import { WizardRenderer } from './renderer.js';

const WMD = {
  /**
   * Parse WMD source into an AST.
   */
  parse,

  /**
   * Render a wizard into a container element.
   *
   * Locale precedence (highest wins):
   *   JS options.locale > frontmatter locale.* > locale_url file > built-in English
   *
   * @param {string|HTMLElement} container - CSS selector or DOM element
   * @param {Object} options
   * @param {string}   [options.src]        - URL to a .wmd file to fetch
   * @param {string}   [options.source]     - Raw WMD source string
   * @param {Function} [options.onSubmit]   - Custom submit handler (receives JSON data)
   * @param {Object}   [options.locale]     - Locale overrides (highest priority)
   * @param {string}   [options.locale_url] - URL to a JSON locale file
   * @returns {Promise<WizardRenderer>}
   */
  async render(container, options = {}) {
    let source = options.source;

    if (!source && options.src) {
      const resp = await fetch(options.src);
      if (!resp.ok) throw new Error(`Failed to fetch ${options.src}: ${resp.status}`);
      source = await resp.text();
    }

    if (!source) throw new Error('WMD.render requires either `src` or `source` option');

    const ast = parse(source);

    // Resolve locale_url: check JS option first, then frontmatter
    const localeUrl = options.locale_url || ast.config.locale_url;
    let externalLocale = null;
    if (localeUrl) {
      try {
        const resp = await fetch(localeUrl);
        if (resp.ok) externalLocale = await resp.json();
      } catch { /* failed to load locale file — fall back to defaults */ }
    }

    const wizard = new WizardRenderer(ast, container, {
      onSubmit: options.onSubmit,
      onLocaleChange: options.onLocaleChange,
      locales: options.locales,
      currentLocale: options.currentLocale,
      locale: options.locale,
      theme: options.theme,
      _externalLocale: externalLocale,
    });
    wizard.render();
    return wizard;
  },
};

export default WMD;

// Auto-init: look for elements with data-wmd-src attribute
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-wmd-src]').forEach(el => {
      const opts = { src: el.dataset.wmdSrc };
      if (el.dataset.wmdLocale) opts.locale_url = el.dataset.wmdLocale;
      WMD.render(el, opts);
    });
  });
}
