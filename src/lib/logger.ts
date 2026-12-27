import pino from 'pino';
import { requestContext } from '@/lib/request-id';

const isTest = process.env.NODE_ENV === 'test';
const isDev = process.env.NODE_ENV === 'development';

export const logger = pino({
  mixin: () => {
    const requestId = requestContext.getStore();
    return requestId ? { requestId } : {};
  },
  level: isTest ? 'silent' : (process.env.LOG_LEVEL ?? (isDev ? 'debug' : 'info')),
  ...(isDev && !process.env.NEXT_RUNTIME
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
});
