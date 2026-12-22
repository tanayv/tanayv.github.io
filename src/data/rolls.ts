export type Frame = {
  src: string;
  thumb: string;
  /** the sharpest file there is, for the viewer on large or dense screens */
  full: string;
  /** width / height */
  ar: number;
  description?: string;
  location?: string;
};

export type Roll = {
  id: string;
  name: string;
  film: string;
  date: string;
  location: string;
  /** ISO 3166 country code, for the flag */
  country: string;
  /** one line for the roll card; may carry inline HTML (e.g. <s>) */
  blurb?: string;
  /** where the roll was shot, for the globe: [lat, lon] */
  coords: [number, number];
  frames: Frame[];
};

type RawFrame = {
  src: string;
  ar?: number;
  description?: string;
  location?: string;
};

// `hi`: the roll also has 2400px landscapes. Portraits stop at 1600 wide, which
// is already 2414 tall.
const expand = (prefix: string, hi = false) => (f: RawFrame): Frame => {
  const ar = f.ar ?? 1.508;
  const src = `${prefix}${f.src}-1600.webp`;
  return {
    ...f,
    ar,
    src,
    thumb: `${prefix}${f.src}-400.webp`,
    full: hi && ar > 1 ? `${prefix}${f.src}-2400.webp` : src,
  };
};

const baku: Frame[] = [
  { src: "25830001" },
  { src: "25830003", ar: 0.6628 },
  { src: "25830005" },
  { src: "25830011" },
  { src: "25830012" },
  { src: "25830014" },
].map(expand("/35mm/baku/"));

const corbett: Frame[] = [
  { src: "37320005" },
  { src: "37320007" },
  { src: "37320014" },
  { src: "37320016" },
  { src: "37320032" },
  { src: "37320036" },
].map(expand("/35mm/corbett/"));

const newfoundland: Frame[] = [
  { src: "000042050008", location: "Gros Morne National Park, NL" },
  { src: "000042050027", location: "Gros Morne National Park, NL" },
  { src: "000042050028", location: "Rocky Harbour, NL" },
  { src: "000042050029", location: "Rocky Harbour, NL" },
  { src: "000042050032", location: "Bonavista, NL" },
  { src: "000042050038_1", location: "Gros Morne National Park, NL" },
  { src: "000165660016", location: "St. John's, NL" },
  { src: "000165660017", location: "St. John's, NL" },
  { src: "000165660021", location: "Gander, NL" },
  { src: "000165660022", location: "Gander, NL" },
  { src: "000165660025", location: "Rocky Harbour, NL" },
  { src: "000165660027", location: "Gros Morne National Park, NL" },
].map(expand("/35mm/newfoundland/"));

// scanned back to front, so listed in reverse to run in the order shot
const monterrey: Frame[] = [
  { src: "000002220020", location: "Estadio BBVA, Guadalupe, MX" },
  { src: "000002220018", location: "Estadio BBVA, Guadalupe, MX" },
  { src: "000002220012", location: "Estadio BBVA, Guadalupe, MX", ar: 0.663 },
  { src: "000002220009", location: "Estadio BBVA, Guadalupe, MX" },
  { src: "000002220003", location: "Estadio BBVA, Guadalupe, MX" },
  { src: "000002220001", location: "Estadio BBVA, Guadalupe, MX" },
].map(expand("/35mm/monterrey/", true));

const napoli: Frame[] = [
  { src: "000096310006", location: "Napoli, IT" },
  { src: "000096310007", location: "Napoli, IT" },
  { src: "000096310008", location: "Napoli, IT" },
  { src: "000096310010", location: "Pompeii, IT" },
  { src: "000096310011", location: "Pompeii, IT" },
  { src: "000096310013", location: "Pompeii, IT" },
  { src: "000096310019", location: "Vesuvio, IT" },
  { src: "000096310020", location: "Vesuvio, IT" },
  { src: "000096310022", location: "Vesuvio, IT" },
  { src: "000096310026", location: "Napoli, IT" },
].map(expand("/35mm/napoli/", true));

const cabo: Frame[] = [
  { src: "000010550006" },
  { src: "000010550012" },
  { src: "000010550029" },
  { src: "000010550031" },
].map(expand("/35mm/cabo/", true));

const sarnia: Frame[] = [
  { src: "000097810006" },
  { src: "000097810007" },
  { src: "000097810012" },
].map(expand("/35mm/sarnia/", true));

const mtHood: Frame[] = [
  { src: "25830017", ar: 0.6629 },
  { src: "25830019", ar: 0.6629 },
  { src: "25830020" },
].map(expand("/35mm/mt-hood/", true));

export const ROLLS: Roll[] = [
  // shuffled on purpose, not by date; the first one is what the page opens on
  {
    id: "napoli",
    name: "Napoli",
    film: "Kodak Portra 800",
    date: "Sep 2025",
    location: "Napoli, IT",
    country: "it",
    blurb: "Napoli → Pompeii → Vesuvio",
    coords: [40.8, 14.3],
    frames: napoli,
  },
  {
    id: "sarnia",
    name: "Sarnia",
    film: "Kodak Portra 800",
    date: "Oct 2023",
    location: "Sarnia, ON",
    country: "ca",
    blurb: "Freighter spotting on the St. Clair River",
    coords: [43.0, -82.4],
    frames: sarnia,
  },
  {
    id: "baku",
    name: "Baku",
    film: "Kodak Portra 800",
    date: "Jun 2023",
    location: "Baku, AZ",
    country: "az",
    blurb: "Icherisheher + Ateshgah",
    coords: [40.4, 49.9],
    frames: baku,
  },
  {
    id: "cabo",
    name: "Cabo",
    film: "Kodak Gold 200",
    date: "Jun 2024",
    location: "Cabo San Lucas, MX",
    country: "mx",
    coords: [22.9, -109.9],
    frames: cabo,
  },
  {
    id: "newfoundland",
    name: "Newfoundland",
    film: "Kodak Portra 800",
    date: "Sep 2024",
    location: "St. John's, NL",
    country: "ca",
    blurb: "St. John’s → Gander → Gros Morne",
    coords: [48.9, -56.3],
    frames: newfoundland,
  },
  {
    id: "corbett",
    name: "Corbett",
    film: "Kodak Gold 200",
    date: "Mar 2023",
    location: "Jim Corbett National Park, IN",
    country: "in",
    blurb: "A tiger sighting from <s>Dhikala</s> Dhela",
    coords: [29.5, 78.8],
    frames: corbett,
  },
  {
    id: "monterrey",
    name: "Monterrey",
    film: "Fujicolor Superia X-TRA 400",
    date: "Jun 2026",
    location: "Monterrey, MX",
    country: "mx",
    blurb: "R32: Morocco v Netherlands",
    coords: [25.7, -100.3],
    frames: monterrey,
  },
  {
    id: "mt-hood",
    name: "Mt. Hood",
    film: "Kodak Portra 800",
    date: "May 2023",
    location: "Timberline Lodge, OR",
    country: "us",
    blurb: "Timberline Lodge with the shining snow on damaged film",
    coords: [45.3, -121.7],
    frames: mtHood,
  },
];
