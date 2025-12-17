/**
 * Services module - Centralized API clients and services
 * 
 * This module creates services from OpenAPI-generated clients using @hey-api/openapi-ts.
 * All services automatically include tracing headers (x-request-id, x-correlation-id).
 * 
 * Best Practices:
 * 1. One service per microservice domain
 * 2. Services are injected via context for testability
 * 3. All REST API calls include tracing headers
 * 4. Type-safe request/response handling via generated types
 */

import { createClient } from './generated/petstore/client';
import { createApiClientWrapper } from './api-client-wrapper';
import { PetService } from './petstore-service';
import { StoreService } from './store-service';
import type { GraphQLContext } from '../types';

/**
 * Factory function to create services with context-aware tracing headers
 * This ensures each request gets proper x-request-id and x-correlation-id headers
 * 
 * Uses @hey-api/openapi-ts generated clients with custom fetch wrapper for tracing.
 */
export function createServices(context: GraphQLContext) {
  // Base URL for the Petstore API (in production, this would be your microservice URL)
  const baseURL = process.env.PETSTORE_BASE_URL || 'https://petstore3.swagger.io/api/v3';
  
  // Create fetch wrapper that adds tracing headers
  const fetchWrapper = createApiClientWrapper(context, baseURL);

  // Create Hey API client with custom fetch for tracing
  // responseStyle: 'fields' ensures we get { data, request, response } structure
  const client = createClient({
    baseUrl: baseURL,
    fetch: fetchWrapper,
    responseStyle: 'fields', // Explicitly set to match our wrapper expectations
  });

  // Create service instances with the client
  return {
    petService: new PetService(client),
    storeService: new StoreService(client),
    // UserService can be added later if needed
    // userService: new UserService(client),
  };
}

// Export generated types for use in resolvers
export type {
  Pet,
  Order,
  Category,
  Tag,
  ApiResponse,
} from './generated/petstore';

