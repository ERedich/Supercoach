import type { IronSessionOptions } from 'iron-session';
export type SessionUser = { id: string; email: string; name?: string | null };
export const sessionOptions: IronSessionOptions = {
  password: process.env.SESSION_PASSWORD!,
  cookieName: 'supercoach_session',
  cookieOptions: { secure: process.env.NODE_ENV === 'production' }
};
