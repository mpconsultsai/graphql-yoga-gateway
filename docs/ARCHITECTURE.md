# GraphQL Yoga Gateway - End-to-End Architecture

This document describes the complete end-to-end process from OpenAPI microservices to GraphQL client consumption, including workflows for adding new services and managing changes.

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [End-to-End Process Flow](#end-to-end-process-flow)
3. [Adding a New Microservice](#adding-a-new-microservice)
4. [Managing Deprecations and Changes](#managing-deprecations-and-changes)
5. [Versioning Strategy](#versioning-strategy)
6. [Code Generation Pipeline](#code-generation-pipeline)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         MICROSERVICES (REST/OpenAPI)                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                 │
│  │ Pet Service  │  │ User Service │  │ Order Service│                 │
│  │ (OpenAPI)    │  │ (OpenAPI)    │  │ (OpenAPI)    │                 │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘                 │
│         │                 │                 │                           │
│         └─────────────────┴─────────────────┘                           │
│                           │                                               │
└───────────────────────────┼───────────────────────────────────────────────┘
                            │
                            │ OpenAPI Specs (JSON/YAML)
                            │
┌───────────────────────────▼───────────────────────────────────────────────┐
│                    CODE GENERATION LAYER                                  │
│  ┌──────────────────────────────────────────────────────────────┐      │
│  │  @hey-api/openapi-ts                                          │      │
│  │  Generates: TypeScript Types + Fetch Clients                  │      │
│  │  Output: src/services/generated/{service}/                    │      │
│  └──────────────────────────────────────────────────────────────┘      │
│                            │                                             │
│                            │ Generated Types & Clients                   │
│                            │                                             │
│  ┌─────────────────────────▼─────────────────────────────────────┐      │
│  │  Service Wrappers (Manual)                                    │      │
│  │  - PetService, StoreService, UserService                      │      │
│  │  - Wraps generated clients with domain-specific methods        │      │
│  └─────────────────────────┬─────────────────────────────────────┘      │
└────────────────────────────┼─────────────────────────────────────────────┘
                              │
                              │ Service Instances with Tracing
                              │
┌─────────────────────────────▼─────────────────────────────────────────────┐
│                    GRAPHQL GATEWAY LAYER                                  │
│  ┌──────────────────────────────────────────────────────────────┐      │
│  │  GraphQL Schema (Manual)                                      │      │
│  │  - src/schema/{domain}.graphql                                │      │
│  │  - Defines GraphQL types, queries, mutations                   │      │
│  └─────────────────────────┬─────────────────────────────────────┘      │
│                            │                                             │
│  ┌─────────────────────────▼─────────────────────────────────────┐      │
│  │  Resolvers (Manual)                                           │      │
│  │  - src/resolvers/{domain}.ts                                  │      │
│  │  - Maps GraphQL operations to service calls                    │      │
│  │  - Handles error transformation                                │      │
│  └─────────────────────────┬─────────────────────────────────────┘      │
│                            │                                             │
│  ┌─────────────────────────▼─────────────────────────────────────┐      │
│  │  GraphQL Codegen                                              │      │
│  │  - Generates TypeScript types from schema                      │      │
│  │  - Output: src/generated/graphql.ts                            │      │
│  └─────────────────────────┬─────────────────────────────────────┘      │
└────────────────────────────┼─────────────────────────────────────────────┘
                              │
                              │ GraphQL API
                              │
┌─────────────────────────────▼─────────────────────────────────────────────┐
│                         CLIENT LAYER                                      │
│  ┌──────────────────────────────────────────────────────────────┐      │
│  │  GraphQL Clients                                             │      │
│  │  - React, Vue, Angular, Mobile apps                          │      │
│  │  - Use generated types from GraphQL schema                    │      │
│  └──────────────────────────────────────────────────────────────┘      │
└───────────────────────────────────────────────────────────────────────────┘
```

---

## End-to-End Process Flow

### Phase 1: OpenAPI Specification → TypeScript Services

```mermaid
graph TD
    A[Microservice OpenAPI Spec] -->|JSON/YAML| B[@hey-api/openapi-ts]
    B -->|Generate| C[TypeScript Types]
    B -->|Generate| D[Fetch-based Client]
    C --> E[src/services/generated/{service}/types.gen.ts]
    D --> F[src/services/generated/{service}/sdk.gen.ts]
    E --> G[Service Wrapper]
    F --> G
    G --> H[src/services/{service}-service.ts]
```

**Steps:**

1. **Obtain OpenAPI Specification**
   ```bash
   # From microservice endpoint
   curl http://microservice:3001/openapi.json > openapi-specs/pet-service.json
   
   # Or from local file
   # Already available in microservice repo
   ```

2. **Generate TypeScript Client**
   ```bash
   npm run openapi:generate:petstore
   # Or manually:
   npx openapi-ts \
     --input https://petstore3.swagger.io/api/v3/openapi.json \
     --output ./src/services/generated/petstore \
     --client fetch
   ```

3. **Generated Output Structure**
   ```
   src/services/generated/petstore/
   ├── types.gen.ts          # TypeScript interfaces (Pet, Order, etc.)
   ├── sdk.gen.ts            # Function exports (findPetsByStatus, etc.)
   ├── client/
   │   ├── client.gen.ts     # Client factory (createClient)
   │   └── types.gen.ts      # Client types
   └── index.ts              # Public exports
   ```

4. **Create Service Wrapper** (Manual)
   ```typescript
   // src/services/petstore-service.ts
   import { findPetsByStatus as findPetsByStatusFn, type Pet } from './generated/petstore';
   import type { Client } from './generated/petstore/client';
   
   export class PetService {
     constructor(private client: Client) {}
     
     async findPetsByStatus(status: 'available' | 'pending' | 'sold'): Promise<Pet[]> {
       const result = await findPetsByStatusFn({
         client: this.client,
         query: { status },
         throwOnError: true,
       });
       return result.data as Pet[];
     }
   }
   ```

### Phase 2: Service Integration → GraphQL Context

```mermaid
graph TD
    A[Service Wrappers] --> B[createServices Factory]
    B --> C[Hey API Client with Custom Fetch]
    C --> D[ApiClientWrapper]
    D --> E[Adds Tracing Headers]
    E --> F[GraphQLContext.services]
    F --> G[Resolvers]
```

**Steps:**

1. **Register Service in `services/index.ts`**
   ```typescript
   import { createClient } from './generated/petstore/client';
   import { PetService } from './petstore-service';
   
   export function createServices(context: GraphQLContext) {
     const baseURL = process.env.PETSTORE_BASE_URL || 'https://petstore3.swagger.io/api/v3';
     const fetchWrapper = createApiClientWrapper(context, baseURL);
     
     const client = createClient({
       baseUrl: baseURL,
       fetch: fetchWrapper,  // Adds x-request-id & x-correlation-id
       responseStyle: 'fields',
     });
     
     return {
       petService: new PetService(client),
       // ... other services
     };
   }
   ```

2. **Update GraphQL Context Type**
   ```typescript
   // src/types.ts
   export interface GraphQLContext {
     // ...
     services?: {
       petService: PetService;
       storeService: StoreService;
       // Add new services here
     };
   }
   ```

### Phase 3: GraphQL Schema Definition

```mermaid
graph TD
    A[Analyze OpenAPI Types] --> B[Design GraphQL Schema]
    B --> C[Create .graphql Files]
    C --> D[src/schema/{domain}.graphql]
    D --> E[Schema Merging]
    E --> F[src/schema/index.ts]
```

**Steps:**

1. **Analyze OpenAPI Types**
   - Review generated types: `Pet`, `Order`, `Category`, etc.
   - Identify relationships and nested structures
   - Plan GraphQL type hierarchy

2. **Create GraphQL Schema**
   ```graphql
   # src/schema/pet.graphql
   type Pet {
     id: ID
     name: String!
     category: Category
     photoUrls: [String!]!
     tags: [Tag!]
     status: PetStatus
   }
   
   type Query {
     findPetsByStatus(status: PetStatus!): [Pet!]!
     pet(id: ID!): Pet
   }
   
   type Mutation {
     addPet(input: AddPetInput!): Pet!
     updatePet(input: UpdatePetInput!): Pet!
   }
   ```

3. **Schema is Auto-Merged**
   ```typescript
   // src/schema/index.ts
   export const typeDefs = mergeTypeDefs([
     'type Query\n{}\n type Mutation\n{}\n',
     load('common.graphql'),
     load('pet.graphql'),
     load('store.graphql'),
   ]);
   ```

### Phase 4: Resolver Implementation

```mermaid
graph TD
    A[GraphQL Schema] --> B[GraphQL Codegen]
    B --> C[Generated Resolver Types]
    C --> D[Implement Resolvers]
    D --> E[Map to Service Calls]
    E --> F[Error Handling]
    F --> G[Type Transformation]
```

**Steps:**

1. **Generate GraphQL Types**
   ```bash
   npm run codegen
   # Generates: src/generated/graphql.ts
   ```

2. **Implement Resolvers**
   ```typescript
   // src/resolvers/pet.ts
   import type { Resolvers } from '../generated/graphql';
   import { toGraphQLError } from './error-utils';
   
   export const petResolvers: Resolvers = {
     Query: {
       findPetsByStatus: async (_, { status }, context) => {
         if (!context.services?.petService) {
           throw new GraphQLError('Pet service not available', {
             extensions: { code: ErrorCode.SERVICE_UNAVAILABLE, ... }
           });
         }
         
         try {
           const pets = await context.services.petService.findPetsByStatus(status);
           return pets.map(pet => ({
             id: pet.id?.toString(),
             name: pet.name || '',
             // ... transform OpenAPI types to GraphQL types
           }));
         } catch (error) {
           throw toGraphQLError(error, context, 'petstore');
         }
       },
     },
   };
   ```

3. **Merge Resolvers**
   ```typescript
   // src/resolvers/index.ts
   export const resolvers: Resolvers = merge(
     {},
     petResolvers,
     storeResolvers,
     commonResolvers
   );
   ```

### Phase 5: Client Consumption

```mermaid
graph TD
    A[GraphQL Schema] --> B[GraphQL Codegen]
    B --> C[TypeScript Types]
    C --> D[Client Codegen]
    D --> E[Client Types]
    E --> F[React/Vue/Angular App]
```

**Client-Side (Example with React + Apollo):**

1. **Generate Client Types**
   ```bash
   # In client project
   graphql-codegen --config codegen.client.ts
   ```

2. **Use in Components**
   ```typescript
   import { useFindPetsByStatusQuery } from './generated/graphql';
   
   function PetList() {
     const { data, loading } = useFindPetsByStatusQuery({
       variables: { status: 'available' }
     });
     
     return data?.findPetsByStatus.map(pet => (
       <div key={pet.id}>{pet.name}</div>
     ));
   }
   ```

---

## Adding a New Microservice

### Step-by-Step Workflow

```mermaid
graph TD
    A[New Microservice Available] --> B[Get OpenAPI Spec]
    B --> C[Generate TypeScript Client]
    C --> D[Create Service Wrapper]
    D --> E[Register in services/index.ts]
    E --> F[Update GraphQLContext Type]
    F --> G[Design GraphQL Schema]
    G --> H[Implement Resolvers]
    H --> I[Test Integration]
    I --> J[Deploy]
```

### Detailed Steps

#### 1. **Get OpenAPI Specification**

```bash
# Option A: From running service
curl http://new-service:3002/openapi.json > openapi-specs/new-service.json

# Option B: From service repository
# Clone service repo and locate openapi.yaml or openapi.json

# Option C: Service provides spec endpoint
# Already available at http://new-service:3002/openapi.json
```

#### 2. **Add Generation Script**

```json
// package.json
{
  "scripts": {
    "openapi:generate:new-service": "openapi-ts --input ${NEW_SERVICE_OPENAPI_URL:-http://localhost:3002/openapi.json} --output ./src/services/generated/new-service --client fetch"
  }
}
```

#### 3. **Generate TypeScript Client**

```bash
NEW_SERVICE_OPENAPI_URL=http://new-service:3002/openapi.json \
  npm run openapi:generate:new-service
```

**Generated Structure:**
```
src/services/generated/new-service/
├── types.gen.ts          # TypeScript types
├── sdk.gen.ts            # API functions
├── client/               # Client factory
└── index.ts              # Exports
```

#### 4. **Create Service Wrapper**

```typescript
// src/services/new-service.ts
import {
  getItems as getItemsFn,
  createItem as createItemFn,
  type Item,
} from './generated/new-service';
import type { Client } from './generated/new-service/client';

export class NewService {
  constructor(private client: Client) {}

  async getItems(): Promise<Item[]> {
    const result = await getItemsFn({
      client: this.client,
      throwOnError: true,
    });
    return result.data as Item[];
  }

  async createItem(item: Omit<Item, 'id'>): Promise<Item> {
    const result = await createItemFn({
      client: this.client,
      body: item,
      throwOnError: true,
    });
    return result.data as Item;
  }
}
```

#### 5. **Register Service**

```typescript
// src/services/index.ts
import { createClient } from './generated/new-service/client';
import { NewService } from './new-service';

export function createServices(context: GraphQLContext) {
  // ... existing services ...
  
  const newServiceBaseURL = process.env.NEW_SERVICE_BASE_URL || 'http://localhost:3002';
  const newServiceFetchWrapper = createApiClientWrapper(context, newServiceBaseURL);
  
  const newServiceClient = createClient({
    baseUrl: newServiceBaseURL,
    fetch: newServiceFetchWrapper,
    responseStyle: 'fields',
  });

  return {
    // ... existing services ...
    newService: new NewService(newServiceClient),
  };
}
```

#### 6. **Update GraphQL Context**

```typescript
// src/types.ts
import type { NewService as NewServiceClass } from './services/new-service';

export interface GraphQLContext {
  // ...
  services?: {
    // ... existing services ...
    newService: NewServiceClass;
  };
}
```

#### 7. **Design GraphQL Schema**

```graphql
# src/schema/new-service.graphql
type Item {
  id: ID!
  name: String!
  description: String
  createdAt: String!
}

extend type Query {
  items: [Item!]!
  item(id: ID!): Item
}

extend type Mutation {
  createItem(input: CreateItemInput!): Item!
}
```

#### 8. **Implement Resolvers**

```typescript
// src/resolvers/new-service.ts
import type { Resolvers } from '../generated/graphql';
import { toGraphQLError, ErrorCode } from './error-utils';

export const newServiceResolvers: Resolvers = {
  Query: {
    items: async (_, __, context) => {
      if (!context.services?.newService) {
        throw new GraphQLError('New service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        const items = await context.services.newService.getItems();
        return items.map(item => ({
          id: item.id?.toString(),
          name: item.name || '',
          description: item.description,
          createdAt: item.createdAt || new Date().toISOString(),
        }));
      } catch (error: any) {
        throw toGraphQLError(error, context, 'new-service');
      }
    },
  },
  Mutation: {
    createItem: async (_, { input }, context) => {
      // ... implementation
    },
  },
};
```

#### 9. **Merge Resolvers**

```typescript
// src/resolvers/index.ts
import { newServiceResolvers } from './new-service';

export const resolvers: Resolvers = merge(
  {},
  petResolvers,
  storeResolvers,
  newServiceResolvers,  // Add new resolver
  commonResolvers
);
```

#### 10. **Add Environment Variables**

```bash
# .env
NEW_SERVICE_BASE_URL=http://localhost:3002
NEW_SERVICE_OPENAPI_URL=http://localhost:3002/openapi.json
```

#### 11. **Test Integration**

```typescript
// src/resolvers/new-service.test.ts
import { newServiceResolvers } from './new-service';

describe('NewService Resolvers', () => {
  it('should fetch items', async () => {
    const mockService = {
      getItems: vi.fn().mockResolvedValue([
        { id: 1, name: 'Item 1' }
      ]),
    };

    const result = await newServiceResolvers.Query.items(
      {},
      {},
      { services: { newService: mockService } } as any
    );

    expect(result).toHaveLength(1);
  });
});
```

---

## Managing Deprecations and Changes

### Change Management Strategy

```mermaid
graph TD
    A[Microservice Changes] --> B{Change Type?}
    B -->|Breaking| C[Version Strategy]
    B -->|Non-Breaking| D[Update Schema]
    B -->|Deprecation| E[Deprecation Process]
    C --> F[New Service Version]
    D --> G[Regenerate & Update]
    E --> H[Mark as Deprecated]
    F --> I[Test & Deploy]
    G --> I
    H --> I
```

### 1. **Non-Breaking Changes** (Additive)

**Scenario:** Microservice adds a new field or endpoint

**Process:**

1. **Regenerate Client**
   ```bash
   npm run openapi:generate:petstore
   ```

2. **Update GraphQL Schema** (if exposing new field)
   ```graphql
   # src/schema/pet.graphql
   type Pet {
     # ... existing fields ...
     newField: String  # New optional field
   }
   ```

3. **Update Resolvers** (if needed)
   ```typescript
   return pets.map(pet => ({
     // ... existing fields ...
     newField: pet.newField,  // New field automatically available
   }));
   ```

4. **Regenerate GraphQL Types**
   ```bash
   npm run codegen
   ```

5. **Test & Deploy**
   - No breaking changes to existing clients
   - New field is optional, so old clients continue working

### 2. **Breaking Changes** (Removal/Modification)

**Scenario:** Microservice removes a field or changes response structure

**Process:**

#### Option A: Versioned Services (Recommended)

1. **Keep Old Service Version**
   ```typescript
   // src/services/index.ts
   export function createServices(context: GraphQLContext) {
     // Old version
     const petServiceV1 = new PetService(createClient({
       baseUrl: process.env.PETSTORE_BASE_URL_V1,
       fetch: createApiClientWrapper(context, process.env.PETSTORE_BASE_URL_V1),
     }));
     
     // New version
     const petServiceV2 = new PetServiceV2(createClient({
       baseUrl: process.env.PETSTORE_BASE_URL_V2,
       fetch: createApiClientWrapper(context, process.env.PETSTORE_BASE_URL_V2),
     }));
     
     return {
       petService: petServiceV2,  // Default to new version
       petServiceV1,               // Keep old version available
     };
   }
   ```

2. **Versioned GraphQL Schema**
   ```graphql
   # src/schema/pet.graphql
   type Pet {
     id: ID!
     name: String!
     # Old field removed
     # oldField: String  # Removed in v2
     newField: String!  # New required field
   }
   
   # Keep old type for migration
   type PetV1 {
     id: ID!
     name: String!
     oldField: String
   }
   ```

3. **Gradual Migration**
   ```typescript
   // Resolver supports both versions during migration
   export const petResolvers: Resolvers = {
     Query: {
       pet: async (_, { id }, context) => {
         try {
           // Try new version first
           return await context.services.petService.getPetById(id);
         } catch (error) {
           // Fallback to old version if needed
           return await context.services.petServiceV1.getPetById(id);
         }
       },
     },
   };
   ```

#### Option B: Coordinate Deployment

1. **Update Schema & Resolvers**
2. **Deploy GraphQL Gateway** (with new schema)
3. **Deploy Microservice** (with breaking changes)
4. **Update Clients** (to handle new structure)

**Timeline:**
```
Day 1: Deploy GraphQL Gateway (new schema, old service)
Day 2: Deploy Microservice (breaking changes)
Day 3: Monitor & fix issues
```

### 3. **Deprecation Process**

**Scenario:** Field or endpoint is deprecated but still functional

**Process:**

1. **Mark as Deprecated in GraphQL Schema**
   ```graphql
   type Pet {
     id: ID!
     name: String!
     
     """
     @deprecated Use newField instead. Will be removed in v2.0.0
     """
     oldField: String
     
     newField: String!
   }
   ```

2. **Add Deprecation Notice in Resolvers**
   ```typescript
   Pet: {
     oldField: (parent) => {
       // Log deprecation warning
       console.warn('oldField is deprecated, use newField instead');
       return parent.oldField;
     },
   },
   ```

3. **Update Documentation**
   ```markdown
   ## Deprecation Notice
   
   The `oldField` field is deprecated and will be removed in v2.0.0.
   Please migrate to `newField` by [date].
   ```

4. **Monitor Usage**
   ```typescript
   // Track deprecated field usage
   if (info.fieldName === 'oldField') {
     metrics.increment('deprecated_field_usage', {
       field: 'oldField',
       client: context.request.headers.get('user-agent'),
     });
   }
   ```

5. **Remove After Migration Period**
   - After 3-6 months (or agreed timeline)
   - Remove from schema
   - Remove from resolvers
   - Update clients

### 4. **Change Detection & Validation**

**Automated Checks:**

```typescript
// scripts/validate-openapi-changes.ts
import { compareOpenAPISpecs } from './openapi-diff';

async function validateChanges() {
  const oldSpec = await fetch('http://petstore:3001/openapi.json').then(r => r.json());
  const newSpec = await fetch('http://petstore:3001/openapi.json').then(r => r.json());
  
  const diff = compareOpenAPISpecs(oldSpec, newSpec);
  
  if (diff.breaking.length > 0) {
    console.error('Breaking changes detected:', diff.breaking);
    process.exit(1);
  }
  
  if (diff.deprecations.length > 0) {
    console.warn('Deprecations detected:', diff.deprecations);
  }
}
```

---

## Versioning Strategy

### Semantic Versioning for GraphQL Schema

```
v1.0.0 → v1.1.0  (Non-breaking additions)
v1.1.0 → v2.0.0  (Breaking changes)
```

### Version Management

1. **GraphQL Schema Versioning**
   ```graphql
   # Use @deprecated directive for gradual removal
   # Version in schema comments
   # schema.graphql
   # Version: 1.2.0
   # Last Updated: 2024-01-15
   ```

2. **Service Versioning**
   ```typescript
   // Environment-based versioning
   PETSTORE_BASE_URL_V1=http://petstore-v1:3001
   PETSTORE_BASE_URL_V2=http://petstore-v2:3001
   ```

3. **API Versioning**
   ```typescript
   // URL-based versioning
   const baseURL = process.env.PETSTORE_BASE_URL || 'http://petstore:3001/api/v3';
   ```

---

## Code Generation Pipeline

### Complete Pipeline

```mermaid
graph LR
    A[OpenAPI Specs] --> B[Hey API Codegen]
    B --> C[TypeScript Types]
    C --> D[Service Wrappers]
    D --> E[GraphQL Schema]
    E --> F[GraphQL Codegen]
    F --> G[Resolver Types]
    G --> H[Client Codegen]
    H --> I[Client Types]
```

### Generation Commands

```bash
# 1. Generate OpenAPI clients
npm run openapi:generate:petstore
npm run openapi:generate:user-service

# 2. Generate GraphQL types
npm run codegen

# 3. Watch mode (development)
npm run codegen:watch

# 4. Client-side (in client project)
npm run codegen:client
```

### CI/CD Integration

```yaml
# .github/workflows/codegen.yml
name: Code Generation

on:
  push:
    branches: [main]
  pull_request:

jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      
      - name: Install dependencies
        run: npm ci
      
      - name: Generate OpenAPI clients
        run: |
          npm run openapi:generate:petstore
          npm run openapi:generate:user-service
      
      - name: Generate GraphQL types
        run: npm run codegen
      
      - name: Check for changes
        run: |
          git diff --exit-code || (echo "Generated files changed" && exit 1)
```

---

## Best Practices

### 1. **Service Isolation**
- One service wrapper per microservice
- Independent error handling per service
- Separate base URLs and timeouts

### 2. **Type Safety**
- Always use generated types
- Avoid `any` types in resolvers
- Type-check service responses

### 3. **Error Handling**
- Use `toGraphQLError` for consistent errors
- Include tracing IDs in all errors
- Log errors centrally

### 4. **Testing**
- Mock services in resolver tests
- Test error scenarios
- Integration tests for full flow

### 5. **Documentation**
- Document schema changes
- Keep OpenAPI specs up to date
- Document deprecation timelines

---

## Troubleshooting

### Common Issues

1. **Generated Types Don't Match**
   - Regenerate: `npm run openapi:generate:petstore`
   - Clear cache: `rm -rf node_modules/.cache`

2. **GraphQL Schema Errors**
   - Check schema syntax: `npm run codegen`
   - Verify type compatibility

3. **Service Not Available**
   - Check environment variables
   - Verify service registration in `services/index.ts`
   - Check network connectivity

4. **Tracing Headers Missing**
   - Verify `createApiClientWrapper` is used
   - Check `getTracingHeaders` callback
   - Inspect network requests

---

## Summary

This architecture provides:

✅ **Type Safety**: End-to-end TypeScript types from OpenAPI → GraphQL → Client  
✅ **Tracing**: Automatic request/correlation ID propagation  
✅ **Scalability**: Easy to add new microservices  
✅ **Maintainability**: Clear separation of concerns  
✅ **Versioning**: Support for gradual migrations  
✅ **Error Handling**: Consistent error format across all layers  

The process is:
1. **Generate** → OpenAPI specs to TypeScript clients
2. **Wrap** → Create service wrappers with domain logic
3. **Define** → Design GraphQL schema
4. **Implement** → Write resolvers mapping to services
5. **Generate** → GraphQL types for clients
6. **Consume** → Use in frontend/mobile apps

