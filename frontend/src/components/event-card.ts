import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { Event } from '../api';
import { calculateDueDate, formatDate, parseISODate } from '../utils/date-utils';

@customElement('event-card')
export class EventCard extends LitElement {
  static styles = css`
    :host {
      display: block;
      background: var(--card-bg);
      border-radius: 12px;
      padding: 16px;
      box-shadow: 0 4px 6px -1px var(--card-shadow), 0 2px 4px -2px var(--card-shadow);
      cursor: pointer;
      transition: transform 0.2s, box-shadow 0.2s;
      border: 1px solid var(--card-border);
    }
    :host(:hover) {
      transform: translateY(-2px);
      box-shadow: 0 10px 15px -3px var(--card-shadow), 0 4px 6px -4px var(--card-shadow);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    .title {
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--text-color);
      margin: 0;
    }
    .cadence {
      font-size: 0.875rem;
      color: var(--text-muted);
      background: var(--bg-color);
      padding: 4px 8px;
      border-radius: 9999px;
    }
    .dates-list {
      margin: 12px 0;
      padding: 0;
      list-style: none;
      font-size: 0.875rem;
      color: var(--text-muted);
    }
    .dates-list li {
      margin-bottom: 4px;
      display: flex;
      align-items: center;
    }
    .dates-list li::before {
      content: '•';
      color: var(--text-muted);
      margin-right: 8px;
    }
    .due-date {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid var(--card-border);
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--warning-text);
    }
    .due-date.overdue {
      color: var(--danger);
    }
    .actions {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
    button {
      background: var(--primary);
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.2s;
    }
    button:hover {
      background: var(--primary-hover);
    }
  `;

  @property({ type: Object })
  event!: Event;

  private handleCardClick(e: MouseEvent) {
    // Prevent triggering card click if the button was clicked
    const target = e.target as HTMLElement;
    if (target.tagName.toLowerCase() === 'button') {
      return;
    }
    
    this.dispatchEvent(new CustomEvent('card-click', {
      detail: { event: this.event },
      bubbles: true,
      composed: true
    }));
  }

  private handleMarkDone(e: MouseEvent) {
    e.stopPropagation();
    this.dispatchEvent(new CustomEvent('mark-done', {
      detail: { eventId: this.event.id },
      bubbles: true,
      composed: true
    }));
  }

  render() {
    if (!this.event) return html``;

    const dueDate = this.event.due_date ? parseISODate(this.event.due_date) : calculateDueDate(this.event);
    const isOverdue = dueDate ? dueDate < new Date() : false;
    
    // Get the latest 2 dates
    const latestDates = this.event.dates.slice(0, 2);

    return html`
      <div @click="${this.handleCardClick}">
        <div class="header">
          <h3 class="title">${this.event.name}</h3>
          ${this.event.cadence_amount && this.event.cadence_unit
            ? html`<span class="cadence">Every ${this.event.cadence_amount} ${this.event.cadence_unit}</span>`
            : html`<span class="cadence">No Cadence</span>`
          }
        </div>

        ${latestDates.length > 0
          ? html`
              <ul class="dates-list">
                ${latestDates.map(dateObj => html`
                  <li>${formatDate(parseISODate(dateObj.date_registered))}</li>
                `)}
              </ul>
            `
          : html`<p style="font-size: 0.875rem; color: #a1a1aa; margin: 12px 0;">No dates registered yet.</p>`
        }

        ${dueDate
          ? html`
              <div class="due-date ${isOverdue ? 'overdue' : ''}">
                Due: ${formatDate(dueDate)} ${isOverdue ? '(Overdue)' : ''}
              </div>
            `
          : ''
        }

        <div class="actions">
          <button @click="${this.handleMarkDone}">Done</button>
        </div>
      </div>
    `;
  }
}
