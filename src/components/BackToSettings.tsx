import { useEffect } from 'react';
import { useRouter } from 'expo-router';

/** Chiude una pagina che non vale con la scelta attuale, senza lasciarne copie sotto. */
export function BackToSettings() {
  const router = useRouter();
  useEffect(() => router.dismissTo('/(tabs)/settings'), [router]);
  return null;
}
