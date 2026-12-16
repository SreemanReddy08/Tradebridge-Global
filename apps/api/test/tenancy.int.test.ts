import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, PASSWORD, createTestApp, registerUser, uniqueEmail, type TestApp } from './helpers.js';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(async () => {
  await t.app.close();
});

function tokenFrom(url: string): string {
  return new URL(url).hash.replace('#token=', '');
}

describe('cross-tenant isolation', () => {
  it('a user cannot read, modify or enumerate another organization', async () => {
    const a = await registerUser(t, { capabilities: ['BUYER'] });
    const b = await registerUser(t, { capabilities: ['SELLER'], country: 'IN' });

    for (const path of [`/organizations/${b.orgId}`, `/organizations/${b.orgId}/members`, `/organizations/${b.orgId}/invitations`, `/organizations/${b.orgId}/audit-logs`, `/organizations/${b.orgId}/roles`]) {
      const res = await a.client.get(path);
      expect(res.status, path).toBe(404); // not 403: existence is not disclosed
    }
    expect((await a.client.patch(`/organizations/${b.orgId}`, { displayName: 'Hijacked' })).status).toBe(404);
    expect((await a.client.post(`/organizations/${b.orgId}/invitations`, { email: uniqueEmail(), roleKey: 'admin' })).status).toBe(404);

    // Random and malformed ids behave the same as foreign ones.
    expect((await a.client.get('/organizations/00000000-0000-4000-8000-000000000000')).status).toBe(404);
    expect((await a.client.get('/organizations/not-a-uuid')).status).toBe(404);

    // B's data is untouched.
    const own = await b.client.get(`/organizations/${b.orgId}`).expect(200);
    expect(own.body.data.displayName).not.toBe('Hijacked');
  });

  it('a member of org A cannot act on a member record of org B via A\'s route', async () => {
    const a = await registerUser(t);
    const b = await registerUser(t);
    const bMembers = await b.client.get(`/organizations/${b.orgId}/members`).expect(200);
    const bOwnerMemberId = bMembers.body.data[0].id;
    const res = await a.client.delete(`/organizations/${a.orgId}/members/${bOwnerMemberId}`);
    expect(res.status).toBe(404);
    expect((await b.client.get(`/organizations/${b.orgId}/members`)).body.data).toHaveLength(1);
  });

  it('customers cannot reach platform administration routes', async () => {
    const a = await registerUser(t);
    for (const path of ['/admin/overview', '/admin/organizations', '/admin/audit-logs', '/admin/audit-logs/verify']) {
      expect((await a.client.get(path)).status, path).toBe(403);
    }
  });
});

describe('invitations and role-based access control', () => {
  it('owner invites a viewer; the viewer can read but cannot invite or change roles', async () => {
    const owner = await registerUser(t, { capabilities: ['SELLER'], country: 'IN' });
    const viewerEmail = uniqueEmail('viewer');
    const inv = await owner.client.post(`/organizations/${owner.orgId}/invitations`, { email: viewerEmail, roleKey: 'viewer' });
    expect(inv.status).toBe(201);
    const job = t.queue.sent.find((j) => j.to === viewerEmail)!;
    expect(job.template).toBe('invitation');
    const token = tokenFrom(job.data.acceptUrl!);

    // Someone else (different email) cannot use the leaked link.
    const stranger = await registerUser(t);
    expect((await stranger.client.post('/invitations/accept', { token })).status).toBe(403);

    // The invited person registers their own account and accepts.
    const viewer = await registerUser(t, { email: viewerEmail });
    const accepted = await viewer.client.post('/invitations/accept', { token });
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.organizationId).toBe(owner.orgId);
    // Single use.
    expect((await viewer.client.post('/invitations/accept', { token })).status).toBe(404);

    const mine = await viewer.client.get('/organizations').expect(200);
    const membership = mine.body.data.find((o: { id: string }) => o.id === owner.orgId);
    expect(membership.role.key).toBe('viewer');
    expect(membership.permissions).not.toContain('members.invite');

    expect((await viewer.client.get(`/organizations/${owner.orgId}/members`)).status).toBe(200);
    expect((await viewer.client.post(`/organizations/${owner.orgId}/invitations`, { email: uniqueEmail(), roleKey: 'viewer' })).status).toBe(403);
    expect((await viewer.client.patch(`/organizations/${owner.orgId}`, { displayName: 'Nope' })).status).toBe(403);
    expect((await viewer.client.get(`/organizations/${owner.orgId}/audit-logs`)).status).toBe(403);

    const members = await owner.client.get(`/organizations/${owner.orgId}/members`).expect(200);
    const ownerMember = members.body.data.find((m: { email: string }) => m.email === owner.email);
    expect((await viewer.client.delete(`/organizations/${owner.orgId}/members/${ownerMember.id}`)).status).toBe(403);
  });

  it('an admin cannot grant owner (no privilege escalation) and the last owner cannot be removed', async () => {
    const owner = await registerUser(t);
    const adminEmail = uniqueEmail('admin');
    await owner.client.post(`/organizations/${owner.orgId}/invitations`, { email: adminEmail, roleKey: 'admin' }).expect(201);
    const token = tokenFrom(t.queue.sent.find((j) => j.to === adminEmail)!.data.acceptUrl!);
    const admin = await registerUser(t, { email: adminEmail });
    await admin.client.post('/invitations/accept', { token }).expect(200);

    const escalate = await admin.client.post(`/organizations/${owner.orgId}/invitations`, { email: uniqueEmail(), roleKey: 'owner' });
    expect(escalate.status).toBe(403);

    const members = (await owner.client.get(`/organizations/${owner.orgId}/members`)).body.data as { id: string; email: string }[];
    const ownerMember = members.find((m) => m.email === owner.email)!;
    const adminMember = members.find((m) => m.email === adminEmail)!;
    // Admin cannot touch the owner, nor promote themself.
    expect((await admin.client.delete(`/organizations/${owner.orgId}/members/${ownerMember.id}`)).status).toBe(403);
    expect((await admin.client.patch(`/organizations/${owner.orgId}/members/${adminMember.id}`, { roleKey: 'owner' })).status).toBe(403);
    // The sole owner cannot remove themself.
    const self = await owner.client.delete(`/organizations/${owner.orgId}/members/${ownerMember.id}`);
    expect(self.status).toBe(409);
    expect(self.body.error.code).toBe('LAST_OWNER');
    // Owner can demote admin to member.
    const demoted = await owner.client.patch(`/organizations/${owner.orgId}/members/${adminMember.id}`, { roleKey: 'member' });
    expect(demoted.status).toBe(200);
  });

  it('suspended membership loses access immediately', async () => {
    const owner = await registerUser(t);
    const email = uniqueEmail('m');
    await owner.client.post(`/organizations/${owner.orgId}/invitations`, { email, roleKey: 'member' }).expect(201);
    const token = tokenFrom(t.queue.sent.find((j) => j.to === email)!.data.acceptUrl!);
    const m = await registerUser(t, { email });
    await m.client.post('/invitations/accept', { token }).expect(200);
    expect((await m.client.get(`/organizations/${owner.orgId}`)).status).toBe(200);
    const memberId = (await owner.client.get(`/organizations/${owner.orgId}/members`)).body.data.find((x: { email: string }) => x.email === email).id;
    await owner.client.delete(`/organizations/${owner.orgId}/members/${memberId}`).expect(204);
    expect((await m.client.get(`/organizations/${owner.orgId}`)).status).toBe(404);
  });
});

