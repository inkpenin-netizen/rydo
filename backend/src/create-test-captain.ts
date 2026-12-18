import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { database } from './db.js';

if (process.env.CAPTAIN_DELIVERY_ENVIRONMENT !== 'test') {
  throw new Error('Set CAPTAIN_DELIVERY_ENVIRONMENT=test before creating a test rider.');
}
const db = database();
try {
  const username = `test_rider_${randomBytes(3).toString('hex')}`;
  const password = `Test!${randomBytes(12).toString('base64url')}`;
  const passwordHash = await bcrypt.hash(password, 12);
  const account = await db.$transaction(async tx => {
    // Reserved fictional NANP numbers, never used for SMS or phone verification.
    let phone: string | undefined;
    for (let suffix = 0; suffix < 100; suffix++) {
      const candidate = `+120255501${String(suffix).padStart(2, '0')}`;
      if (!await tx.captainAccount.findUnique({ where: { phone: candidate } })) {
        phone = candidate;
        break;
      }
    }
    if (!phone) throw new Error('No unused fictional phone number available.');
    const created = await tx.captainAccount.create({ data: {
      firebaseUid: `captain-test:${randomUUID()}`,
      phone, username, passwordHash,
      name: 'Test Rider', email: `${username}@example.invalid`, city: 'Erode',
      kyc: { status: 'test_approved', testOnly: true },
      vehicle: { plate: 'TEST-RIDER', model: 'Test vehicle', type: 'Bike' },
      settings: { testOnly: true, language: 'English', notifications: false, navigationApp: 'Google Maps' },
    } });
    await tx.mobileAccount.create({ data: {
      id: created.id, firebaseUid: created.firebaseUid, application: 'CAPTAIN',
      externalId: created.id, city: created.city, promotionalOptIn: false,
    } });
    return created;
  });
  const verified = await bcrypt.compare(password, account.passwordHash!);
  if (!verified) throw new Error('Credential verification failed');
  console.log(JSON.stringify({ username, password, environment: 'test', verified }));
} finally {
  await db.$disconnect();
}
