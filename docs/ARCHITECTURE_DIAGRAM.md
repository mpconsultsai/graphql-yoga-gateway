# Architecture Diagrams

Visual representations of the GraphQL Yoga Gateway architecture.

## End-to-End Flow

```mermaid
graph TB
    subgraph Microservices["Microservices Layer"]
        MS1[Pet Service<br/>OpenAPI v3]
        MS2[User Service<br/>OpenAPI v3]
        MS3[Order Service<br/>OpenAPI v3]
    end
    
    subgraph Generation["Code Generation"]
        OAPI[OpenAPI Specs<br/>JSON/YAML]
        HEYAPI[@hey-api/openapi-ts<br/>Code Generator]
        TYPES[TypeScript Types<br/>& Clients]
    end
    
    subgraph Gateway["GraphQL Gateway"]
        WRAPPER[Service Wrappers<br/>PetService, StoreService]
        SCHEMA[GraphQL Schema<br/>.graphql files]
        RESOLVERS[Resolvers<br/>Type mapping & errors]
        GQLCOGEN[GraphQL Codegen<br/>TypeScript types]
    end
    
    subgraph Clients["Client Applications"]
        WEB[Web App<br/>React/Vue/Angular]
        MOBILE[Mobile App<br/>React Native/Flutter]
        CLI[CLI Tools]
    end
    
    MS1 --> OAPI
    MS2 --> OAPI
    MS3 --> OAPI
    
    OAPI --> HEYAPI
    HEYAPI --> TYPES
    TYPES --> WRAPPER
    
    WRAPPER --> RESOLVERS
    SCHEMA --> RESOLVERS
    RESOLVERS --> GQLCOGEN
    
    GQLCOGEN --> WEB
    GQLCOGEN --> MOBILE
    GQLCOGEN --> CLI
    
    style Microservices fill:#e1f5ff
    style Generation fill:#fff4e1
    style Gateway fill:#e8f5e9
    style Clients fill:#f3e5f5
```

## Service Integration Flow

```mermaid
sequenceDiagram
    participant Client
    participant GraphQL
    participant Resolver
    participant Service
    participant Wrapper
    participant API
    participant Microservice
    
    Client->>GraphQL: GraphQL Query
    GraphQL->>Resolver: Execute Resolver
    Resolver->>Service: Call Service Method
    Service->>Wrapper: Hey API Client
    Wrapper->>Wrapper: Add Tracing Headers<br/>(x-request-id, x-correlation-id)
    Wrapper->>API: HTTP Request
    API->>Microservice: REST API Call
    Microservice->>API: Response
    API->>Wrapper: HTTP Response
    Wrapper->>Service: Typed Response
    Service->>Resolver: Domain Object
    Resolver->>Resolver: Transform to GraphQL Type
    Resolver->>GraphQL: GraphQL Response
    GraphQL->>Client: JSON Response
```

## Adding New Microservice Workflow

```mermaid
graph TD
    START[New Microservice Available] --> GET[Get OpenAPI Spec]
    GET --> GEN[Generate TypeScript Client<br/>npm run openapi:generate:new-service]
    GEN --> WRAP[Create Service Wrapper<br/>src/services/new-service.ts]
    WRAP --> REG[Register in services/index.ts]
    REG --> CTX[Update GraphQLContext Type]
    CTX --> SCHEMA[Design GraphQL Schema<br/>src/schema/new-service.graphql]
    SCHEMA --> RESOLVE[Implement Resolvers<br/>src/resolvers/new-service.ts]
    RESOLVE --> MERGE[Merge Resolvers<br/>src/resolvers/index.ts]
    MERGE --> TEST[Write Tests]
    TEST --> DEPLOY[Deploy]
    
    style START fill:#ffebee
    style DEPLOY fill:#e8f5e9
    style TEST fill:#fff9c4
```

## Change Management Process

```mermaid
graph TD
    CHANGE[Microservice Change Detected] --> TYPE{Change Type?}
    
    TYPE -->|Non-Breaking| ADD[Additive Change]
    TYPE -->|Breaking| BREAK[Breaking Change]
    TYPE -->|Deprecation| DEP[Deprecation]
    
    ADD --> REGEN1[Regenerate Client]
    REGEN1 --> UPDATE1[Update Schema if Needed]
    UPDATE1 --> TEST1[Test & Deploy]
    
    BREAK --> VERSION{Version Strategy?}
    VERSION -->|Version Service| V1V2[Keep V1 & V2]
    VERSION -->|Coordinate| COORD[Coordinate Deployment]
    V1V2 --> MIGRATE[Gradual Migration]
    COORD --> DEPLOY2[Deploy Together]
    MIGRATE --> TEST2[Test & Monitor]
    DEPLOY2 --> TEST2
    
    DEP --> MARK[Mark as @deprecated]
    MARK --> DOC[Update Documentation]
    DOC --> MONITOR[Monitor Usage]
    MONITOR --> REMOVE[Remove After Timeline]
    
    style CHANGE fill:#ffebee
    style TEST1 fill:#e8f5e9
    style TEST2 fill:#e8f5e9
    style REMOVE fill:#e8f5e9
```

## Data Flow with Tracing

