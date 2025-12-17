# Using @hey-api/openapi-ts for Service Generation

This project uses `@hey-api/openapi-ts` to generate TypeScript clients from OpenAPI specifications.

## Installation

```bash
npm install --save-dev @hey-api/openapi-ts
```

## Generating Services

### Option 1: Using CLI (Recommended)

```bash
# Generate from URL
npm run openapi:generate:petstore
npm run openapi:generate:user

# Or manually
npx openapi-ts \
  --input https://petstore3.swagger.io/api/v3/openapi.json \
  --output ./src/services/generated/petstore \
  --client fetch
```

### Option 2: Using Config File

Edit `openapi-ts.config.ts` to define multiple services:

```typescript
export default defineConfig({
  services: {
    petstore: {
      input: 'https://petstore3.swagger.io/api/v3/openapi.json',
      output: './src/services/generated/petstore',
    },
    userService: {
      input: process.env.USER_SERVICE_OPENAPI_URL || 'http://localhost:3001/openapi.json',
      output: './src/services/generated/user-service',
    },
  },
});
```

Then run:
```bash
npm run openapi:generate
```

## Integration with Tracing Headers

`@hey-api/openapi-ts` generates clients that accept a custom `fetch` function. This is perfect for our tracing wrapper!

### Generated Client Structure

Hey API generates clients like this:

```typescript
import { client } from './generated/petstore/client';

// The client accepts a custom fetch function
const petService = client<typeof fetch>({
  baseUrl: 'https://petstore3.swagger.io/api/v3',
  fetch: customFetchWithTracing,
});
```

### Updating services/index.ts

For Hey API generated clients, you'll use them like this:

```typescript
import { client } from './generated/petstore/client';
import { createApiClientWrapper } from './api-client-wrapper';

export function createServices(context: GraphQLContext) {
  const baseURL = process.env.PETSTORE_BASE_URL || 'https://petstore3.swagger.io/api/v3';
  const fetchWrapper = createApiClientWrapper(context, baseURL);

  // Hey API clients accept fetch in the config
  const petServiceClient = client<typeof fetch>({
    baseUrl: baseURL,
    fetch: fetchWrapper,
  });

  return {
    petService: petServiceClient,
    // ... other services
  };
}
```

## Differences from openapi-typescript-codegen

| Feature | openapi-typescript-codegen | @hey-api/openapi-ts |
|---------|---------------------------|---------------------|
| Client Type | Static class methods | Function-based client |
| Fetch Override | Global `OpenAPI.BASE` | Per-client `fetch` param |
| Type Safety | ✅ | ✅ |
| Tree Shaking | Limited | Better |
| Modern TS | ✅ | ✅✅ |

## Migration Notes

If migrating from `openapi-typescript-codegen`:

1. **Generate new clients** with `@hey-api/openapi-ts`
2. **Update imports** in `services/index.ts`:
   - Old: `import { PetService } from './generated/petstore';`
   - New: `import { client } from './generated/petstore/client';`
3. **Update service creation**:
   - Old: `PetService.findPetsByStatus(status)`
   - New: `petServiceClient.GET('/pet/findByStatus', { query: { status } })`
4. **Update resolvers** to use the new client API (method names may differ)

## Benefits

- ✅ **Better tree-shaking**: Only imports what you use
- ✅ **Modern TypeScript**: Uses latest TS features
- ✅ **Custom fetch**: Built-in support for custom fetch functions
- ✅ **Multiple clients**: Can generate fetch, axios, xhr, etc.
- ✅ **Active maintenance**: Regularly updated

