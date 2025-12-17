# Request Tracing Architecture

This document describes how `x-request-id` and `x-correlation-id` flow through the GraphQL gateway and downstream microservices.

## Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           CLIENT / UI                                    │
│                                                                           │
│  GraphQL Request (optional headers):                                      │
│  - x-request-id: <client-generated-uuid>                                 │
│  - x-correlation-id: <client-generated-uuid>                            │
│                                                                           │
└──────────────────────────────┬────────────────────────────────────────────┘
                               │
                               │ HTTP POST /graphql
                               │ Headers: x-request-id, x-correlation-id
                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    GRAPHQL YOGA SERVER                                  │
│                    (src/server.ts)                                       │
│                                                                           │
│  Context Creation:                                                       │
│  ┌─────────────────────────────────────────────────────┐                │
│  │ 1. Extract from request headers OR generate:         │                │
│  │    - requestId = request.headers.get('x-request-id')│                │
│  │                     || crypto.randomUUID()          │                │
│  │    - correlationId = request.headers.get(            │                │
│  │                     'x-correlation-id')              │                │
│  │                     || requestId                     │                │
│  └─────────────────────────────────────────────────────┘                │
│                                                                           │
│  GraphQLContext:                                                         │
│  {                                                                        │
│    request: Request,                                                     │
│    requestId: string,        ← Generated or extracted                    │
│    correlationId: string,    ← Generated or extracted                   │
│    services: {...}           ← Created with context                     │
│  }                                                                        │
│                                                                           │
└──────────────────────────────┬────────────────────────────────────────────┘
                               │
                               │ context.services.petService.getPetById()
                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    SERVICES LAYER                                       │
│                    (src/services/index.ts)                              │
│                                                                           │
│  createServices(context):                                                │
│  ┌─────────────────────────────────────────────────────┐                │
│  │ 1. Create fetch wrapper with tracing headers:      │                │
│  │    createApiClientWrapper(context, baseURL)          │                │
│  │                                                      │                │
│  │ 2. Wrapper injects headers from context:            │                │
│  │    - x-request-id: context.requestId                │                │
│  │    - x-correlation-id: context.correlationId        │                │
│  └─────────────────────────────────────────────────────┘                │
│                                                                           │
└──────────────────────────────┬────────────────────────────────────────────┘
                               │
                               │ fetch() with tracing headers
                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    API CLIENT WRAPPER                                   │
│                    (src/services/api-client-wrapper.ts)                 │
│                                                                           │
│  Intercepts fetch calls from OpenAPI-generated services:                 │
│  ┌─────────────────────────────────────────────────────┐                │
│  │ 1. Extract URL and method from fetch input           │                │
│  │ 2. Use ApiClient with tracing headers callback      │                │
│  │ 3. ApiClient.request() adds headers:                │                │
│  │    headers: {                                        │                │
│  │      ...defaultHeaders,                              │                │
│  │      'x-request-id': context.requestId,             │                │
│  │      'x-correlation-id': context.correlationId,     │                │
│  │      ...options.headers                              │                │
│  │    }                                                 │                │
│  └─────────────────────────────────────────────────────┘                │
│                                                                           │
└──────────────────────────────┬────────────────────────────────────────────┘
                               │
                               │ HTTP Request with tracing headers
                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│              REST API MICROSERVICES                                     │
│              (Petstore, User Service, etc.)                             │
│                                                                           │
│  Receives:                                                               │
│  GET /api/v3/pet/123                                                     │
│  Headers:                                                                │
│    - x-request-id: <uuid>        ← Propagated from GraphQL              │
│    - x-correlation-id: <uuid>    ← Propagated from GraphQL              │
│                                                                           │
│  Microservice can:                                                       │
│  - Log with these IDs for distributed tracing                            │
│  - Forward to other services (preserving IDs)                           │
│  - Return in response headers (optional)                                │
│                                                                           │
└──────────────────────────────┬────────────────────────────────────────────┘
                               │
                               │ HTTP Response (200 or error)
                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    RESOLVER ERROR HANDLING                              │