```mermaid
graph LR
    CLIENT[Client Request<br/>x-request-id: abc123<br/>x-correlation-id: xyz789] --> GQL[GraphQL Gateway]
    GQL --> CTX[Context Creation<br/>Extract/Generate IDs]
    CTX --> SERVICES[Service Factory<br/>createServices]
    SERVICES --> WRAPPER[ApiClientWrapper<br/>Inject Tracing Headers]
    WRAPPER --> API1[Pet Service API<br/>Headers: x-request-id, x-correlation-id]
    WRAPPER --> API2[User Service API<br/>Headers: x-request-id, x-correlation-id]
    WRAPPER --> API3[Order Service API<br/>Headers: x-request-id, x-correlation-id]
    
    API1 --> RESPONSE1[Response + Tracing IDs]
    API2 --> RESPONSE2[Response + Tracing IDs]
    API3 --> RESPONSE3[Response + Tracing IDs]
    
    RESPONSE1 --> GQL
    RESPONSE2 --> GQL
    RESPONSE3 --> GQL
    
    GQL --> CLIENTRESP[GraphQL Response<br/>x-request-id: abc123<br/>x-correlation-id: xyz789]
    
    style CLIENT fill:#e3f2fd
    style GQL fill:#e8f5e9
    style WRAPPER fill:#fff9c4
    style CLIENTRESP fill:#e3f2fd
```

## Error Handling Flow

```mermaid
graph TD
    REQ[API Request] --> SUCCESS{Success?}
    
    SUCCESS -->|Yes| RETURN[Return Data]
    
    SUCCESS -->|No| ERROR[Error Occurs]
    ERROR --> TYPE{Error Type?}
    
    TYPE -->|Network| NET[Network Error<br/>Timeout, Connection]
    TYPE -->|HTTP 4xx| CLIENT[Client Error<br/>400, 401, 403, 404]
    TYPE -->|HTTP 5xx| SERVER[Server Error<br/>500, 502, 503]
    TYPE -->|API Error| API[API Error<br/>apiCode, apiMessage]
    
    NET --> MAP1[Map to ErrorCode.NETWORK_ERROR]
    CLIENT --> MAP2[Map to ErrorCode<br/>BAD_USER_INPUT, UNAUTHENTICATED,<br/>FORBIDDEN, NOT_FOUND]
    SERVER --> MAP3[Map to ErrorCode.UPSTREAM_ERROR]
    API --> MAP4[Extract apiCode & apiMessage]
    
    MAP1 --> GRAPHQL[toGraphQLError]
    MAP2 --> GRAPHQL
    MAP3 --> GRAPHQL
    MAP4 --> GRAPHQL
    
    GRAPHQL --> EXT[Add Extensions<br/>code, statusCode, apiCode,<br/>apiMessage, requestId,<br/>correlationId]
    EXT --> LOG[Log to STDOUT<br/>Structured JSON]
    LOG --> RESP[Return GraphQL Error]
    
    style ERROR fill:#ffebee
    style GRAPHQL fill:#fff9c4
    style RESP fill:#e8f5e9
```

## File Structure Overview

```mermaid
graph TD
    ROOT[graphql-yoga/] --> SRC[src/]
    ROOT --> DOCS[docs/]
    ROOT --> CONFIG[Config Files]
    
    SRC --> SCHEMA[schema/]
    SRC --> RESOLVERS[resolvers/]
    SRC --> SERVICES[services/]
    SRC --> GENERATED[generated/]
    SRC --> PLUGINS[plugins/]
    
    SCHEMA --> SCHEMAFILES[common.graphql<br/>pet.graphql<br/>store.graphql<br/>index.ts]
    
    RESOLVERS --> RESFILES[pet.ts<br/>store.ts<br/>common.ts<br/>error-utils.ts<br/>index.ts]
    
    SERVICES --> GEN[generated/]
    SERVICES --> WRAPPERS[petstore-service.ts<br/>store-service.ts]
    SERVICES --> CLIENT[api-client.ts<br/>api-client-wrapper.ts<br/>index.ts]
    
    GEN --> OPENAPI[petstore/<br/>types.gen.ts<br/>sdk.gen.ts<br/>client/]
    
    GENERATED --> GQL[graphql.ts<br/>TypeScript types]
    
    CONFIG --> PKG[package.json]
    CONFIG --> COGEN[codegen.ts]
    CONFIG --> OPENAPICFG[openapi-ts.config.ts]
    
    DOCS --> ARCH[ARCHITECTURE.md]
    DOCS --> QUICK[QUICK_REFERENCE.md]
    DOCS --> DIAGRAM[ARCHITECTURE_DIAGRAM.md]
    
    style ROOT fill:#e3f2fd
    style SRC fill:#e8f5e9
    style GEN fill:#fff9c4
    style GENERATED fill:#fff9c4
    style DOCS fill:#f3e5f5
```

## Versioning Strategy

```mermaid
graph TD
    V1[Version 1.0.0<br/>Current Production] --> CHANGE[Change Required]
    
    CHANGE --> NONBREAK[Non-Breaking Change]
    CHANGE --> BREAK[Breaking Change]
    
    NONBREAK --> V1_1[Version 1.1.0<br/>Additive Changes]
    V1_1 --> DEPLOY1[Deploy to Production]
    
    BREAK --> V2[Version 2.0.0<br/>Breaking Changes]
    V2 --> STRATEGY{Deployment Strategy?}
    
    STRATEGY --> PARALLEL[Parallel Versions<br/>V1 & V2 Running]
    STRATEGY --> COORD[Coordinated Deployment]
    
    PARALLEL --> MIGRATE[Gradual Migration<br/>Clients move to V2]
    MIGRATE --> MONITOR[Monitor Usage]
    MONITOR --> SUNSET[Sunset V1<br/>After Migration Period]
    
    COORD --> DEPLOY2[Deploy V2<br/>Remove V1]
    DEPLOY2 --> UPDATE[Update All Clients]
    
    style V1 fill:#e8f5e9
    style V2 fill:#fff9c4
    style DEPLOY1 fill:#e8f5e9
    style SUNSET fill:#ffebee
```

