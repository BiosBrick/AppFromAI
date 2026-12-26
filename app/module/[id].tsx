import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { CapabilityRegistry } from '../../src/capabilities/capabilityRegistry';
import { createMotherApi } from '../../src/capabilities/motherApi';
import { ModuleMenu } from '../../src/components/ModuleMenu';
import { StyleEditorSheet } from '../../src/components/StyleEditorSheet';
import { isModuleNetworkFetchEnabled } from '../../src/config';
import { ErrorCard } from '../../src/generation/ErrorCard';
import { GenerationScreen } from '../../src/generation/GenerationScreen';
import { useGeneration } from '../../src/generation/useGeneration';
import { useI18n } from '../../src/i18n/useI18n';
import { getModule, replaceModule, setModuleGrants, undoModule, updateModuleStyle } from '../../src/modules/moduleStore';
import { applyColorChanges, applyTextChanges } from '../../src/modules/styleEditor';
import { DynamicRenderer } from '../../src/renderer/DynamicRenderer';
import { ModulePermissionGate } from '../../src/renderer/ModulePermissionGate';
import { sensitivePermissions } from '../../src/security/permissions';
import { prefetchNativePermissions } from '../../src/security/runtimePermissions';
import type { MotherPermission, StoredModule } from '../../src/types/generatedModule';
import { useDeviceLayout } from '../../src/utils/deviceLayout';
import { Button, Chip, MenuRow, Sheet, inputStyle } from '../../src/ui/kit';
import { C, R, crown, readableOn } from '../../src/ui/theme';
import { resolveTheme } from '../../src/renderer/components';
import { hasWebGameNode } from '../../src/modules/uiTree';