│                    (src/resolvers/error-utils.ts)                       │
│                                                                           │
│  If API error occurs:                                                    │
│  ┌─────────────────────────────────────────────────────┐                │
│  │ toGraphQLError(error, context, 'petstore'):          │                │
│  │                                                      │                │
│  │ GraphQLError {                                      │                │
│  │   message: "Upstream service error",                │                │
│  │   extensions: {                                      │                │
│  │     code: ErrorCode.UPSTREAM_ERROR,                 │                │
│  │     statusCode: 500,                                │                │
│  │     upstream: "petstore",                           │                │
│  │     requestId: context.requestId,      ← Included   │                │
│  │     correlationId: context.correlationId ← Included │                │
│  │   }                                                  │                │
│  │ }                                                    │                │
│  └─────────────────────────────────────────────────────┘                │
│                                                                           │
└──────────────────────────────┬────────────────────────────────────────────┘
                               │
                               │ GraphQL Response
                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    GRAPHQL RESPONSE                                     │
│                                                                           │
│  {                                                                        │
│    "data": { ... },                                                      │
│    "errors": [                                                           │
│      {                                                                   │
│        "message": "Upstream service error",                            │
│        "extensions": {                                                   │
│          "code": "UPSTREAM_ERROR",                                       │
│          "statusCode": 500,                                              │
│          "upstream": "petstore",                                         │
│          "requestId": "<uuid>",        ← Available to UI                │
│          "correlationId": "<uuid>"     ← Available to UI                │
│        }                                                                 │
│      }                                                                   │
│    ]                                                                     │
│  }                                                                        │
│                                                                           │
└──────────────────────────────┬────────────────────────────────────────────┘
                               │
                               │ HTTP Response
                               ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           CLIENT / UI                                    │
│                                                                           │
│  Receives GraphQL response with:                                         │
│  - Data (if successful)                                                  │
│  - Errors with extensions.requestId and extensions.correlationId        │
│                                                                           │
│  UI can:                                                                 │
│  - Display requestId to user for support                                 │
│  - Log errors with correlationId for debugging                           │
│  - Include IDs in error reports                                         │
│                                                                           │
└─────────────────────────────────────────────────────────────────────────┘
```

## Key Points

### 1. **ID Generation/Extraction**
- **Source**: GraphQL Yoga server (`src/server.ts`)
- **Logic**: 
  - Extracts `x-request-id` from incoming request headers, or generates UUID if missing
  - Extracts `x-correlation-id` from incoming request headers, or uses `requestId` if missing
- **Location**: Server context creation (per-request)

### 2. **ID Propagation to APIs**
- **Path**: Context → Services → API Client Wrapper → HTTP Headers
- **Implementation**: 
  - `createServices(context)` creates fetch wrapper with context-aware headers
  - `ApiClientWrapper` intercepts fetch calls and injects tracing headers
  - `ApiClient.request()` adds headers to all HTTP requests

### 3. **ID Inclusion in Errors**
- **Source**: Resolver error handling (`src/resolvers/error-utils.ts`)
- **Implementation**: All GraphQL errors include `requestId` and `correlationId` in `extensions`
- **Available to UI**: Yes, via GraphQL error response `extensions`

### 4. **ID Flow Summary**

```
Client Request (optional headers)
    ↓
GraphQL Server (extract or generate)
    ↓
GraphQL Context (store IDs)
    ↓
Services Layer (inject into fetch wrapper)
    ↓
API Client (add to HTTP headers)
    ↓
REST Microservices (receive in headers)
    ↓
Error Handling (include in GraphQL error extensions)
    ↓
Client Response (receive in error extensions)
```

## Benefits

1. **Distributed Tracing**: Track requests across GraphQL gateway and microservices
2. **Error Correlation**: UI can correlate client-side errors with server-side logs
3. **Support**: Users can provide `requestId` for support ticket lookup
4. **Debugging**: Developers can trace request flow using `correlationId`

## Implementation Details

- **Request ID**: Unique per GraphQL request (generated or client-provided)
- **Correlation ID**: Groups related requests (inherited from client or set to requestId)
- **Propagation**: Automatic via context injection and fetch wrapper
- **Error Inclusion**: Automatic via `toGraphQLError()` helper

