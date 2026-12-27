import { LitElement, html, css, PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { Event, EventDate, CadenceUnit, api } from '../api';
import { formatDate, parseISODate } from '../utils/date-utils';

@customElement('event-modal')
export class EventModal extends LitElement {
  static styles = css`
    .overlay {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: var(--modal-overlay);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1000;
    }
    .modal {
      background: var(--modal-bg);
      color: var(--text-color);
      border-radius: 12px;
      width: 90%;
      max-width: 600px;
      max-height: 90vh;
      overflow-y: auto;
      padding: 24px;
      box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.5);
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      border-bottom: 1px solid var(--card-border);
      padding-bottom: 12px;
    }
    .header h2 { margin: 0; }
    .close-btn {
      background: none; border: none; font-size: 1.5rem; cursor: pointer; color: var(--text-muted);
    }
    
    .section { margin-bottom: 24px; }
    .section h3 { margin-top: 0; margin-bottom: 12px; font-size: 1.125rem; }
    
    .form-group { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; }
    input, select {
      padding: 8px; border: 1px solid var(--input-border); border-radius: 6px;
      background: var(--input-bg); color: var(--input-text);
      color-scheme: dark light;
    }
    button {
      background: var(--primary); color: white; border: none; padding: 8px 16px;
      border-radius: 6px; cursor: pointer;
    }
    button:hover { background: var(--primary-hover); }
    button.danger { background: var(--danger); }
    button.danger:hover { background: var(--danger-hover); }
    
    .date-list { list-style: none; padding: 0; }
    .date-item {
      display: flex; justify-content: space-between; align-items: center;
      padding: 12px; border: 1px solid var(--card-border); border-radius: 6px; margin-bottom: 8px;
      user-select: none; /* For long press */
      transition: background-color 0.2s;
    }
    .date-item.selected { background-color: var(--selected-bg); border-color: var(--selected-border); }
    .date-item-actions { display: flex; gap: 8px; }
    
    .calculation-result {
      background: var(--calc-bg); color: var(--calc-text); padding: 12px; border-radius: 6px; margin-bottom: 16px; border: 1px solid var(--calc-border);
    }
  `;

  @property({ type: Boolean }) open = false;
  @property({ type: Object }) event: Event | null = null;

  @state() private newDate = '';
  @state() private selectedDatesForDiff: EventDate[] = [];
  @state() private timeDifference: string | null = null;
  
  // State for inline edit
  @state() private editingDateId: number | null = null;
  @state() private editDateValue = '';

  // Cadence forms
  @state() private cadenceAmount = '';
  @state() private cadenceUnit: CadenceUnit = 'days';

  private pressTimer: any = null;

  updated(changedProperties: PropertyValues) {
    if (changedProperties.has('event') && this.event) {
      this.cadenceAmount = this.event.cadence_amount?.toString() || '';
      this.cadenceUnit = this.event.cadence_unit || 'days';
      this.selectedDatesForDiff = [];
      this.timeDifference = null;
    }
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  // --- Cadence Logic ---
  private async handleSaveCadence() {
    if (!this.event) return;
    try {
      const amount = this.cadenceAmount ? parseInt(this.cadenceAmount, 10) : undefined;
      const updatedEvent = await api.updateEvent(this.event.id, {
        name: this.event.name,
        cadence_amount: amount,
        cadence_unit: amount ? this.cadenceUnit : undefined
      });
      this.dispatchEvent(new CustomEvent('event-updated', { detail: updatedEvent, bubbles: true, composed: true }));
    } catch (e: any) {
      alert('Error updating cadence: ' + e.message);
    }
  }

  // --- Date Logic ---
  private async handleAddDate() {
    if (!this.event || !this.newDate) return;
    try {
      await api.addEventDate(this.event.id, this.newDate);
      this.newDate = '';
      this.dispatchEvent(new CustomEvent('refresh-events', { bubbles: true, composed: true }));
    } catch (e: any) {
      alert('Error adding date: ' + e.message);
    }
  }

  private async handleDeleteDate(dateId: number) {
    if (!this.event) return;
    try {
      await api.deleteEventDate(this.event.id, dateId);
      this.dispatchEvent(new CustomEvent('refresh-events', { bubbles: true, composed: true }));
    } catch (e: any) {
      alert('Error deleting date: ' + e.message);
    }
  }

  private startEditDate(date: EventDate) {
    this.editingDateId = date.id;
    this.editDateValue = date.date_registered;
  }

  private async saveEditDate(dateId: number) {
    if (!this.event || !this.editDateValue) return;
    try {
      await api.updateEventDate(this.event.id, dateId, this.editDateValue);
      this.editingDateId = null;
      this.dispatchEvent(new CustomEvent('refresh-events', { bubbles: true, composed: true }));
    } catch (e: any) {
      alert('Error updating date: ' + e.message);
    }
  }

  // --- Long Press Logic ---
  private handlePointerDown(e: PointerEvent, date: EventDate) {
    if (this.editingDateId === date.id) return;
    
    this.pressTimer = setTimeout(() => {
      this.toggleDateSelection(date);
    }, 600); // 600ms for long press
  }

  private handlePointerUp() {
    if (this.pressTimer) {
      clearTimeout(this.pressTimer);
      this.pressTimer = null;
    }
  }

  private toggleDateSelection(date: EventDate) {
    const isSelected = this.selectedDatesForDiff.find(d => d.id === date.id);
    if (isSelected) {
      this.selectedDatesForDiff = this.selectedDatesForDiff.filter(d => d.id !== date.id);
    } else {
      if (this.selectedDatesForDiff.length >= 2) {
        // Replace the older selection if we already have 2
        this.selectedDatesForDiff = [this.selectedDatesForDiff[1], date];
      } else {
        this.selectedDatesForDiff = [...this.selectedDatesForDiff, date];
      }
    }
    
    if (this.selectedDatesForDiff.length === 2) {
      this.calculateTimeDiff();
    } else {
      this.timeDifference = null;
    }
  }

  private calculateTimeDiff() {
    const d1 = new Date(this.selectedDatesForDiff[0].date_registered);
    const d2 = new Date(this.selectedDatesForDiff[1].date_registered);
    
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    this.timeDifference = `${diffDays} days passed between these dates.`;
  }

  render() {
    if (!this.open || !this.event) return html``;

    // Backend sends descending. User wants chronological, so let's reverse them for display.
    const sortedDates = [...this.event.dates].reverse();

    return html`
      <div class="overlay" @click="${(e: MouseEvent) => { if (e.target === e.currentTarget) this.close(); }}">
        <div class="modal">
          <div class="header">
            <h2>${this.event.name}</h2>
            <button class="close-btn" @click="${this.close}">&times;</button>
          </div>

          ${this.timeDifference ? html`
            <div class="calculation-result">${this.timeDifference}</div>
          ` : html`
            <div style="font-size: 0.875rem; color: #71717a; margin-bottom: 16px;">
              Long press two dates to calculate time passed between them.
            </div>
          `}

          <div class="section">
            <h3>Configuration</h3>
            <div class="form-group">
              <input type="number" placeholder="Amount" .value="${this.cadenceAmount}" @input="${(e: any) => this.cadenceAmount = e.target.value}">
              <select .value="${this.cadenceUnit}" @change="${(e: any) => this.cadenceUnit = e.target.value}">
                <option value="days">Days</option>
                <option value="weeks">Weeks</option>
                <option value="months">Months</option>
                <option value="years">Years</option>
              </select>
              <button @click="${this.handleSaveCadence}">Save Cadence</button>
            </div>
          </div>

          <div class="section">
            <h3>Dates</h3>
            <div class="form-group">
              <input type="date" .value="${this.newDate}" @input="${(e: any) => this.newDate = e.target.value}">
              <button @click="${this.handleAddDate}">Add Date</button>
            </div>

            <ul class="date-list">
              ${sortedDates.map(date => {
                const isSelected = this.selectedDatesForDiff.some(d => d.id === date.id);
                const isEditing = this.editingDateId === date.id;

                return html`
                  <li class="date-item ${isSelected ? 'selected' : ''}"
                      @pointerdown="${(e: PointerEvent) => this.handlePointerDown(e, date)}"
                      @pointerup="${this.handlePointerUp}"
                      @pointerleave="${this.handlePointerUp}"
                      @pointercancel="${this.handlePointerUp}">
                    
                    ${isEditing ? html`
                      <input type="date" .value="${this.editDateValue}" @input="${(e: any) => this.editDateValue = e.target.value}">
                      <div class="date-item-actions">
                        <button @click="${() => this.saveEditDate(date.id)}">Save</button>
                        <button class="danger" @click="${() => this.editingDateId = null}">Cancel</button>
                      </div>
                    ` : html`
                      <span>${formatDate(parseISODate(date.date_registered))}</span>
                      <div class="date-item-actions">
                        <button @click="${() => this.startEditDate(date)}">Edit</button>
                        <button class="danger" @click="${() => this.handleDeleteDate(date.id)}">Del</button>
                      </div>
                    `}
                  </li>
                `;
              })}
            </ul>
          </div>
        </div>
      </div>
    `;
  }
}
