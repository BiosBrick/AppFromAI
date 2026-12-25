import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Share, TextInput } from 'react-native';
import { useI18n } from '../i18n/useI18n';
import { deleteModule, exportModule, renameModule, setModuleGrants } from '../modules/moduleStore';
import { sensitivePermissions } from '../security/permissions';
import type { StoredModule } from '../types/generatedModule';
import { Button, MenuRow, Sheet, inputStyle } from '../ui/kit';

type Props = {
  module: StoredModule | null;
  onClose: () => void;
  onChanged: () => void;
  onDeleted?: () => void;
  /** Voci in più, mostrate per prime. */
  children?: ReactNode;
};

export function ModuleMenu({ module, onClose, onChanged, onDeleted, children }: Props) {
  const { t, x } = useI18n();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => { setRenaming(false); setName(module?.name ?? ''); }, [module]);

  const confirmDelete = (m: StoredModule) => {
    onClose();
    Alert.alert(t.deleteModuleTitle, t.deleteConfirmMsg(m.name), [
      { text: t.cancel, style: 'cancel' },
      { text: t.deleteConfirm, style: 'destructive', onPress: () => void deleteModule(m.id).then(onDeleted ?? onChanged) },
    ]);
  };

  return (
    <Sheet visible={module !== null} title={renaming ? x.rename : module?.name} onClose={onClose}>
      {module && renaming ? (
        <>
          <TextInput autoFocus selectTextOnFocus accessibilityLabel={x.rename} value={name} onChangeText={setName} style={inputStyle} />
          <Button label={x.save} disabled={!name.trim()} onPress={() => { onClose(); void renameModule(module.id, name).then(onChanged); }} />
        </>
      ) : module ? (
        <>
          {children}
          <MenuRow icon="pencil" label={x.rename} onPress={() => setRenaming(true)} />
          <MenuRow icon="share-outline" label={x.share} onPress={() => { onClose(); void Share.share({ message: exportModule(module), title: module.name }); }} />
          {sensitivePermissions(module.manifest.permissions).length > 0 && module.granted ? (
            <MenuRow icon="shield-checkmark-outline" label={x.resetPerms} onPress={() => { onClose(); void setModuleGrants(module.id, undefined).then(onChanged); }} />
          ) : null}
          <MenuRow icon="trash-outline" label={x.remove} danger onPress={() => confirmDelete(module)} />
        </>
      ) : null}
    </Sheet>
  );
}
