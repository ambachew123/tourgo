export const demoHotels = [
  { id: 'h1', name: 'Goha Hotel', location: 'Kuskuam Hill, Gondar', price_per_night: 4200, available_rooms: 6, room_types: ['Standard double', 'Twin room', 'Deluxe room'], amenities: ['Wi-Fi', 'Restaurant', 'Airport shuttle'], rating: 4.8, image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1000&q=85', tag: 'HILLTOP VIEWS' },
  { id: 'h2', name: 'Haile Resort Gondar', location: 'Lake Tana Road', price_per_night: 5600, available_rooms: 4, room_types: ['Standard double', 'Twin room', 'Deluxe room'], amenities: ['Wi-Fi', 'Pool', 'Restaurant'], rating: 4.9, image: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1000&q=85', tag: 'GUEST FAVORITE' },
  { id: 'h3', name: 'Florida International Hotel', location: 'Fasil Avenue, Gondar', price_per_night: 3150, available_rooms: 8, room_types: ['Standard double', 'Twin room', 'Deluxe room'], amenities: ['Wi-Fi', 'Restaurant', 'Room service'], rating: 4.6, image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=85', tag: 'CITY CENTER' },
];

export const demoGuides = [
  { id: 'g1', name: 'Mekdes T.', phone: '+251911000101', languages: ['English', 'Amharic', 'French'], specialty: 'Royal history', availability: 'Available daily', price_per_tour: 1800, rating: 4.9, reviews: 84, verified: true, image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=500&q=85' },
  { id: 'g2', name: 'Samuel A.', phone: '+251911000202', languages: ['English', 'Amharic', 'German'], specialty: 'Culture and architecture', availability: 'Available daily', price_per_tour: 1500, rating: 4.8, reviews: 62, verified: true, image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=500&q=85' },
];

export const demoAttractions = [
  { id: 'a1', name: 'Fasil Ghebbi', description: 'A royal fortress city, rich with centuries of Ethiopian history.', entrance_fee: 200, image: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/Fasilides_Palace_01.jpg/1280px-Fasilides_Palace_01.jpg' },
  { id: 'a2', name: 'Debre Berhan Selassie', description: 'Step inside the iconic church known for its painted angel ceiling.', entrance_fee: 150, image: 'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=1000&q=85' },
  { id: 'a3', name: 'Fasilides’ Bath', description: 'A peaceful royal bath surrounded by old trees and stone walls.', entrance_fee: 100, image: 'https://images.unsplash.com/photo-1568322445389-f64ac2515020?auto=format&fit=crop&w=1000&q=85' },
];

export function displayName(item) {
  return item?.name || item?.hotel_name || item?.guide_name || item?.title || 'Gondar experience';
}

export function money(value) {
  return `${Number(value || 0).toLocaleString()} ETB`;
}

export function readDemoList(name, fallback) {
  const stored = localStorage.getItem(`tourgo_demo_${name}`);
  if (stored === null) return fallback;
  const parsed = JSON.parse(stored);
  if (!Array.isArray(parsed)) throw new Error(`Saved demo ${name} data is invalid.`);
  return parsed;
}

export function writeDemoList(name, items) {
  localStorage.setItem(`tourgo_demo_${name}`, JSON.stringify(items));
}
