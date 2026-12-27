import { LegalPage, legalMetadata } from '@/components/legal-page';

export function generateMetadata() {
  return legalMetadata('legal');
}

export default function Page() {
  return <LegalPage slug="legal" />;
}
