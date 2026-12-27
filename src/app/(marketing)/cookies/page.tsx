import { LegalPage, legalMetadata } from '@/components/legal-page';

export function generateMetadata() {
  return legalMetadata('cookies');
}

export default function Page() {
  return <LegalPage slug="cookies" />;
}