export default function ModuleScreen() {
  const { t, x } = useI18n();
  const router = useRouter();
  const { screenWidth } = useDeviceLayout();
  const params = useLocalSearchParams<{ id: string }>();
  const id = String(params.id);
  const [mod, setMod] = useState<StoredModule | null | undefined>(undefined);
  const [sheet, setSheet] = useState<'edit' | 'menu' | 'style' | null>(null);
  const [change, setChange] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [gateBusy, setGateBusy] = useState(false);
  const { run, cancel, progress, error, clearError } = useGeneration();

  const load = useCallback(async () => {
    setMod(await getModule(id));
    setProblem(null);
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  const registry = useMemo(() => new CapabilityRegistry(), [id]);
  useEffect(() => () => { void registry.cleanupAll(); }, [registry]);

  const permissions = mod?.manifest.permissions;
  const granted = mod?.granted;
  const toAsk = sensitivePermissions(permissions ?? []);
  const mustAsk = toAsk.length > 0 && granted === undefined;

  const motherApi = useMemo(() => {
    if (!permissions) return null;
    // Lo spazio dati è privato di ogni app: non serve chiedere.
    const grants = new Set<MotherPermission>([...(granted ?? []), 'storage']);
    return createMotherApi({ moduleId: id, manifestPermissions: permissions, granted: grants, allowNetworkFetch: isModuleNetworkFetchEnabled(), registry });
  }, [id, permissions, granted, registry]);

  const answerGate = async (allow: boolean) => {
    setGateBusy(true);
    try {
      if (allow) await prefetchNativePermissions(toAsk);
    } finally {
      setGateBusy(false);
    }
    await setModuleGrants(id, allow ? toAsk : []);
    await load();
  };

  const refine = async (request: string) => {
    if (!mod || !request.trim()) return;
    setSheet(null);
    const next = await run(request, { manifest: { ...mod.manifest, name: mod.name }, ui: mod.ui, code: mod.code });
    if (!next) return;
    const saved = await replaceModule(id, next.module);
    if (!saved.ok) return;
    setChange('');
    await load();
    if (next.missing.length > 0) Alert.alert(x.proposal.unmet, next.missing.map((p) => `• ${p}`).join('\n'));
  };

  const saveStyle = async (colors: Map<string, string>, texts: Map<string, string>) => {
    if (!mod) return;
    setSheet(null);
    const ui = applyTextChanges(applyColorChanges(mod.ui, colors), texts) as StoredModule['ui'];
    await updateModuleStyle(id, ui);
    await load();
  };

  if (mod === undefined) return <View style={s.safe}><Stack.Screen options={{ title: '' }} /></View>;

  if (mod === null) {
    return (
      <View style={[s.safe, s.center]}>
        <Stack.Screen options={{ title: '' }} />
        <Text style={s.missing}>{t.moduleNotFound}</Text>
        <Text style={{ color: C.muted, fontSize: 16 }}>{t.moduleNotFoundSub}</Text>
      </View>
    );
  }

  // Intestazione e barra di stato seguono i colori dell'app aperta.
  // Nella richiesta dei permessi no: è una schermata nostra, con i nostri colori.
  const theme = mustAsk ? undefined : mod.ui.type === 'screen' || mod.ui.type === 'navigator' ? mod.ui.theme : undefined;
  const bg = theme?.bg ?? C.bg;
  const ink = readableOn(bg);
  // Sotto l'intestazione continua la stessa sfumatura disegnata dentro l'app; i giochi hanno il loro sfondo pieno.
  const top = mustAsk || hasWebGameNode(mod.ui) ? bg : crown(resolveTheme(theme));

  // Un permesso negato non è un difetto dell'app: si risolve concedendolo, non con l'AI.
  const denied = problem?.match(/Capability non disponibile: (\w+)/)?.[1] as MotherPermission | undefined;
  const missingPerm = denied && toAsk.includes(denied) && !granted?.includes(denied) ? denied : null;

  const repairText = problem ? x.repairRequest(problem) : '';

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: bg }]} edges={['left', 'right', 'bottom']}>
      <Stack.Screen
        options={{
          title: mod.name,
          headerStyle: { backgroundColor: top },
          headerTitleStyle: { fontSize: 20, fontWeight: '800' },
          headerTintColor: ink,
          headerRight: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={x.edit} hitSlop={6} onPress={() => setSheet('edit')} style={[s.editButton, { backgroundColor: ink }]}>
                <Ionicons name="sparkles" size={16} color={readableOn(ink)} />
                {screenWidth >= 390 ? <Text maxFontSizeMultiplier={1.2} style={{ color: readableOn(ink), fontSize: 15, fontWeight: '800' }}>{x.edit}</Text> : null}
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={x.more} onPress={() => setSheet('menu')} style={s.headerButton}>
                <Ionicons name="ellipsis-horizontal" size={22} color={ink} />
              </Pressable>
            </View>
          ),
        }}
      />
      <StatusBar style={ink === '#ffffff' ? 'light' : 'dark'} />
      <GenerationScreen progress={progress} prompt={change || x.repair} onCancel={cancel} />

      {error ? (
        <View style={{ padding: 16 }}>
          <ErrorCard error={error} onRetry={change.trim() || problem ? () => void refine(change.trim() || repairText) : undefined} onClose={clearError} />
        </View>
      ) : null}

      {mustAsk ? (
        <ModulePermissionGate name={mod.name} permissions={toAsk} busy={gateBusy} onAllow={() => void answerGate(true)} onDeny={() => void answerGate(false)} />
      ) : motherApi ? (
        <DynamicRenderer
          key={mod.updatedAt ?? mod.createdAt}
          title={mod.name}
          ui={mod.ui}
          code={mod.code}
          motherApi={motherApi}
          onProblem={setProblem}
          webGameAllowNetwork={isModuleNetworkFetchEnabled() && Boolean(granted?.includes('network'))}
          cameraAllowed={Boolean(permissions?.includes('camera')) && Boolean(granted?.includes('camera'))}
        />
      ) : null}

      {problem && !error ? (
        <View style={s.problem} accessibilityLiveRegion="polite">
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>{x.problem}</Text>
              <Text numberOfLines={3} style={{ color: C.muted, fontSize: 14, lineHeight: 19 }}>{missingPerm ? x.needsPerm(x.perms[missingPerm]) : problem}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={x.close} hitSlop={12} onPress={() => setProblem(null)}>
              <Ionicons name="close" size={22} color={C.muted} />
            </Pressable>
          </View>
          {missingPerm ? (
            <Button label={x.resetPerms} icon="shield-checkmark-outline" onPress={() => void setModuleGrants(id, undefined).then(load)} />
          ) : (
            <Button label={x.repair} icon="construct" onPress={() => void refine(repairText)} />
          )}
        </View>
      ) : null}

      <Sheet visible={sheet === 'edit'} title={x.editTitle} onClose={() => setSheet(null)}>
        <TextInput
          autoFocus multiline accessibilityLabel={x.editTitle} value={change} onChangeText={setChange}
          placeholder={x.editPlaceholder} placeholderTextColor={C.faint}
          style={[inputStyle, { minHeight: 104, textAlignVertical: 'top', lineHeight: 23 }]}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {x.editIdeas.map((idea) => <Chip key={idea} label={idea} on={change === idea} onPress={() => setChange(idea)} />)}
        </View>
        <Button label={x.apply} icon="sparkles" disabled={!change.trim()} onPress={() => void refine(change)} />
      </Sheet>

      <ModuleMenu module={sheet === 'menu' ? mod : null} onClose={() => setSheet(null)} onChanged={() => void load()} onDeleted={() => router.back()}>
        {mod.history?.length ? (
          <MenuRow icon="arrow-undo" label={x.undo} onPress={() => { setSheet(null); void undoModule(id).then(load); }} />
        ) : null}
        <MenuRow icon="color-palette-outline" label={x.style} onPress={() => setSheet('style')} />
      </ModuleMenu>

      <StyleEditorSheet visible={sheet === 'style'} ui={mod.ui} onClose={() => setSheet(null)} onSave={(c, tx) => void saveStyle(c, tx)} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 32 },
  missing: { color: C.text, fontSize: 20, fontWeight: '700' },
  headerButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 8 },
  editButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: 14, borderRadius: 19, marginRight: 4 },
  problem: { margin: 12, padding: 20, gap: 16, borderRadius: R.lg, backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
});
