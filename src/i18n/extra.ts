import type { Limit } from '../ai/proposal';
import type { AiErrorCode } from '../ai/transport';
import type { GenerationPhase } from '../ai/aiClient';
import type { MotherPermission } from '../types/generatedModule';
import type { Language } from './translations';

export type Idea = { label: string; icon: string; prompt: string };

export type ExtraStrings = {
  homeTitle: string;
  placeholder: string;
  create: string;
  ideas: string;
  ideaList: Idea[];
  ready: string;
  readyHint: string;
  setupTitle: string;
  setupBody: string;
  setupAction: string;
  who: {
    question: string; phone: string; phoneHint: string; remote: string; remoteHint: string; onlyPhone: string; pickModel: string; pickRemote: string;
    about: Record<'ollama' | 'openai' | 'claude', string>;
    inUse: string; ready: string; todo: string; notAvailable: string; homePhone: string;
    status: Record<'ready' | 'paused' | 'choose' | 'other', (name: string) => string> & Record<'unsupported' | 'missing' | 'setup', string> & { loading: (name: string, percent: number) => string };
  };
  phone: {
    download: string; resume: string; pause: string; keepOpen: string; remove: string; note: string; removeBody: string;
    about: Record<'e2b' | 'e4b', string>; needs: (size: string, ramGb: number) => string; removeTitle: (name: string) => string;
  };
  proposal: {
    reading: string; title: (name: string) => string; hint: string; impossible: string; ideas: string; more: string; placeholder: string; update: string; confirm: string; unmet: string;
    limits: Record<Limit, string>;
  };
  phases: Record<Exclude<GenerationPhase, 'repairing'>, string>;
  repairing: (attempt: number) => string;
  improving: string;
  longWait: string;
  cancel: string;
  close: string;
  openSettings: string;
  retry: string;
  errors: Record<AiErrorCode, string>;
  emptyBody: string;
  goCreate: string;
  paste: string;
  pasteEmpty: string;
  pasteInvalid: string;
  open: string;
  rename: string;
  save: string;
  share: string;
  remove: string;
  edit: string;
  editTitle: string;
  editPlaceholder: string;
  editIdeas: string[];
  apply: string;
  style: string;
  undo: string;
  resetPerms: string;
  more: string;
  problem: string;
  needsPerm: (perm: string) => string;
  repair: string;
  repairRequest: (error: string) => string;
  permTitle: (app: string) => string;
  permBody: string;
  permDenyNote: string;
  perms: Record<MotherPermission, string>;
  active: string;
  use: (provider: string) => string;
  url: string;
  key: string;
  model: string;
  getKey: string;
  keyNote: string;
  test: string;
  testing: string;
  testOk: (n: number) => string;
  modelMissing: string;
  pickModel: string;
  ollamaUrlHint: string;
  openAiUrlHint: string;
};

