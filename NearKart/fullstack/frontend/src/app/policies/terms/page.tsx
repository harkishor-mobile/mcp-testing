import type { Metadata } from 'next';
import { PolicyPage } from '@/components/policies/policy-page';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.termsOfService,
  description: strings.policies.terms.intro,
};

export default function TermsOfServicePage() {
  return (
    <PolicyPage
      title={strings.policies.terms.title}
      intro={strings.policies.terms.intro}
      sections={strings.policies.terms.sections}
    />
  );
}
