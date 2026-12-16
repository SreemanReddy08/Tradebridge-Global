import type { Request } from 'express';

export interface AuthContext {
  userId: string;
  sessionId: string;
  email: string;
  authenticatedAt: Date;
}

export interface OrgContext {
  organizationId: string;
  memberId: string;
  roleKey: string;
  roleRank: number;
  permissions: Set<string>;
}

export interface AppRequest extends Request {
  id: string;
  auth?: AuthContext;
  org?: OrgContext;
  platformPermissions?: Set<string>;
}

export function clientIp(req: Request): string | null {
  // trust proxy is configured in main.ts so req.ip reflects X-Forwarded-For from the ALB only.
  return req.ip ?? null;
}
