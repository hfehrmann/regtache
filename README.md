# RegTache 🗓️

RegTache (Task Tracker) is a simple, modern web application to track events, recurring tasks, and habits. Built with **FastAPI** and **Lit**.

## Features
- **Responsive Dashboard:** Adaptive grid layout for all devices.
- **Due Date Tracking:** Automatically calculates due dates based on your custom cadence.
- **Event Management:** Add, edit, rename, or delete events and individual dates.
- **Smart Date Selection:** Single-click to see time passed since a date or between two dates.
- **Dark Mode:** Seamlessly toggle between light and dark themes.
- **Dockerized:** Easy deployment using pre-built images from GitHub Container Registry.

## Quick Start

1. **Download the configuration:**
   Download the `docker-compose.yml` and `.env.example` files from the latest release.

2. **Configure (Optional):**
   ```bash
   cp .env.example .env
   ```

3. **Run with Docker Compose:**
   ```bash
   docker compose up -d
   ```
   *Note: This will pull the pre-built images from `ghcr.io/hfehrmann/regtache` by default.*

4. **Access the app:**
   Open your browser at [http://localhost:5454](http://localhost:5454)

## Build from Source

If you want to build the images yourself:
```bash
git clone https://github.com/hfehrmann/regtache.git
cd regtache
docker compose up --build -d
```

## Development

To run in development mode with hot-reloading:
```bash
docker compose -f docker-compose.dev.yml up --build
```
- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend API: [http://localhost:8000/docs](http://localhost:8000/docs)
