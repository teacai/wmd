# WMD --- Wizard Markdown

A markdown-based markup language for building multi-step wizard forms. Write readable `.wmd` files, render interactive step-by-step wizards that submit answers as JSON. Zero dependencies.

```
---
title: Contact Form
submit_url: https://api.example.com/contact
---

{Your Details}

< Please fill in your contact information.

[text(placeholder="Jane Doe"): name] Full Name *
[email: email] Email Address *

{Message}

[textarea: message] Your Message *
[checkbox: agree] I agree to the [Terms](https://example.com/terms) *
```

## Quick Start

**ES Modules (development):**

```html
<link rel="stylesheet" href="src/styles.css">
<div id="wizard"></div>
<script type="module">
  import WMD from './src/wmd.js';
  WMD.render('#wizard', { src: 'form.wmd' });
</script>
```

**Bundled (production):**

```html
<link rel="stylesheet" href="build/wmd.min.css">
<script src="build/wmd.min.js"></script>
<script>
  WMD.render('#wizard', { src: 'form.wmd' });
</script>
```

**Auto-init (declarative):**

```html
<div data-wmd-src="form.wmd" data-wmd-locale="/locales/es.json"></div>
```

**Build for production:**

```bash
./build.sh
# Outputs: build/wmd.min.js, build/wmd.min.css
```

---

## File Structure

```
---
frontmatter config
---

{Step Title}

< Description text

[type: field_name] Label *
```

## Frontmatter

YAML-like config between `---` fences:

```
---
title: Loan Application
submit_url: https://api.example.com/apply
method: POST
success_message: Application submitted!
auth_header: Bearer {{token}}
---
```

| Key | Required | Description |
|-----|----------|-------------|
| `title` | yes | Wizard title |
| `submit_url` | no | URL to POST JSON results |
| `method` | no | HTTP method (default: POST) |
| `success_message` | no | Message after submission |
| `auth_header` | no | Authorization header value |

## Steps

Curly braces define wizard steps. Each step gets its own screen with navigation:

```
{Personal Information}
{Employment Details}
{Review & Submit}
```

## Descriptions

Lines starting with `<` add description text below the step heading:

```
< Please provide your **legal name** as it appears on your *government-issued ID*.
< All fields marked with * are required.
```

## Fields

### Syntax

```
[type(attributes): field_name] Label Text *
```

The trailing `*` marks a field as required.

### Field Types

| Type | Renders As | Example |
|------|-----------|---------|
| `text` | Text input | `[text: name] Name *` |
| `textarea` | Multi-line text | `[textarea: bio] Biography` |
| `email` | Email input | `[email: email] Email *` |
| `phone` | Phone input | `[phone(placeholder="(555) 123-4567"): phone] Phone` |
| `number` | Number input | `[number(min=0, max=100): age] Age *` |
| `currency` | Currency input | `[currency: salary] Annual Salary *` |
| `date` | Date picker | `[date: dob] Date of Birth *` |
| `ssn` | Masked SSN | `[ssn: ssn] Social Security Number *` |
| `password` | Password input | `[password: pwd] Password *` |
| `select` | Dropdown | `[select: country] Country *` |
| `radio` | Radio buttons | `[radio: plan] Plan *` |
| `checkbox` | Single checkbox | `[checkbox: agree] I agree *` |
| `checkboxes` | Checkbox group | `[checkboxes: features] Features` |
| `file` | File upload | `[file(accept=".pdf,.doc"): resume] Resume` |
| `hidden` | Hidden field | `[hidden: source] = website` |
| `formula` | Computed value | `[formula(format="currency"): total] Total = price * qty` |

### Field Attributes

```
[text(placeholder="John Doe", min=2, max=100): name] Full Name *
```

| Attribute | Applies To | Description |
|-----------|-----------|-------------|
| `placeholder` | text, email, phone, number, currency | Placeholder text |
| `min` / `max` | text, textarea (length), number, currency (value) | Validation bounds |
| `pattern` | text, phone | Regex pattern (use `\\d` for `\d`) |
| `accept` | file | Accepted file types |
| `default` | all | Default value |
| `format` | formula | Display format: `currency` ($) or `percent` (%) |
| `decimals` | formula | Decimal places (default: 2) |

### Options (select, radio, checkboxes)

```
[select: state] State *
- California | CA
- New York | NY
- Texas | TX
```

Values default to the label text. Use `|` to set a different value.

### Radio Buttons -- Inline Layout

When all option labels are 3 characters or shorter, radio buttons display horizontally across the full width:

```
[radio: rating] Rate this *
- 1
- 2
- 3
- 4
- 5
```

### Formula Fields

Readonly computed values that update automatically:

```
[formula(format="currency", decimals=2): monthly] Monthly Payment = loan_amount / term
```

**Operators:** `+`, `-`, `*`, `/`, `%`, `^` (power)

**Functions:**

| Function | Description | Example |
|----------|-------------|---------|
| `round(x, n)` | Round to n decimals | `round(3.456, 2)` -> 3.46 |
| `floor(x, n)` | Truncate to n decimals | `floor(3.789, 1)` -> 3.7 |
| `ceil(x, n)` | Round up to n decimals | `ceil(3.211, 1)` -> 3.3 |
| `abs(x)` | Absolute value | `abs(-5)` -> 5 |
| `min(a, b, ...)` | Minimum | `min(x, y, z)` |
| `max(a, b, ...)` | Maximum | `max(total, 0)` |
| `pow(x, n)` | Power | `pow(1.05, 12)` |
| `sqrt(x)` | Square root | `sqrt(144)` -> 12 |
| `sin`, `cos`, `tan` | Trigonometry (radians) | `sin(PI / 2)` -> 1 |
| `asin`, `acos`, `atan` | Inverse trig | `asin(1)` -> 1.57 |
| `log(x)` | Log base 10 | `log(1000)` -> 3 |
| `ln(x)` | Natural log | `ln(E)` -> 1 |
| `lg(x)` | Log base 2 | `lg(8)` -> 3 |

**Constants:** `PI`, `E`

### Inline Value Display

Display field values or formula results as plain text inside paragraphs, tables, lists, headings, and blockquotes:

```
Your name is [plain: first_name] and your score is [plain: round(score, 1)]%.
```

- Simple variable names display as strings (text fields) or numbers
- Expressions are evaluated as formulas
- Works everywhere inline formatting is supported

## Conditional Logic

Show/hide fields based on other field values:

```
[select: status] Employment Status *
- Employed
- Self-employed
- Retired

?if status = "Employed"
[text: employer] Employer Name *
[currency: salary] Annual Salary *
?endif

?if status = "Self-employed"
[text: business] Business Name *
?endif
```

Operators: `=`, `!=`, `>`, `<`, `>=`, `<=`, `contains`

## Toggle Sections

Collapsible sections with expand/collapse:

```
?toggle Additional Details (Optional)
[text: referral] Referral Code
[textarea: notes] Notes
?endtoggle
```

Open by default:

```
?toggle(open) Required Documents
- Government-issued photo ID
- Proof of income
?endtoggle
```

Auto-opens when validation errors are inside. Supports i18n via `locale.toggles`.

## Inline Formatting

| Syntax | Result | HTML |
|--------|--------|------|
| `**bold**` | **bold** | `<strong>` |
| `*italic*` | *italic* | `<em>` |
| `***bold italic***` | ***bold italic*** | `<strong><em>` |
| `__underline__` | underlined text | `<u>` |
| `___underline italic___` | underlined italic | `<u><em>` |
| `~~strikethrough~~` | ~~struck~~ | `<s>` |
| `^superscript^` | x^2 | `<sup>` |
| `_subscript_` | H_2_O | `<sub>` |
| `??citation??` | --- Author | `<cite>` with em-dash |
| `` `inline code` `` | `code` | `<code>` |
| `[text](url)` | clickable link | `<a target="_blank">` |
| `![alt](url)` | inline image | `<img>` |

Works in descriptions, labels, headings, lists, tables, blockquotes, and toggle labels.

## Images

**Block image** (standalone line):

```
![Application flowchart](https://example.com/flowchart.png)
```

Renders as a full-width figure with caption from alt text.

**Image carousel** -- consecutive images (no blank line between) are grouped into a navigable carousel with prev/next arrows, keyboard navigation (ArrowLeft/ArrowRight), and swipe on mobile:

```
![Photo 1](img/photo1.jpg)
![Photo 2](img/photo2.jpg)
![Photo 3](img/photo3.jpg)
```

Multiple images on the same line also form a carousel:

```
![A](a.jpg) ![B](b.jpg)
```

Separate images with a blank line to display them independently.

## Audio

**Block audio** (standalone line):

```
~[Background Music](https://example.com/song.mp3)
```

Renders a labeled audio player with full-width controls.

**Inline audio** (within text):

```
Listen to this clip: ~[sample](https://example.com/clip.ogg)
```

## Video

**Block video** (standalone line):

```
/[Demo Video](https://example.com/demo.mp4)
```

Renders a full-width video player with controls and caption.

**Inline video** (within text):

```
Watch the tutorial: /[intro](https://example.com/intro.webm)
```

## Raw HTML

Embed arbitrary HTML without WMD parsing:

