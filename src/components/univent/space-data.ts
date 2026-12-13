export type StudentEvent = {
  id: string;
  title: string;
  host: string;
  clubId: string;
  weekday: string;
  day: number;
  iso: string;
  time: string;
  venue: string;
  price: string;
  seats: string;
  category: "Tech" | "Arts" | "Music" | "Outdoors" | "Career";
  description: string;
  code: string;
  image: string;
};

export type Club = {
  id: string;
  name: string;
  initials: string;
  kind: string;
  accent: string;
  ink: string;
  next: string;
};

export type Guest = {
  id: string;
  eventId: string;
  name: string;
  code: string;
  time: string;
  checkedIn: boolean;
};

export type OrganizerEvent = {
  id: string;
  title: string;
  when: string;
  room: string;
  filled: number;
  cap: number;
  checked: number;
  status: "Live" | "Published" | "Draft";
  revenue: number;
  image: string;
};

export const STUDENT_EVENTS: StudentEvent[] = [
  {
    id: "design-after-dark",
    title: "Design After Dark",
    host: "ACM Studio",
    clubId: "acm-studio",
    weekday: "Fri",
    day: 18,
    iso: "2026-12-18",
    time: "6:30 PM",
    venue: "The Foundry, Studio 204",
    price: "Free",
    seats: "12 spots left",
    category: "Tech",
    description:
      "A late-night build session for people who like making things. Bring a half-finished idea or come to help someone else ship theirs.",
    code: "UNI-4F2A-18",
    image: "/events/design-after-dark.jpg",
  },
  {
    id: "ceramics-open-studio",
    title: "Ceramics Open Studio",
    host: "Art Society",
    clubId: "art-society",
    weekday: "Tue",
    day: 15,
    iso: "2026-12-15",
    time: "5:00 PM",
    venue: "Clay Room B",
    price: "$4",
    seats: "8 spots left",
    category: "Arts",
    description:
      "Wheels, clay and open tables. A studio monitor is on hand if you have never thrown before. Firing is included in the ticket.",
    code: "UNI-1C7B-15",
    image: "/events/ceramics.jpg",
  },
  {
    id: "jazz-on-the-quad",
    title: "Jazz on the Quad",
    host: "Jazz Collective",
    clubId: "jazz-collective",
    weekday: "Thu",
    day: 17,
    iso: "2026-12-17",
    time: "7:00 PM",
    venue: "Main Quad",
    price: "Free",
    seats: "Open to all",
    category: "Music",
    description:
      "Two student bands and an open jam after the set. Bring a blanket. Instruments welcome, amps provided.",
    code: "UNI-7D3E-17",
    image: "/events/jazz.jpg",
  },
  {
    id: "sunrise-trail-run",
    title: "Sunrise Trail Run",
    host: "Trail Club",
    clubId: "trail-club",
    weekday: "Sat",
    day: 19,
    iso: "2026-12-19",
    time: "7:00 AM",
    venue: "Meet at Gate 3",
    price: "Free",
    seats: "All paces welcome",
    category: "Outdoors",
    description:
      "An easy 5k on the river trail, then coffee back at the gate. No pace groups, nobody gets left behind.",
    code: "UNI-3A9C-19",
    image: "/events/trail.jpg",
  },
  {
    id: "founders-table",
    title: "Founders Table",
    host: "Campus Entrepreneurship",
    clubId: "entrepreneurship",
    weekday: "Wed",
    day: 16,
    iso: "2026-12-16",
    time: "5:30 PM",
    venue: "Innovation Commons",
    price: "Free",
    seats: "18 spots left",
    category: "Career",
    description:
      "Six student founders, one long table, no pitch decks. Come with one question you cannot answer alone.",
    code: "UNI-6B2D-16",
    image: "/events/founders.jpg",
  },
  {
    id: "midnight-movie",
    title: "Midnight Movie: Before Sunrise",
    host: "North Lawn Picture Show",
    clubId: "film-society",
    weekday: "Sun",
    day: 20,
    iso: "2026-12-20",
    time: "11:00 PM",
    venue: "North Lawn",
    price: "Free",
    seats: "64 going",
    category: "Arts",
    description:
      "A projector, blankets and hot cider on the north lawn. The film starts when the last blanket is down.",
    code: "UNI-8E4A-20",
    image: "/events/midnight.jpg",
  },
];

