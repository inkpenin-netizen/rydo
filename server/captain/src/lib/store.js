import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export class Store {
  constructor(file) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    this.data = fs.existsSync(file)
      ? JSON.parse(fs.readFileSync(file, 'utf8'))
      : { captains: [], sessions: [], orders: [], tickets: [], incidents: [], notifications: [] };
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
    const previous = structuredClone(this.data);
    try {
      const result = fn(this.data);
      this.save();
      return result;
    } catch (error) {
      this.data = previous;
      throw error;
    }
  }
}
