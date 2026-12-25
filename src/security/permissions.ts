import type { MotherPermission } from '../types/generatedModule';

/**
 * Permessi da chiedere alla persona. `storage` è escluso: è uno spazio privato
 * dell'app generata, non dà accesso ad altri dati del dispositivo.
 */
export function sensitivePermissions(perms: MotherPermission[]): MotherPermission[] {
  return perms.filter((p) => p !== 'storage');
}
