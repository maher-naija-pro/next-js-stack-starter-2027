import { AdminNav } from '@/components/admin/admin-nav';
import { PageHeader } from '@/components/page-header';
import { getServerMessages } from '@/i18n/server';
import { isAdmin, requireRole } from '@/lib/auth-server';

/** Every page and action below also checks the role: a layout is not a security boundary. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Support agents only see the ticket inbox; the other pages require an administrator.
  const { user } = await requireRole('support', '/dashboard');
  const { messages } = await getServerMessages();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={messages.admin.title} description={messages.admin.subtitle} />
      <AdminNav isAdmin={isAdmin(user)} />
      {children}
    </div>
  );
}
