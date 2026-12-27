import { LitElement, html, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { Event, api } from '../api';
import './event-card';
import './event-modal';

@customElement('event-grid')
export class EventGrid extends LitElement {
  static styles = css`
    :host {
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 24px;
      padding-bottom: 24px;
    }
    
    @media (min-width: 1024px) {
      .grid {
        grid-template-columns: repeat(3, 1fr);
      }
    }

    .loading, .error, .empty {
      text-align: center;
      padding: 48px;
      color: var(--text-muted);
      font-size: 1.125rem;
    }
    .error {
      color: var(--danger);
    }
    
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
    }
    h2 {
      margin: 0;
      color: var(--text-color);
    }
    
    button.new-event {
      background: var(--success);
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.2s;
    }
    button.new-event:hover {
      background: var(--success-hover);
    }
  `;

  @state() private events: Event[] = [];
  @state() private loading = true;
  @state() private error: string | null = null;
  
  // Modal state
  @state() private modalOpen = false;
  @state() private selectedEvent: Event | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.fetchEvents();
  }

  async fetchEvents() {
    this.loading = true;
    this.error = null;
    try {
      this.events = await api.getEvents();
    } catch (err: any) {
      this.error = err.message || 'Failed to load events';
    } finally {
      this.loading = false;
    }
  }

  private async handleMarkDone(e: CustomEvent) {
    const eventId = e.detail.eventId;
    try {
      await api.markEventToday(eventId);
      await this.fetchEvents();
    } catch (err: any) {
      alert('Failed to mark event as done: ' + err.message);
    }
  }
  
  private async handleNewEvent() {
    const name = prompt("Enter the name for the new event/task:");
    if (!name) return;
    
    try {
      await api.createEvent({ name });
      await this.fetchEvents();
    } catch (err: any) {
      alert('Failed to create event: ' + err.message);
    }
  }
  
  private handleCardClick(e: CustomEvent) {
    this.selectedEvent = e.detail.event;
    this.modalOpen = true;
  }
  
  private handleModalClose() {
    this.modalOpen = false;
    this.selectedEvent = null;
  }
  
  private handleRefreshEvents() {
    this.fetchEvents();
    if (this.selectedEvent) {
      // Re-fetch the selected event specifically to update modal instantly if needed, 
      // but fetchEvents covers the global state. Let's just update the local pointer
      // after fetch if it still exists.
      api.getEvents().then(events => {
        this.events = events;
        if (this.selectedEvent) {
          this.selectedEvent = events.find(ev => ev.id === this.selectedEvent!.id) || null;
        }
      });
    }
  }

  render() {
    if (this.loading) {
      return html`<div class="loading">Loading events...</div>`;
    }

    if (this.error) {
      return html`<div class="error">${this.error}</div>`;
    }

    return html`
      <div class="header">
        <h2>Your Events</h2>
        <button class="new-event" @click="${this.handleNewEvent}">+ New Event</button>
      </div>

      ${this.events.length === 0
        ? html`<div class="empty">No events found. Create one to get started!</div>`
        : html`
            <div class="grid" 
                 @mark-done="${this.handleMarkDone}"
                 @card-click="${this.handleCardClick}">
              ${this.events.map(event => html`
                <event-card .event="${event}"></event-card>
              `)}
            </div>
          `
      }
      
      <event-modal 
        ?open="${this.modalOpen}" 
        .event="${this.selectedEvent}"
        @close="${this.handleModalClose}"
        @refresh-events="${this.handleRefreshEvents}"
        @event-updated="${this.handleRefreshEvents}">
      </event-modal>
    `;
  }
}
