import type { Metadata } from 'next';
import { PolicyPage } from '@/components/policies/policy-page';
import { strings } from '@/config/strings';

export const metadata: Metadata = {
  title: strings.meta.privacyPolicy,
  description: strings.policies.privacy.intro,
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyPage
      title={strings.policies.privacy.title}
      intro={strings.policies.privacy.intro}
      sections={strings.policies.privacy.sections}
    />
  );
}
