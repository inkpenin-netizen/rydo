import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const sampleOrder = () => ({
  id: 'ORD-98214',
  status: 'requested',
  captainId: null,
  store: { name: 'CityCare Pharmacy', area: 'Velachery' },
  customer: { name: 'Ananya R.', area: 'Adyar' },
  items: 3,
  pickupKm: 2.4,
  deliveryKm: 6.8,
  fee: 72,
  createdAt: new Date().toISOString(),
  events: [],
});

export class Store {
  constructor(file) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    this.data = fs.existsSync(file)
      ? JSON.parse(fs.readFileSync(file, 'utf8'))
      : { captains: [], sessions: [], orders: [sampleOrder()], tickets: [], incidents: [], notifications: [] };
    if (!fs.existsSync(file)) this.save();
  }

  save() {
    const temp = `${this.file}.${randomUUID()}.tmp`;
    try {
      fs.writeFileSync(temp, JSON.stringify(this.data, null, 2), { mode: 0o600 });
      fs.renameSync(temp, this.file);
    } finally {
      if (fs.existsSync(temp)) fs.unlinkSync(temp);
    }
  }

  update(fn) {
    const result = fn(this.data);
    this.save();
    return result;
  }
}
