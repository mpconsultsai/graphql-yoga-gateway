import { GraphQLError } from 'graphql';
import type { Resolvers } from '../generated/graphql';
import type { Pet } from '../services/generated/petstore';
import { ErrorCode, toGraphQLError } from './error-utils';

export const petResolvers: Resolvers = {
  Query: {
    findPetsByStatus: async (_, { status }, context) => {
      if (!context.services?.petService) {
        throw new GraphQLError('Pet service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        const pets = await context.services.petService.findPetsByStatus(status);
        return (pets as Pet[])
          .filter((pet) => pet.name != null)
          .map((pet) => ({
            id: pet.id?.toString(),
            name: pet.name || '',
            category: pet.category
              ? {
                  id: pet.category.id?.toString(),
                  name: pet.category.name,
                }
              : null,
            photoUrls: pet.photoUrls || [],
            tags:
              pet.tags?.map((tag: any) => ({
                id: tag.id?.toString(),
                name: tag.name,
              })) || null,
            status: pet.status ? (pet.status as any) : null,
          }));
      } catch (error: any) {
        throw toGraphQLError(error, context, 'petstore');
      }
    },
    pet: async (_, { id }, context) => {
      if (!context.services?.petService) {
        throw new GraphQLError('Pet service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        const pet = await context.services.petService.getPetById(Number(id));
        if (!pet) {
          return null;
        }

        return {
          id: pet.id?.toString(),
          name: pet.name || '',
          category: pet.category
            ? {
                id: pet.category.id?.toString(),
                name: pet.category.name,
              }
            : null,
          photoUrls: pet.photoUrls || [],
          tags:
            pet.tags?.map((tag: any) => ({
              id: tag.id?.toString(),
              name: tag.name,
            })) || null,
          status: pet.status ? (pet.status as any) : null,
        };
      } catch (error: any) {
        if (error.statusCode === 404) {
          return null;
        }
        throw toGraphQLError(error, context, 'petstore');
      }
    },
  },
  Mutation: {
    addPet: async (_, { input }, context) => {
      if (!context.services?.petService) {
        throw new GraphQLError('Pet service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        const pet = await context.services.petService.addPet({
          name: input.name,
          category: input.category
            ? {
                id: input.category.id ? Number(input.category.id) : undefined,
                name: input.category.name || undefined,
              }
            : undefined,
          photoUrls: input.photoUrls,
          tags: input.tags?.map((tag: any) => ({
            id: tag.id ? Number(tag.id) : undefined,
            name: tag.name || undefined,
          })),
          status: input.status ? (input.status as any) : undefined,
        });

        return {
          id: pet.id?.toString(),
          name: pet.name || '',
          category: pet.category
            ? {
                id: pet.category.id?.toString(),
                name: pet.category.name,
              }
            : null,
          photoUrls: pet.photoUrls || [],
          tags:
            pet.tags?.map((tag: any) => ({
              id: tag.id?.toString(),
              name: tag.name,
            })) || null,
          status: pet.status ? (pet.status as any) : null,
        };
      } catch (error: any) {
        throw toGraphQLError(error, context, 'petstore');
      }
    },
    updatePet: async (_, { input }, context) => {
      if (!context.services?.petService) {
        throw new GraphQLError('Pet service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        const pet = await context.services.petService.updatePet({
          id: Number(input.id),
          name: input.name || '',
          category: input.category
            ? {
                id: input.category.id ? Number(input.category.id) : undefined,
                name: input.category.name || undefined,
              }
            : undefined,
          photoUrls: input.photoUrls || [],
          tags: input.tags?.map((tag: any) => ({
            id: tag.id ? Number(tag.id) : undefined,
            name: tag.name || undefined,
          })),
          status: input.status ? (input.status as any) : undefined,
        });

        return {
          id: pet.id?.toString(),
          name: pet.name || '',
          category: pet.category
            ? {
                id: pet.category.id?.toString(),
                name: pet.category.name,
              }
            : null,
          photoUrls: pet.photoUrls || [],
          tags:
            pet.tags?.map((tag: any) => ({
              id: tag.id?.toString(),
              name: tag.name,
            })) || null,
          status: pet.status ? (pet.status as any) : null,
        };
      } catch (error: any) {
        throw toGraphQLError(error, context, 'petstore');
      }
    },
    deletePet: async (_, { id }, context) => {
      if (!context.services?.petService) {
        throw new GraphQLError('Pet service not available', {
          extensions: {
            code: ErrorCode.SERVICE_UNAVAILABLE,
            requestId: context.requestId,
            correlationId: context.correlationId,
          },
        });
      }

      try {
        await context.services.petService.deletePet(Number(id));
        return true;
      } catch (error: any) {
        if (error.statusCode === 404) {
          return false;
        }
        throw toGraphQLError(error, context, 'petstore');
      }
    },
  },
};

