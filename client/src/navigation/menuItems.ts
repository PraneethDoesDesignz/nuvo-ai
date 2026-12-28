/** The sidebar and the phone menu. Icons are the paths of a 24px Lucide icon. */
export const MENU_GROUPS = [
  {
    name: '',
    items: [
      {
        label: 'Home',
        link: '/',
        icon: [
          'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8',
          'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
        ],
      },
      {
        label: 'Today',
        link: '/today',
        icon: [
          'M8 2v4',
          'M16 2v4',
          'M3 10h18',
          'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
        ],
      },
    ],
  },
  {
    name: 'Jobs',
    items: [
      {
        label: 'Inbox',
        link: '/inbox',
        icon: [
          'M22 12h-6l-2 3h-4l-2-3H2',
          'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
        ],
      },
      { label: 'Pipeline', link: '/pipeline', icon: ['M6 5v11', 'M12 5v6', 'M18 5v14'] },
      {
        label: 'Find Jobs',
        link: '/find-jobs',
        icon: [
          'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z',
        ],
      },
    ],
  },
  {
    name: 'Prepare',
    items: [
      {
        label: 'Resume',
        link: '/resume',
        icon: [
          'M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z',
          'M14 2v5a1 1 0 0 0 1 1h5',
          'M10 9H8',
          'M16 13H8',
          'M16 17H8',
        ],
      },
      {
        label: 'Prep',
        link: '/prep',
        icon: [
          'M12 7v14',
          'M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z',
        ],
      },
    ],
  },
  {
    name: '',
    items: [
      {
        label: 'Settings',
        link: '/settings',
        icon: [
          'M21 4h-7',
          'M10 4H3',
          'M21 12h-9',
          'M8 12H3',
          'M21 20h-5',
          'M12 20H3',
          'M14 2v4',
          'M8 10v4',
          'M16 18v4',
        ],
      },
    ],
  },
];
