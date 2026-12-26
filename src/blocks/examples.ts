/**
 * Schede di riferimento: una per ogni schema ricorrente (stato che cambia da solo, diario per giorni,
 * segreto da indovinare, posizione, codici…). Il modello le combina per inventare app diverse.
 */
const text = (t: string, size?: string, when?: string) => ({ type: 'text', text: t, ...(size ? { size } : {}), ...(when ? { when } : {}) });
const set = (key: string, to: string, when?: string) => ({ act: 'set', key, to, ...(when ? { when } : {}) });
const button = (label: string, effects: unknown[], extra: object = {}) => ({ type: 'button', text: label, do: effects, ...extra });
const spec = (plan: string, name: string, icon: string, color: string, data: Record<string, string>, sections: [string, unknown[]][]) => ({
  plan, possible: true, name, icon, color, data: Object.entries(data).map(([key, value]) => ({ key, value })), sections: sections.map(([title, items]) => ({ title, items })),
});

export const SPEC_EXAMPLES: [string, ReturnType<typeof spec>][] = [
  ['An app that plays relaxing sounds and a bell when I tap', spec(
    'Buttons start looping sounds, one rings a bell. "playing" remembers what is on, to show it.', 'Relax', 'musical-notes', '#38bdf8', { playing: '' }, [['Sounds', [
      text("{if(playing == '', 'Choose a sound', 'Playing: ' + playing)}", 'big'),
      button('🌧️ Rain', [{ act: 'stop_sound' }, { act: 'sound', sound: 'rain', loop: true }, set('playing', "'rain'")]),
      button('🌊 Sea', [{ act: 'stop_sound' }, { act: 'sound', sound: 'ocean', loop: true }, set('playing', "'sea'")]),
      button('🔔 Bell', [{ act: 'sound', sound: 'bell' }]),
      button('Stop', [{ act: 'stop_sound' }, set('playing', "''")], { style: 'danger', when: "playing != ''" }),
    ]]])],
  ['Track what my car costs', spec(
    'A collection of expenses with date, type, amount, litres and the price per litre as a formula. A second section with totals and a chart.', 'Car costs', 'car', '#f97316', {}, [
      ['Expenses', [{ type: 'collection', key: 'costs', title: 'Expenses', add_text: 'Add expense', checkable: false, sort_by: 'day', descending: true, fields: [
        { key: 'what', label: 'Description', kind: 'text' }, { key: 'type', label: 'Type', kind: 'choice', options: ['Fuel', 'Repairs', 'Insurance'] }, { key: 'amount', label: 'Amount', kind: 'number', unit: '€' },
        { key: 'litres', label: 'Litres', kind: 'number' }, { key: 'perLitre', label: 'Price per litre', kind: 'formula', formula: "if(litres > 0, amount / litres, '')", unit: '€' }, { key: 'day', label: 'Date', kind: 'date' }] }]],
      ['Summary', [
        { type: 'input', key: 'budget', label: 'Monthly budget', kind: 'number', value: '200', unit: '€' },
        { type: 'stat', label: 'Last 30 days', value: 'sum(costs.amount, days(day) > -30)', unit: '€' }, { type: 'stat', label: 'Fuel in total', value: "sum(costs.amount, type == 'Fuel')", unit: '€' },
        text("{if(sum(costs.amount, days(day) > -30) > budget, '⚠️ Over budget', '✅ Within budget')}"),
        { type: 'chart', label: 'By type', of: 'costs', kind: 'donut', by: 'type', value: 'amount', how: 'sum' }]]])],
  ['How many coffees I drink a day, with a limit', spec(
    'Each tap adds a row with today as date, so days stay separate. Today is the sum of rows of today. A bar compares it with the limit, a chart shows the days.', 'Coffee', 'cafe', '#b45309', {}, [['Today', [
      { type: 'progress', label: '{sum(coffees.cups, days(day) == 0)} of {limit} coffees', value: 'sum(coffees.cups, days(day) == 0)', max: 'limit', ring: true },
      text("{if(sum(coffees.cups, days(day) == 0) > limit, '⚠️ Too many today', 'Still within the limit 👍')}"),
      button('☕ +1', [{ act: 'add', list: 'coffees', values: { day: 'today()', cups: '1' } }, { act: 'sound', sound: 'click' }]),
      button('☕☕ +2', [{ act: 'add', list: 'coffees', values: { day: 'today()', cups: '2' } }, { act: 'sound', sound: 'click' }]),
      { type: 'input', key: 'limit', label: 'Daily limit', kind: 'slider', min: 1, max: 10, step: 1, value: '3' }]],
      ['History', [{ type: 'chart', label: 'Coffees per day', of: 'coffees', kind: 'bar', by: 'day', value: 'cups', how: 'sum' },
        { type: 'collection', key: 'coffees', title: 'All', add_text: 'Add by hand', checkable: false, sort_by: 'day', descending: true, fields: [{ key: 'day', label: 'Day', kind: 'date' }, { key: 'cups', label: 'Cups', kind: 'number' }] }]]])],
  ['Party lights that change by themselves', spec(
    '"step" goes 0, 1, 2 and again 0. "left" counts the seconds down: every second it drops by one, and when it reaches 0 the step moves on and left starts again. Order of effects matters.', 'Party lights', 'bulb', '#d946ef', { step: '0', left: '3', on: 'true' }, [['Lights', [
      text("{if(step == 0, '🔴', if(step == 1, '🟢', '🔵'))}", 'huge'), text('Next colour in {left} s'),
      { type: 'every', seconds: 1, while: 'on', do: [set('left', 'left - 1'), set('step', '(step + 1) % 3', 'left <= 0'), set('left', '3', 'left <= 0')] },
      button("{if(on, 'Stop', 'Start')}", [set('on', 'not on')])]]])],
  ['Blinking torch to be seen in the dark', spec(
    'While "on" is true, every half second "lit" flips and the torch follows it. Stopping also turns the torch off.', 'Blinker', 'flashlight', '#facc15', { on: 'false', lit: 'false' }, [['Torch', [
      text("{if(on, if(lit, '💡', '⚫'), '🔦')}", 'huge'),
      { type: 'every', seconds: 0.5, while: 'on', do: [set('lit', 'not lit'), { act: 'torch', on: 'lit' }] },
      button("{if(on, 'Stop', 'Start')}", [set('on', 'not on'), set('lit', 'false'), { act: 'torch', on: 'false' }])]]])],
  ['Score and turns for a dice game with friends', spec(
    'Two scores and whose turn it is, in data. "Roll" changes the die and adds it to the player whose turn it is, then the turn passes. First to 50 wins, and then Roll disappears.', 'Dice race', 'dice', '#22c55e', { die: '0', a: '0', b: '0', turn: '1' }, [['Game', [
      text("{if(a >= 50, 'Player 1 wins! 🏆', if(b >= 50, 'Player 2 wins! 🏆', 'Turn of player ' + turn))}", 'big'), text('🎲 {die}', 'huge'),
      { type: 'stat', label: 'Player 1', value: 'a' }, { type: 'stat', label: 'Player 2', value: 'b' },
      button('Roll', [set('die', 'random(1, 6)'), set('a', 'a + die', 'turn == 1'), set('b', 'b + die', 'turn == 2'), set('turn', '3 - turn'), { act: 'sound', sound: 'click' }], { when: 'a < 50 and b < 50' }),
      button('New game', [set('a', '0'), set('b', '0'), set('die', '0'), set('turn', '1')], { style: 'secondary' })]]])],
  ['Mental arithmetic: guess the result of a sum', spec(
    'The numbers x and y are drawn when the app opens and after each right answer. "Check" compares the answer with x + y, writes a message and counts. The field is emptied after each check.', 'Quick sums', 'calculator', '#6366f1', { x: 'random(1, 50)', y: 'random(1, 50)', points: '0', message: '' }, [['Play', [
      text('{x} + {y} = ?', 'huge'), { type: 'input', key: 'answer', label: 'Your answer', kind: 'number' },
      button('Check', [
        set('message', "if(answer == x + y, '🎉 Right!', if(answer < x + y, 'Too low, try again', 'Too high, try again'))"), set('points', 'points + 1', 'answer == x + y'), { act: 'sound', sound: 'success', when: 'answer == x + y' },
        set('x', 'random(1, 50)', "contains(message, 'Right')"), set('y', 'random(1, 50)', "contains(message, 'Right')"), set('answer', "''")], { when: "answer != ''" }),
      text('{message}', 'big'), { type: 'stat', label: 'Points', value: 'points' }]]])],
  ['Which film shall we watch tonight?', spec(
    'The user keeps a list of films. A button draws one that is not seen yet and stores it in "chosen", which is shown.', 'Film night', 'dice', '#e11d48', { chosen: '' }, [['Tonight', [
      text("{if(chosen == '', 'Tap the button 🎬', '🍿 ' + chosen)}", 'big'),
      button('Choose for me', [set('chosen', 'pick(films.title, not done)'), { act: 'sound', sound: 'coin' }], { when: 'count(films, not done) > 0' }), text('Add some films first', 'small', 'count(films, not done) == 0'),
      { type: 'collection', key: 'films', title: 'Films to see', add_text: 'Add film', checkable: true, fields: [{ key: 'title', label: 'Title', kind: 'text' }] }]]])],
  ['Save the places where I find mushrooms', spec(
    'A collection does everything: photo and location are fields, and each saved place already has a button that opens the map.', 'Mushrooms', 'location', '#65a30d', {}, [['Places', [
      { type: 'collection', key: 'places', title: 'Places', add_text: 'Save this place', checkable: false, sort_by: 'day', descending: true, fields: [{ key: 'name', label: 'Name', kind: 'text' }, { key: 'position', label: 'Position', kind: 'location' }, { key: 'photo', label: 'Photo', kind: 'photo' }, { key: 'day', label: 'Date', kind: 'date' }, { key: 'notes', label: 'Notes', kind: 'longtext' }] },
      { type: 'stat', label: 'Saved places', value: 'count(places)' }]]])],
  ['Inventory of my cellar with barcodes', spec(
    'Scan stores the code in data. If a bottle with that code exists its name is shown, otherwise a field for the name appears. "Save" adds it to the collection and empties the fields.', 'Cellar', 'barcode', '#9f1239', { code: '' }, [['Scan', [
      button('Scan a bottle', [{ act: 'scan', key: 'code' }], { icon: 'barcode' }), text('Code {code}', 'normal', "code != ''"),
      text('Already here: {list(bottles.name, number == code)}', 'big', "code != '' and count(bottles, number == code) > 0"),
      { type: 'input', key: 'newName', label: 'Name of the wine', kind: 'text', when: "code != ''" },
      button('Save', [{ act: 'add', list: 'bottles', values: { name: 'newName', number: 'code' } }, set('code', "''"), set('newName', "''"), { act: 'sound', sound: 'success' }], { when: "code != '' and newName != ''" }),
      { type: 'collection', key: 'bottles', title: 'Bottles', add_text: 'Add by hand', checkable: false, sort_by: 'name', fields: [{ key: 'name', label: 'Name', kind: 'text' }, { key: 'number', label: 'Barcode', kind: 'text' }] }]]])],
  ['Interval training', spec(
    'Work and rest are phases of a timer repeated for the rounds the user chooses. The timer has its own buttons and sounds.', 'Intervals', 'barbell', '#ef4444', {}, [['Training', [
      { type: 'timer', title: 'Go!', phases: [{ name: '💪 Work', seconds: 'work' }, { name: '😮‍💨 Rest', seconds: 'rest' }], rounds: 'rounds', do: [{ act: 'say', text: 'Well done, finished' }] },
      { type: 'input', key: 'work', label: 'Work', kind: 'slider', min: 10, max: 120, step: 5, value: '40', unit: 's' }, { type: 'input', key: 'rest', label: 'Rest', kind: 'slider', min: 5, max: 60, step: 5, value: '20', unit: 's' },
      { type: 'input', key: 'rounds', label: 'Rounds', kind: 'slider', min: 1, max: 20, step: 1, value: '8' }]]])],
  ['What a trip costs for each person', spec(
    'Inputs first, results right below in the same section. Everything updates by itself, so no button is needed.', 'Trip cost', 'speedometer', '#0ea5e9', {}, [['Trip', [
      { type: 'input', key: 'km', label: 'Distance', kind: 'number', value: '300', unit: 'km' }, { type: 'input', key: 'per100', label: 'Consumption per 100 km', kind: 'number', value: '6', unit: 'l' },
      { type: 'input', key: 'price', label: 'Fuel price', kind: 'number', value: '1.80', unit: '€/l' }, { type: 'input', key: 'people', label: 'People', kind: 'slider', min: 1, max: 9, step: 1, value: '2' },
      { type: 'stat', label: 'Each person pays', value: 'round(km * per100 / 100 * price / people, 2)', unit: '€' }, { type: 'stat', label: 'Total', value: 'round(km * per100 / 100 * price, 2)', unit: '€' }]]])],
  ['Reminders to change the filters at home', spec(
    'Each filter has the date of the last change and how many days it lasts. Formulas on the row give the days left. A row button sets the last change to today. Those overdue are listed on top.', 'Filters', 'water', '#14b8a6', {}, [['Filters', [
      text("{if(count(filters, left <= 0) > 0, '⚠️ To change: ' + list(filters.name, left <= 0), '✅ Nothing to change')}", 'big'),
      { type: 'collection', key: 'filters', title: 'Filters', add_text: 'Add filter', checkable: false, sort_by: 'left', fields: [{ key: 'name', label: 'Name', kind: 'text' }, { key: 'last', label: 'Last change', kind: 'date' }, { key: 'every', label: 'Lasts', kind: 'number', unit: 'days' }, { key: 'left', label: 'Days left', kind: 'formula', formula: 'days(last) + every' }],
        buttons: [{ text: 'Changed today', icon: 'checkmark', do: [set('last', 'today()')] }, { text: 'Remind me', icon: 'notifications', do: [{ act: 'notify', title: 'Filter', text: 'Change {name}', after: 'max(left, 1) * 86400' }] }] }]]])],
  ['A turtle that has to avoid the rubbish in the sea', spec('An action game: arcade "dodge" does everything.', 'Clean sea', 'game-controller', '#0891b2', {}, [['Game', [{ type: 'arcade', kind: 'dodge', hero: '🐢', good: '🐟🦐', bad: '🛢️🥤🛍️', speed: 'normal' }]]])],
];
