import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Page, Row, Section } from '../../game/Page';
import { SignInSheet } from '../../intro/SignInSheet';

export default function More() {
  const router = useRouter();
  const [account, setAccount] = useState(false);
  return (
    <>
      <Page title="More">
        <Section>Kingdom</Section>
        <Row title="Guild" sub="Your adventuring guild" right="Soon" dim />
        <Row title="Collections" sub="Everything you've found, and what's missing" right="Soon" dim />
        <Row title="Rankings" sub="Who's the most heroic. Slightly." right="Soon" dim />
        <Section>You</Section>
        <Row title="Switch hero" sub="Back to the tavern" onPress={() => router.push('/heroes')} />
        <Row title="Account" sub="Link your account so your heroes are safe" onPress={() => setAccount(true)} />
        <Row title="Settings" sub="Sound, notifications, language" right="Soon" dim />
        <Row title="Return to title" onPress={() => router.replace('/')} />
        <Section>Developer</Section>
        <Row title="Combat playground" sub="Sir Placeholder vs. one very confident goblin" onPress={() => router.push('/combat')} />
        <Row title="Race & body prototype" onPress={() => router.push('/character-lab')} />
        <Row title="Character creation" onPress={() => router.push('/create-hero')} />
      </Page>
      {account && <SignInSheet onClose={() => setAccount(false)} />}
    </>
  );
}
