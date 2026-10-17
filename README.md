# Universal Delivery Management System (UDMS)

A production-grade, multi-vertical delivery management and logistics platform.

## Directory Structure

```text
.
├── backend/                # Express & Node.js backend API, MongoDB models, tests & jobs
│   ├── src/                # Application source code
│   ├── tests/              # Automated test suites (Jest & Supertest)
│   ├── scripts/            # CLI seed and simulation tools
│   ├── docs/               # Architecture, API specifications & guides
│   ├── .env.example        # Environment variable template
│   └── package.json        # Backend dependencies & operational scripts
├── package.json            # Root workspace configuration
└── README.md
```

## Quick Start

### Running the Backend

From root:
```bash
npm run dev
```

Or from the `backend/` folder:
```bash
cd backend
npm install
npm run dev
```

### Running Tests

```bash
npm test
```

For complete documentation on API endpoints, database schemas, and architectural patterns, see [backend/README.md](backend/README.md).