const it: ExtraStrings = {
  homeTitle: 'Che app ti serve?',
  placeholder: 'Descrivila come la racconteresti a un amico: cosa fa, cosa salva, che aspetto ha.',
  create: 'Crea app',
  ideas: 'Idee da cui partire',
  ideaList: [
    { label: 'Allenamento', icon: 'barbell', prompt: 'Un diario di palestra: scelgo l’esercizio, segno serie, ripetizioni e peso, e vedo un grafico dei progressi per ogni esercizio' },
    { label: 'Gioco spaziale', icon: 'rocket', prompt: 'Un gioco spaziale: trascino l’astronave per schivare asteroidi e colpire nemici, con potenziamenti, livelli e record' },
    { label: 'Sopralluogo', icon: 'camera', prompt: 'Un’app per sopralluoghi: scatto una foto, salvo la posizione GPS, aggiungo una nota e rivedo tutto in un elenco' },
    { label: 'Quiz capitali', icon: 'school', prompt: 'Un quiz sulle capitali del mondo con quattro risposte, 20 domande casuali, punteggio e storico dei risultati' },
    { label: 'Ricette', icon: 'restaurant', prompt: 'Un ricettario personale: ingredienti, passaggi, porzioni regolabili che ricalcolano le quantità e ricerca per nome' },
    { label: 'Umore', icon: 'happy', prompt: 'Un diario dell’umore: ogni giorno scelgo come sto e scrivo una riga, con un grafico delle ultime settimane' },
  ],
  ready: 'Pronte da usare',
  readyHint: 'Si aprono subito, senza AI. Poi puoi modificarle.',
  setupTitle: 'Collega un’AI per creare le tue app',
  setupBody: "Il telefono stesso, il tuo computer, OpenAI o Claude.",
  setupAction: 'Collega',
  who: {
    question: "Chi crea le tue app?", phone: "Questo telefono", phoneHint: "Gratis e privato. Dopo aver scaricato il modello non serve internet.", remote: "Un’AI esterna", remoteHint: "Il tuo computer, OpenAI o Claude. Serve la connessione.",
    onlyPhone: "Con il telefono attivo, Ollama, OpenAI e Claude sono spenti.", pickModel: "Scegli il modello", pickRemote: "Scegli quale usare",
    about: { ollama: "Un modello sul tuo computer, gratis", openai: "Online, con la tua chiave", claude: "Online, con la tua chiave" },
    inUse: "In uso", ready: "Configurata", todo: "Da configurare", notAvailable: "Non disponibile", homePhone: "Il modello sul telefono non è pronto",
    status: {
      ready: (n) => `Tutto pronto: le app le crea ${n}.`, paused: (n) => `${n} è scaricato solo in parte: tocca «Riprendi».`, choose: (n) => `${n} è già scaricato: tocca «Usa».`, other: (n) => `${n} è già configurata: aprila dall’elenco e tocca «Usa».`,
      loading: (n, p) => `Sto scaricando ${n}: ${p}%.`,
      unsupported: "Questa versione dell’app non può usare il telefono: scegli un’AI esterna.", missing: "Manca il modello: scaricane uno.", setup: "Manca un passaggio: apri un’AI dall’elenco qui sotto e configurala.",
    },
  },
  phone: {
    download: "Scarica", resume: "Riprendi", pause: "Pausa", keepOpen: "Tieni aperta l’app. Meglio usare il Wi-Fi.", remove: "Elimina", note: "Sul telefono creare un’app può richiedere diversi minuti, soprattutto la prima volta. Modelli di Google con licenza Apache 2.0, scaricati da Hugging Face.", removeBody: "Libera lo spazio. Per usarlo di nuovo andrà scaricato da capo.",
    about: { e2b: "Più leggero e veloce. Va bene per app semplici.", e4b: "Capisce meglio le richieste, ma è più lento e chiede un telefono potente." },
    needs: (size, ram) => `Pesa ${size}; consigliati almeno ${ram} GB di memoria (RAM).`,
    removeTitle: (name) => `Eliminare ${name}?`,
  },
  proposal: {
    reading: "Leggo la tua richiesta…", title: (name) => `Farò così: ${name}`, hint: "Tocca un punto per toglierlo.", impossible: "Questo non lo posso fare", ideas: "Vuoi anche…", more: "Corrisponde, o vuoi cambiare qualcosa?", placeholder: "Per esempio: aggiungi una foto, togli il suono…", update: "Aggiorna la proposta", confirm: "Sì, creala", unmet: "L’app è pronta, ma controlla",
    limits: { live_internet_data: "servono dati da internet in tempo reale", controls_other_devices: "un’app non può comandare altri dispositivi", reads_other_apps: "non posso leggere le altre app", recognises_photo_content: "non posso riconoscere cosa c’è in una foto", draws_over_live_camera: "non posso disegnare sopra la fotocamera", '3d_graphics': "la grafica 3D non è disponibile" },
  },
  phases: { thinking: 'Capisco cosa serve', designing: 'Disegno le schermate', coding: 'Scrivo la logica', testing: 'Provo ogni pulsante' },
  repairing: (n) => `C’è un errore da correggere: ci riprovo (tentativo ${n} di 3)`,
  improving: 'L’app funziona già: provo a migliorarla.',
  longWait: 'Tieni aperta l’app finché non ha finito.',
  cancel: 'Annulla',
  close: 'Chiudi',
  openSettings: 'Apri impostazioni',
  retry: 'Riprova',
  errors: {
    noKey: 'Manca la chiave API. Aggiungila nelle impostazioni.',
    phoneDownload: "Scaricamento interrotto. Controlla la connessione e riprova.",
    phoneEngine: "Questa versione dell’app non può usare modelli sul telefono: serve l’app installata, non Expo Go.", phoneModel: "Il modello non è scaricato. Scaricalo dalle impostazioni.", phoneMemory: "Il telefono non riesce a caricare il modello. Chiudi le altre app o prova quello più leggero.", phoneSpace: "Non c’è abbastanza spazio libero sul telefono.", phoneFile: "Il file scaricato non è completo. Riprova.",
    noUrl: 'L’indirizzo del server non è valido. Deve iniziare con http:// o https://.',
    auth: 'La chiave API non è valida o non ha i permessi. Controllala nelle impostazioni.',
    credit: 'Il credito del tuo account AI è esaurito. Ricaricalo dal sito del provider.',
    rate: 'Troppe richieste ravvicinate. Aspetta un minuto e riprova.',
    model: 'Il modello indicato non esiste o non è disponibile per te. Scegline un altro nelle impostazioni.',
    server: 'Il servizio AI ha un problema temporaneo. Riprova tra poco.',
    request: 'Il servizio AI non ha accettato la richiesta.',
    network: 'Non riesco a raggiungere il servizio AI. Controlla la connessione e l’indirizzo nelle impostazioni.',
    timeout: 'Il modello non risponde da troppo tempo. Riprova o scegline uno più veloce.',
    cancelled: 'Creazione annullata.',
    refusal: 'Il modello ha rifiutato questa richiesta. Prova a descriverla in un altro modo.',
    truncated: 'L’app è troppo grande per questo modello. Chiedi una versione più semplice o usa un modello più capace.',
    empty: 'Il modello non ha risposto nulla. Riprova.',
    invalid: 'Dopo tre tentativi l’app non funzionava ancora, quindi non l’ho salvata. Prova a semplificare la richiesta o usa un modello più capace.',
  },
  emptyBody: 'Crea la prima con una frase, oppure parti da una di quelle pronte.',
  goCreate: 'Crea un’app',
  paste: 'Incolla app',
  pasteEmpty: 'Gli appunti sono vuoti. Copia prima il codice di un’app condivisa da AppFromAi.',
  pasteInvalid: 'Il testo copiato non è un’app valida.',
  open: 'Apri', rename: 'Rinomina', save: 'Salva', share: 'Condividi', remove: 'Elimina',
  edit: 'Modifica',
  editTitle: 'Cosa vuoi cambiare?',
  editPlaceholder: 'Es: aggiungi un grafico mensile e un tema chiaro',
  editIdeas: ['Aggiungi statistiche', 'Tema chiaro', 'Più colorata', 'Semplificala'],
  apply: 'Applica modifica',
  style: 'Colori e testi',
  undo: 'Torna alla versione precedente',
  resetPerms: 'Richiedi di nuovo i permessi',
  more: 'Altre opzioni',
  problem: 'Qualcosa non ha funzionato',
  needsPerm: (p) => `Serve un permesso che non hai concesso: ${p}.`,
  repair: 'Ripara con l’AI',
  repairRequest: (e) => `Durante l’uso l’app ha dato questo errore: ${e}\nTrova la causa e correggila senza togliere funzioni.`,
  permTitle: (a) => `${a} chiede di usare`,
  permBody: 'L’app può usare solo ciò che consenti qui.',
  permDenyNote: 'Se neghi, l’app si apre lo stesso ma alcune funzioni non andranno. Puoi cambiare idea dal menu.',
  perms: {
    camera: 'Fotocamera', audioRecorder: 'Microfono', qrScanner: 'Fotocamera per i codici QR', torch: 'Torcia', location: 'Posizione',
    sensors: 'Sensori di movimento', linking: 'Aprire link, telefono, SMS ed email', storage: 'Salvare i propri dati', network: 'Internet', notifications: 'Notifiche',
  },
  active: 'In uso',
  use: (p) => `Usa ${p}`,
  url: 'Indirizzo', key: 'Chiave API', model: 'Modello',
  getKey: 'Ottieni una chiave',
  keyNote: 'Resta su questo dispositivo e viene inviata solo a questo servizio.',
  test: 'Prova connessione', testing: 'Provo…',
  testOk: (n) => (n === 1 ? 'Funziona. 1 modello disponibile.' : `Funziona. ${n} modelli disponibili.`),
  modelMissing: 'La connessione funziona, ma il modello scelto non è nell’elenco. Scegline uno qui sotto.',
  pickModel: 'Modelli disponibili',
  ollamaUrlHint: 'Usa l’IP del computer, ad esempio http://192.168.1.20:11434, e avvia Ollama con OLLAMA_HOST=0.0.0.0. Dall’emulatore Android: http://10.0.2.2:11434.',
  openAiUrlHint: 'Va bene qualsiasi servizio compatibile con OpenAI.',
};

