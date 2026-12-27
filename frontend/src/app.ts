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
    h1 {
      color: #333;
      margin-bottom: 2rem;
    }
  `;

  @state()
  private apiToken = localStorage.getItem('apiToken') || 'dev-token-123';

  render() {
    return html`
      <h1>RegTache</h1>
      <event-grid></event-grid>
    `;
  }
}
