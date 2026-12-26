import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { demoAttractions, demoGuides, demoHotels, readDemoList, writeDemoList } from '../data/demo';

const DemoDataContext = createContext(null);
const COLLECTIONS = ['hotels', 'guides', 'attractions', 'bookings', 'smsLogs', 'tourists'];
const FALLBACKS = {
  hotels: demoHotels,
  guides: demoGuides,
  attractions: demoAttractions,
  bookings: [],
  smsLogs: [],
  tourists: [],
};

function initialStore() {
  const data = {};
  const errors = [];
  COLLECTIONS.forEach((name) => {
    try {
      data[name] = readDemoList(name, FALLBACKS[name]);
    } catch (error) {
      data[name] = FALLBACKS[name];
      errors.push(error.message);
    }
  });
  return { data, error: errors.join(' ') };
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function DemoDataProvider({ children }) {
  const [store, setStore] = useState(initialStore);

  const save = useCallback((collection, items) => {
    writeDemoList(collection, items);
    setStore((current) => ({
      ...current,
      data: { ...current.data, [collection]: items },
    }));
  }, []);

  const updateBooking = useCallback((id, update) => {
    const current = readDemoList('bookings', []);
    const next = current.map((booking) => booking.id === id
      ? (typeof update === 'function' ? update(booking) : { ...booking, ...update })
      : booking);
    if (!current.some((booking) => booking.id === id)) throw new Error('Booking could not be found.');
    save('bookings', next);
    return next.find((booking) => booking.id === id);
  }, [save]);

  const addBooking = useCallback((booking) => {
    const saved = { ...booking, id: booking.id || createId('booking') };
    const next = [saved, ...readDemoList('bookings', [])];
    save('bookings', next);
    return saved;
  }, [save]);

  const upsertCatalogItem = useCallback((collection, item) => {
    if (!['hotels', 'guides', 'attractions'].includes(collection)) throw new Error('Unknown catalog collection.');
    const current = readDemoList(collection, FALLBACKS[collection]);
    const saved = { ...item, id: item.id || createId(collection.slice(0, -1)) };
    const exists = current.some((entry) => entry.id === saved.id);
    save(collection, exists
      ? current.map((entry) => entry.id === saved.id ? saved : entry)
      : [saved, ...current]);
    return saved;
  }, [save]);

  const deleteCatalogItem = useCallback((collection, id) => {
    if (!['hotels', 'guides', 'attractions'].includes(collection)) throw new Error('Unknown catalog collection.');
    const current = readDemoList(collection, FALLBACKS[collection]);
    if (!current.some((entry) => entry.id === id)) throw new Error('Catalog item could not be found.');
    save(collection, current.filter((entry) => entry.id !== id));
  }, [save]);

  const addSmsLog = useCallback((log) => {
    const current = readDemoList('smsLogs', []);
    const next = [{ ...log, id: log.id || createId('sms'), sent_at: log.sent_at || new Date().toISOString() }, ...current];
    save('smsLogs', next);
    return next[0];
  }, [save]);

  const upsertTourist = useCallback((tourist) => {
    const current = readDemoList('tourists', []);
    const existing = current.find((entry) => entry.id === tourist.id
      || (tourist.email && entry.email?.toLowerCase() === tourist.email.toLowerCase())
      || (tourist.phone && entry.phone === tourist.phone));
    const saved = { ...existing, ...tourist, id: existing?.id || tourist.id || createId('tourist') };
    save('tourists', existing
      ? current.map((entry) => entry.id === existing.id ? saved : entry)
      : [saved, ...current]);
    return saved;
  }, [save]);

  const value = useMemo(() => ({
    ...store.data,
    error: store.error,
    addBooking,
    updateBooking,
    upsertCatalogItem,
    deleteCatalogItem,
    addSmsLog,
    upsertTourist,
  }), [store, addBooking, updateBooking, upsertCatalogItem, deleteCatalogItem, addSmsLog, upsertTourist]);

  return <DemoDataContext.Provider value={value}>{children}</DemoDataContext.Provider>;
}

export function useDemoData() {
  const context = useContext(DemoDataContext);
  if (!context) throw new Error('useDemoData must be used within DemoDataProvider.');
  return context;
}
