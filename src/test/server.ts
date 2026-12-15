import { setupServer } from 'msw/node';

/** MSW server for component tests; each test adds the handlers it needs with server.use(...). */
export const server = setupServer();

/** API paths as the client requests them (relative base /api/v1, resolved against jsdom's origin). */
export const apiUrl = (path: string) => `${window.location.origin}/api/v1${path}`;
