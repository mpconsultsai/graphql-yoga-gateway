import type { Resolvers } from '../generated/graphql';
import { commonResolvers } from './common';
import { petResolvers } from './pet';
import { storeResolvers } from './store';

export const resolvers: Resolvers = {
  Query: {
    ...commonResolvers.Query,
    ...petResolvers.Query,
    ...storeResolvers.Query,
  },
  Mutation: {
    ...petResolvers.Mutation,
    ...storeResolvers.Mutation,
  },
};