const en: ExtraStrings = {
  homeTitle: 'What app do you need?',
  placeholder: 'Describe it like you would to a friend: what it does, what it saves, how it looks.',
  create: 'Create app',
  ideas: 'Ideas to start from',
  ideaList: [
    { label: 'Workout', icon: 'barbell', prompt: 'A gym log: I pick an exercise, record sets, reps and weight, and see a progress chart for each exercise' },
    { label: 'Space game', icon: 'rocket', prompt: 'A space game: I drag the ship to dodge asteroids and shoot enemies, with power-ups, levels and a best score' },
    { label: 'Site survey', icon: 'camera', prompt: 'A site survey app: I take a photo, save the GPS position, add a note and review everything in a list' },
    { label: 'Capitals quiz', icon: 'school', prompt: 'A world capitals quiz with four answers, 20 random questions, a score and a history of results' },
    { label: 'Recipes', icon: 'restaurant', prompt: 'A personal cookbook: ingredients, steps, adjustable servings that recalculate quantities, and search by name' },
    { label: 'Mood', icon: 'happy', prompt: 'A mood diary: every day I pick how I feel and write a line, with a chart of the last few weeks' },
  ],
  ready: 'Ready to use',
  readyHint: 'They open right away, no AI needed. You can change them later.',
  setupTitle: 'Connect an AI to create your own apps',
  setupBody: "The phone itself, your computer, OpenAI or Claude.",
  setupAction: 'Connect',
  who: {
    question: "Who creates your apps?", phone: "This phone", phoneHint: "Free and private. Once the model is downloaded, no internet is needed.", remote: "An external AI", remoteHint: "Your computer, OpenAI or Claude. Needs a connection.",
    onlyPhone: "While the phone is active, Ollama, OpenAI and Claude are off.", pickModel: "Choose the model", pickRemote: "Choose which one to use",
    about: { ollama: "A model on your computer, free", openai: "Online, with your key", claude: "Online, with your key" },
    inUse: "In use", ready: "Set up", todo: "Not set up", notAvailable: "Not available", homePhone: "The model on the phone is not ready",
    status: {
      ready: (n) => `All set: your apps are created by ${n}.`, paused: (n) => `${n} is only partly downloaded: tap “Resume”.`, choose: (n) => `${n} is already downloaded: tap “Use”.`, other: (n) => `${n} is already set up: open it from the list and tap “Use”.`,
      loading: (n, p) => `Downloading ${n}: ${p}%.`,
      unsupported: "This version of the app cannot use the phone: choose an external AI.", missing: "No model yet: download one.", setup: "One step left: open an AI from the list below and set it up.",
    },
  },
  phone: {
    download: "Download", resume: "Resume", pause: "Pause", keepOpen: "Keep the app open. Wi-Fi is recommended.", remove: "Delete", note: "Creating an app on the phone can take several minutes, especially the first time. Models by Google, Apache 2.0 licence, downloaded from Hugging Face.", removeBody: "This frees up space. To use it again you will have to download it again.",
    about: { e2b: "Lighter and faster. Good for simple apps.", e4b: "Understands requests better, but is slower and needs a powerful phone." },
    needs: (size, ram) => `Size ${size}; at least ${ram} GB of memory (RAM) recommended.`,
    removeTitle: (name) => `Delete ${name}?`,
  },
  proposal: {
    reading: "Reading your request…", title: (name) => `Here is my plan: ${name}`, hint: "Tap a point to remove it.", impossible: "I cannot do this", ideas: "Would you also like…", more: "Is this right, or would you change something?", placeholder: "For example: add a photo, remove the sound…", update: "Update the plan", confirm: "Yes, create it", unmet: "The app is ready, but please check",
    limits: { live_internet_data: "it needs live data from the internet", controls_other_devices: "an app cannot control other devices", reads_other_apps: "I cannot read other apps", recognises_photo_content: "I cannot recognise what is in a photo", draws_over_live_camera: "I cannot draw over the live camera", '3d_graphics': "3D graphics are not available" },
  },
  phases: { thinking: 'Working out what you need', designing: 'Designing the screens', coding: 'Writing the logic', testing: 'Trying every button' },
  repairing: (n) => `There is an error to fix: trying again (attempt ${n} of 3)`,
  improving: 'The app already works: trying to improve it.',
  longWait: 'Keep the app open until it is done.',
  cancel: 'Cancel',
  close: 'Close',
  openSettings: 'Open settings',
  retry: 'Try again',
  errors: {
    noKey: 'The API key is missing. Add it in settings.',
    phoneDownload: "Download interrupted. Check your connection and try again.",
    phoneEngine: "This version of the app cannot run models on the phone: you need the installed app, not Expo Go.", phoneModel: "The model is not downloaded. Download it from the settings.", phoneMemory: "The phone cannot load the model. Close other apps or try the lighter one.", phoneSpace: "There is not enough free space on the phone.", phoneFile: "The downloaded file is not complete. Try again.",
    noUrl: 'The server address is not valid. It must start with http:// or https://.',
    auth: 'The API key is invalid or lacks permission. Check it in settings.',
    credit: 'Your AI account has run out of credit. Top it up on the provider’s site.',
    rate: 'Too many requests in a short time. Wait a minute and try again.',
    model: 'That model does not exist or is not available to you. Pick another one in settings.',
    server: 'The AI service has a temporary problem. Try again shortly.',
    request: 'The AI service did not accept the request.',
    network: 'Can’t reach the AI service. Check your connection and the address in settings.',
    timeout: 'The model has not responded for too long. Try again or pick a faster one.',
    cancelled: 'Creation cancelled.',
    refusal: 'The model declined this request. Try describing it another way.',
    truncated: 'The app is too large for this model. Ask for a simpler version or use a more capable model.',
    empty: 'The model returned nothing. Try again.',
    invalid: 'After three attempts the app still did not work, so it was not saved. Try a simpler request or a more capable model.',
  },
  emptyBody: 'Create your first one with a sentence, or start from a ready-made app.',
  goCreate: 'Create an app',
  paste: 'Paste app',
  pasteEmpty: 'The clipboard is empty. Copy the code of an app shared from AppFromAi first.',
  pasteInvalid: 'The copied text is not a valid app.',
  open: 'Open', rename: 'Rename', save: 'Save', share: 'Share', remove: 'Delete',
  edit: 'Edit',
  editTitle: 'What do you want to change?',
  editPlaceholder: 'E.g. add a monthly chart and a light theme',
  editIdeas: ['Add statistics', 'Light theme', 'More colorful', 'Make it simpler'],
  apply: 'Apply change',
  style: 'Colors and text',
  undo: 'Go back to the previous version',
  resetPerms: 'Ask for permissions again',
  more: 'More options',
  problem: 'Something didn’t work',
  needsPerm: (p) => `This needs a permission you haven’t granted: ${p}.`,
  repair: 'Repair with AI',
  repairRequest: (e) => `While in use, the app raised this error: ${e}\nFind the cause and fix it without removing features.`,
  permTitle: (a) => `${a} wants to use`,
  permBody: 'The app can only use what you allow here.',
  permDenyNote: 'If you deny, the app still opens but some features won’t work. You can change this from the menu.',
  perms: {
    camera: 'Camera', audioRecorder: 'Microphone', qrScanner: 'Camera for QR codes', torch: 'Flashlight', location: 'Location',
    sensors: 'Motion sensors', linking: 'Open links, phone, SMS and email', storage: 'Save its own data', network: 'Internet', notifications: 'Notifications',
  },
  active: 'In use',
  use: (p) => `Use ${p}`,
  url: 'Address', key: 'API key', model: 'Model',
  getKey: 'Get a key',
  keyNote: 'It stays on this device and is sent only to this service.',
  test: 'Test connection', testing: 'Testing…',
  testOk: (n) => (n === 1 ? 'It works. 1 model available.' : `It works. ${n} models available.`),
  modelMissing: 'The connection works, but the chosen model is not in the list. Pick one below.',
  pickModel: 'Available models',
  ollamaUrlHint: 'Use your computer’s IP, for example http://192.168.1.20:11434, and start Ollama with OLLAMA_HOST=0.0.0.0. From the Android emulator: http://10.0.2.2:11434.',
  openAiUrlHint: 'Any OpenAI-compatible service works.',
};

