# Quick Reference Guide

Quick commands and workflows for common tasks.

## Code Generation

### Generate OpenAPI Client
```bash
# Single service
npm run openapi:generate:petstore

# With custom URL
NEW_SERVICE_OPENAPI_URL=http://localhost:3002/openapi.json \
  npm run openapi:generate:new-service

# All services (if configured in openapi-ts.config.ts)
npm run openapi:generate
```

### Generate GraphQL Types
```bash
# One-time generation
npm run codegen

# Watch mode (auto-regenerate on schema changes)
npm run codegen:watch
```

## Adding a New Microservice

### 1. Generate Client
```bash
# Add script to package.json
"openapi:generate:new-service": "openapi-ts --input ${NEW_SERVICE_OPENAPI_URL} --output ./src/services/generated/new-service --client fetch"

# Generate
npm run openapi:generate:new-service
```

### 2. Create Service Wrapper
```typescript
// src/services/new-service.ts
import { getItems as getItemsFn, type Item } from './generated/new-service';
import type { Client } from './generated/new-service/client';

export class NewService {
  constructor(private client: Client) {}
  async getItems(): Promise<Item[]> {
    const result = await getItemsFn({ client: this.client, throwOnError: true });
    return result.data as Item[];
  }
}
```

### 3. Register Service
```typescript
// src/services/index.ts
import { createClient } from './generated/new-service/client';
import { NewService } from './new-service';

export function createServices(context: GraphQLContext) {
  const baseURL = process.env.NEW_SERVICE_BASE_URL || 'http://localhost:3002';
  const fetchWrapper = createApiClientWrapper(context, baseURL);
  const client = createClient({ baseUrl: baseURL, fetch: fetchWrapper, responseStyle: 'fields' });
  
  return {
    // ... existing services
    newService: new NewService(client),
  };
}
```

### 4. Update Context Type
```typescript
// src/types.ts
import type { NewService as NewServiceClass } from './services/new-service';

export interface GraphQLContext {
  services?: {
    // ... existing services
    newService: NewServiceClass;
  };
}
```

### 5. Create GraphQL Schema
```graphql
# src/schema/new-service.graphql
type Item {
  id: ID!
  name: String!
}

extend type Query {
  items: [Item!]!
}
```

### 6. Implement Resolver
```typescript
// src/resolvers/new-service.ts
export const newServiceResolvers: Resolvers = {
  Query: {
    items: async (_, __, context) => {
      if (!context.services?.newService) {
        throw new GraphQLError('Service not available', { /* ... */ });
      }
      const items = await context.services.newService.getItems();
      return items.map(item => ({ id: item.id?.toString(), name: item.name || '' }));
    },
  },
};
```

### 7. Merge Resolvers
```typescript
// src/resolvers/index.ts
export const resolvers: Resolvers = merge(
  {},
  petResolvers,
  storeResolvers,
  newServiceResolvers,  // Add here
  commonResolvers
);
```

## Handling Changes

### Non-Breaking Change (New Field)
```bash
# 1. Regenerate client
npm run openapi:generate:petstore

# 2. Update schema (if exposing new field)
# src/schema/pet.graphql - add new field

# 3. Update resolver (if needed)
# src/resolvers/pet.ts - map new field

# 4. Regenerate GraphQL types
npm run codegen
```

### Breaking Change (Remove Field)
```typescript
// Option 1: Version the service
// Keep old version available during migration

// Option 2: Coordinate deployment
// 1. Update GraphQL schema & resolvers
// 2. Deploy GraphQL gateway
// 3. Deploy microservice
// 4. Update clients
```

### Deprecation
```graphql
# src/schema/pet.graphql
type Pet {
  """
  @deprecated Use newField instead. Will be removed in v2.0.0
  """
  oldField: String
  newField: String!
}
```

## File Structure

