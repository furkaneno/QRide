import type { Timestamp } from "firebase/firestore";

export type QrStatus = "unclaimed" | "active" | "inactive" | "suspended";

export interface PublicQr {
  token: string;
  status: QrStatus;
  whatsappUsername: string | null;
  whatsappLink: string | null;
  displayName: string | null;
  vehicleNickname: string | null;
  description: string | null;
}

export interface QrRecord {
  token: string;
  ownerId: string | null;
  status: QrStatus;
  activationHash: string | null;
  batchId: string | null;
  pendingTransferHash: string | null;
  codeRevoked?: boolean;
  claimedWithHash?: string | null;
  /** Set by an admin: excluded from bulk deletion when "keep protected" is on. */
  adminProtected?: boolean;
  createdAt: Timestamp | null;
  activatedAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface OwnedQr extends QrRecord {
  profile: PublicQr | null;
}
