import { LegalPage, legalMetadata } from '@/components/legal-page';

export function generateMetadata() {
  return legalMetadata('privacy');
}

export default function Page() {
  return <LegalPage slug="privacy" />;
}
