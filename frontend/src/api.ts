const isDev = process.env.NODE_ENV === 'development';
const BASE_URL = isDev ? 'http://localhost:8000/api' : '/api';

export interface EventDate {
  id: number;
  event_id: number;
  date_registered: string;
}

export type CadenceUnit = 'days' | 'weeks' | 'months' | 'years';

export interface Event {
  id: number;
  name: string;
  cadence_amount?: number;
  cadence_unit?: CadenceUnit;
  dates: EventDate[];
  due_date?: string;
}

export interface EventCreate {
  name: string;
  cadence_amount?: number;
  cadence_unit?: CadenceUnit;
}

export interface EventDateCreate {
  date_registered: string;
}

export class ApiClient {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  setToken(token: string) {
    this.token = token;
    localStorage.setItem('apiToken', token);
  }

  private async fetchAPI(endpoint: string, options: RequestInit = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'X-API-Token': this.token,
      ...options.headers,
    };

    const response = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || 'API request failed');
    }

    return response.json();
  }

  async getEvents(): Promise<Event[]> {
    return this.fetchAPI('/events/');
  }

  async createEvent(event: EventCreate): Promise<Event> {
    return this.fetchAPI('/events/', {
      method: 'POST',
      body: JSON.stringify(event),
    });
  }

  async updateEvent(id: number, event: EventCreate): Promise<Event> {
    return this.fetchAPI(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(event),
    });
  }

  async deleteEvent(id: number): Promise<void> {
    return this.fetchAPI(`/events/${id}`, { method: 'DELETE' });
  }

  async markEventToday(id: number): Promise<EventDate> {
    return this.fetchAPI(`/events/${id}/today/`, { method: 'POST' });
  }

  async addEventDate(eventId: number, date: string): Promise<EventDate> {
    return this.fetchAPI(`/events/${eventId}/dates/`, {
      method: 'POST',
      body: JSON.stringify({ date_registered: date }),
    });
  }

  async updateEventDate(eventId: number, dateId: number, date: string): Promise<EventDate> {
    return this.fetchAPI(`/events/${eventId}/dates/${dateId}`, {
      method: 'PUT',
      body: JSON.stringify({ date_registered: date }),
    });
  }

  async deleteEventDate(eventId: number, dateId: number): Promise<void> {
    return this.fetchAPI(`/events/${eventId}/dates/${dateId}`, { method: 'DELETE' });
  }
}

const defaultToken = localStorage.getItem('apiToken') || 'dev-token-123';
export const api = new ApiClient(defaultToken);
