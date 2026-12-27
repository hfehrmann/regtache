import { LitElement, html, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './components/event-grid';

@customElement('regtache-app')
export class RegTacheApp extends LitElement {
  static styles = css`
    :host {
      display: block;
      padding: 16px;
      max-width: 1200px;
      margin: 0 auto;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2rem;
    }
    h1 {
      color: var(--text-color);
      margin: 0;
    }
    .theme-toggle {
      background: var(--card-bg);
      color: var(--text-color);
      border: 1px solid var(--card-border);
      padding: 8px 12px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.875rem;
      transition: background 0.2s;
    }
    .theme-toggle:hover {
      background: var(--bg-color);
    }
  `;

  @state()
  private isDark = localStorage.getItem('theme') === 'dark';

  connectedCallback() {
    super.connectedCallback();
    this.applyTheme();
  }

  private toggleTheme() {
    this.isDark = !this.isDark;
    localStorage.setItem('theme', this.isDark ? 'dark' : 'light');
    this.applyTheme();
  }

  private applyTheme() {
    if (this.isDark) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }

  render() {
    return html`
      <div class="header">
        <h1>RegTache</h1>
        <button class="theme-toggle" @click="${this.toggleTheme}">
          ${this.isDark ? '☀️ Light Mode' : '🌙 Dark Mode'}
        </button>
      </div>
      <event-grid></event-grid>
    `;
  }
}
