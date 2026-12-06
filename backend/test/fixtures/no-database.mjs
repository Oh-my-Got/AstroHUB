import {registerHooks} from 'node:module';

// Subprocess fixture only: never load Prisma or connect to a database.
registerHooks({load(url, context, nextLoad) {
  if (/\/backend\/(?:src|dist)\/database\.(?:ts|js)$/.test(url)) return {
    format:'module',shortCircuit:true,
    source:`export const database = {
      $transaction: async callback => callback({sessionToken:{findUnique:async()=>null}}),
      $queryRaw: async () => { throw new Error('Fixture database unavailable'); },
      $disconnect: async () => {},
    };`,
  };
  return nextLoad(url, context);
}});
