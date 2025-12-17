import { createSchema } from 'graphql-yoga';
import { resolvers } from './resolvers';
import { typeDefs } from './schema/index';
import type { GraphQLContext } from './types';

export const schema = createSchema<GraphQLContext>({
  typeDefs,
  resolvers,
});