```
src/
├── schema/                    # GraphQL schema definitions
│   ├── common.graphql
│   ├── pet.graphql
│   ├── store.graphql
│   └── index.ts              # Schema merging
├── resolvers/                 # GraphQL resolvers
│   ├── pet.ts
│   ├── store.ts
│   ├── common.ts
│   ├── error-utils.ts
│   └── index.ts              # Resolver merging
├── services/                  # API service layer
│   ├── generated/            # Generated OpenAPI clients
│   │   └── petstore/
│   ├── petstore-service.ts    # Service wrapper
│   ├── store-service.ts
│   ├── api-client.ts          # Custom HTTP client
│   ├── api-client-wrapper.ts  # Fetch wrapper for tracing
│   └── index.ts               # Service factory
├── generated/                 # Generated GraphQL types
│   └── graphql.ts
└── types.ts                   # Type definitions
```

## Environment Variables

```bash
# Service URLs
PETSTORE_BASE_URL=https://petstore3.swagger.io/api/v3
USER_SERVICE_BASE_URL=http://localhost:3001
NEW_SERVICE_BASE_URL=http://localhost:3002

# OpenAPI Spec URLs (for generation)
PETSTORE_OPENAPI_URL=https://petstore3.swagger.io/api/v3/openapi.json
USER_SERVICE_OPENAPI_URL=http://localhost:3001/openapi.json

# Server
PORT=4000
NODE_ENV=production
```

## Testing

### Test Resolver
```typescript
import { petResolvers } from './pet';

describe('Pet Resolvers', () => {
  it('should fetch pets', async () => {
    const mockService = {
      findPetsByStatus: vi.fn().mockResolvedValue([{ id: 1, name: 'Fido' }]),
    };
    
    const result = await petResolvers.Query.findPetsByStatus(
      {},
      { status: 'available' },
      { services: { petService: mockService } } as any
    );
    
    expect(result).toHaveLength(1);
  });
});
```

### Test Service
```typescript
import { PetService } from './petstore-service';

describe('PetService', () => {
  it('should call API with correct params', async () => {
    const mockClient = {
      get: vi.fn().mockResolvedValue({ data: [{ id: 1, name: 'Fido' }] }),
    };
    
    const service = new PetService(mockClient as any);
    await service.findPetsByStatus('available');
    
    expect(mockClient.get).toHaveBeenCalledWith(
      expect.objectContaining({ query: { status: 'available' } })
    );
  });
});
```

## Common Patterns

### Error Handling
```typescript
try {
  const result = await context.services.petService.getPetById(id);
  return result;
} catch (error: any) {
  throw toGraphQLError(error, context, 'petstore');
}
```

### Type Transformation
```typescript
// OpenAPI type → GraphQL type
return pets.map(pet => ({
  id: pet.id?.toString(),        // number → string
  name: pet.name || '',           // nullable → non-null
  status: pet.status as any,       // type assertion if needed
}));
```

### Nullable Fields
```typescript
// Handle nullable fields from API
category: pet.category
  ? { id: pet.category.id?.toString(), name: pet.category.name }
  : null,
```

### Service Availability Check
```typescript
if (!context.services?.petService) {
  throw new GraphQLError('Pet service not available', {
    extensions: {
      code: ErrorCode.SERVICE_UNAVAILABLE,
      requestId: context.requestId,
      correlationId: context.correlationId,
    },
  });
}
```

## Debugging

### Check Generated Types
```bash
# View generated OpenAPI types
cat src/services/generated/petstore/types.gen.ts

# View generated GraphQL types
cat src/generated/graphql.ts
```

### Verify Tracing Headers
```typescript
// Add logging in api-client-wrapper.ts
console.log('Tracing headers:', {
  'x-request-id': context.requestId,
  'x-correlation-id': context.correlationId,
});
```

### Test Service Connection
```typescript
// In resolver, log service calls
console.log('Calling service:', {
  service: 'petService',
  method: 'findPetsByStatus',
  args: { status },
});
```

## Useful Commands

```bash
# Development
npm run dev              # Start dev server with watch
npm run build            # Build for production
npm start                # Run production build

# Testing
npm test                 # Run tests
npm run test:coverage    # Test with coverage
npm run test:ui          # Test with UI

# Code Generation
npm run codegen          # Generate GraphQL types
npm run codegen:watch    # Watch mode
npm run openapi:generate:petstore  # Generate OpenAPI client
```

