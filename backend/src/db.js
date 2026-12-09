import { randomUUID } from 'node:crypto'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import { limitReached, notFound } from './errors.js'
import { LIMITS } from './validate.js'

const TABLE = process.env.TABLE_NAME
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
})

const newId = (prefix) => `${prefix}_${randomUUID().replace(/-/g, '').slice(0, 10)}`

// Query every page for a key prefix. count=true returns only the number of items.
async function queryPrefix(pk, skPrefix, { count = false } = {}) {
  const items = []
  let total = 0
  let ExclusiveStartKey
  do {
    const res = await ddb.send(
      new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
        ExpressionAttributeValues: { ':pk': pk, ':sk': skPrefix },
        Select: count ? 'COUNT' : undefined,
        ExclusiveStartKey,
      }),
    )
    total += res.Count ?? 0
    if (!count) items.push(...res.Items)
    ExclusiveStartKey = res.LastEvaluatedKey
  } while (ExclusiveStartKey)
  return count ? total : items
}

async function getMeta(notepadId) {
  const res = await ddb.send(
    new GetCommand({ TableName: TABLE, Key: { PK: `NOTEPAD#${notepadId}`, SK: 'META' } }),
  )
  return res.Item
}

// True when a transaction failed because one of our ConditionExpressions was false.
const conditionFailed = (err) =>
  err.name === 'TransactionCanceledException' &&
  err.CancellationReasons?.some((r) => r.Code === 'ConditionalCheckFailed')

function toNotepad(item) {
  return {
    notepadId: item.notepadId,
    videoKey: item.videoKey,
    videoUrl: item.videoUrl,
    videoTitle: item.videoTitle,
    name: item.name,
    noteCount: item.noteCount,
    createdAt: item.createdAt,
  }
}

function toNote(item) {
  return {
    noteId: item.noteId,
    notepadId: item.notepadId,
    timestampSec: item.timestampSec,
    text: item.text,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }
}

export async function listNotepads(userId) {
  const items = await queryPrefix(`USER#${userId}`, 'OWNED#')
  // SK is OWNED#<createdAt>#<id>, so reversing the query gives newest first.
  return items.reverse().map(toNotepad)
}

export async function createNotepad(userId, input) {
  const owned = await queryPrefix(`USER#${userId}`, 'OWNED#', { count: true })
  if (owned >= LIMITS.notepadsPerUser) {
    throw limitReached(`You can have at most ${LIMITS.notepadsPerUser} notepads.`)
  }
  const notepad = {
    notepadId: newId('p'),
    ...input,
    noteCount: 0,
    createdAt: new Date().toISOString(),
  }
  await ddb.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: TABLE,
            Item: { PK: `NOTEPAD#${notepad.notepadId}`, SK: 'META', ownerSub: userId, ...notepad },
            ConditionExpression: 'attribute_not_exists(PK)',
          },
        },
        {
          Put: {
            TableName: TABLE,
            Item: { PK: `USER#${userId}`, SK: `OWNED#${notepad.createdAt}#${notepad.notepadId}`, ...notepad },
          },
        },
      ],
    }),
  )
  return notepad
}

// Owner or viewer may read. Everyone else gets the same 404 as a missing notepad.
async function requireReadable(notepadId, userId) {
  const meta = await getMeta(notepadId)
  if (!meta) throw notFound()
  if (meta.ownerSub === userId) return meta
  const viewer = await ddb.send(
    new GetCommand({ TableName: TABLE, Key: { PK: `NOTEPAD#${notepadId}`, SK: `VIEWER#${userId}` } }),
  )
  if (!viewer.Item) throw notFound()
  return meta
}

async function requireOwner(notepadId, userId) {
  const meta = await getMeta(notepadId)
  if (!meta || meta.ownerSub !== userId) throw notFound()
  return meta
}

export async function listNotes(notepadId, userId) {
  await requireReadable(notepadId, userId)
  const items = await queryPrefix(`NOTEPAD#${notepadId}`, 'NOTE#')
  return items.map(toNote) // zero-padded SK already sorts by timestamp
}

export async function addNote(notepadId, userId, { timestampSec, text }) {
  const meta = await requireOwner(notepadId, userId)
  const now = new Date().toISOString()
  const note = { noteId: newId('n'), notepadId, timestampSec, text, createdAt: now, updatedAt: now }
  const sk = `NOTE#${String(timestampSec).padStart(6, '0')}#${note.noteId}`
  const bump = {
    UpdateExpression: 'ADD noteCount :one',
    ConditionExpression: 'noteCount < :max',
    ExpressionAttributeValues: { ':one': 1, ':max': LIMITS.notesPerNotepad },
  }
  try {
    await ddb.send(
      new TransactWriteCommand({
        TransactItems: [
          { Put: { TableName: TABLE, Item: { PK: `NOTEPAD#${notepadId}`, SK: sk, ...note } } },
          { Update: { TableName: TABLE, Key: { PK: `NOTEPAD#${notepadId}`, SK: 'META' }, ...bump } },
          {
            Update: {
              TableName: TABLE,
              Key: { PK: `USER#${userId}`, SK: `OWNED#${meta.createdAt}#${notepadId}` },
              ...bump,
            },
          },
        ],
      }),
    )
  } catch (err) {
    if (conditionFailed(err)) throw limitReached(`A notepad can have at most ${LIMITS.notesPerNotepad} notes.`)
    throw err
  }
  return note
}

export async function shareNotepad(notepadId, ownerId, ownerEmail, viewerId) {
  const meta = await requireOwner(notepadId, ownerId)
  if (viewerId === ownerId) return // sharing with yourself does nothing

  const existing = await ddb.send(
    new GetCommand({ TableName: TABLE, Key: { PK: `NOTEPAD#${notepadId}`, SK: `VIEWER#${viewerId}` } }),
  )
  if (existing.Item) return // already shared, still 200

  const viewers = await queryPrefix(`NOTEPAD#${notepadId}`, 'VIEWER#', { count: true })
  if (viewers >= LIMITS.viewersPerNotepad) {
    throw limitReached(`A notepad can be shared with at most ${LIMITS.viewersPerNotepad} people.`)
  }
  const sharedAt = new Date().toISOString()
  await ddb.send(
    new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName: TABLE, Item: { PK: `NOTEPAD#${notepadId}`, SK: `VIEWER#${viewerId}`, sharedAt } } },
        {
          Put: {
            TableName: TABLE,
            Item: {
              PK: `USER#${viewerId}`,
              SK: `SHARED#${notepadId}`,
              notepadId,
              name: meta.name,
              videoKey: meta.videoKey,
              videoUrl: meta.videoUrl,
              videoTitle: meta.videoTitle,
              ownerEmail: ownerEmail ?? '',
              sharedAt,
            },
          },
        },
      ],
    }),
  )
}

export async function listSharedWithMe(userId) {
  const items = await queryPrefix(`USER#${userId}`, 'SHARED#')
  return items
    .sort((a, b) => b.sharedAt.localeCompare(a.sharedAt))
    .map((i) => ({
      notepadId: i.notepadId,
      name: i.name,
      videoKey: i.videoKey,
      videoUrl: i.videoUrl,
      videoTitle: i.videoTitle,
      ownerEmail: i.ownerEmail,
      sharedAt: i.sharedAt,
    }))
}
