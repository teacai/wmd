/**
 * WMD Parser — Converts WMD markup into a structured AST.
 */

export function parse(source) {
  const lines = source.split('\n');
  const ast = {
    config: {},
    steps: [],
  };

  let i = 0;

  // Parse frontmatter
  if (lines[i] && lines[i].trim() === '---') {
    i++;
    while (i < lines.length && lines[i].trim() !== '---') {
      const match = lines[i].match(/^([\w.]+)\s*:\s*(.+)$/);
      if (match) {
        const key = match[1].trim();
        const val = match[2].trim();
        // Support dotted keys: locale.back, locale.fields.name, locale.options.field.value
        if (key.includes('.')) {
          const parts = key.split('.');
          let obj = ast.config;
          for (let p = 0; p < parts.length - 1; p++) {
            if (!obj[parts[p]] || typeof obj[parts[p]] !== 'object') {
              obj[parts[p]] = {};
            }
            obj = obj[parts[p]];
          }
          obj[parts[parts.length - 1]] = val;
        } else {
          ast.config[key] = val;
        }
      }
      i++;
    }
    i++; // skip closing ---
  }

  let currentStep = null;
  let currentCondition = null;
  let pendingField = null;

  function commitPendingField() {
    if (!pendingField) return;
    const target = currentCondition || currentStep;
    if (target) target.fields.push(pendingField);
    pendingField = null;
  }

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Wizard step definition: {Step Title}
    const stepMatch = trimmed.match(/^\{(.+)\}$/);
    if (stepMatch) {
      commitPendingField();
      currentCondition = null;
      currentStep = {
        title: stepMatch[1].trim(),
        descriptions: [],
        fields: [],
      };
      ast.steps.push(currentStep);
      i++;
      continue;
    }

    // Markdown headings (# through ######) — rendered as h1-h6 within a step
    const headingMatch = trimmed.match(/^(#{1,6}) (.+)$/);
    if (headingMatch) {
      commitPendingField();
      if (currentStep) {
        const target = currentCondition || currentStep;
        target.fields.push({
          type: '_heading',
          level: headingMatch[1].length,
          label: headingMatch[2],
        });
      }
      i++;
      continue;
    }

    // Step description (< prefix)
    if (/^< /.test(trimmed)) {
      if (currentStep) {
        currentStep.descriptions.push(trimmed.replace(/^< /, ''));
      }
      i++;
      continue;
    }

    // Blockquote (> prefix) — display element within a step
    if (/^> /.test(trimmed) && currentStep) {
      commitPendingField();
      const quoteLines = [];
      while (i < lines.length && /^> /.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^> /, ''));
        i++;
      }
      const target = currentCondition || currentStep;
      target.fields.push({ type: '_blockquote', lines: quoteLines });
      continue;
    }

    // Fenced code block
    if (/^```/.test(trimmed) && currentStep) {
      commitPendingField();
      const lang = trimmed.slice(3).trim() || '';
      const codeLines = [];
      i++;
      while (i < lines.length && !(/^```\s*$/.test(lines[i].trim()))) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      const target = currentCondition || currentStep;
      target.fields.push({
        type: '_code',
        lang,
        code: codeLines.join('\n'),
      });
      continue;
    }

    // Raw HTML block
    if (/^<html>\s*$/.test(trimmed) && currentStep) {
      commitPendingField();
      const htmlLines = [];
      i++;
      while (i < lines.length && !/^<\/html>\s*$/.test(lines[i].trim())) {
        htmlLines.push(lines[i]);
        i++;
      }
      i++; // skip closing </html>
      const target = currentCondition || currentStep;
      target.fields.push({ type: '_html', content: htmlLines.join('\n') });
      continue;
    }

    // Divider
    if (trimmed === '---' && currentStep) {
      commitPendingField();
      const target = currentCondition || currentStep;
      target.fields.push({ type: '_divider' });
      i++;
      continue;
    }

    // Toggle section start
    const toggleMatch = trimmed.match(/^\?toggle(?:\((\w+)\))?\s+(.+)$/);
    if (toggleMatch && currentStep) {
      commitPendingField();
      const toggle = {
        type: '_toggle',
        open: toggleMatch[1] === 'open',
        label: toggleMatch[2],
        fields: [],
      };
      const target = currentCondition || currentStep;
      target.fields.push(toggle);
      // Push toggle as a container context — nest inside current condition if any
      // We use a stack approach: save previous condition, set toggle as current
      toggle._prevCondition = currentCondition;
      currentCondition = toggle;
      i++;
      continue;
    }

    // Toggle section end
    if (/^\?endtoggle/.test(trimmed)) {
      commitPendingField();
      if (currentCondition && currentCondition.type === '_toggle') {
        const prev = currentCondition._prevCondition;
        delete currentCondition._prevCondition;
        currentCondition = prev;
      }
      i++;
      continue;
    }

    // Conditional start
    if (/^\?if\s+/.test(trimmed)) {
      commitPendingField();
      const condMatch = trimmed.match(/^\?if\s+(\w+)\s*(=|!=|>=?|<=?|contains)\s*"([^"]*)"$/);
      if (condMatch && currentStep) {
        currentCondition = {
          type: '_condition',
          field: condMatch[1],
          operator: condMatch[2],
          value: condMatch[3],
          fields: [],
        };
        currentStep.fields.push(currentCondition);
      }
      i++;
      continue;
    }

    // Conditional end
    if (/^\?endif/.test(trimmed)) {
      commitPendingField();
      currentCondition = null;
      i++;
      continue;
    }

    // Field definition (exclude [plain: ...] which is an inline display token)
    const fieldMatch = trimmed.match(/^\[(\w+)(?:\(((?:[^)"']|"[^"]*"|'[^']*')*)\))?\s*:\s*(\w+)\]\s*(.+)?$/);
    if (fieldMatch && fieldMatch[1] !== 'plain') {
      commitPendingField();
      const [, type, attrStr, name, rawLabel] = fieldMatch;
      const required = rawLabel && rawLabel.trim().endsWith('*');
      const label = rawLabel ? rawLabel.trim().replace(/\s*\*$/, '').trim() : name;
      const attrs = parseAttributes(attrStr || '');

      if (type === 'formula') {
        const fullLabel = rawLabel ? rawLabel.trim() : '';
        const eqIdx = fullLabel.indexOf(' = ');
        pendingField = {
          type, name,
          label: eqIdx >= 0 ? fullLabel.substring(0, eqIdx).trim() : fullLabel || name,
          formula: eqIdx >= 0 ? fullLabel.substring(eqIdx + 3).trim() : '',
          required: false, attrs, options: [],
        };
      } else {
        pendingField = { type, name, label, required: !!required, attrs, options: [] };
      }
      i++;
      continue;
    }

    // Hidden field with value
    const hiddenMatch = trimmed.match(/^\[hidden\s*:\s*(\w+)\]\s*=\s*(.+)$/);
    if (hiddenMatch) {
      commitPendingField();
      const target = currentCondition || currentStep;
      if (target) {
        target.fields.push({
          type: 'hidden',
          name: hiddenMatch[1],
          value: hiddenMatch[2].trim(),
          label: '',
          required: false,
          attrs: {},
          options: [],
        });
      }
      i++;
      continue;
    }

    // Option line (for select, radio, checkboxes)
    if (/^- /.test(trimmed) && pendingField) {
      const optText = trimmed.replace(/^- /, '');
      const parts = optText.split('|').map(s => s.trim());
      pendingField.options.push({
        label: parts[0],
        value: parts.length > 1 ? parts[1] : parts[0],
      });
      i++;
      continue;
    }

    // Image line(s): ![alt](url) — one or more per line
    const IMG_RE = /!\[([^\]]*)\]\(([^)]+)\)/g;
    if (IMG_RE.test(trimmed) && currentStep) {
      commitPendingField();
      const images = [];

      // Collect consecutive image lines (no blank line between)
      while (i < lines.length) {
        const t = lines[i].trim();
        if (!t) break; // blank line stops grouping
        const lineImages = [];
        let m;
        const re = /!\[([^\]]*)\]\(([^)]+)\)/g;
        while ((m = re.exec(t)) !== null) {
          lineImages.push({ alt: m[1], src: m[2] });
        }
        if (!lineImages.length) break; // non-image line stops grouping
        images.push(...lineImages);
        i++;
      }

      const target = currentCondition || currentStep;
      if (images.length === 1) {
        target.fields.push({ type: '_image', alt: images[0].alt, src: images[0].src });
      } else {
        target.fields.push({ type: '_carousel', images });
      }
      continue;
    }

    // Standalone audio line: ~[label](url)
    const audioMatch = trimmed.match(/^~\[([^\]]*)\]\(([^)]+)\)$/);
    if (audioMatch && currentStep) {
      commitPendingField();
      const target = currentCondition || currentStep;
      target.fields.push({ type: '_audio', label: audioMatch[1], src: audioMatch[2] });
      i++;
      continue;
    }

    // Standalone video line: /[label](url)
    const videoMatch = trimmed.match(/^\/\[([^\]]*)\]\(([^)]+)\)$/);
    if (videoMatch && currentStep) {
      commitPendingField();
      const target = currentCondition || currentStep;
      target.fields.push({ type: '_video', label: videoMatch[1], src: videoMatch[2] });
      i++;
      continue;
    }

    // Chart block: @chart{ ... }
    if (/^@chart\s*\{/.test(trimmed) && currentStep) {
      commitPendingField();
      let chartText = trimmed;
      if (!chartText.includes('}')) {
        i++;
        while (i < lines.length) {
          chartText += ' ' + lines[i].trim();
          if (lines[i].trim().includes('}')) { i++; break; }
          i++;
        }
      } else {
        i++;
      }
      const chart = parseChart(chartText);
      if (chart) {
        const target = currentCondition || currentStep;
        target.fields.push(chart);
      }
      continue;
    }

    // Markdown table (lines starting with |)
    if (/^\|.+\|/.test(trimmed) && currentStep) {
      commitPendingField();
      const tableLines = [];
      while (i < lines.length && /^\|.+\|/.test(lines[i].trim())) {
        tableLines.push(lines[i].trim());
        i++;
      }
      if (tableLines.length >= 2) {
        const parseCells = row =>
          row.split('|').slice(1, -1).map(c => c.trim());

        const headers = parseCells(tableLines[0]);

        // Parse alignment row (second line)
        const alignRow = parseCells(tableLines[1]);
        const aligns = alignRow.map(cell => {
          const stripped = cell.replace(/\s/g, '');
          if (/^:-+:$/.test(stripped)) return 'center';
          if (/^-+:$/.test(stripped)) return 'right';
          return 'left';
        });

        // Remaining lines are data rows (skip separator)
        const rows = tableLines.slice(2).map(parseCells);

        const target = currentCondition || currentStep;
        target.fields.push({ type: '_table', headers, aligns, rows });
      }
      continue;
    }

    // Markdown text lines: unordered list, ordered list, or paragraph text
    if (trimmed && currentStep) {
      // Check if this is a list item or plain text
      const isUl = /^[-*+] /.test(trimmed);
      const olMatch = trimmed.match(/^(\d+)[.)]\s/);
      const isOl = !!olMatch;

      if (isUl || isOl || /[a-zA-Z0-9\\_*`]/.test(trimmed)) {
        commitPendingField();
        const textLines = [];

        // Accumulate consecutive text/list lines
        while (i < lines.length) {
          const t = lines[i].trim();
          if (!t) break; // blank line ends the block
          // Stop if we hit a structural element
          if (/^#{1,6} /.test(t)) break;
          if (/^\{.+\}$/.test(t)) break;
          if (/^[<>] /.test(t)) break;
          if (/^```/.test(t)) break;
          if (t === '---') break;
          if (/^\?if\s+/.test(t) || /^\?endif/.test(t)) break;
          if (/^\?toggle/.test(t) || /^\?endtoggle/.test(t)) break;
          if ((/^\[\w+[\s(].*:\s*\w+\]/.test(t) && !/^\[plain\s*:/.test(t)) || /^\[hidden\s*:/.test(t)) break; // field definition (not markdown link or [plain:...])
          if (/^\|.+\|/.test(t)) break; // table
          if (/^@chart\s*\{/.test(t)) break;

          const lineIsUl = /^[-*+] /.test(t);
          const lineOlMatch = t.match(/^(\d+)[.)]\s/);
          const lineIsOl = !!lineOlMatch;

          if (lineIsUl) {
            textLines.push({ kind: 'ul', text: t.replace(/^[-*+] /, '') });
          } else if (lineIsOl) {
            textLines.push({ kind: 'ol', text: t.replace(/^\d+[.)]\s/, '') });
          } else {
            textLines.push({ kind: 'p', text: t });
          }
          i++;
        }

        if (textLines.length) {
          const target = currentCondition || currentStep;
          target.fields.push({ type: '_text', lines: textLines });
        } else {
          // Guard broke on first iteration — advance past the unrecognized line
          // to avoid an infinite loop.
          i++;
        }
        continue;
      }
    }

    // Empty line or unrecognized — skip
    i++;
  }

  commitPendingField();
  return ast;
}

