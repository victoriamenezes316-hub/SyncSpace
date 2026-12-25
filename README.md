# SyncSpace

A real-time collaborative workspace built with React, TypeScript and Cloudflare's serverless infrastructure.

## Live Application

- [Full Application](https://syncspace-api.victoriamenezes.workers.dev)
- [Instant Demo](https://syncspace-demo.victoriamenezes.workers.dev)

## Features

- Interactive infinite whiteboard
- Drawing tools and customizable brushes
- 2D and 3D shapes
- Flowcharts and connectors
- Sticky notes and text editing
- Image manipulation
- Layers, grouping and alignment
- Undo and redo
- Document editor with Word export
- Project management and version history
- Light and dark themes
- Real-time multi-user collaboration
- Live cursors and user presence
- Account registration and session-based authentication
- Private invitation links
- Owner, editor and viewer permissions

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Canvas | Konva, React Konva |
| 3D Rendering | Three.js |
| Document Editor | TipTap |
| Backend | Cloudflare Workers |
| Database | Cloudflare D1, SQL |
| Real-Time Communication | WebSockets, Durable Objects |
| Local Storage | IndexedDB |
| Testing | Playwright |
| Deployment | Cloudflare Workers |

## Architecture

```mermaid
flowchart TD
    A[React and TypeScript Client]
    B[Cloudflare Workers API]
    C[Cloudflare Durable Objects]
    D[Cloudflare D1]
    E[IndexedDB]

    A -->|REST API| B
    A <-->|WebSocket| C
    B --> C
    B --> D
    C --> D
    A --> E
```

## Engineering Highlights

- Serverless full-stack architecture
- WebSocket-based board synchronization
- Incremental updates and patch deduplication
- Connection recovery and heartbeat mechanisms
- Session-based authentication with password hashing
- Role-based access control
- Rate limiting and request validation
- Lazy loading and production bundle optimization
- Persistent cloud and local project storage

## Getting Started

Install frontend dependencies:

```bash
npm install
```

Start the frontend:

```bash
npm run dev -- --host 127.0.0.1 --port 3000
```

In a separate terminal, start the backend:

```bash
cd backend
npm install
npx wrangler d1 migrations apply syncspace-db --local
npx wrangler dev --local --ip 127.0.0.1 --port 8788
```

## Testing

The project includes Playwright smoke tests and backend integration checks.

Manual production validation covered:

- Account registration and login
- Project creation and storage
- Private invitation links
- Real-time collaboration
- Logout
- Demo mode

## Deployment

The full application is deployed on Cloudflare Workers, using D1 and Durable Objects for persistent storage and real-time collaboration.

A separate instant demo provides access to the editor without registration.

The application operates within Cloudflare's free-tier quotas.

## Current Limitations

- Invitation links must be shared manually.
- Email ownership is not verified.
- Automated email delivery is not enabled.
- The standalone demo stores projects locally.
- Production security and connection recovery require further testing.

## Future Improvements

- Expanded automated test coverage
- Advanced collaboration conflict resolution
- Mobile experience improvements
- Email verification and account recovery
- Large asset storage with Cloudflare R2

## Author

**Victoria Menezes**

Computer Engineering Student

Developed as a full-stack software engineering portfolio project combining interactive frontend development, cloud infrastructure and real-time distributed systems.
