import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const loadSDL = (fileName: string) =>
  readFileSync(join(__dirname, fileName), 'utf8');

export const typeDefs = [
  loadSDL('pet.graphql'),
  loadSDL('store.graphql'),
  loadSDL('common.graphql'),
].join('\n');

