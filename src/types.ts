import type { YogaServerOptions } from 'graphql-yoga';
import type { PetService as PetServiceClass } from './services/petstore-service';
import type { StoreService as StoreServiceClass } from './services/store-service';

/**
 * Configuration options for GraphQL Yoga server
 */
export interface GraphQLYogaOptions {
  /**
   * Port number for the server
   * @default 4000
   */
  port?: number;
  /**
   * Enable CORS
   * @default true
   */
  cors?: boolean | YogaServerOptions<any, any>['cors'];
}

/**
 * Context type for GraphQL resolvers
 */
export interface GraphQLContext {
  request: globalThis.Request;
  user?: {
    id: string;
    email: string;
    roles?: string[];
  } | null;
  // Request tracing headers for distributed systems
  requestId: string;
  correlationId: string;
  // Services are available via context for dependency injection and testability
  // Services are generated from OpenAPI specs using @hey-api/openapi-ts and include tracing headers
  services?: {
    petService: PetServiceClass;
    storeService: StoreServiceClass;
    // userService?: UserServiceClass; // Add when needed
  };
}

// Re-export generated GraphQL types for convenience
export type {
  Query,
  Mutation,
  Pet,
  Order,
  Category,
  Tag,
  PetStatus,
  OrderStatus,
  Health,
  Resolvers,
} from './generated/graphql';

// Export error codes for UI/clients to consume
export { ErrorCode } from './resolvers/error-utils';

