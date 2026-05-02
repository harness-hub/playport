import { describe, expect, it } from 'vitest';

import {
  renderBrowserDemoCard,
  renderBrowserDemoSection,
  renderTerminalDemoCard,
  renderTerminalDemoSection,
} from '../src/demoRuntimes.ts';

describe('demo runtime rendering', () => {
  it('renders browser cards with header, preview iframe, and code panels', () => {
    const html = renderBrowserDemoCard({
      id: 'browser-1',
      title: 'Counter Demo',
      description: 'Simple browser preview.',
      iframeSrc: '/demos/counter.html',
      codePanels: [{ title: 'main.js', code: 'console.log("hello")', language: 'js' }],
    });

    expect(html).toContain('<article id="browser-1" class="demo-card">');
    expect(html).toContain('<header class="demo-card__header">');
    expect(html).toContain('<h3>Counter Demo</h3>');
    expect(html).toContain('<p class="demo-card__description">Simple browser preview.</p>');
    expect(html).toContain('<div class="browser-preview">');
    expect(html).toContain('sandbox="allow-scripts allow-same-origin"');
    expect(html).toContain('src="/demos/counter.html"');
    expect(html).toContain('<div class="demo-card__code-grid">');
    expect(html).toContain('data-language="js"');
    expect(html).toContain('<header class="code-panel__title">main.js</header>');

    const section = renderBrowserDemoSection(
      [
        {
          id: 'browser-1',
          title: 'Counter Demo',
          description: 'Simple browser preview.',
          iframeSrc: '/demos/counter.html',
        },
      ],
      'Browser demos'
    );
    expect(section).toContain('<section id="browser-demos" class="demo-section">');
    expect(section).toContain('<h2>Browser demos</h2>');
  });

  it('renders terminal cards with command and transcript sections', () => {
    const html = renderTerminalDemoCard({
      id: 'terminal-1',
      title: 'CLI Demo',
      description: 'Run and inspect output.',
      command: 'npm run build',
      transcript: 'Built playground for 3 demo(s).',
      codePanels: [{ title: 'script.sh', code: 'npm run build' }],
    });

    expect(html).toContain('<article id="terminal-1" class="demo-card">');
    expect(html).toContain('<h3>CLI Demo</h3>');
    expect(html).toContain('<p class="demo-card__description">Run and inspect output.</p>');
    expect(html).toContain('<div class="terminal-preview">');
    expect(html).toContain('<pre class="terminal-preview__command"><code>npm run build</code></pre>');
    expect(html).toContain(
      '<pre class="terminal-preview__output"><code>Built playground for 3 demo(s).</code></pre>'
    );
    expect(html).toContain('<div class="demo-card__code-grid">');

    const section = renderTerminalDemoSection(
      [
        {
          id: 'terminal-1',
          title: 'CLI Demo',
          command: 'npm run build',
          transcript: 'Built playground for 3 demo(s).',
        },
      ],
      'Terminal demos'
    );
    expect(section).toContain('<section id="terminal-demos" class="demo-section">');
    expect(section).toContain('<h2>Terminal demos</h2>');
  });

  it('returns empty strings for empty browser and terminal sections', () => {
    expect(renderBrowserDemoSection([])).toBe('');
    expect(renderTerminalDemoSection([])).toBe('');
  });

  it('escapes browser title, description, code, and iframe srcdoc', () => {
    const title = `Title <Demo> & "Quotes"`;
    const description = `Description <b> & "quotes" and 'single'`;
    const code = `if (a < b && b > c) console.log("x" & 'y');`;
    const srcdoc = `<script>window.value = "a&b"</script>`;
    const html = renderBrowserDemoCard({
      id: 'browser-escape',
      title,
      description,
      iframeSrcdoc: srcdoc,
      codePanels: [{ title: 'panel', code }],
    });

    expect(html).toContain('<h3>Title &lt;Demo&gt; &amp; &quot;Quotes&quot;</h3>');
    expect(html).toContain(
      '<p class="demo-card__description">Description &lt;b&gt; &amp; &quot;quotes&quot; and &#39;single&#39;</p>'
    );
    expect(html).toContain(
      '<pre><code>if (a &lt; b &amp;&amp; b &gt; c) console.log(&quot;x&quot; &amp; &#39;y&#39;);</code></pre>'
    );
    expect(html).toContain('srcdoc="&lt;script&gt;window.value = &quot;a&amp;b&quot;&lt;/script&gt;"');
    expect(html).not.toContain(srcdoc);
  });

  it('escapes terminal command and transcript output', () => {
    const command = `echo "<danger>&'"`;
    const transcript = `Line 1: <ok> & "quoted" and 'single'`;
    const html = renderTerminalDemoCard({
      id: 'terminal-escape',
      title: 'escape',
      command,
      transcript,
    });

    expect(html).toContain(
      '<pre class="terminal-preview__command"><code>echo &quot;&lt;danger&gt;&amp;&#39;&quot;</code></pre>'
    );
    expect(html).toContain(
      '<pre class="terminal-preview__output"><code>Line 1: &lt;ok&gt; &amp; &quot;quoted&quot; and &#39;single&#39;</code></pre>'
    );
    expect(html).not.toContain(command);
    expect(html).not.toContain(transcript);
  });
});
