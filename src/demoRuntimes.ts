export interface CodePanel {
  title: string;
  code: string;
  language?: string;
}

export interface DemoCardBase {
  id: string;
  title: string;
  description?: string;
  codePanels?: CodePanel[];
}

export interface BrowserDemoCard extends DemoCardBase {
  iframeSrc?: string;
  iframeSrcdoc?: string;
}

export interface TerminalDemoCard extends DemoCardBase {
  command: string;
  transcript: string;
}

export interface DemoSection {
  id: string;
  title: string;
  cards: string[];
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderCodePanel(panel: CodePanel): string {
  const language = panel.language ? ` data-language="${escapeHtml(panel.language)}"` : '';

  return `
    <article class="code-panel"${language}>
      <header class="code-panel__title">${escapeHtml(panel.title)}</header>
      <pre><code>${escapeHtml(panel.code)}</code></pre>
    </article>
  `;
}

export function renderDemoCard(options: {
  id: string;
  title: string;
  description?: string;
  preview: string;
  codePanels?: CodePanel[];
}): string {
  const description = options.description
    ? `<p class="demo-card__description">${escapeHtml(options.description)}</p>`
    : '';
  const codePanels = options.codePanels?.length
    ? `<div class="demo-card__code-grid">${options.codePanels.map((panel) => renderCodePanel(panel)).join('')}</div>`
    : '';

  return `
    <article id="${escapeHtml(options.id)}" class="demo-card">
      <header class="demo-card__header">
        <h3>${escapeHtml(options.title)}</h3>
        ${description}
      </header>
      <div class="demo-card__preview">
        ${options.preview}
      </div>
      ${codePanels}
    </article>
  `;
}

export function renderDemoSection(section: DemoSection): string {
  if (!section.cards.length) {
    return '';
  }

  return `
    <section id="${escapeHtml(section.id)}" class="demo-section">
      <h2>${escapeHtml(section.title)}</h2>
      <div class="demo-section__cards">
        ${section.cards.join('')}
      </div>
    </section>
  `;
}

export function renderBrowserDemoCard(demo: BrowserDemoCard): string {
  const iframeAttributes = demo.iframeSrcdoc
    ? `srcdoc="${escapeHtml(demo.iframeSrcdoc)}"`
    : `src="${escapeHtml(demo.iframeSrc ?? '')}"`;

  const preview = `
    <div class="browser-preview">
      <iframe title="${escapeHtml(demo.title)} preview" loading="lazy" sandbox="allow-scripts allow-same-origin" ${iframeAttributes}></iframe>
    </div>
  `;

  return renderDemoCard({
    id: demo.id,
    title: demo.title,
    description: demo.description,
    preview,
    codePanels: demo.codePanels,
  });
}

export function renderBrowserDemoSection(demos: BrowserDemoCard[], title = 'Browser demos'): string {
  return renderDemoSection({
    id: 'browser-demos',
    title,
    cards: demos.map((demo) => renderBrowserDemoCard(demo)),
  });
}

export function renderTerminalDemoCard(demo: TerminalDemoCard): string {
  const preview = `
    <div class="terminal-preview">
      <pre class="terminal-preview__command"><code>${escapeHtml(demo.command)}</code></pre>
      <pre class="terminal-preview__output"><code>${escapeHtml(demo.transcript)}</code></pre>
    </div>
  `;

  return renderDemoCard({
    id: demo.id,
    title: demo.title,
    description: demo.description,
    preview,
    codePanels: demo.codePanels,
  });
}

export function renderTerminalDemoSection(demos: TerminalDemoCard[], title = 'Terminal demos'): string {
  return renderDemoSection({
    id: 'terminal-demos',
    title,
    cards: demos.map((demo) => renderTerminalDemoCard(demo)),
  });
}
