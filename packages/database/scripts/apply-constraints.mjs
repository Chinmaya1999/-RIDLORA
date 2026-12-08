// Indexes and validators Prisma cannot express for MongoDB. Safe to re-run; run after every `db push`.
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Unique only when the field is actually present (a plain unique index would collide on missing values).
const partialUnique = [
  ['User', 'email'], ['User', 'phone'], ['User', 'googleSubject'],
  ['Cart', 'userId', 'objectId'], ['Cart', 'guestTokenHash'],
  ['Payment', 'providerOrderId'], ['Payment', 'providerPaymentId'],
  ['Refund', 'providerRefundId'], ['Shipment', 'awbCode'],
];

const ttl = [['Session', 'expiresAt'], ['OtpChallenge', 'expiresAt']];

const nonNegative = { bsonType: ['int', 'long'], minimum: 0 };
const positive = { bsonType: ['int', 'long'], minimum: 1 };
const validators = {
  Inventory: {
    $and: [
      { $jsonSchema: { properties: { onHand: nonNegative, reserved: nonNegative } } },
      { $expr: { $lte: ['$reserved', '$onHand'] } },
    ],
  },
  CartItem: { $jsonSchema: { properties: { quantity: positive } } },
  OrderItem: { $jsonSchema: { properties: { quantity: positive, unitPrice: nonNegative, lineTotal: nonNegative } } },
  Order: { $jsonSchema: { properties: { grandTotal: nonNegative } } },
  Review: { $jsonSchema: { properties: { rating: { bsonType: ['int', 'long'], minimum: 1, maximum: 5 } } } },
};

async function main() {
  for (const [collection, field, bsonType = 'string'] of partialUnique) {
    await prisma.$runCommandRaw({
      createIndexes: collection,
      indexes: [{
        key: { [field]: 1 },
        name: `${collection}_${field}_partial_unique`,
        unique: true,
        partialFilterExpression: { [field]: { $type: bsonType } },
      }],
    });
  }
  for (const [collection, field] of ttl) {
    await prisma.$runCommandRaw({
      createIndexes: collection,
      indexes: [{ key: { [field]: 1 }, name: `${collection}_${field}_ttl`, expireAfterSeconds: 0 }],
    });
  }
  for (const [collection, validator] of Object.entries(validators)) {
    await prisma.$runCommandRaw({ collMod: collection, validator, validationLevel: 'strict' });
  }
  console.log(`Applied ${partialUnique.length} partial unique indexes, ${ttl.length} TTL indexes, ${Object.keys(validators).length} validators.`);
}

main().finally(() => prisma.$disconnect());
