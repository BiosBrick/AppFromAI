/** Testi fissi delle app a blocchi: il modello scrive solo quelli propri dell'app. */
const it = {
  yes: 'Sì', no: 'No', comma: ',', voice: 'it-IT', missing: 'Compila: ', badNumber: 'Numero non valido: ', badDate: 'Data non valida (GG/MM/AAAA): ',
  sure: 'Tocca ancora per eliminare', copied: 'Copiato', add: 'Aggiungi', save: 'Salva', cancel: 'Annulla', back: 'Indietro', edit: 'Modifica', remove: 'Elimina',
  empty: 'Ancora niente qui. Aggiungi il primo elemento.', search: 'Cerca…', all: 'Tutti', takePhoto: 'Scatta foto', here: 'Usa la mia posizione', map: 'Apri mappa', date: 'GG/MM/AAAA',
  start: 'Avvia', pause: 'Pausa', resume: 'Riprendi', reset: 'Azzera', lap: 'Giro', round: 'Giro', next: 'Poi:', finished: 'Finito!', noTime: 'Imposta una durata',
  score: 'Punti', best: 'Record', right: 'Giusto!', wrong: 'No, era:', addFirst: 'Aggiungi prima qualche elemento', nextQuestion: 'Avanti', again: 'Gioca ancora', result: 'Risultato', question: 'Domanda',
  won: 'Hai vinto! 🎉', lost: 'Hai perso. Era', turn: 'Tocca a', wins: 'Vince', draw: 'Pareggio', you: 'Tu', phone: 'Telefono', moves: 'Mosse', badMath: 'Operazione impossibile', noData: 'I dati compariranno qui', newGame: 'Nuova partita', done: 'Fatto',
  level: 'Livello', over: 'Fine partita',
  howTilt: 'Inclina il telefono per muoverti',
  how: { dodge: 'Trascina per schivare', catch: 'Trascina per prendere tutto al volo', shoot: 'Trascina per mirare: il fuoco è automatico', flappy: 'Tocca per volare', runner: 'Tocca per saltare', breakout: 'Tocca per lanciare, trascina per muoverti', snake: 'Scorri il dito per girare', tap: 'Tocca i bersagli prima che spariscano', maze: 'Scorri il dito per muoverti fino al traguardo', draw: 'Disegna con il dito' },
};
export type Texts = typeof it;
const en: Texts = {
  yes: 'Yes', no: 'No', comma: '.', voice: 'en-US', missing: 'Fill in: ', badNumber: 'Not a number: ', badDate: 'Not a date (DD/MM/YYYY): ',
  sure: 'Tap again to delete', copied: 'Copied', add: 'Add', save: 'Save', cancel: 'Cancel', back: 'Back', edit: 'Edit', remove: 'Delete',
  empty: 'Nothing here yet. Add the first one.', search: 'Search…', all: 'All', takePhoto: 'Take photo', here: 'Use my location', map: 'Open map', date: 'DD/MM/YYYY',
  start: 'Start', pause: 'Pause', resume: 'Resume', reset: 'Reset', lap: 'Lap', round: 'Round', next: 'Next:', finished: 'Done!', noTime: 'Set a duration',
  score: 'Score', best: 'Best', right: 'Correct!', wrong: 'No, it was:', addFirst: 'Add a few items first', nextQuestion: 'Next', again: 'Play again', result: 'Result', question: 'Question',
  won: 'You won! 🎉', lost: 'You lost. It was', turn: 'Turn:', wins: 'Winner:', draw: 'Draw', you: 'You', phone: 'Phone', moves: 'Moves', badMath: 'Not possible', noData: 'Your data will show up here', newGame: 'New game', done: 'Done',
  level: 'Level', over: 'Game over',
  howTilt: 'Tilt the phone to move',
  how: { dodge: 'Drag to dodge', catch: 'Drag to catch everything', shoot: 'Drag to aim: firing is automatic', flappy: 'Tap to fly', runner: 'Tap to jump', breakout: 'Tap to launch, drag to move', snake: 'Swipe to turn', tap: 'Tap the targets before they vanish', maze: 'Swipe to reach the goal', draw: 'Draw with your finger' },
};
const es: Texts = {
  yes: 'Sí', no: 'No', comma: ',', voice: 'es-ES', missing: 'Completa: ', badNumber: 'Número no válido: ', badDate: 'Fecha no válida (DD/MM/AAAA): ',
  sure: 'Toca otra vez para eliminar', copied: 'Copiado', add: 'Añadir', save: 'Guardar', cancel: 'Cancelar', back: 'Atrás', edit: 'Editar', remove: 'Eliminar',
  empty: 'Aún no hay nada. Añade el primero.', search: 'Buscar…', all: 'Todos', takePhoto: 'Hacer foto', here: 'Usar mi ubicación', map: 'Abrir mapa', date: 'DD/MM/AAAA',
  start: 'Iniciar', pause: 'Pausa', resume: 'Seguir', reset: 'Reiniciar', lap: 'Vuelta', round: 'Ronda', next: 'Luego:', finished: '¡Listo!', noTime: 'Indica una duración',
  score: 'Puntos', best: 'Récord', right: '¡Correcto!', wrong: 'No, era:', addFirst: 'Añade antes algunos elementos', nextQuestion: 'Siguiente', again: 'Jugar otra vez', result: 'Resultado', question: 'Pregunta',
  won: '¡Has ganado! 🎉', lost: 'Has perdido. Era', turn: 'Turno de', wins: 'Gana', draw: 'Empate', you: 'Tú', phone: 'Teléfono', moves: 'Movimientos', badMath: 'Operación imposible', noData: 'Tus datos aparecerán aquí', newGame: 'Nueva partida', done: 'Hecho',
  level: 'Nivel', over: 'Fin de la partida',
  howTilt: 'Inclina el teléfono para moverte',
  how: { dodge: 'Arrastra para esquivar', catch: 'Arrastra para atraparlo todo', shoot: 'Arrastra para apuntar: dispara solo', flappy: 'Toca para volar', runner: 'Toca para saltar', breakout: 'Toca para lanzar, arrastra para moverte', snake: 'Desliza para girar', tap: 'Toca los blancos antes de que desaparezcan', maze: 'Desliza hasta la meta', draw: 'Dibuja con el dedo' },
};
const fr: Texts = {
  yes: 'Oui', no: 'Non', comma: ',', voice: 'fr-FR', missing: 'À remplir : ', badNumber: 'Nombre invalide : ', badDate: 'Date invalide (JJ/MM/AAAA) : ',
  sure: 'Touchez encore pour supprimer', copied: 'Copié', add: 'Ajouter', save: 'Enregistrer', cancel: 'Annuler', back: 'Retour', edit: 'Modifier', remove: 'Supprimer',
  empty: 'Rien pour le moment. Ajoutez le premier élément.', search: 'Rechercher…', all: 'Tous', takePhoto: 'Prendre une photo', here: 'Utiliser ma position', map: 'Ouvrir la carte', date: 'JJ/MM/AAAA',
  start: 'Démarrer', pause: 'Pause', resume: 'Reprendre', reset: 'Réinitialiser', lap: 'Tour', round: 'Tour', next: 'Ensuite :', finished: 'Terminé !', noTime: 'Choisissez une durée',
  score: 'Score', best: 'Record', right: 'Bravo !', wrong: 'Non, c’était :', addFirst: 'Ajoutez d’abord quelques éléments', nextQuestion: 'Suivant', again: 'Rejouer', result: 'Résultat', question: 'Question',
  won: 'Gagné ! 🎉', lost: 'Perdu. C’était', turn: 'Au tour de', wins: 'Gagnant :', draw: 'Égalité', you: 'Vous', phone: 'Téléphone', moves: 'Coups', badMath: 'Opération impossible', noData: 'Vos données apparaîtront ici', newGame: 'Nouvelle partie', done: 'Fait',
  level: 'Niveau', over: 'Partie terminée',
  howTilt: 'Inclinez le téléphone pour bouger',
  how: { dodge: 'Glissez pour esquiver', catch: 'Glissez pour tout attraper', shoot: 'Glissez pour viser : le tir est automatique', flappy: 'Touchez pour voler', runner: 'Touchez pour sauter', breakout: 'Touchez pour lancer, glissez pour bouger', snake: 'Balayez pour tourner', tap: 'Touchez les cibles avant qu’elles disparaissent', maze: 'Balayez jusqu’à l’arrivée', draw: 'Dessinez avec le doigt' },
};
const de: Texts = {
  yes: 'Ja', no: 'Nein', comma: ',', voice: 'de-DE', missing: 'Bitte ausfüllen: ', badNumber: 'Ungültige Zahl: ', badDate: 'Ungültiges Datum (TT/MM/JJJJ): ',
  sure: 'Zum Löschen erneut tippen', copied: 'Kopiert', add: 'Hinzufügen', save: 'Speichern', cancel: 'Abbrechen', back: 'Zurück', edit: 'Bearbeiten', remove: 'Löschen',
  empty: 'Noch nichts da. Füge das Erste hinzu.', search: 'Suchen…', all: 'Alle', takePhoto: 'Foto machen', here: 'Mein Standort', map: 'Karte öffnen', date: 'TT/MM/JJJJ',
  start: 'Start', pause: 'Pause', resume: 'Weiter', reset: 'Zurücksetzen', lap: 'Runde', round: 'Runde', next: 'Danach:', finished: 'Fertig!', noTime: 'Dauer einstellen',
  score: 'Punkte', best: 'Rekord', right: 'Richtig!', wrong: 'Nein, richtig war:', addFirst: 'Füge zuerst ein paar Einträge hinzu', nextQuestion: 'Weiter', again: 'Nochmal spielen', result: 'Ergebnis', question: 'Frage',
  won: 'Gewonnen! 🎉', lost: 'Verloren. Es war', turn: 'Am Zug:', wins: 'Gewinner:', draw: 'Unentschieden', you: 'Du', phone: 'Handy', moves: 'Züge', badMath: 'Nicht möglich', noData: 'Deine Daten erscheinen hier', newGame: 'Neues Spiel', done: 'Erledigt',
  level: 'Level', over: 'Spiel vorbei',
  howTilt: 'Neige das Handy zum Bewegen',
  how: { dodge: 'Ziehen zum Ausweichen', catch: 'Ziehen, um alles zu fangen', shoot: 'Ziehen zum Zielen: Es feuert von allein', flappy: 'Tippen zum Fliegen', runner: 'Tippen zum Springen', breakout: 'Tippen zum Starten, ziehen zum Bewegen', snake: 'Wischen zum Abbiegen', tap: 'Triff die Ziele, bevor sie verschwinden', maze: 'Wische bis zum Ziel', draw: 'Zeichne mit dem Finger' },
};
const ALL: Record<string, Texts> = { it, en, es, fr, de };
export const textsFor = (language?: string): Texts => ALL[language ?? ''] ?? en;