```
<html>
<div style="background: #f0f0f0; padding: 1rem;">
  <iframe src="https://example.com/widget" width="100%" height="300"></iframe>
</div>
</html>
```

Everything between `<html>` and `</html>` (each on their own line) is injected verbatim.

## Charts

SVG charts with no external dependencies. Supports line, area, bar, and stacked bar types. Line and area charts display data point dots.

### Basic Syntax

```
@chart{
  type: line;
  title: Revenue Over Time;
  ystart: 0;
  x=range(1, 12, 1);
  y[Revenue]=x * 500 + 2000;
  y[Costs]=x * 200 + 3000
}
```

### Chart Types

**Line chart:**
```
@chart{
  type: line;
  title: Growth Comparison;
  x=range(1, 10, 1);
  y[Linear]=x * 100;
  y[Exponential]=100 * 1.5 ^ x
}
```

**Area chart** (filled regions):
```
@chart{
  type: area;
  title: Revenue vs Costs;
  smooth: true;
  ystart: 0;
  x=range(1, 12, 1);
  y[Revenue]=x * 500 + 2000;
  y[Costs]=x * 200 + 3000
}
```

**Bar chart:**
```
@chart{
  type: bar;
  title: Quarterly Revenue;
  ystart: 0;
  x=range(1, 4, 1);
  y[2024]=x * 25 + 50;
  y[2025]=x * 30 + 80
}
```

**Stacked bar chart** (values stacked, not side-by-side):
```
@chart{
  type: stack;
  title: Revenue by Product;
  ystart: 0;
  x=range(1, 4, 1);
  y[Product A]=x * 100;
  y[Product B]=x * 75;
  y[Product C]=x * 50
}
```

### Chart Properties

| Property | Default | Description |
|----------|---------|-------------|
| `type` | `line` | `line`, `area`, `bar`, or `stack` |
| `title` | (none) | Chart title |
| `smooth` | `false` | Smooth curves for line/area |
| `xstart` | `0` | X-axis start: `0` or `min` |
| `ystart` | `0` | Y-axis start: `0` or `min` |

### Range Types

**Numeric range:**
```
x=range(0, 100, 10)
```

**Array axis** (irregular values):
```
x=[5, 10, 25, 50, 100]
```

**Date range:**
```
x=range("2024-01-01", "2024-12-01", "months")
```

Date steps: `"days"`, `"months"`, `"years"`

### Dynamic Charts

Ranges and formulas can reference wizard field values:

```
@chart{
  type: line;
  title: Payment Schedule;
  x=range(0, loan_term, 1);
  y[Balance]=loan_amount * (1 - x / loan_term)
}
```

### Swapped Axis

Use `y=range` with `x[]=formula` for horizontal orientation:

```
@chart{
  type: bar;
  title: Scores;
  xstart: 0;
  y=range(1, 5, 1);
  x[Team A]=y * 15 + 20;
  x[Team B]=y * 12 + 35
}
```

## Tables

Standard markdown tables with alignment:

```
| Plan     | Price   | Features          |
|----------|:-------:|------------------:|
| Basic    | $9/mo   | 10 projects       |
| Pro      | $29/mo  | Unlimited         |
```

Alignment: `|:---|` left, `|:--:|` center, `|---:|` right. Cell content supports inline formatting and `[plain: expr]`.

## Blockquotes

```
> **Important:** Review all information before submitting.
> Contact support if you have questions.
```

## Code Blocks

````
```json
{
  "name": "John Doe",
  "email": "john@example.com"
}
```
````

Renders with language label and copy-to-clipboard button.

## Headings

Markdown headings `#` through `######` render as display headings within a step (they do NOT create wizard steps):

```
{Financial Information}

# Main Section
## Subsection
### Minor Heading
```

## Dividers

```
[text: first_name] First Name *
---
[email: email] Email *
```

## Theming

### CSS Custom Properties

All colors use CSS custom properties on `.wmd-wizard`. Override via the `theme` JS option or plain CSS:

```js
WMD.render('#wizard', {
  src: 'form.wmd',
  theme: {
    primary: '#8b5cf6',
    primaryHover: '#7c3aed',
    success: '#10b981',
    error: '#f43f5e',
    bg: '#ffffff',
    surface: '#f8fafc',
    surfaceHover: '#f1f5f9',
    border: '#e2e8f0',
    borderDark: '#cbd5e1',
    inputBg: '#ffffff',
    text: '#1a1a2e',
    textSecondary: '#334155',
    textTertiary: '#475569',
    textMuted: '#64748b',
    textFaint: '#7e8da0',
    btnBackBg: '#f1f5f9',
    btnBackText: '#475569',
    btnBackHover: '#e2e8f0',
    codeBg: '#1e293b',
    codeText: '#e2e8f0',
    radius: '0.5rem',
  }
});
```

