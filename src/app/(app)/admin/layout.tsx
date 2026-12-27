import { AdminNav } from '@/components/admin/admin-nav';
import { PageHeader } from '@/components/page-header';
import { getServerMessages } from '@/i18n/server';
import { requireRole } from '@/lib/auth-server';

/** Every page and action below also checks the role: a layout is not a security boundary. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole('admin', '/dashboard');
  const { messages } = await getServerMessages();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={messages.admin.title} description={messages.admin.subtitle} />
      <AdminNav />
      {children}
    </div>
  );
}
