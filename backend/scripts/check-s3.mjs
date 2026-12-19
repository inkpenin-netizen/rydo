import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { saveImage } from '../dist/notifications/image-storage.js';

const path = `notification-media/${randomUUID()}.jpg`;
const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
let file;
try {
  file = await saveImage(path, bytes);
  const object = await new S3Client({ region: process.env.AWS_REGION }).send(
    new GetObjectCommand({ Bucket: process.env.AWS_S3_BUCKET, Key: path }),
  );
  const read = Buffer.from(await object.Body.transformToByteArray());
  if (!read.equals(bytes)) throw new Error('S3 read-back did not match upload');
  console.log('S3 upload and read-back verified');
} finally {
  await file?.remove();
}
