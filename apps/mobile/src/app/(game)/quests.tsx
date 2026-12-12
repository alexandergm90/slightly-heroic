import { useRouter } from 'expo-router';
import { BigButton, Page, Para } from '../../game/Page';

export default function Quests() {
  const router = useRouter();
  return (
    <Page title="Quest journal">
      <Para>No quests yet. The tavern&apos;s quest board is still being written, slowly, by a barkeep who keeps falling asleep.</Para>
      <Para>Active objectives and your quest history will live here.</Para>
      <BigButton label="Visit the tavern" onPress={() => router.push({ pathname: '/building/[id]', params: { id: 'tavern' } })} />
    </Page>
  );
}
