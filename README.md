# GraphQL Yoga Application

A modern GraphQL server built with GraphQL Yoga, TypeScript, and security best practices.

## Features

- ✅ **TypeScript** - Full type safety with generated types
- ✅ **GraphQL Yoga** - Modern, fast GraphQL server
- ✅ **Security Best Practices** - Query depth limiting, complexity analysis, request size limits
- ✅ **Vitest** - Fast unit testing framework
- ✅ **Code Generation** - Auto-generated TypeScript types from GraphQL schema

## Getting Started

### Installation

```bash
npm install
```

### Generate TypeScript Types

Before running the application, generate TypeScript types from your GraphQL schema:

```bash
npm run codegen
```

Or watch for changes:

```bash
npm run codegen:watch
```

### Development

Start the development server:

```bash
npm run dev
```

The GraphQL endpoint will be available at `http://localhost:4000/graphql`

### Building

Build the application for production:

```bash
npm run build
```

### Running Production Build

```bash
npm start
```

## Testing

Run tests:

```bash
npm test
```

Run tests with coverage:

```bash
npm run test:coverage
```

Run tests with UI:

```bash
npm run test:ui
```

## Security Features

This application implements several GraphQL security best practices:

1. **Query Depth Limiting** - Prevents deeply nested queries (default: 10 levels)
2. **Query Complexity Analysis** - Limits query complexity (default: 1000)
3. **Request Size Limiting** - Limits request body size (100KB)
4. **Introspection Control** - Disables GraphiQL in production
5. **Context Validation** - Ready for authentication and authorization

### Configuration

You can configure security settings via environment variables:

```bash
PORT=4000
MAX_DEPTH=10
MAX_COMPLEXITY=1000
NODE_ENV=production
```

## Documentation

📚 **Comprehensive documentation is available in the [`docs/`](./docs/) directory:**

- **[Architecture Guide](./docs/ARCHITECTURE.md)** - Complete end-to-end architecture, workflows, and best practices
- **[Architecture Diagrams](./docs/ARCHITECTURE_DIAGRAM.md)** - Visual diagrams of the system architecture
- **[Quick Reference](./docs/QUICK_REFERENCE.md)** - Quick lookup for common tasks and commands
- **[Tracing Architecture](./docs/TRACING_ARCHITECTURE.md)** - Distributed tracing implementation

## Project Structure

```
.
├── src/
│   ├── schema/             # GraphQL schema definitions (modular)
│   ├── resolvers/           # GraphQL resolvers (modular)
│   ├── services/            # API service layer with OpenAPI clients
│   ├── generated/           # Generated GraphQL types (gitignored)
│   ├── plugins/             # GraphQL Yoga plugins
│   ├── server.ts            # Server configuration
│   ├── types.ts             # TypeScript type definitions
│   └── index.ts             # Application entry point
├── docs/                    # Comprehensive documentation
├── codegen.ts               # GraphQL Code Generator config
├── vite.config.mts          # Vite build configuration
└── tsconfig.json            # TypeScript configuration
```

## Exportable Types

All TypeScript types are exported from `src/types.ts`:

```typescript
import type {
  Query,
  Mutation,
  User,
  CreateUserInput,
  UpdateUserInput,
  Health,
  Resolvers,
  GraphQLContext,
  GraphQLYogaOptions,
} from './src/types';
```

## GraphQL Schema

The application includes a sample schema with:

- **Query**: `user`, `users`, `health`
- **Mutation**: `createUser`, `updateUser`, `deleteUser`
- **Types**: `User`, `Health`
- **Inputs**: `CreateUserInput`, `UpdateUserInput`

## License

MIT

