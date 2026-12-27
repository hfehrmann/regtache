# RegTache 🗓️

RegTache (Task Tracker) is a simple, modern web application to track events, recurring tasks, and habits. Built with **FastAPI** and **Lit**.

## Features
- **Responsive Dashboard:** Adaptive grid layout for all devices.
- **Due Date Tracking:** Automatically calculates due dates based on your custom cadence.
- **Event Management:** Add, edit, rename, or delete events and individual dates.
- **Smart Date Selection:** Single-click to see time passed since a date or between two dates.
- **Dark Mode:** Seamlessly toggle between light and dark themes.
- **Dockerized:** Easy deployment with Docker and Docker Compose.

## Quick Start

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-repo/regtache.git
   cd regtache
   ```

2. **Configure (Optional):**
   ```bash
   cp .env.example .env
   ```

3. **Run with Docker Compose:**
   ```bash
   docker compose up -d
   ```

4. **Access the app:**
   Open your browser at [http://localhost:5454](http://localhost:5454)

## Development

To run in development mode with hot-reloading:
```bash
docker compose -f docker-compose.dev.yml up --build
```
- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend API: [http://localhost:8000/docs](http://localhost:8000/docs)
