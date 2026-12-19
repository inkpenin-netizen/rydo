import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, QueryCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { HttpError } from '../errors.js';
import type { PrismaClient } from '@prisma/client';

export type SplashVideo = { id: string; url: string; storagePath: string; bytes: number; createdAt: string };
export interface SplashStore {
  current(): Promise<SplashVideo | null>;
  videos(): Promise<SplashVideo[]>;
  video(id: string): Promise<SplashVideo | null>;
  addVideo(video: SplashVideo, actorId: string): Promise<void>;
  publish(videoId: string | null, actorId: string): Promise<SplashVideo | null>;
}

const pk = 'APP#SPLASH';
const videoKey = (id: string) => ({ PK: pk, SK: `VIDEO#${id}` });
const configKey = { PK: pk, SK: 'CONFIG#captain' };

export class DynamoSplashStore implements SplashStore {
  private readonly db: DynamoDBDocumentClient;
  private readonly table: string;

  constructor() {
    if (!process.env.AWS_REGION || !process.env.AWS_DYNAMODB_TABLE)
      throw new Error('AWS_REGION and AWS_DYNAMODB_TABLE are required for splash storage');
    this.table = process.env.AWS_DYNAMODB_TABLE;
    this.db = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION }));
  }

  async video(id: string) {
    const result = await this.db.send(new GetCommand({ TableName: this.table, Key: videoKey(id), ConsistentRead: true }));
    return (result.Item?.video as SplashVideo | undefined) ?? null;
  }

  async current() {
    const config = await this.db.send(new GetCommand({ TableName: this.table, Key: configKey, ConsistentRead: true }));
    const id = config.Item?.videoId;
    return typeof id === 'string' ? this.video(id) : null;
  }

  async videos() {
    const videos: SplashVideo[] = [];
    let cursor: Record<string, unknown> | undefined;
    do {
      const result = await this.db.send(new QueryCommand({ TableName: this.table,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
        ExpressionAttributeValues: { ':pk': pk, ':prefix': 'VIDEO#' }, ConsistentRead: true,
        ExclusiveStartKey: cursor }));
      videos.push(...(result.Items ?? []).map(item => item.video as SplashVideo));
      cursor = result.LastEvaluatedKey;
    } while (cursor);
    return videos
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20);
  }

  async addVideo(video: SplashVideo, actorId: string) {
    await this.db.send(new TransactWriteCommand({ TransactItems: [
      { Put: { TableName: this.table, Item: { ...videoKey(video.id), video }, ConditionExpression: 'attribute_not_exists(PK)' } },
      { Put: { TableName: this.table, Item: { PK: 'APP#AUDIT', SK: `${new Date().toISOString()}#${randomUUID()}`,
        actorId, action: 'splash.uploaded', resourceId: video.id, details: { bytes: video.bytes } } } },
    ] }));
  }

  async publish(videoId: string | null, actorId: string) {
    const video = videoId ? await this.video(videoId) : null;
    if (videoId && !video) throw new HttpError(404, 'Video not found');
    await this.db.send(new TransactWriteCommand({ TransactItems: [
      ...(videoId ? [{ ConditionCheck: { TableName: this.table, Key: videoKey(videoId),
        ConditionExpression: 'attribute_exists(PK)' } }] : []),
      { Put: { TableName: this.table, Item: { ...configKey, videoId, updatedAt: new Date().toISOString() } } },
      { Put: { TableName: this.table, Item: { PK: 'APP#AUDIT', SK: `${new Date().toISOString()}#${randomUUID()}`,
        actorId, action: videoId ? 'splash.published' : 'splash.reset', resourceId: 'captain', details: { videoId } } } },
    ] }));
    return video;
  }
}

export class PrismaSplashStore implements SplashStore {
  constructor(private readonly db: PrismaClient) {}
  async current() {
    const config = await this.db.appSplash.findUnique({ where: { id: 'captain' }, include: { video: true } });
    return config?.video ? { ...config.video, createdAt: config.video.createdAt.toISOString() } : null;
  }
  async videos() {
    return (await this.db.splashVideo.findMany({ orderBy: { createdAt: 'desc' }, take: 20 }))
      .map(video => ({ ...video, createdAt: video.createdAt.toISOString() }));
  }
  async video(id: string) {
    const video = await this.db.splashVideo.findUnique({ where: { id } });
    return video ? { ...video, createdAt: video.createdAt.toISOString() } : null;
  }
  async addVideo(video: SplashVideo, actorId: string) {
    await this.db.$transaction(async tx => {
      await tx.splashVideo.create({ data: { id: video.id, url: video.url, storagePath: video.storagePath, bytes: video.bytes } });
      await tx.auditLog.create({ data: { actorId, action: 'splash.uploaded', resourceId: video.id, details: { bytes: video.bytes } } });
    });
  }
  async publish(videoId: string | null, actorId: string) {
    if (videoId && !(await this.video(videoId))) throw new HttpError(404, 'Video not found');
    return this.db.$transaction(async tx => {
      const config = await tx.appSplash.upsert({ where: { id: 'captain' }, create: { id: 'captain', videoId },
        update: { videoId }, include: { video: true } });
      await tx.auditLog.create({ data: { actorId, action: videoId ? 'splash.published' : 'splash.reset',
        resourceId: 'captain', details: { videoId } } });
      return config.video ? { ...config.video, createdAt: config.video.createdAt.toISOString() } : null;
    });
  }
}
