import { LegalPage, legalMetadata } from '@/components/legal-page';

export function generateMetadata() {
  return legalMetadata('terms');
}

export default function Page() {
  return <LegalPage slug="terms" />;
}
