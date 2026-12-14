/* StudySpace demo data (sample rooms, icons, illustration). Business rules come from the ТЗ: FR-01..FR-18. */
window.SS = {
  RULES: { slotMin: 30, openFrom: 8 * 60, openTo: 21 * 60, maxSlots: 6, maxActive: 2, checkInMin: 15, noShowBlock: 3, daysAhead: 7, domain: '@university.kz' },

  TYPES: { meeting: 'Переговорная', team: 'Командная работа', present: 'Презентации', quiet: 'Тихая зона', cowork: 'Открытое пространство' },

  EQ: { screen: ['monitor', 'Экран с HDMI'], board: ['board', 'Маркерная доска'], power: ['zap', 'Розетки'], wifi: ['wifi', 'Wi-Fi 5 ГГц'] },

  ROOMS: [
    { id: 'r305', name: 'Аудитория 305', type: 'meeting', place: 'корпус А', floor: 3, cap: 6, eq: ['screen', 'board', 'power', 'wifi'], desc: 'Небольшая переговорная для командной работы и подготовки презентаций. Экран с HDMI, маркерная доска и розетки у каждого места.' },
    { id: 'r310', name: 'Переговорная 310', type: 'meeting', place: 'корпус А', floor: 3, cap: 8, eq: ['screen', 'power', 'wifi'], desc: 'Светлая переговорная у окна, подходит для созвонов и защиты проектов.' },
    { id: 'r312', name: 'Аудитория 312', type: 'meeting', place: 'корпус А', floor: 3, cap: 4, eq: ['board', 'power'], desc: 'Компактная комната на четверых с маркерной доской во всю стену.' },
    { id: 'p301', name: 'Проектная 301', type: 'team', place: 'корпус А', floor: 3, cap: 12, eq: ['screen', 'board', 'power', 'wifi'], desc: 'Большой стол и два экрана — для командных проектов и хакатонов.' },
    { id: 'm31', name: 'Медиа-зал 3.1', type: 'present', place: 'корпус А', floor: 3, cap: 40, eq: ['screen', 'power', 'wifi'], desc: 'Зал с проектором и звуком для репетиций выступлений.', closed: true },
    { id: 'r214', name: 'Переговорная 214', type: 'team', place: 'корпус Б', floor: 2, cap: 8, eq: ['screen', 'board', 'wifi'], desc: 'Переговорная для работы в группе, рядом кофе-поинт.' },
    { id: 'r118', name: 'Аудитория 118', type: 'meeting', place: 'корпус Б', floor: 1, cap: 6, eq: ['board', 'power', 'wifi'], desc: 'Тихая аудитория на первом этаже, удобно между парами.' },
    { id: 'q12', name: 'Тихая зона, место 12', type: 'quiet', place: 'Библиотека', floor: 2, cap: 1, eq: ['power', 'wifi'], desc: 'Индивидуальное место в читальном зале. Разговаривать нельзя, ноутбук можно.' },
    { id: 'q07', name: 'Тихая зона, место 7', type: 'quiet', place: 'Библиотека', floor: 2, cap: 1, eq: ['power'], desc: 'Место у окна в читальном зале библиотеки.' },
    { id: 'lab', name: 'Коворкинг Lab', type: 'cowork', place: 'корпус В', floor: 1, cap: 24, eq: ['screen', 'power', 'wifi'], desc: 'Открытое пространство с диванами и общими столами.' }
  ],

  /* Hourly occupancy for the admin chart, % (sample) */
  LOAD: [[8, 18], [9, 42], [10, 66], [11, 81], [12, 94], [13, 92], [14, 77], [15, 64], [16, 58], [17, 49], [18, 35], [19, 22], [20, 10]],

  /* Lucide-style 24px stroke icons, same set as the Figma UI kit */
  ICONS: {
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    chevDown: '<path d="m6 9 6 6 6-6"/>',
    chevRight: '<path d="m9 18 6-6-6-6"/>',
    chevLeft: '<path d="m15 18-6-6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    board: '<rect x="3" y="3" width="18" height="13" rx="1"/><path d="M7 21l3-5M17 21l-3-5M7 8h6M7 11h9"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0"/><path d="M12 20h.01"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    xCircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
    chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'
  },

  /* Room illustration: desk, screen, chair and lamp — repeated on cards and the room photo */
  ART: '<svg class="art" viewBox="0 0 160 110" aria-hidden="true">' +
    '<ellipse cx="80" cy="106" rx="72" ry="4" fill="var(--color-primary-default)" opacity=".12"/>' +
    '<rect x="44" y="18" width="58" height="36" rx="4" fill="var(--color-bg-surface)" stroke="var(--color-primary-default)" stroke-width="3"/>' +
    '<path d="M52 30h28M52 38h38M52 46h20" stroke="var(--color-primary-default)" stroke-width="3" stroke-linecap="round" opacity=".35"/>' +
    '<rect x="69" y="54" width="8" height="8" fill="var(--color-primary-default)" opacity=".5"/>' +
    '<rect x="14" y="62" width="122" height="8" rx="3" fill="var(--color-primary-default)"/>' +
    '<rect x="24" y="70" width="6" height="34" rx="2" fill="var(--color-primary-default)" opacity=".55"/>' +
    '<rect x="120" y="70" width="6" height="34" rx="2" fill="var(--color-primary-default)" opacity=".55"/>' +
    '<path d="M118 46h24a4 4 0 0 1 4 4v24h-28z" fill="var(--color-secondary-default)" opacity=".85"/>' +
    '<rect x="118" y="74" width="28" height="7" rx="3" fill="var(--color-secondary-default)"/>' +
    '<path d="M124 81v23M140 81v23" stroke="var(--color-secondary-default)" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M22 62V34l10-8" stroke="var(--color-text-tertiary)" stroke-width="3" stroke-linecap="round" fill="none"/>' +
    '<path d="M26 22l14-4 3 10-14 4z" fill="var(--color-warning-default)"/>' +
    '</svg>'
};