function parseRange(rawStart, rawEnd, rawStep) {
  const step = rawStep.trim();
  const dateStep = step.match(/^['"](\w+)['"]$/);
  if (dateStep && ['days', 'months', 'years'].includes(dateStep[1])) {
    return { type: 'date', start: rawStart.trim().replace(/^['"]|['"]$/g, ''), end: rawEnd.trim().replace(/^['"]|['"]$/g, ''), step: dateStep[1] };
  }
  return { start: rawStart.trim(), end: rawEnd.trim(), step: rawStep.trim() };
}

function parseChart(text) {
  const match = text.match(/@chart\s*\{([\s\S]*)\}/);
  if (!match) return null;

  const chart = { type: '_chart', chartType: 'line', title: '', xstart: '0', ystart: '0', smooth: false, x: null, y: null, rangeAxis: 'x', series: [] };
  const props = match[1].split(';').map(s => s.trim()).filter(Boolean);

  for (const prop of props) {
    let m;
    if ((m = prop.match(/^type\s*:\s*(\w+)/))) { chart.chartType = m[1]; continue; }
    if ((m = prop.match(/^title\s*:\s*(.+)/))) { chart.title = m[1].trim(); continue; }
    if ((m = prop.match(/^xstart\s*:\s*(\w+)/))) { chart.xstart = m[1]; continue; }
    if ((m = prop.match(/^ystart\s*:\s*(\w+)/))) { chart.ystart = m[1]; continue; }
    if ((m = prop.match(/^smooth\s*:\s*(true|false)/))) { chart.smooth = m[1] === 'true'; continue; }
    if ((m = prop.match(/^x\s*=\s*range\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\s*\)/))) {
      chart.x = parseRange(m[1], m[2], m[3]);
      chart.rangeAxis = 'x';
      continue;
    }
    if ((m = prop.match(/^y\s*=\s*range\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\s*\)/))) {
      chart.y = parseRange(m[1], m[2], m[3]);
      chart.rangeAxis = 'y';
      continue;
    }
    if ((m = prop.match(/^x\s*=\s*\[([^\]]+)\]/))) {
      chart.x = { type: 'array', values: m[1].split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n)) };
      chart.rangeAxis = 'x';
      continue;
    }
    if ((m = prop.match(/^y\s*=\s*\[([^\]]+)\]/))) {
      chart.y = { type: 'array', values: m[1].split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n)) };
      chart.rangeAxis = 'y';
      continue;
    }
    if ((m = prop.match(/^y\[([^\]]+)\]\s*=\s*(.+)/))) {
      chart.series.push({ label: m[1].trim(), formula: m[2].trim() });
      continue;
    }
    if ((m = prop.match(/^x\[([^\]]+)\]\s*=\s*(.+)/))) {
      chart.series.push({ label: m[1].trim(), formula: m[2].trim() });
      continue;
    }
  }

  const hasRange = chart.rangeAxis === 'x' ? chart.x : chart.y;
  return hasRange && chart.series.length ? chart : null;
}

function parseAttributes(str) {
  const attrs = {};
  if (!str) return attrs;

  const regex = /(\w+)\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+))/g;
  let m;
  while ((m = regex.exec(str)) !== null) {
    const raw = m[2] ?? m[3] ?? m[4];
    attrs[m[1]] = raw.replace(/\\\\/g, '\\');
  }
  return attrs;
}
