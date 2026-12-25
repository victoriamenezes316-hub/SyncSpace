# SyncSpace

A real-time collaborative workspace for whiteboarding, visual thinking,
diagramming and document creation, built with React, TypeScript and
Cloudflare's developer platform.

## Live Demo

**[Try SyncSpace](https://syncspace-demo.victoriamenezes.workers.dev)**

No installation or registration required.

## Features

- Interactive infinite canvas
- Drawing tools and customizable brushes
- 2D and interactive 3D shapes
- Flowcharts and connectors
- Layers, grouping and object transformations
- Rich-text document editor
- Project management, folders and templates
- Version history and local persistence
- PNG, JPEG, SVG, JSON and Word export
- Light and dark themes
- Real-time board synchronization
- Live cursors and participant presence
- Authentication and role-based permissions
- Email invitations

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Canvas | Konva, React Konva |
| 3D Rendering | Three.js |
| Document Editor | TipTap |
| Backend | Cloudflare Workers |
| Database | Cloudflare D1 |
| Real-time Communication | Durable Objects, WebSockets |
| Local Storage | IndexedDB |
| Email Service | Resend |
| Testing | Playwright |
| Deployment | Cloudflare Workers Static Assets |

## Architecture

```mermaid
flowchart TD
    A[React and TypeScript Client]
    A --> B[IndexedDB]
    A --> C[Cloudflare Workers REST API]
    A <-->|WebSockets| D[Durable Objects]
    C --> E[Cloudflare D1]
    D --> E
    C --> F[Resend Email API]
```

## Engineering Highlights

- Serverless backend architecture
- WebSocket-based board synchronization
- Incremental updates and patch deduplication
- Connection recovery and heartbeat mechanisms
- Session-based authentication
- Owner, editor and viewer permissions
- Rate limiting and request validation
- Lazy loading and production bundle optimization

## Getting Started

### Install frontend dependencies

```bash
npm install
```

### Run the frontend

```bash
npm run dev -- --host 127.0.0.1 --port 3000
```

### Run the backend locally

In a separate terminal:

```bash
cd backend
npm install
npx wrangler d1 migrations apply syncspace-db --local
npx wrangler dev --local --ip 127.0.0.1 --port 8788
```

Email delivery requires additional Resend configuration.

## Testing

The project includes Playwright smoke tests and backend integration
checks covering authentication, access isolation and WebSocket behavior.

## Deployment Status

The public demo is hosted on Cloudflare and provides access to the
editor without registration. Projects are stored locally in the browser.

The full application includes a separate collaborative backend.
Cloud projects and multi-user collaboration are disabled in the
public demo.

Further production security and recovery testing is planned.

## Future Improvements

- Expanded automated test coverage
- Advanced collaboration conflict resolution
- Mobile experience improvements
- Production authentication hardening
- Large asset storage with Cloudflare R2

## Author

**Victoria Menezes**

Computer Engineering Student

Developed as a full-stack software engineering portfolio project,
combining interactive frontend development with cloud infrastructure
and real-time distributed systems.