export const CLUBS: Club[] = [
  {
    id: "art-society",
    name: "Art Society",
    initials: "AS",
    kind: "Studio & making",
    accent: "#b85a45",
    ink: "#fff8ea",
    next: "Ceramics open studio · Tue",
  },
  {
    id: "acm-studio",
    name: "ACM Studio",
    initials: "AC",
    kind: "Build & design",
    accent: "#d8b06a",
    ink: "#2b0a0d",
    next: "Design After Dark · Fri",
  },
  {
    id: "jazz-collective",
    name: "Jazz Collective",
    initials: "JC",
    kind: "Music & performance",
    accent: "#4e5541",
    ink: "#f7f0e1",
    next: "Jazz on the Quad · Thu",
  },
  {
    id: "trail-club",
    name: "Trail Club",
    initials: "TC",
    kind: "Outdoors & movement",
    accent: "#8a4a52",
    ink: "#fff8ea",
    next: "Sunrise trail run · Sat",
  },
  {
    id: "entrepreneurship",
    name: "Campus Entrepreneurship",
    initials: "CE",
    kind: "Founders & ideas",
    accent: "#a5723e",
    ink: "#fff8ea",
    next: "Founders Table · Wed",
  },
  {
    id: "film-society",
    name: "North Lawn Picture Show",
    initials: "NL",
    kind: "Film & screenings",
    accent: "#6d4a63",
    ink: "#fff8ea",
    next: "Midnight Movie · Sun",
  },
];

export const ORGANIZER_EVENTS: OrganizerEvent[] = [
  {
    id: "design-after-dark",
    title: "Design After Dark",
    when: "Fri 18 Dec · 6:30 PM",
    room: "The Foundry, Studio 204",
    filled: 212,
    cap: 240,
    checked: 96,
    status: "Live",
    revenue: 2840,
    image: "/events/design-after-dark.jpg",
  },
  {
    id: "ceramics-open-studio",
    title: "Ceramics Open Studio",
    when: "Tue 15 Dec · 5:00 PM",
    room: "Clay Room B",
    filled: 36,
    cap: 40,
    checked: 31,
    status: "Published",
    revenue: 144,
    image: "/events/ceramics.jpg",
  },
  {
    id: "jazz-on-the-quad",
    title: "Jazz on the Quad",
    when: "Thu 17 Dec · 7:00 PM",
    room: "Main Quad",
    filled: 150,
    cap: 300,
    checked: 118,
    status: "Published",
    revenue: 390,
    image: "/events/jazz.jpg",
  },
];

export const GUESTS: Guest[] = [
  { id: "g1", eventId: "design-after-dark", name: "Ines Okafor", code: "UNI-8C1D", time: "6:41 PM", checkedIn: true },
  { id: "g2", eventId: "design-after-dark", name: "Marcus Reed", code: "UNI-2B7E", time: "6:39 PM", checkedIn: true },
  { id: "g3", eventId: "design-after-dark", name: "Priya Nair", code: "UNI-9A44", time: "6:36 PM", checkedIn: true },
  { id: "g4", eventId: "design-after-dark", name: "Tom Beck", code: "UNI-5E03", time: "6:34 PM", checkedIn: true },
  { id: "g5", eventId: "design-after-dark", name: "Maya Chen", code: "UNI-1F77", time: "—", checkedIn: false },
  { id: "g6", eventId: "design-after-dark", name: "Noah Ruiz", code: "UNI-4D20", time: "—", checkedIn: false },
  { id: "g7", eventId: "ceramics-open-studio", name: "Jules Moreau", code: "UNI-7B31", time: "4:58 PM", checkedIn: true },
  { id: "g8", eventId: "ceramics-open-studio", name: "Sara Ahmed", code: "UNI-2C90", time: "—", checkedIn: false },
  { id: "g9", eventId: "jazz-on-the-quad", name: "Liam Foster", code: "UNI-9E12", time: "6:55 PM", checkedIn: true },
  { id: "g10", eventId: "jazz-on-the-quad", name: "Emma Sato", code: "UNI-3D58", time: "—", checkedIn: false },
];
