import { Inbox, type InboxProps } from '@/components/support/inbox';

export default function AdminSupport({ searchParams }: InboxProps) {
  return <Inbox staff searchParams={searchParams} />;
}
