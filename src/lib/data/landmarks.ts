import type { LatLng } from "../types";

export interface Landmark extends LatLng {
  name: string;
  country: string;
  /** Suggested emoji marker. */
  icon: string;
}

const RAW: [string, string, number, number, string][] = [
  ["Taj Mahal", "India", 27.1751, 78.0421, "🕌"], ["Gateway of India", "India", 18.922, 72.8347, "🏛️"], ["Hampi", "India", 15.335, 76.46, "🛕"],
  ["Golden Temple", "India", 31.62, 74.8765, "🛕"], ["Kedarnath", "India", 30.7352, 79.0669, "🏔️"], ["Pangong Lake", "India", 33.72, 78.9, "🏞️"], ["Statue of Unity", "India", 21.838, 73.7191, "🗽"],
  ["Mount Everest", "Nepal", 27.9881, 86.925, "🏔️"], ["Eiffel Tower", "France", 48.8584, 2.2945, "🗼"], ["Big Ben", "United Kingdom", 51.5007, -0.1246, "🕰️"], ["Stonehenge", "United Kingdom", 51.1789, -1.8262, "🪨"],
  ["Colosseum", "Italy", 41.8902, 12.4922, "🏛️"], ["Leaning Tower of Pisa", "Italy", 43.723, 10.3966, "🗼"], ["Sagrada Família", "Spain", 41.4036, 2.1744, "⛪"], ["Acropolis", "Greece", 37.9715, 23.7257, "🏛️"],
  ["Neuschwanstein Castle", "Germany", 47.5576, 10.7498, "🏰"], ["Matterhorn", "Switzerland", 45.9766, 7.6585, "🏔️"], ["Pyramids of Giza", "Egypt", 29.9792, 31.1342, "🐫"], ["Petra", "Jordan", 30.3285, 35.4444, "🏜️"],
  ["Burj Khalifa", "United Arab Emirates", 25.1972, 55.2744, "🏙️"], ["Hagia Sophia", "Turkey", 41.0086, 28.9802, "🕌"], ["Red Square", "Russia", 55.7539, 37.6208, "🏰"], ["Kilimanjaro", "Tanzania", -3.0674, 37.3556, "🏔️"],
  ["Victoria Falls", "Zambia", -17.9243, 25.8572, "💦"], ["Table Mountain", "South Africa", -33.9628, 18.4098, "⛰️"], ["Great Wall (Badaling)", "China", 40.3598, 116.02, "🧱"], ["Mount Fuji", "Japan", 35.3606, 138.7274, "🗻"],
  ["Angkor Wat", "Cambodia", 13.4125, 103.867, "🛕"], ["Borobudur", "Indonesia", -7.6079, 110.2038, "🛕"], ["Ha Long Bay", "Vietnam", 20.9101, 107.1839, "🛶"], ["Marina Bay Sands", "Singapore", 1.2834, 103.8607, "🏙️"],
  ["Sydney Opera House", "Australia", -33.8568, 151.2153, "🎭"], ["Uluru", "Australia", -25.3444, 131.0369, "🪨"], ["Milford Sound", "New Zealand", -44.6717, 167.9256, "🏞️"], ["Statue of Liberty", "United States of America", 40.6892, -74.0445, "🗽"],
  ["Grand Canyon", "United States of America", 36.1069, -112.1129, "🏜️"], ["Golden Gate Bridge", "United States of America", 37.8199, -122.4783, "🌉"], ["Hollywood Sign", "United States of America", 34.1341, -118.3215, "🎬"], ["Niagara Falls", "Canada", 43.0828, -79.0742, "💦"],
  ["Chichén Itzá", "Mexico", 20.6843, -88.5678, "🛕"], ["Machu Picchu", "Peru", -13.1631, -72.545, "🏔️"], ["Christ the Redeemer", "Brazil", -22.9519, -43.2105, "⛪"], ["Easter Island", "Chile", -27.1127, -109.3497, "🗿"], ["Salar de Uyuni", "Bolivia", -20.1338, -67.4891, "🧂"],
];
export const LANDMARKS: Landmark[] = RAW.map(([name, country, lat, lng, icon]) => ({ name, country, lat, lng, icon }));

/** Find a landmark by name (case-insensitive). */
export function findLandmark(name: string): Landmark | undefined {
  const k = name.trim().toLowerCase();
  return LANDMARKS.find((l) => l.name.toLowerCase() === k);
}
