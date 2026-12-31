import { createHash } from "node:crypto";

export const GENESIS_HASH = "0".repeat(64);

export interface CustodyHashInput {
  prevHash: string;
  propertyId: string;
  action: string;
  purpose: string;
  fromOfficerId: string;
  toOfficerId: string | null;
  fromLocation: string;
  toLocation: string;
  movementTimestamp: Date | string;
  handlerUserId: string;
}

/**
 * Computes a deterministic SHA-256 hash linking each custody movement to the prior record.
 * Used for Bharatiya Sakshya Adhiniyam Section 63 tamper-evident evidentiary integrity.
 */
export function computeCustodyRecordHash(input: CustodyHashInput): string {
  const isoTimestamp =
    input.movementTimestamp instanceof Date
      ? input.movementTimestamp.toISOString()
      : new Date(input.movementTimestamp).toISOString();

  const payload = [
    input.prevHash.trim(),
    input.propertyId,
    input.action,
    input.purpose,
    input.fromOfficerId.toUpperCase(),
    (input.toOfficerId ?? "").toUpperCase(),
    input.fromLocation.trim(),
    input.toLocation.trim(),
    isoTimestamp,
    input.handlerUserId,
  ].join("|");

  return createHash("sha256").update(payload, "utf8").digest("hex");
}

export interface VerifiableCustodyRecord extends Omit<CustodyHashInput, "prevHash"> {
  id: string;
  prevHash: string;
  recordHash: string;
}

export interface CustodyChainVerificationResult {
  valid: boolean;
  checkedCount: number;
  brokenAtId?: string;
  reason?: string;
}

/**
 * Verifies an ordered (oldest-to-newest) sequence of custody logs for a property.
 */
export function verifyCustodyChain(recordsAsc: VerifiableCustodyRecord[]): CustodyChainVerificationResult {
  let expectedPrev = GENESIS_HASH;

  for (const record of recordsAsc) {
    const actualPrev = record.prevHash.trim();
    if (actualPrev !== expectedPrev) {
      return {
        valid: false,
        checkedCount: recordsAsc.length,
        brokenAtId: record.id,
        reason: `Broken prev_hash link at record ${record.id}`,
      };
    }

    const expectedHash = computeCustodyRecordHash({
      prevHash: actualPrev,
      propertyId: record.propertyId,
      action: record.action,
      purpose: record.purpose,
      fromOfficerId: record.fromOfficerId,
      toOfficerId: record.toOfficerId,
      fromLocation: record.fromLocation,
      toLocation: record.toLocation,
      movementTimestamp: record.movementTimestamp,
      handlerUserId: record.handlerUserId,
    });

    if (record.recordHash.trim() !== expectedHash) {
      return {
        valid: false,
        checkedCount: recordsAsc.length,
        brokenAtId: record.id,
        reason: `Hash mismatch at record ${record.id}`,
      };
    }

    expectedPrev = record.recordHash.trim();
  }

  return {
    valid: true,
    checkedCount: recordsAsc.length,
  };
}