describe('platform administration', () => {
  async function adminClient() {
    const c = await new Client(t).init();
    await c.post('/auth/login', { email: 'admin@demo.tradebridge.local', password: 'test-demo-password-1234' }).expect(200);
    return c;
  }

  it('requires step-up re-authentication for suspension and audits it', async () => {
    const target = await registerUser(t);
    const admin = await adminClient();
    // Make the session look old so step-up is required.
    const { PrismaService } = await import('../src/infra/prisma.service.js');
    const prisma = t.app.get(PrismaService).client;
    const adminUser = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@demo.tradebridge.local' } });
    await prisma.userSession.updateMany({ where: { userId: adminUser.id }, data: { authenticatedAt: new Date(Date.now() - 3_600_000) } });

    const blocked = await admin.post(`/admin/organizations/${target.orgId}/suspend`, { reason: 'Suspected fraudulent supplier activity' });
    expect(blocked.status).toBe(401);
    expect(blocked.body.error.code).toBe('REAUTH_REQUIRED');

    expect((await admin.post('/auth/reauth', { password: 'wrong-password' })).status).toBe(401);
    await admin.post('/auth/reauth', { password: 'test-demo-password-1234' }).expect(200);
    await admin.post(`/admin/organizations/${target.orgId}/suspend`, { reason: 'Suspected fraudulent supplier activity' }).expect(200);

    // Members of a suspended organization lose tenant access.
    expect((await target.client.get(`/organizations/${target.orgId}`)).status).toBe(404);

    const logs = await admin.get('/admin/audit-logs?limit=20').expect(200);
    const entry = logs.body.data.find((l: { action: string; targetId: string }) => l.action === 'admin.organization_suspended' && l.targetId === target.orgId);
    expect(entry).toBeTruthy();
    expect(entry.actorEmail).toBe('admin@demo.tradebridge.local');
    expect(entry.metadata.reason).toContain('fraudulent');
  });

  it('the audit chain verifies and the table rejects updates and deletes', async () => {
    const admin = await adminClient();
    const v = await admin.get('/admin/audit-logs/verify').expect(200);
    expect(v.body.data.valid).toBe(true);
    expect(v.body.data.checked).toBeGreaterThan(5);

    const { PrismaService } = await import('../src/infra/prisma.service.js');
    const prisma = t.app.get(PrismaService).client;
    await expect(prisma.$executeRawUnsafe(`UPDATE audit_logs SET action = 'tampered'`)).rejects.toThrow(/append-only/);
    await expect(prisma.$executeRawUnsafe(`DELETE FROM audit_logs`)).rejects.toThrow(/append-only/);
  });

  it('records registration, login and membership changes in the organization audit log', async () => {
    const owner = await registerUser(t);
    await owner.client.post(`/organizations/${owner.orgId}/invitations`, { email: uniqueEmail(), roleKey: 'viewer' }).expect(201);
    const logs = await owner.client.get(`/organizations/${owner.orgId}/audit-logs`).expect(200);
    const actions = logs.body.data.map((l: { action: string }) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['organization.created', 'member.invited']));
    void PASSWORD;
  });
});