### Dark Theme

Add the `wmd-wizard-dark` class for a built-in dark theme with sharp corners and light text on dark background:

```html
<div id="wizard" class="wmd-wizard-dark"></div>
```

### Available Tokens

| Token | Description |
|-------|-------------|
| `primary` / `primaryHover` / `primaryLight` | Accent color (buttons, focus rings, links) |
| `success` | Completed steps, success screen |
| `error` / `errorLight` | Validation errors |
| `bg` | Wizard background |
| `surface` / `surfaceHover` | Elevated surfaces (table headers, toggles) |
| `border` / `borderDark` | Borders, dividers, input borders |
| `inputBg` | Input field backgrounds |
| `text` / `textSecondary` / `textTertiary` / `textMuted` / `textFaint` | Text hierarchy |
| `btnBackBg` / `btnBackText` / `btnBackHover` | Back button colors |
| `codeBg` / `codeText` | Code block colors |
| `radius` | Global border radius |

## Language Selector

Provide multiple locales to show a language dropdown in the wizard header:

```js
WMD.render('#wizard', {
  src: 'form.wmd',
  locales: [
    { code: 'en', label: 'English' },
    { code: 'es', label: 'Espanol' },
  ],
  currentLocale: 'en',
  locale_url: 'locales/es.json',
  onLocaleChange: (code) => renderWizard(code),
});
```

## Internationalization (i18n)

Full i18n support for UI chrome and content. Three methods, highest priority first:

### Priority

```
JS options.locale > frontmatter locale.* > locale_url JSON file > built-in English
```

### JS Options

```js
WMD.render('#wizard', {
  src: 'form.wmd',
  locale: {
    back: 'Atras',
    next: 'Siguiente',
    submit: 'Enviar',
    required: '{label} es obligatorio',
    steps: { 'Personal Info': 'Datos Personales' },
    fields: { first_name: 'Nombre' },
    options: { state: { 'California': 'California' } },
  }
});
```

### Frontmatter

```
---
title: Formulario
locale.back: Atras
locale.next: Siguiente
locale.fields.first_name: Nombre
---
```

### External JSON

```js
WMD.render('#wizard', {
  src: 'form.wmd',
  locale_url: '/locales/es.json',
});
```

## Navigation

- **Progress bar:** Shows all steps with active/completed indicators, scrolls horizontally on overflow
- **Clickable steps:** Completed steps are clickable to jump back and review
- **Keyboard:** Enter/Space on completed steps to navigate
- **Back/Next buttons:** Standard navigation with validation on forward movement
- **Auto-scroll:** Active step scrolls into view in the progress bar

## Accessibility

- Form container with `role="form"` and `aria-label`
- Progress bar as `<nav>` with `aria-current="step"`
- `aria-required`, `aria-invalid`, `aria-describedby` on all form inputs
- Error messages linked via `aria-describedby` with `role="alert"`
- Toggle sections with `aria-expanded` and `aria-controls`
- Carousel with `role="region"`, `aria-label`, `aria-live` counter, keyboard arrows
- Charts with `role="img"`, `<title>`, and `<desc>` in SVG
- Focus management: moves to first input on step change, first error on validation failure
- `focus-visible` outlines on all interactive elements
- Screen reader announcements via `aria-live` region for step changes and errors
- WCAG AA contrast compliance in both light and dark themes

## JSON Output

Submits a flat JSON object keyed by field names:

```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "salary": 75000,
  "monthly_payment": 694.44,
  "agree_terms": true
}
```

- Fields hidden by conditional logic are excluded
- Formula fields are included as computed numbers
- Number/currency fields are submitted as numbers
- Checkbox fields are submitted as booleans

## API

### `WMD.render(container, options)`

| Option | Type | Description |
|--------|------|-------------|
| `src` | string | URL to a `.wmd` file |
| `source` | string | Raw WMD source string |
| `onSubmit` | function | Custom submit handler (receives JSON data) |
| `locale` | object | Locale overrides (highest priority) |
| `locale_url` | string | URL to a JSON locale file |
| `locales` | array | Language options: `[{ code, label }]` |
| `currentLocale` | string | Active locale code |
| `onLocaleChange` | function | Callback when language changes |
| `theme` | object | Theme token overrides |

Returns a `Promise<WizardRenderer>`.

### `WMD.parse(source)`

Parse a WMD source string into an AST. Useful for server-side processing or custom rendering.

## Examples

See the `examples/` directory:

- `loan-application.wmd` -- Full loan application with conditionals, formulas, charts, tables, and code blocks
- `personality-test.wmd` -- Personality assessment with scoring formulas, stacked bar chart, and result tables