const es: ExtraStrings = {
  homeTitle: '¿Qué app necesitas?',
  placeholder: 'Descríbela como se la contarías a un amigo: qué hace, qué guarda, qué aspecto tiene.',
  create: 'Crear app',
  ideas: 'Ideas para empezar',
  ideaList: [
    { label: 'Entrenamiento', icon: 'barbell', prompt: 'Un diario de gimnasio: elijo el ejercicio, anoto series, repeticiones y peso, y veo un gráfico de progreso por ejercicio' },
    { label: 'Juego espacial', icon: 'rocket', prompt: 'Un juego espacial: arrastro la nave para esquivar asteroides y disparar a enemigos, con mejoras, niveles y récord' },
    { label: 'Inspección', icon: 'camera', prompt: 'Una app de inspecciones: hago una foto, guardo la posición GPS, añado una nota y lo reviso todo en una lista' },
    { label: 'Quiz capitales', icon: 'school', prompt: 'Un quiz de capitales del mundo con cuatro respuestas, 20 preguntas al azar, puntuación e historial' },
    { label: 'Recetas', icon: 'restaurant', prompt: 'Un recetario personal: ingredientes, pasos, raciones ajustables que recalculan cantidades y búsqueda por nombre' },
    { label: 'Ánimo', icon: 'happy', prompt: 'Un diario de ánimo: cada día elijo cómo estoy y escribo una línea, con un gráfico de las últimas semanas' },
  ],
  ready: 'Listas para usar',
  readyHint: 'Se abren al momento, sin IA. Luego puedes modificarlas.',
  setupTitle: 'Conecta una IA para crear tus apps',
  setupBody: "El propio teléfono, tu ordenador, OpenAI o Claude.",
  setupAction: 'Conectar',
  who: {
    question: "¿Quién crea tus apps?", phone: "Este teléfono", phoneHint: "Gratis y privado. Tras descargar el modelo no hace falta internet.", remote: "Una IA externa", remoteHint: "Tu ordenador, OpenAI o Claude. Necesita conexión.",
    onlyPhone: "Con el teléfono activo, Ollama, OpenAI y Claude están apagados.", pickModel: "Elige el modelo", pickRemote: "Elige cuál usar",
    about: { ollama: "Un modelo en tu ordenador, gratis", openai: "En línea, con tu clave", claude: "En línea, con tu clave" },
    inUse: "En uso", ready: "Configurada", todo: "Sin configurar", notAvailable: "No disponible", homePhone: "El modelo del teléfono no está listo",
    status: {
      ready: (n) => `Todo listo: tus apps las crea ${n}.`, paused: (n) => `${n} está descargado solo en parte: toca «Reanudar».`, choose: (n) => `${n} ya está descargado: toca «Usar».`, other: (n) => `${n} ya está configurada: ábrela en la lista y toca «Usar».`,
      loading: (n, p) => `Descargando ${n}: ${p}%.`,
      unsupported: "Esta versión de la app no puede usar el teléfono: elige una IA externa.", missing: "Falta el modelo: descarga uno.", setup: "Falta un paso: abre una IA de la lista de abajo y configúrala.",
    },
  },
  phone: {
    download: "Descargar", resume: "Reanudar", pause: "Pausar", keepOpen: "Mantén la app abierta. Mejor con Wi-Fi.", remove: "Eliminar", note: "Crear una app en el teléfono puede tardar varios minutos, sobre todo la primera vez. Modelos de Google con licencia Apache 2.0, descargados de Hugging Face.", removeBody: "Libera espacio. Para volver a usarlo habrá que descargarlo de nuevo.",
    about: { e2b: "Más ligero y rápido. Bueno para apps sencillas.", e4b: "Entiende mejor las peticiones, pero es más lento y necesita un teléfono potente." },
    needs: (size, ram) => `Ocupa ${size}; se recomiendan al menos ${ram} GB de memoria (RAM).`,
    removeTitle: (name) => `¿Eliminar ${name}?`,
  },
  proposal: {
    reading: "Leo tu petición…", title: (name) => `Lo haré así: ${name}`, hint: "Toca un punto para quitarlo.", impossible: "Esto no lo puedo hacer", ideas: "¿Quieres también…?", more: "¿Es correcto o quieres cambiar algo?", placeholder: "Por ejemplo: añade una foto, quita el sonido…", update: "Actualizar la propuesta", confirm: "Sí, créala", unmet: "La app está lista, pero revisa",
    limits: { live_internet_data: "necesita datos de internet en tiempo real", controls_other_devices: "una app no puede controlar otros aparatos", reads_other_apps: "no puedo leer otras apps", recognises_photo_content: "no puedo reconocer qué hay en una foto", draws_over_live_camera: "no puedo dibujar sobre la cámara", '3d_graphics': "los gráficos 3D no están disponibles" },
  },
  phases: { thinking: 'Entiendo lo que necesitas', designing: 'Diseño las pantallas', coding: 'Escribo la lógica', testing: 'Pruebo cada botón' },
  repairing: (n) => `Hay un error que corregir: lo intento de nuevo (intento ${n} de 3)`,
  improving: 'La app ya funciona: intento mejorarla.',
  longWait: 'Mantén la app abierta hasta que termine.',
  cancel: 'Cancelar',
  close: 'Cerrar',
  openSettings: 'Abrir ajustes',
  retry: 'Reintentar',
  errors: {
    noKey: 'Falta la clave API. Añádela en los ajustes.',
    phoneDownload: "Descarga interrumpida. Comprueba la conexión e inténtalo de nuevo.",
    phoneEngine: "Esta versión de la app no puede usar modelos en el teléfono: hace falta la app instalada, no Expo Go.", phoneModel: "El modelo no está descargado. Descárgalo desde los ajustes.", phoneMemory: "El teléfono no puede cargar el modelo. Cierra otras apps o prueba el más ligero.", phoneSpace: "No hay suficiente espacio libre en el teléfono.", phoneFile: "El archivo descargado no está completo. Inténtalo de nuevo.",
    noUrl: 'La dirección del servidor no es válida. Debe empezar por http:// o https://.',
    auth: 'La clave API no es válida o no tiene permisos. Revísala en los ajustes.',
    credit: 'Tu cuenta de IA se ha quedado sin crédito. Recárgala en la web del proveedor.',
    rate: 'Demasiadas solicitudes seguidas. Espera un minuto y reinténtalo.',
    model: 'Ese modelo no existe o no está disponible para ti. Elige otro en los ajustes.',
    server: 'El servicio de IA tiene un problema temporal. Reinténtalo en breve.',
    request: 'El servicio de IA no aceptó la solicitud.',
    network: 'No puedo conectar con el servicio de IA. Revisa la conexión y la dirección en los ajustes.',
    timeout: 'El modelo lleva demasiado tiempo sin responder. Reinténtalo o elige uno más rápido.',
    cancelled: 'Creación cancelada.',
    refusal: 'El modelo rechazó esta solicitud. Prueba a describirla de otra forma.',
    truncated: 'La app es demasiado grande para este modelo. Pide una versión más sencilla o usa un modelo más capaz.',
    empty: 'El modelo no respondió nada. Reinténtalo.',
    invalid: 'Tras tres intentos la app seguía sin funcionar, así que no se ha guardado. Simplifica la solicitud o usa un modelo más capaz.',
  },
  emptyBody: 'Crea la primera con una frase o empieza con una ya lista.',
  goCreate: 'Crear una app',
  paste: 'Pegar app',
  pasteEmpty: 'El portapapeles está vacío. Copia antes el código de una app compartida desde AppFromAi.',
  pasteInvalid: 'El texto copiado no es una app válida.',
  open: 'Abrir', rename: 'Renombrar', save: 'Guardar', share: 'Compartir', remove: 'Eliminar',
  edit: 'Modificar',
  editTitle: '¿Qué quieres cambiar?',
  editPlaceholder: 'Ej.: añade un gráfico mensual y un tema claro',
  editIdeas: ['Añadir estadísticas', 'Tema claro', 'Más colorida', 'Simplificarla'],
  apply: 'Aplicar cambio',
  style: 'Colores y textos',
  undo: 'Volver a la versión anterior',
  resetPerms: 'Pedir permisos otra vez',
  more: 'Más opciones',
  problem: 'Algo no ha funcionado',
  needsPerm: (p) => `Hace falta un permiso que no has concedido: ${p}.`,
  repair: 'Reparar con IA',
  repairRequest: (e) => `Durante el uso, la app dio este error: ${e}\nEncuentra la causa y corrígela sin quitar funciones.`,
  permTitle: (a) => `${a} quiere usar`,
  permBody: 'La app solo puede usar lo que permitas aquí.',
  permDenyNote: 'Si lo niegas, la app se abre igualmente, pero algunas funciones no irán. Puedes cambiarlo desde el menú.',
  perms: {
    camera: 'Cámara', audioRecorder: 'Micrófono', qrScanner: 'Cámara para códigos QR', torch: 'Linterna', location: 'Ubicación',
    sensors: 'Sensores de movimiento', linking: 'Abrir enlaces, teléfono, SMS y correo', storage: 'Guardar sus datos', network: 'Internet', notifications: 'Notificaciones',
  },
  active: 'En uso',
  use: (p) => `Usar ${p}`,
  url: 'Dirección', key: 'Clave API', model: 'Modelo',
  getKey: 'Obtener una clave',
  keyNote: 'Se queda en este dispositivo y solo se envía a este servicio.',
  test: 'Probar conexión', testing: 'Probando…',
  testOk: (n) => (n === 1 ? 'Funciona. 1 modelo disponible.' : `Funciona. ${n} modelos disponibles.`),
  modelMissing: 'La conexión funciona, pero el modelo elegido no está en la lista. Elige uno abajo.',
  pickModel: 'Modelos disponibles',
  ollamaUrlHint: 'Usa la IP de tu ordenador, por ejemplo http://192.168.1.20:11434, e inicia Ollama con OLLAMA_HOST=0.0.0.0. Desde el emulador Android: http://10.0.2.2:11434.',
  openAiUrlHint: 'Sirve cualquier servicio compatible con OpenAI.',
};

