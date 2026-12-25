export type Language = 'it' | 'en' | 'es' | 'fr' | 'de';

export const LANGUAGES: { code: Language; label: string; flag: string }[] = [
  { code: 'it', label: 'Italiano', flag: '🇮🇹' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
];

export type Strings = {
  // Tabs
  tabGenerate: string;
  tabModules: string;
  tabSettings: string;

  // Modules screen
  modulesTitle: string;
  emptyTitle: string;
  deleteModuleTitle: string;
  deleteConfirmMsg: (name: string) => string;
  cancel: string;
  deleteConfirm: string;

  // Settings screen
  settingsTitle: string;
  sectionProvider: string;
  sectionInfo: string;
  appVersionLabel: string;
  securityNotice: string;
  sectionLanguage: string;
  langAuto: string;

  // Module screen
  moduleNotFound: string;
  moduleNotFoundSub: string;

  // Permission gate
  permRequesting: string;
  permAllow: string;
  permDeny: string;

  // Style editor
  styleEditorTitle: string;
  styleEditorColors: string;
  styleEditorTexts: string;
  styleEditorSave: string;
  styleEditorApply: string;
  styleEditorNoEditable: string;

  // Renderer
  rendererError: string;
  rendererRootError: string;
  back: string;
};

const it: Strings = {
  tabGenerate: 'Crea',
  tabModules: 'Le mie app',
  tabSettings: 'Impostazioni',

  modulesTitle: 'Le mie app',
  emptyTitle: 'Nessuna app ancora',
  deleteModuleTitle: 'Elimina app',
  deleteConfirmMsg: (name) => `Vuoi eliminare "${name}"? L'operazione è irreversibile.`,
  cancel: 'Annulla',
  deleteConfirm: 'Elimina',

  settingsTitle: 'Impostazioni',
  sectionProvider: 'Provider AI',
  sectionInfo: 'Informazioni',
  appVersionLabel: 'Versione app',
  securityNotice: 'Le app generate vengono controllate prima di essere eseguite e usano fotocamera, posizione, microfono e rete solo se lo consenti. I dati di ogni app restano separati, su questo dispositivo.',
  sectionLanguage: 'Lingua',
  langAuto: 'Automatica',

  moduleNotFound: 'App non trovata.',
  moduleNotFoundSub: 'Potrebbe essere stato eliminato.',

  permRequesting: 'Richiesta permessi al sistema…',
  permAllow: 'Consenti e apri',
  permDeny: 'Continua senza',

  styleEditorTitle: 'Modifica stile',
  styleEditorColors: 'COLORI',
  styleEditorTexts: 'TESTI',
  styleEditorSave: 'Salva modifiche',
  styleEditorApply: 'Applica',
  styleEditorNoEditable: 'Nessun elemento modificabile trovato in questo modulo.',

  rendererError: 'App non caricabile',
  rendererRootError: 'La radice UI deve essere screen o navigator.',
  back: 'Indietro',
};

const en: Strings = {
  tabGenerate: 'Create',
  tabModules: 'My apps',
  tabSettings: 'Settings',

  modulesTitle: 'My apps',
  emptyTitle: 'No apps yet',
  deleteModuleTitle: 'Delete app',
  deleteConfirmMsg: (name) => `Delete "${name}"? This action cannot be undone.`,
  cancel: 'Cancel',
  deleteConfirm: 'Delete',

  settingsTitle: 'Settings',
  sectionProvider: 'AI Provider',
  sectionInfo: 'Information',
  appVersionLabel: 'App version',
  securityNotice: 'Generated apps are checked before they run and use the camera, location, microphone and network only if you allow it. Each app’s data stays separate, on this device.',
  sectionLanguage: 'Language',
  langAuto: 'Automatic',

  moduleNotFound: 'App not found.',
  moduleNotFoundSub: 'It may have been deleted.',

  permRequesting: 'Requesting system permissions…',
  permAllow: 'Allow and open',
  permDeny: 'Continue without',

  styleEditorTitle: 'Edit style',
  styleEditorColors: 'COLOURS',
  styleEditorTexts: 'TEXTS',
  styleEditorSave: 'Save changes',
  styleEditorApply: 'Apply',
  styleEditorNoEditable: 'No editable elements found in this module.',

  rendererError: 'This app can’t be loaded',
  rendererRootError: 'UI root must be screen or navigator.',
  back: 'Back',
};

const es: Strings = {
  tabGenerate: 'Crear',
  tabModules: 'Mis apps',
  tabSettings: 'Ajustes',

  modulesTitle: 'Mis apps',
  emptyTitle: 'Aún no hay apps',
  deleteModuleTitle: 'Eliminar app',
  deleteConfirmMsg: (name) => `¿Eliminar "${name}"? Esta acción no se puede deshacer.`,
  cancel: 'Cancelar',
  deleteConfirm: 'Eliminar',

  settingsTitle: 'Ajustes',
  sectionProvider: 'Proveedor IA',
  sectionInfo: 'Información',
  appVersionLabel: 'Versión de la app',
  securityNotice: 'Las apps generadas se comprueban antes de ejecutarse y usan cámara, ubicación, micrófono y red solo si lo permites. Los datos de cada app quedan separados, en este dispositivo.',
  sectionLanguage: 'Idioma',
  langAuto: 'Automático',

  moduleNotFound: 'App no encontrada.',
  moduleNotFoundSub: 'Es posible que haya sido eliminado.',

  permRequesting: 'Solicitando permisos al sistema…',
  permAllow: 'Permitir y abrir',
  permDeny: 'Continuar sin permisos',

  styleEditorTitle: 'Editar estilo',
  styleEditorColors: 'COLORES',
  styleEditorTexts: 'TEXTOS',
  styleEditorSave: 'Guardar cambios',
  styleEditorApply: 'Aplicar',
  styleEditorNoEditable: 'No se encontraron elementos editables en este módulo.',

  rendererError: 'No se puede cargar la app',
  rendererRootError: 'La raíz de la UI debe ser screen o navigator.',
  back: 'Atrás',
};

const fr: Strings = {
  tabGenerate: 'Créer',
  tabModules: 'Mes apps',
  tabSettings: 'Réglages',

  modulesTitle: 'Mes apps',
  emptyTitle: 'Aucune app pour l’instant',
  deleteModuleTitle: 'Supprimer l’app',
  deleteConfirmMsg: (name) => `Supprimer "${name}" ? Cette action est irréversible.`,
  cancel: 'Annuler',
  deleteConfirm: 'Supprimer',

  settingsTitle: 'Réglages',
  sectionProvider: 'Fournisseur IA',
  sectionInfo: 'Informations',
  appVersionLabel: 'Version de l\'app',
  securityNotice: 'Les apps générées sont vérifiées avant exécution et n’utilisent l’appareil photo, la position, le micro et le réseau que si tu l’autorises. Les données de chaque app restent séparées, sur cet appareil.',
  sectionLanguage: 'Langue',
  langAuto: 'Automatique',

  moduleNotFound: 'App introuvable.',
  moduleNotFoundSub: 'Il a peut-être été supprimé.',

  permRequesting: 'Demande des permissions système…',
  permAllow: 'Autoriser et ouvrir',
  permDeny: 'Continuer sans',

  styleEditorTitle: 'Modifier le style',
  styleEditorColors: 'COULEURS',
  styleEditorTexts: 'TEXTES',
  styleEditorSave: 'Enregistrer',
  styleEditorApply: 'Appliquer',
  styleEditorNoEditable: 'Aucun élément modifiable trouvé dans ce module.',

  rendererError: 'Impossible de charger l’app',
  rendererRootError: 'La racine UI doit être screen ou navigator.',
  back: 'Retour',
};

const de: Strings = {
  tabGenerate: 'Erstellen',
  tabModules: 'Meine Apps',
  tabSettings: 'Einstellungen',

  modulesTitle: 'Meine Apps',
  emptyTitle: 'Noch keine Apps',
  deleteModuleTitle: 'App löschen',
  deleteConfirmMsg: (name) => `„${name}" löschen? Diese Aktion kann nicht rückgängig gemacht werden.`,
  cancel: 'Abbrechen',
  deleteConfirm: 'Löschen',

  settingsTitle: 'Einstellungen',
  sectionProvider: 'KI-Anbieter',
  sectionInfo: 'Informationen',
  appVersionLabel: 'App-Version',
  securityNotice: 'Erzeugte Apps werden vor dem Start geprüft und nutzen Kamera, Standort, Mikrofon und Netz nur mit deiner Erlaubnis. Die Daten jeder App bleiben getrennt auf diesem Gerät.',
  sectionLanguage: 'Sprache',
  langAuto: 'Automatisch',

  moduleNotFound: 'App nicht gefunden.',
  moduleNotFoundSub: 'Es wurde möglicherweise gelöscht.',

  permRequesting: 'Systemberechtigungen werden angefordert…',
  permAllow: 'Erlauben und öffnen',
  permDeny: 'Ohne fortfahren',

  styleEditorTitle: 'Stil bearbeiten',
  styleEditorColors: 'FARBEN',
  styleEditorTexts: 'TEXTE',
  styleEditorSave: 'Änderungen speichern',
  styleEditorApply: 'Anwenden',
  styleEditorNoEditable: 'Keine bearbeitbaren Elemente in diesem Modul gefunden.',

  rendererError: 'App kann nicht geladen werden',
  rendererRootError: 'UI-Wurzel muss screen oder navigator sein.',
  back: 'Zurück',
};

export const translations: Record<Language, Strings> = { it, en, es, fr, de };

/** Detects the best matching language from system locale */
export function detectLanguage(): Language {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    const tag = locale.split('-')[0].toLowerCase();
    if (tag === 'it') return 'it';
    if (tag === 'en') return 'en';
    if (tag === 'es') return 'es';
    if (tag === 'fr') return 'fr';
    if (tag === 'de') return 'de';
  } catch {
    // ignore
  }
  return 'en';
}
