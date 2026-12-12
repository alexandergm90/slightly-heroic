import { Link } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DEV_HERO } from '@slightly-heroic/game-data';
import { useDevCharacter } from '../stores/devCharacterStore';
import { useHero } from '../stores/heroStore';
import { CLASS_INFO, RACE_LABEL } from '../character/creation';
import { colors } from '../theme';

export default function Town() {
  const { name, level, gold } = useDevCharacter();
  const hero = useHero((s) => s.hero);
  const heroStatus = useHero((s) => s.status);
  const loadHero = useHero((s) => s.load);
  useEffect(() => {
    void loadHero();
  }, [loadHero]);
  return (
    <View style={styles.container}>
      <Link href="/create-hero" asChild>
        <Pressable style={styles.primaryButton}>
          <Text style={styles.buttonText}>{hero ? `${hero.name} ${hero.title}` : '📜  Create your hero'}</Text>
          <Text style={styles.buttonSub}>
            {hero
              ? `${RACE_LABEL[hero.look.race].name} ${CLASS_INFO[hero.look.cls].name} · level ${hero.level}`
              : heroStatus === 'offline'
                ? "Can't reach the server: your hero will load once it's running"
                : "Register at Blunderhelm's Adventurers' Guild"}
          </Text>
        </Pressable>
      </Link>

      <View style={styles.card}>
        <Text style={styles.label}>Development character</Text>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.stats}>
          Level {level} · {gold} gold · {DEV_HERO.maxHp} HP · {DEV_HERO.damageMin}–{DEV_HERO.damageMax}{' '}
          dmg every {(DEV_HERO.attackIntervalMs / 1000).toFixed(1)}s
        </Text>
      </View>

      <Link href="/combat" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>⚔  Combat playground</Text>
          <Text style={styles.buttonSub}>Sir Placeholder vs. one very confident goblin</Text>
        </Pressable>
      </Link>

      <Link href="/character-lab" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>🧝  Race & body prototype</Text>
          <Text style={styles.buttonSub}>Four races, two body types, one set of armour</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  // Link asChild passes the style through a Slot, which rejects style arrays: keep this one flat.
  primaryButton: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 18,
    gap: 4,
    borderColor: '#e0892c',
    backgroundColor: '#4a2e1c',
  },
  container: { flex: 1, padding: 20, gap: 16, backgroundColor: colors.bg },
  card: {
    backgroundColor: colors.panel,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 4,
  },
  label: { color: colors.textDim, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
  name: { color: colors.text, fontSize: 22, fontWeight: '800' },
  stats: { color: colors.textDim, fontSize: 14 },
  button: {
    backgroundColor: colors.panelLight,
    borderColor: colors.gold,
    borderWidth: 2,
    borderRadius: 12,
    padding: 18,
    gap: 4,
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  buttonText: { color: colors.gold, fontSize: 18, fontWeight: '800' },
  buttonSub: { color: colors.textDim, fontSize: 13 },
});
