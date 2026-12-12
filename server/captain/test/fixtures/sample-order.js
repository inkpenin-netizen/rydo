export const sampleOrder = () => ({
  id: 'ORD-98214', status: 'requested', captainId: null,
  store: { name: 'CityCare Pharmacy', area: 'Velachery' },
  customer: { name: 'Ananya R.', area: 'Adyar' },
  items: 3, pickupKm: 2.4, deliveryKm: 6.8, fee: 72,
  createdAt: new Date().toISOString(), events: [],
});