const fr: ExtraStrings = {
  homeTitle: 'Quelle app te faut-il ?',
  placeholder: 'Décris-la comme à un ami : ce qu’elle fait, ce qu’elle enregistre, son apparence.',
  create: 'Créer l’app',
  ideas: 'Idées pour commencer',
  ideaList: [
    { label: 'Entraînement', icon: 'barbell', prompt: 'Un carnet de musculation : je choisis l’exercice, je note séries, répétitions et poids, et je vois un graphique de progression par exercice' },
    { label: 'Jeu spatial', icon: 'rocket', prompt: 'Un jeu spatial : je fais glisser le vaisseau pour éviter les astéroïdes et tirer sur les ennemis, avec bonus, niveaux et record' },
    { label: 'Visite de site', icon: 'camera', prompt: 'Une app de visite de chantier : je prends une photo, j’enregistre la position GPS, j’ajoute une note et je revois tout dans une liste' },
    { label: 'Quiz capitales', icon: 'school', prompt: 'Un quiz sur les capitales du monde avec quatre réponses, 20 questions aléatoires, score et historique' },
    { label: 'Recettes', icon: 'restaurant', prompt: 'Un carnet de recettes : ingrédients, étapes, portions réglables qui recalculent les quantités et recherche par nom' },
    { label: 'Humeur', icon: 'happy', prompt: 'Un journal d’humeur : chaque jour je choisis mon humeur et j’écris une ligne, avec un graphique des dernières semaines' },
  ],
  ready: 'Prêtes à l’emploi',
  readyHint: 'Elles s’ouvrent tout de suite, sans IA. Tu peux ensuite les modifier.',
  setupTitle: 'Connecte une IA pour créer tes apps',
  setupBody: "Le téléphone lui-même, ton ordinateur, OpenAI ou Claude.",
  setupAction: 'Connecter',
  who: {
    question: "Qui crée tes apps ?", phone: "Ce téléphone", phoneHint: "Gratuit et privé. Une fois le modèle téléchargé, pas besoin d’internet.", remote: "Une IA externe", remoteHint: "Ton ordinateur, OpenAI ou Claude. Connexion nécessaire.",
    onlyPhone: "Quand le téléphone est actif, Ollama, OpenAI et Claude sont désactivés.", pickModel: "Choisis le modèle", pickRemote: "Choisis laquelle utiliser",
    about: { ollama: "Un modèle sur ton ordinateur, gratuit", openai: "En ligne, avec ta clé", claude: "En ligne, avec ta clé" },
    inUse: "Utilisée", ready: "Configurée", todo: "À configurer", notAvailable: "Non disponible", homePhone: "Le modèle du téléphone n’est pas prêt",
    status: {
      ready: (n) => `Tout est prêt : tes apps sont créées par ${n}.`, paused: (n) => `${n} n’est téléchargé qu’en partie : touche « Reprendre ».`, choose: (n) => `${n} est déjà téléchargé : touche « Utiliser ».`, other: (n) => `${n} est déjà configurée : ouvre-la dans la liste et touche « Utiliser ».`,
      loading: (n, p) => `Téléchargement de ${n} : ${p} %.`,
      unsupported: "Cette version de l’app ne peut pas utiliser le téléphone : choisis une IA externe.", missing: "Il manque le modèle : télécharges-en un.", setup: "Encore une étape : ouvre une IA dans la liste ci-dessous et configure-la.",
    },
  },
  phone: {
    download: "Télécharger", resume: "Reprendre", pause: "Pause", keepOpen: "Garde l’app ouverte. Wi-Fi conseillé.", remove: "Supprimer", note: "Créer une app sur le téléphone peut prendre plusieurs minutes, surtout la première fois. Modèles de Google sous licence Apache 2.0, téléchargés depuis Hugging Face.", removeBody: "Cela libère de l’espace. Il faudra le télécharger à nouveau pour l’utiliser.",
    about: { e2b: "Plus léger et rapide. Bien pour des apps simples.", e4b: "Comprend mieux les demandes, mais plus lent ; il faut un téléphone puissant." },
    needs: (size, ram) => `Taille : ${size} ; au moins ${ram} Go de mémoire (RAM) conseillés.`,
    removeTitle: (name) => `Supprimer ${name} ?`,
  },
  proposal: {
    reading: "Je lis ta demande…", title: (name) => `Voici mon idée : ${name}`, hint: "Touche un point pour l’enlever.", impossible: "Je ne peux pas faire cela", ideas: "Veux-tu aussi…", more: "Est-ce correct, ou veux-tu changer quelque chose ?", placeholder: "Par exemple : ajoute une photo, enlève le son…", update: "Mettre à jour", confirm: "Oui, crée-la", unmet: "L’app est prête, mais vérifie",
    limits: { live_internet_data: "il faut des données d’internet en direct", controls_other_devices: "une app ne peut pas commander d’autres appareils", reads_other_apps: "je ne peux pas lire les autres apps", recognises_photo_content: "je ne peux pas reconnaître le contenu d’une photo", draws_over_live_camera: "je ne peux pas dessiner sur la caméra", '3d_graphics': "la 3D n’est pas disponible" },
  },
  phases: { thinking: 'Je cerne ton besoin', designing: 'Je dessine les écrans', coding: 'J’écris la logique', testing: 'J’essaie chaque bouton' },
  repairing: (n) => `Il y a une erreur à corriger : je réessaie (essai ${n} sur 3)`,
  improving: 'L’app fonctionne déjà : j’essaie de l’améliorer.',
  longWait: 'Garde l’app ouverte jusqu’à la fin.',
  cancel: 'Annuler',
  close: 'Fermer',
  openSettings: 'Ouvrir les réglages',
  retry: 'Réessayer',
  errors: {
    noKey: 'La clé API manque. Ajoute-la dans les réglages.',
    phoneDownload: "Téléchargement interrompu. Vérifie la connexion et réessaie.",
    phoneEngine: "Cette version de l’app ne peut pas utiliser de modèle sur le téléphone : il faut l’app installée, pas Expo Go.", phoneModel: "Le modèle n’est pas téléchargé. Télécharge-le depuis les réglages.", phoneMemory: "Le téléphone ne peut pas charger le modèle. Ferme d’autres apps ou essaie le plus léger.", phoneSpace: "Il n’y a pas assez d’espace libre sur le téléphone.", phoneFile: "Le fichier téléchargé n’est pas complet. Réessaie.",
    noUrl: 'L’adresse du serveur n’est pas valide. Elle doit commencer par http:// ou https://.',
    auth: 'La clé API n’est pas valide ou manque de droits. Vérifie-la dans les réglages.',
    credit: 'Ton compte IA n’a plus de crédit. Recharge-le sur le site du fournisseur.',
    rate: 'Trop de demandes rapprochées. Attends une minute et réessaie.',
    model: 'Ce modèle n’existe pas ou ne t’est pas accessible. Choisis-en un autre dans les réglages.',
    server: 'Le service d’IA a un problème temporaire. Réessaie bientôt.',
    request: 'Le service d’IA n’a pas accepté la demande.',
    network: 'Impossible de joindre le service d’IA. Vérifie la connexion et l’adresse dans les réglages.',
    timeout: 'Le modèle ne répond plus depuis trop longtemps. Réessaie ou choisis-en un plus rapide.',
    cancelled: 'Création annulée.',
    refusal: 'Le modèle a refusé cette demande. Essaie de la formuler autrement.',
    truncated: 'L’app est trop grande pour ce modèle. Demande une version plus simple ou utilise un modèle plus puissant.',
    empty: 'Le modèle n’a rien répondu. Réessaie.',
    invalid: 'Après trois essais, l’app ne fonctionnait toujours pas : elle n’a pas été enregistrée. Simplifie la demande ou utilise un modèle plus puissant.',
  },
  emptyBody: 'Crée la première en une phrase, ou pars d’une app déjà prête.',
  goCreate: 'Créer une app',
  paste: 'Coller une app',
  pasteEmpty: 'Le presse-papiers est vide. Copie d’abord le code d’une app partagée depuis AppFromAi.',
  pasteInvalid: 'Le texte copié n’est pas une app valide.',
  open: 'Ouvrir', rename: 'Renommer', save: 'Enregistrer', share: 'Partager', remove: 'Supprimer',
  edit: 'Modifier',
  editTitle: 'Que veux-tu changer ?',
  editPlaceholder: 'Ex. : ajoute un graphique mensuel et un thème clair',
  editIdeas: ['Ajouter des statistiques', 'Thème clair', 'Plus colorée', 'La simplifier'],
  apply: 'Appliquer',
  style: 'Couleurs et textes',
  undo: 'Revenir à la version précédente',
  resetPerms: 'Redemander les autorisations',
  more: 'Plus d’options',
  problem: 'Quelque chose n’a pas marché',
  needsPerm: (p) => `Il manque une autorisation : ${p}.`,
  repair: 'Réparer avec l’IA',
  repairRequest: (e) => `Pendant l’utilisation, l’app a produit cette erreur : ${e}\nTrouve la cause et corrige-la sans retirer de fonctions.`,
  permTitle: (a) => `${a} souhaite utiliser`,
  permBody: 'L’app ne peut utiliser que ce que tu autorises ici.',
  permDenyNote: 'Si tu refuses, l’app s’ouvre quand même, mais certaines fonctions ne marcheront pas. Tu peux changer d’avis dans le menu.',
  perms: {
    camera: 'Appareil photo', audioRecorder: 'Micro', qrScanner: 'Appareil photo pour les QR codes', torch: 'Lampe torche', location: 'Position',
    sensors: 'Capteurs de mouvement', linking: 'Ouvrir liens, téléphone, SMS et e-mail', storage: 'Enregistrer ses données', network: 'Internet', notifications: 'Notifications',
  },
  active: 'Utilisé',
  use: (p) => `Utiliser ${p}`,
  url: 'Adresse', key: 'Clé API', model: 'Modèle',
  getKey: 'Obtenir une clé',
  keyNote: 'Elle reste sur cet appareil et n’est envoyée qu’à ce service.',
  test: 'Tester la connexion', testing: 'Test en cours…',
  testOk: (n) => (n === 1 ? 'Ça marche. 1 modèle disponible.' : `Ça marche. ${n} modèles disponibles.`),
  modelMissing: 'La connexion fonctionne, mais le modèle choisi n’est pas dans la liste. Choisis-en un ci-dessous.',
  pickModel: 'Modèles disponibles',
  ollamaUrlHint: 'Utilise l’IP de ton ordinateur, par exemple http://192.168.1.20:11434, et lance Ollama avec OLLAMA_HOST=0.0.0.0. Depuis l’émulateur Android : http://10.0.2.2:11434.',
  openAiUrlHint: 'Tout service compatible OpenAI convient.',
};

