import type { Metadata } from 'next';
import { PolicyPage } from '@/components/policies/policy-page';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.cancellationPolicy,
  description: strings.policies.cancellation.intro,
};

export default function CancellationPolicyPage() {
  return (
    <PolicyPage
      title={strings.policies.cancellation.title}
      intro={strings.policies.cancellation.intro}
      sections={strings.policies.cancellation.sections}
    />
  );
}
