# Services Layer

This directory contains services for integrating with REST API microservices.

## Architecture

```
services/
├── api-client.ts              # Base HTTP client with error handling, timeout, tracing
├── api-client-wrapper.ts      # Wrapper for OpenAPI generated clients to add tracing headers
├── generated/                 # Auto-generated services from OpenAPI specs
│   └── petstore/              # Generated from Petstore OpenAPI spec (example)
│       ├── services/          # Service classes (PetService, StoreService, etc.)
│       ├── models/            # TypeScript types for API models
│       └── core/              # Core utilities (request, error handling)
└── index.ts                   # Service factory and exports
```

## Best Practices

### 1. **Service per Microservice**
- Create one service class per microservice domain
- Each service uses an `ApiClient` instance configured for that service

### 2. **Type Safety**
- Define TypeScript interfaces for all API request/response types
- Use these types in service methods for compile-time safety

### 3. **Error Handling**
- Handle HTTP errors appropriately (404 → null, 500 → throw)
- Use custom error types for better error messages
- Log errors for debugging

### 4. **Configuration**
- Use environment variables for service URLs
- Set appropriate timeouts per service
- Configure authentication headers

### 5. **Testing**
- Mock services in tests
- Test error scenarios
- Use dependency injection for testability

## Generating Services from OpenAPI Specs

### Option 1: Using openapi-typescript-codegen (Currently Installed ✅)

This tool generates TypeScript clients directly from OpenAPI/Swagger specifications.

**Usage:**
```bash
# Generate from URL (using environment variable)
USER_SERVICE_OPENAPI_URL=http://localhost:3001/openapi.json npm run openapi:generate:user

# Or manually
npx openapi \
  --input http://localhost:3001/openapi.json \
  --output ./src/services/generated/user-service \
  --client fetch

# From local file
npx openapi \
  --input ./openapi-specs/user-service.yaml \
  --output ./src/services/generated/user-service \
  --client fetch
```

**What it generates:**
- TypeScript types for all request/response models
- Service classes with typed methods
- Fetch-based HTTP client
- Full type safety

**Example generated structure:**
```
generated/user-service/
├── models/          # TypeScript interfaces
├── services/        # Service classes
└── index.ts         # Main exports
```

### Option 2: Using @hey-api/openapi-ts (Modern Alternative)

```bash
npm install --save-dev @hey-api/openapi-ts
npx openapi-ts --input ./openapi-specs/user-service.yaml --output ./src/services/generated/user-service
```

### Option 3: Using openapi-generator (Most Comprehensive)

```bash
npm install --save-dev @openapitools/openapi-generator-cli
npx @openapitools/openapi-generator-cli generate \
  -i http://localhost:3001/openapi.json \
  -g typescript-fetch \
  -o ./src/services/generated/user-service
```

## Usage in Resolvers

All services are automatically injected into the GraphQL context with tracing headers:

```typescript
export const resolvers: Resolvers = {
  Query: {
    findPetsByStatus: async (_, { status }, context) => {
      if (!context.services?.petService) {
        throw new Error('Pet service not available');
      }
      
      // Service automatically includes x-request-id and x-correlation-id
      // Services use static methods
      const pets = await context.services.petService.findPetsByStatus(status);
      return pets;
    },
  },
};
```

## Adding a New Service from OpenAPI

1. **Get OpenAPI spec** from your microservice (URL or file)

2. **Generate the service:**
   ```bash
   # Add a script to package.json
   npm run openapi:generate:your-service
   
   # Or manually
   npx openapi \
     --input http://your-service/openapi.json \
     --output ./src/services/generated/your-service \
     --client fetch
   ```

3. **Update `services/index.ts`:**
   ```typescript
   import { YourService } from './generated/your-service';
   
   export function createServices(context: GraphQLContext) {
     const baseURL = process.env.YOUR_SERVICE_URL || 'http://localhost:3001';
     const fetchWrapper = createApiClientWrapper(context, baseURL);
     
     // Override global fetch for tracing
     globalThis.fetch = fetchWrapper as typeof fetch;
     OpenAPI.BASE = baseURL;
     
     return {
       // ... existing services
       yourService: YourService,
     };
   }
   ```

4. **Update `types.ts`** to include the new service in `GraphQLContext`

5. **Use in resolvers:**
   ```typescript
   const result = await context.services?.yourService.someMethod();
   ```

## Request Tracing

All API calls automatically include:
- `x-request-id`: Unique ID for this request
- `x-correlation-id`: Correlation ID for tracing across services

These are extracted from incoming GraphQL requests or generated automatically.