const de: ExtraStrings = {
  homeTitle: 'Welche App brauchst du?',
  placeholder: 'Beschreibe sie wie einem Freund: was sie tut, was sie speichert, wie sie aussieht.',
  create: 'App erstellen',
  ideas: 'Ideen für den Anfang',
  ideaList: [
    { label: 'Training', icon: 'barbell', prompt: 'Ein Trainingstagebuch: Ich wähle eine Übung, notiere Sätze, Wiederholungen und Gewicht und sehe pro Übung ein Fortschrittsdiagramm' },
    { label: 'Weltraumspiel', icon: 'rocket', prompt: 'Ein Weltraumspiel: Ich ziehe das Schiff, weiche Asteroiden aus und schieße auf Gegner, mit Power-ups, Levels und Bestwert' },
    { label: 'Ortstermin', icon: 'camera', prompt: 'Eine App für Ortstermine: Foto aufnehmen, GPS-Position speichern, Notiz hinzufügen und alles in einer Liste ansehen' },
    { label: 'Hauptstadt-Quiz', icon: 'school', prompt: 'Ein Quiz zu den Hauptstädten der Welt mit vier Antworten, 20 zufälligen Fragen, Punktzahl und Verlauf' },
    { label: 'Rezepte', icon: 'restaurant', prompt: 'Ein persönliches Kochbuch: Zutaten, Schritte, anpassbare Portionen mit neu berechneten Mengen und Suche nach Namen' },
    { label: 'Stimmung', icon: 'happy', prompt: 'Ein Stimmungstagebuch: Jeden Tag wähle ich, wie es mir geht, und schreibe eine Zeile, mit Diagramm der letzten Wochen' },
  ],
  ready: 'Sofort nutzbar',
  readyHint: 'Öffnen sich direkt, ganz ohne KI. Später kannst du sie ändern.',
  setupTitle: 'Verbinde eine KI, um eigene Apps zu erstellen',
  setupBody: "Das Handy selbst, dein Computer, OpenAI oder Claude.",
  setupAction: 'Verbinden',
  who: {
    question: "Wer erstellt deine Apps?", phone: "Dieses Handy", phoneHint: "Kostenlos und privat. Nach dem Laden des Modells ist kein Internet nötig.", remote: "Eine externe KI", remoteHint: "Dein Computer, OpenAI oder Claude. Braucht eine Verbindung.",
    onlyPhone: "Solange das Handy aktiv ist, sind Ollama, OpenAI und Claude aus.", pickModel: "Modell wählen", pickRemote: "Wähle, welche du nutzt",
    about: { ollama: "Ein Modell auf deinem Computer, kostenlos", openai: "Online, mit deinem Schlüssel", claude: "Online, mit deinem Schlüssel" },
    inUse: "In Gebrauch", ready: "Eingerichtet", todo: "Nicht eingerichtet", notAvailable: "Nicht verfügbar", homePhone: "Das Modell auf dem Handy ist nicht bereit",
    status: {
      ready: (n) => `Alles bereit: Deine Apps erstellt ${n}.`, paused: (n) => `${n} ist nur teilweise geladen: Tippe auf „Fortsetzen“.`, choose: (n) => `${n} ist schon geladen: Tippe auf „verwenden“.`, other: (n) => `${n} ist schon eingerichtet: Öffne es in der Liste und tippe auf „verwenden“.`,
      loading: (n, p) => `${n} wird geladen: ${p} %.`,
      unsupported: "Diese Version der App kann das Handy nicht nutzen: Wähle eine externe KI.", missing: "Es fehlt ein Modell: Lade eines herunter.", setup: "Ein Schritt fehlt: Öffne unten eine KI aus der Liste und richte sie ein.",
    },
  },
  phone: {
    download: "Herunterladen", resume: "Fortsetzen", pause: "Pause", keepOpen: "Lass die App geöffnet. WLAN empfohlen.", remove: "Löschen", note: "Eine App auf dem Handy zu erstellen kann mehrere Minuten dauern, vor allem beim ersten Mal. Modelle von Google, Lizenz Apache 2.0, geladen von Hugging Face.", removeBody: "Das gibt Speicher frei. Für die weitere Nutzung muss es neu geladen werden.",
    about: { e2b: "Leichter und schneller. Gut für einfache Apps.", e4b: "Versteht Anfragen besser, ist aber langsamer und braucht ein starkes Handy." },
    needs: (size, ram) => `Größe: ${size}; mindestens ${ram} GB Arbeitsspeicher (RAM) empfohlen.`,
    removeTitle: (name) => `${name} löschen?`,
  },
  proposal: {
    reading: "Ich lese deine Anfrage…", title: (name) => `So mache ich es: ${name}`, hint: "Tippe auf einen Punkt, um ihn zu entfernen.", impossible: "Das kann ich nicht", ideas: "Möchtest du auch…", more: "Passt das, oder möchtest du etwas ändern?", placeholder: "Zum Beispiel: ein Foto dazu, den Ton weg…", update: "Vorschlag aktualisieren", confirm: "Ja, erstellen", unmet: "Die App ist fertig, aber prüfe bitte",
    limits: { live_internet_data: "dafür braucht es Live-Daten aus dem Internet", controls_other_devices: "eine App kann keine anderen Geräte steuern", reads_other_apps: "ich kann andere Apps nicht lesen", recognises_photo_content: "ich kann den Inhalt eines Fotos nicht erkennen", draws_over_live_camera: "ich kann nicht über das Kamerabild zeichnen", '3d_graphics': "3D-Grafik ist nicht verfügbar" },
  },
  phases: { thinking: 'Ich verstehe die Aufgabe', designing: 'Ich gestalte die Ansichten', coding: 'Ich schreibe die Logik', testing: 'Ich teste jeden Knopf' },
  repairing: (n) => `Ein Fehler muss behoben werden: neuer Versuch (${n} von 3)`,
  improving: 'Die App funktioniert schon: Ich versuche, sie zu verbessern.',
  longWait: 'Lass die App geöffnet, bis sie fertig ist.',
  cancel: 'Abbrechen',
  close: 'Schließen',
  openSettings: 'Einstellungen öffnen',
  retry: 'Erneut versuchen',
  errors: {
    noKey: 'Der API-Schlüssel fehlt. Füge ihn in den Einstellungen hinzu.',
    phoneDownload: "Download unterbrochen. Prüfe die Verbindung und versuche es erneut.",
    phoneEngine: "Diese Version der App kann keine Modelle auf dem Handy nutzen: Du brauchst die installierte App, nicht Expo Go.", phoneModel: "Das Modell ist nicht geladen. Lade es in den Einstellungen.", phoneMemory: "Das Handy kann das Modell nicht laden. Schließe andere Apps oder nimm das leichtere.", phoneSpace: "Auf dem Handy ist nicht genug Speicher frei.", phoneFile: "Die geladene Datei ist nicht vollständig. Versuche es erneut.",
    noUrl: 'Die Serveradresse ist ungültig. Sie muss mit http:// oder https:// beginnen.',
    auth: 'Der API-Schlüssel ist ungültig oder hat keine Rechte. Prüfe ihn in den Einstellungen.',
    credit: 'Das Guthaben deines KI-Kontos ist aufgebraucht. Lade es beim Anbieter auf.',
    rate: 'Zu viele Anfragen in kurzer Zeit. Warte eine Minute und versuche es erneut.',
    model: 'Dieses Modell gibt es nicht oder es ist für dich nicht verfügbar. Wähle in den Einstellungen ein anderes.',
    server: 'Der KI-Dienst hat ein vorübergehendes Problem. Versuche es gleich noch einmal.',
    request: 'Der KI-Dienst hat die Anfrage nicht angenommen.',
    network: 'Der KI-Dienst ist nicht erreichbar. Prüfe die Verbindung und die Adresse in den Einstellungen.',
    timeout: 'Das Modell antwortet schon zu lange nicht. Versuche es erneut oder wähle ein schnelleres.',
    cancelled: 'Erstellung abgebrochen.',
    refusal: 'Das Modell hat diese Anfrage abgelehnt. Beschreibe sie anders.',
    truncated: 'Die App ist zu groß für dieses Modell. Bitte um eine einfachere Version oder nutze ein stärkeres Modell.',
    empty: 'Das Modell hat nichts geantwortet. Versuche es erneut.',
    invalid: 'Nach drei Versuchen funktionierte die App noch nicht, daher wurde sie nicht gespeichert. Vereinfache die Anfrage oder nutze ein stärkeres Modell.',
  },
  emptyBody: 'Erstelle die erste mit einem Satz oder starte mit einer fertigen App.',
  goCreate: 'App erstellen',
  paste: 'App einfügen',
  pasteEmpty: 'Die Zwischenablage ist leer. Kopiere zuerst den Code einer aus AppFromAi geteilten App.',
  pasteInvalid: 'Der kopierte Text ist keine gültige App.',
  open: 'Öffnen', rename: 'Umbenennen', save: 'Speichern', share: 'Teilen', remove: 'Löschen',
  edit: 'Ändern',
  editTitle: 'Was möchtest du ändern?',
  editPlaceholder: 'Z. B.: Monatsdiagramm und helles Design hinzufügen',
  editIdeas: ['Statistiken hinzufügen', 'Helles Design', 'Bunter', 'Vereinfachen'],
  apply: 'Änderung anwenden',
  style: 'Farben und Texte',
  undo: 'Zur vorherigen Version zurück',
  resetPerms: 'Berechtigungen neu abfragen',
  more: 'Weitere Optionen',
  problem: 'Etwas hat nicht funktioniert',
  needsPerm: (p) => `Dafür fehlt eine Berechtigung: ${p}.`,
  repair: 'Mit KI reparieren',
  repairRequest: (e) => `Bei der Nutzung meldete die App diesen Fehler: ${e}\nFinde die Ursache und behebe sie, ohne Funktionen zu entfernen.`,
  permTitle: (a) => `${a} möchte Folgendes nutzen`,
  permBody: 'Die App kann nur nutzen, was du hier erlaubst.',
  permDenyNote: 'Wenn du ablehnst, öffnet sich die App trotzdem, aber einige Funktionen gehen nicht. Im Menü kannst du das ändern.',
  perms: {
    camera: 'Kamera', audioRecorder: 'Mikrofon', qrScanner: 'Kamera für QR-Codes', torch: 'Taschenlampe', location: 'Standort',
    sensors: 'Bewegungssensoren', linking: 'Links, Telefon, SMS und E-Mail öffnen', storage: 'Eigene Daten speichern', network: 'Internet', notifications: 'Mitteilungen',
  },
  active: 'Aktiv',
  use: (p) => `${p} verwenden`,
  url: 'Adresse', key: 'API-Schlüssel', model: 'Modell',
  getKey: 'Schlüssel holen',
  keyNote: 'Er bleibt auf diesem Gerät und wird nur an diesen Dienst gesendet.',
  test: 'Verbindung testen', testing: 'Teste…',
  testOk: (n) => (n === 1 ? 'Funktioniert. 1 Modell verfügbar.' : `Funktioniert. ${n} Modelle verfügbar.`),
  modelMissing: 'Die Verbindung klappt, aber das gewählte Modell ist nicht in der Liste. Wähle unten eines aus.',
  pickModel: 'Verfügbare Modelle',
  ollamaUrlHint: 'Nutze die IP deines Computers, z. B. http://192.168.1.20:11434, und starte Ollama mit OLLAMA_HOST=0.0.0.0. Im Android-Emulator: http://10.0.2.2:11434.',
  openAiUrlHint: 'Jeder OpenAI-kompatible Dienst funktioniert.',
};

export const extraStrings: Record<Language, ExtraStrings> = { it, en, es, fr, de };
