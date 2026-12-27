import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getServerMessages } from '@/i18n/server';
import { requireAuth } from '@/lib/auth-server';
import { permissions } from '@/lib/permissions';
import { prisma } from '@/lib/prisma';
import { canManageWorkspace, getWorkspace } from '@/lib/workspace';

async function manageRoles(form: FormData) {
  'use server';
  const workspace = await getWorkspace(await requireAuth());
  if (workspace.type !== 'organization' || !canManageWorkspace(workspace))
    throw new Error('Forbidden');
  const organizationId = workspace.organizationId;
  if (form.has('member')) {
    const id = z.string().min(1).parse(form.get('member'));
    const accessRoleId = z
      .uuid()
      .nullable()
      .parse(form.get('role') || null);
    if (accessRoleId)
      await prisma.accessRole.findFirstOrThrow({ where: { id: accessRoleId, organizationId } });
    await prisma.member.updateMany({
      where: { id, organizationId, role: 'member' },
      data: { accessRoleId },
    });
  } else {
    const name = z.string().trim().min(1).max(50).parse(form.get('name'));
    const grants = z.array(z.enum(permissions)).parse(form.getAll('permission'));
    await prisma.accessRole.upsert({
      where: { organizationId_name: { organizationId, name } },
      create: { organizationId, name, permissions: grants },
      update: { permissions: grants },
    });
  }
  revalidatePath('/', 'layout');
}

export async function AccessRoles({ organizationId }: { organizationId: string }) {
  const [{ locale }, roles, members] = await Promise.all([
    getServerMessages(),
    prisma.accessRole.findMany({ where: { organizationId }, orderBy: { name: 'asc' } }),
    prisma.member.findMany({
      where: { organizationId, role: 'member' },
      select: { id: true, accessRoleId: true, user: { select: { name: true } } },
    }),
  ]);
  const fr = locale === 'fr';
  const save = fr ? 'Enregistrer' : 'Save';
  return (
    <section className="space-y-4 rounded-xl border p-5">
      <h2 className="font-semibold">{fr ? 'Rôles et permissions' : 'Roles and permissions'}</h2>
      {[...roles, null].map((role) => (
        <details key={role?.id ?? 'new'}>
          <summary className="cursor-pointer">
            {role?.name ?? (fr ? 'Ajouter un rôle' : 'Add role')}
          </summary>
          <form action={manageRoles} className="mt-3 space-y-3">
            <Input
              name="name"
              defaultValue={role?.name}
              required
              maxLength={50}
              readOnly={!!role}
              aria-label={fr ? 'Nom du rôle' : 'Role name'}
            />
            <div className="grid grid-cols-2 gap-2 text-sm">
              {permissions.map((p) => (
                <label key={p}>
                  <input
                    type="checkbox"
                    name="permission"
                    value={p}
                    defaultChecked={role?.permissions.includes(p)}
                  />{' '}
                  {p}
                </label>
              ))}
            </div>
            <Button>{save}</Button>
          </form>
        </details>
      ))}
      {members.map((member) => (
        <form action={manageRoles} className="flex flex-wrap items-center gap-3" key={member.id}>
          <input type="hidden" name="member" value={member.id} />
          <label>
            {member.user.name}{' '}
            <select
              className="rounded border p-2"
              name="role"
              defaultValue={member.accessRoleId ?? ''}
            >
              <option value="">{fr ? 'Membre (accès complet)' : 'Member (full access)'}</option>
              {roles.map((role) => (
                <option value={role.id} key={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </label>
          <Button variant="outline">{save}</Button>
        </form>
      ))}
    </section>
  );
}
