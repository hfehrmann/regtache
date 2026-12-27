import { LitElement, html, css, PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { Event, EventDate, CadenceUnit, api } from '../api';
import { formatDate, parseISODate, formatDuration } from '../utils/date-utils';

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
    
    .section { margin-bottom: 24px; }
    .section h3 { margin-top: 0; margin-bottom: 12px; font-size: 1.125rem; }
    
    .form-group { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; }
    input, select {
      padding: 8px; border: 1px solid var(--input-border); border-radius: 6px;
      background: var(--input-bg); color: var(--input-text);
      color-scheme: dark light;
    }
    
    .date-list { list-style: none; padding: 0; }
    .date-item {
      display: flex; justify-content: space-between; align-items: center;
      padding: 12px; border: 1px solid var(--card-border); border-radius: 6px; margin-bottom: 8px;
      user-select: none;
      cursor: pointer;
      transition: background-color 0.2s;
    }
    .date-item:hover { background-color: var(--bg-color); }
    .date-item.selected { background-color: var(--selected-bg); border-color: var(--selected-border); }
    .date-item-actions { display: flex; gap: 8px; }
    
    .calculation-result {
      background: var(--calc-bg); color: var(--calc-text); padding: 12px; border-radius: 6px; margin-bottom: 16px; border: 1px solid var(--calc-border);
      display: flex; align-items: center; gap: 8px;
    }
    .icon-btn {
      display: flex; align-items: center; justify-content: center;
      padding: 8px; background: transparent; color: var(--text-muted);
      border-radius: 4px; cursor: pointer; transition: all 0.2s;
      border: none;
    }
    .icon-btn:hover { background: var(--bg-color); color: var(--text-color); }
    .icon-btn.danger:hover { background: #fee2e2; color: var(--danger); }
    .no-spin::-webkit-inner-spin-button, .no-spin::-webkit-outer-spin-button {
      -webkit-appearance: none; margin: 0;
    }
    .no-spin { -moz-appearance: textfield; }
    .header-actions {
      display: flex; align-items: center; gap: 8px;
    }
    .primary-btn {
      background: var(--primary); color: white; border: none; padding: 8px 12px;
      border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center;
    }
    .primary-btn:hover { background: var(--primary-hover); }
    .danger {
      background: var(--danger); color: white; border: none; padding: 8px 12px;
      border-radius: 6px; cursor: pointer; display: flex; align-items: center; justify-content: center;
    }
    .danger:hover { background: var(--danger-hover); }

    .material-icons {
      font-family: 'Material Icons';
      font-weight: normal;
      font-style: normal;
      font-size: 24px;
      line-height: 1;
      letter-spacing: normal;
      text-transform: none;
      display: inline-block;
      white-space: nowrap;
      word-wrap: normal;
      direction: ltr;
      -webkit-font-smoothing: antialiased;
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
  @state() private showDeleteConfirm = false;
  @state() private isEditingName = false;
  @state() private editNameValue = '';

  // Cadence forms
  @state() private cadenceAmount = '';
  @state() private cadenceUnit: CadenceUnit = 'days';

  updated(changedProperties: PropertyValues) {
    if (changedProperties.has('event') && this.event) {
      this.cadenceAmount = this.event.cadence_amount?.toString() || '';
      this.cadenceUnit = this.event.cadence_unit || 'days';
      this.selectedDatesForDiff = [];
      this.timeDifference = null;
    }
    if (changedProperties.has('editingDateId') && this.editingDateId !== null) {
      this.openDatePicker();
    }
  }

  private async openDatePicker() {
    await this.updateComplete;
    const input = this.shadowRoot?.querySelector('input[type="date"].edit-input') as any;
    if (input) {
      input.focus();
      if (typeof input.showPicker === 'function') {
        try {
          input.showPicker();
        } catch (e) {
          // Fallback if showPicker is blocked
        }
      }
    }
  }

  private close() {
    this.isEditingName = false;
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  // --- Event Name Logic ---
  private startEditName() {
    if (!this.event) return;
    this.isEditingName = true;
    this.editNameValue = this.event.name;
  }

  private async saveEditName() {
    if (!this.event || !this.editNameValue.trim()) return;
    try {
      const updatedEvent = await api.updateEvent(this.event.id, {
        name: this.editNameValue.trim(),
        cadence_amount: this.event.cadence_amount,
        cadence_unit: this.event.cadence_unit
      });
      this.isEditingName = false;
      this.dispatchEvent(new CustomEvent('event-updated', { detail: updatedEvent, bubbles: true, composed: true }));
    } catch (e: any) {
      alert('Error updating event name: ' + e.message);
    }
  }

  // --- Cadence Logic ---
  private handleDeleteEvent() {
    this.showDeleteConfirm = true;
  }

  private async confirmDeleteEvent() {
    if (!this.event) return;
    try {
      await api.deleteEvent(this.event.id);
      this.showDeleteConfirm = false;
      this.dispatchEvent(new CustomEvent('refresh-events', { bubbles: true, composed: true }));
      this.close();
    } catch (e: any) {
      alert('Error deleting event: ' + e.message);
    }
  }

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

  private startEditDate(e: MouseEvent, date: EventDate) {
    e.stopPropagation(); // Don't trigger selection
    this.editingDateId = date.id;
    this.editDateValue = date.date_registered;
  }

  private async saveEditDate(e: MouseEvent, dateId: number) {
    e.stopPropagation();
    if (!this.event || !this.editDateValue) return;
    try {
      await api.updateEventDate(this.event.id, dateId, this.editDateValue);
      this.editingDateId = null;
      this.dispatchEvent(new CustomEvent('refresh-events', { bubbles: true, composed: true }));
    } catch (e: any) {
      alert('Error updating date: ' + e.message);
    }
  }

  private toggleDateSelection(date: EventDate) {
    const index = this.selectedDatesForDiff.findIndex(d => d.id === date.id);
    if (index !== -1) {
      // Deselect
      this.selectedDatesForDiff = this.selectedDatesForDiff.filter(d => d.id !== date.id);
    } else {
      // Select
      if (this.selectedDatesForDiff.length >= 2) {
        // Replace oldest or just start over. Let's shift.
        this.selectedDatesForDiff = [this.selectedDatesForDiff[1], date];
      } else {
        this.selectedDatesForDiff = [...this.selectedDatesForDiff, date];
      }
    }
    
    this.calculateDiff();
  }

  private calculateDiff() {
    if (this.selectedDatesForDiff.length === 0) {
      this.timeDifference = null;
      return;
    }

    if (this.selectedDatesForDiff.length === 1) {
      const d1 = new Date(this.selectedDatesForDiff[0].date_registered);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const duration = formatDuration(d1, today);
      const label = d1 < today ? 'passed since' : 'until';
      this.timeDifference = `${duration} ${label} selected date.`;
    } else {
      const d1 = new Date(this.selectedDatesForDiff[0].date_registered);
      const d2 = new Date(this.selectedDatesForDiff[1].date_registered);
      const duration = formatDuration(d1, d2);
      this.timeDifference = `${duration} passed between selected dates.`;
    }
  }

  render() {
    if (!this.open || !this.event) return html``;

    // Ensure dates are strictly ordered by date value (descending: newest first)
    const sortedDates = [...this.event.dates].sort((a, b) => 
      b.date_registered.localeCompare(a.date_registered)
    );

    return html`
      <div class="overlay" @click="${(e: MouseEvent) => { if (e.target === e.currentTarget) this.close(); }}">
        <div class="modal">
          ${this.showDeleteConfirm ? html`
            <div style="text-align: center; padding: 12px 0;">
              <h3 style="font-size: 1.5rem;">Delete Event?</h3>
              <p style="color: var(--text-muted); margin-bottom: 24px; font-weight: 500;">Are you sure you want to delete <strong>${this.event.name}</strong>? This action cannot be undone.</p>
              <div style="display: flex; gap: 12px; justify-content: center;">
                <button class="danger" @click="${this.confirmDeleteEvent}" style="padding: 10px 20px; font-weight: bold;">
                  Delete
                </button>
                <button class="primary-btn" @click="${() => this.showDeleteConfirm = false}" style="padding: 10px 20px; background: var(--bg-color); color: var(--text-color); border: 1px solid var(--card-border);">
                  Cancel
                </button>
              </div>
            </div>
          ` : html`
            <div class="header">
              ${this.isEditingName ? html`
                <div style="display: flex; gap: 8px; flex: 1; align-items: center; margin-right: 24px;">
                  <input type="text" style="flex: 1; font-size: 1.25rem; font-weight: 600;" .value="${this.editNameValue}" @input="${(e: any) => this.editNameValue = e.target.value}" @keydown="${(e: KeyboardEvent) => e.key === 'Enter' && this.saveEditName()}">
                  <button class="icon-btn" @click="${this.saveEditName}"><span class="material-icons">check</span></button>
                  <button class="icon-btn danger" @click="${() => this.isEditingName = false}"><span class="material-icons">close</span></button>
                </div>
              ` : html`
                <h2 style="cursor: pointer; flex: 1;" @click="${this.startEditName}" title="Click to rename">${this.event.name}</h2>
              `}
              <div class="header-actions">
                <button class="icon-btn danger" @click="${this.handleDeleteEvent}" title="Delete Event">
                  <span class="material-icons">delete</span>
                </button>
                <button class="icon-btn" @click="${this.close}" title="Close">
                  <span class="material-icons">close</span>
                </button>
              </div>
            </div>

            ${this.timeDifference ? html`
              <div class="calculation-result">
                <span class="material-icons">info</span>
                ${this.timeDifference}
              </div>
            ` : ''}

            <div class="section">
              <h3>Configuration</h3>
              <div class="form-group">
                <input type="number" class="no-spin" min="0" placeholder="Amount" .value="${this.cadenceAmount}" @input="${(e: any) => this.cadenceAmount = e.target.value}">
                <select .value="${this.cadenceUnit}" @change="${(e: any) => this.cadenceUnit = e.target.value}">
                  <option value="days">Days</option>
                  <option value="weeks">Weeks</option>
                  <option value="months">Months</option>
                  <option value="years">Years</option>
                </select>
                <button class="primary-btn" @click="${this.handleSaveCadence}" title="Save Cadence">
                  <span class="material-icons">save</span>
                </button>
              </div>
            </div>

            <div class="section">
              <h3>Dates</h3>
              <div class="form-group">
                <input type="date" .value="${this.newDate}" @input="${(e: any) => this.newDate = e.target.value}">
                <button class="primary-btn" @click="${this.handleAddDate}" title="Add Date">
                  <span class="material-icons">add_circle</span>
                </button>
              </div>

              <ul class="date-list">
                ${sortedDates.map(date => {
                  const isSelected = this.selectedDatesForDiff.some(d => d.id === date.id);
                  const isEditing = this.editingDateId === date.id;

                  return html`
                    <li class="date-item ${isSelected ? 'selected' : ''}" @click="${() => this.toggleDateSelection(date)}">
                      
                      ${isEditing ? html`
                        <input type="date" class="edit-input" .value="${this.editDateValue}" @input="${(e: any) => this.editDateValue = e.target.value}" @click="${(e: any) => e.stopPropagation()}">
                        <div class="date-item-actions">
                          <button class="icon-btn" @click="${(e: any) => this.saveEditDate(e, date.id)}"><span class="material-icons">check</span></button>
                          <button class="icon-btn danger" @click="${(e: any) => { e.stopPropagation(); this.editingDateId = null; }}"><span class="material-icons">close</span></button>
                        </div>
                      ` : html`
                        <span>${formatDate(parseISODate(date.date_registered))}</span>
                        <div class="date-item-actions">
                          <button class="icon-btn" @click="${(e: any) => this.startEditDate(e, date)}"><span class="material-icons">edit</span></button>
                          <button class="icon-btn danger" @click="${(e: any) => { e.stopPropagation(); this.handleDeleteDate(date.id); }}"><span class="material-icons">delete</span></button>
                        </div>
                      `}
                    </li>
                  `;
                })}
              </ul>
            </div>
          `}
        </div>
      </div>
    `;
  }
}
