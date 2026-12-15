import type {
  GameDataSourceConfiguration,
  IntelGameSlug,
} from "../connectors/game-data-connector";

export type AutoPipelineOutcome = "AUTO_PUBLISHED" | "QUARANTINE";
export type AutoRecordEntityType = "WEAPON" | "ATTACHMENT" | "PATCH_NOTE";
type RecordChangeType = "BUFF" | "NERF" | "ADJUSTED" | "NEW";

type JsonScalar = string | number | boolean | null;

export interface NormalizedGameRecord {
  externalId: string;
  entityType: AutoRecordEntityType;
  name: string;
  weaponClass?: string;
  attachmentSlot?: string;
  changeType?: RecordChangeType;
  previousValue?: JsonScalar;
  proposedValue?: JsonScalar;
}

export type GuardrailResult =
  | {
      outcome: "AUTO_PUBLISHED";
      record: NormalizedGameRecord;
    }
  | {
      outcome: "QUARANTINE";
      reason: string;
      record: NormalizedGameRecord | null;
    };

/**
 * Rights authorization derived from the database rights registry
 * (data_intel.data_sources). AUTO_PUBLISHED is only granted when
 * `rightsConfirmed` is true; every other state fails closed.
 */
export interface SourceAuthorization {
  rightsStatus: string;
  rightsConfirmed: boolean;
}

const weaponClasses: Record<IntelGameSlug, readonly string[]> = {
  warzone: [
    "AR",
    "SMG",
    "SNIPER",
    "LMG",
    "SHOTGUN",
    "PISTOL",
    "MARKSMAN",
    "LAUNCHER",
    "MELEE",
  ],
  bf6: [
    "AR",
    "SMG",
    "SNIPER",
    "LMG",
    "SHOTGUN",
    "PISTOL",
    "MARKSMAN",
    "DMR",
  ],
  apex: ["AR", "SMG", "SNIPER", "LMG", "SHOTGUN", "PISTOL", "MARKSMAN"],
  fortnite: [
    "AR",
    "SMG",
    "SNIPER",
    "SHOTGUN",
    "PISTOL",
    "EXPLOSIVE",
    "MELEE",
  ],
};

const attachmentSlots = [
  "MUZZLE",
  "BARREL",
  "UNDERBARREL",
  "MAGAZINE",
  "GRIP",
  "OPTIC",
  "STOCK",
  "AMMO",
  "HOP_UP",
  "LASER",
  "OTHER",
] as const;

const fortnitePlaylistModes = [
  "BATTLE_ROYALE",
  "ZERO_BUILD",
  "RANKED",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isEntityType(value: unknown): value is AutoRecordEntityType {
  return value === "WEAPON" || value === "ATTACHMENT" || value === "PATCH_NOTE";
}

function isChangeType(value: unknown): value is RecordChangeType {
  return (
    value === "BUFF" ||
    value === "NERF" ||
    value === "ADJUSTED" ||
    value === "NEW"
  );
}

function isJsonScalar(value: unknown): value is JsonScalar {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

function nonCommercialLicense(licenseType: string): boolean {
  return /\bNC\b|NON[- ]?COMMERCIAL/i.test(licenseType);
}

function isLocalizedText(
  value: unknown,
  maxLength: number,
): value is { de: string; en: string } {
  return (
    isRecord(value) &&
    typeof value.de === "string" &&
    value.de.trim().length > 0 &&
    value.de.length <= maxLength &&
    typeof value.en === "string" &&
    value.en.trim().length > 0 &&
    value.en.length <= maxLength
  );
}

function normalizedRecord(
  gameSlug: IntelGameSlug,
  value: unknown,
): NormalizedGameRecord | null {
  if (!isRecord(value)) {
    return null;
  }

  const entityType = value.entityType;
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (
    !isEntityType(entityType) ||
    name.length === 0 ||
    name.length > 160
  ) {
    return null;
  }

  const record: NormalizedGameRecord = {
    externalId:
      typeof value.externalId === "string" && value.externalId.trim().length > 0
        ? value.externalId.trim().slice(0, 200)
        : `${entityType}:${name.toLocaleLowerCase("en-US")}`,
    entityType,
    name,
  };

  if (entityType === "WEAPON") {
    if (
      typeof value.weaponClass !== "string" ||
      !weaponClasses[gameSlug].includes(value.weaponClass)
    ) {
      return null;
    }
    record.weaponClass = value.weaponClass;
  }

  if (entityType === "ATTACHMENT") {
    if (
      typeof value.attachmentSlot !== "string" ||
      !attachmentSlots.some((slot) => slot === value.attachmentSlot)
    ) {
      return null;
    }
    record.attachmentSlot = value.attachmentSlot;
  }

  if (value.changeType !== undefined) {
    if (
      !isChangeType(value.changeType)
    ) {
      return null;
    }
    record.changeType = value.changeType;
  }

  if (value.previousValue !== undefined) {
    if (!isJsonScalar(value.previousValue)) {
      return null;
    }
    record.previousValue = value.previousValue;
  }

  if (value.proposedValue !== undefined) {
    if (!isJsonScalar(value.proposedValue)) {
      return null;
    }
    record.proposedValue = value.proposedValue;
  }

  return record;
}

export function validateGameDataRecord(
  gameSlug: IntelGameSlug,
  source: GameDataSourceConfiguration,
  value: unknown,
  authorization?: SourceAuthorization,
): GuardrailResult {
  const rightsStatus = authorization?.rightsStatus ?? "UNVERIFIED";
  if (!authorization || authorization.rightsConfirmed !== true) {
    return {
      outcome: "QUARANTINE",
      reason: `SOURCE_RIGHTS_NOT_CONFIRMED: ${rightsStatus}`,
      record: null,
    };
  }

  const record = normalizedRecord(gameSlug, value);

  if (nonCommercialLicense(source.licenseType)) {
    return {
      outcome: "QUARANTINE",
      reason: `NON_COMMERCIAL_LICENSE: ${source.licenseType}`,
      record,
    };
  }
  if (
    !source.licenseReviewed ||
    source.licenseType === "UNREVIEWED" ||
    source.licenseType.trim().length === 0
  ) {
    return {
      outcome: "QUARANTINE",
      reason: "LICENSE_NOT_REVIEWED",
      record,
    };
  }
  if (!source.commercialUseAllowed) {
    return {
      outcome: "QUARANTINE",
      reason: "COMMERCIAL_USE_NOT_ALLOWED",
      record,
    };
  }
  if (!record) {
    return {
      outcome: "QUARANTINE",
      reason: "SCHEMA_OR_PLAUSIBILITY_CHECK_FAILED",
      record: null,
    };
  }

  return { outcome: "AUTO_PUBLISHED", record };
}

export function validateFortniteMetadataRecord(
  source: GameDataSourceConfiguration,
  value: unknown,
  authorization?: SourceAuthorization,
): GuardrailResult {
  if (!isRecord(value) || typeof value.kind !== "string") {
    return {
      outcome: "QUARANTINE",
      reason: "FORTNITE_RECORD_SCHEMA_INVALID",
      record: null,
    };
  }

  const recordKind = value.kind;
  if (recordKind === "MAP_POI") {
    if (!isLocalizedText(value.names, 160)) {
      return {
        outcome: "QUARANTINE",
        reason: "FORTNITE_POI_NAME_INVALID",
        record: null,
      };
    }
    if (
      !isRecord(value.location) ||
      typeof value.location.x !== "number" ||
      !Number.isFinite(value.location.x) ||
      Math.abs(value.location.x) > 1_000_000 ||
      typeof value.location.y !== "number" ||
      !Number.isFinite(value.location.y) ||
      Math.abs(value.location.y) > 1_000_000
    ) {
      return {
        outcome: "QUARANTINE",
        reason: "FORTNITE_POI_COORDINATES_INVALID",
        record: null,
      };
    }
  } else if (recordKind === "BR_NEWS") {
    if (
      !isLocalizedText(value.title, 300) ||
      !isLocalizedText(value.body, 10_000)
    ) {
      return {
        outcome: "QUARANTINE",
        reason: "FORTNITE_NEWS_TEXT_INVALID",
        record: null,
      };
    }
    if (
      typeof value.date !== "string" ||
      Number.isNaN(Date.parse(value.date))
    ) {
      return {
        outcome: "QUARANTINE",
        reason: "FORTNITE_NEWS_DATE_INVALID",
        record: null,
      };
    }
  } else if (recordKind === "PLAYLIST") {
    if (
      !isLocalizedText(value.playlistName, 160) ||
      !isLocalizedText(value.playlistDescription, 1000)
    ) {
      return {
        outcome: "QUARANTINE",
        reason: "FORTNITE_PLAYLIST_TEXT_INVALID",
        record: null,
      };
    }
    if (
      typeof value.maxPlayers !== "number" ||
      !Number.isSafeInteger(value.maxPlayers) ||
      value.maxPlayers < 1 ||
      value.maxPlayers > 200
    ) {
      return {
        outcome: "QUARANTINE",
        reason: "FORTNITE_PLAYLIST_PLAYER_COUNT_INVALID",
        record: null,
      };
    }
    if (
      !Array.isArray(value.modes) ||
      value.modes.length === 0 ||
      !value.modes.every(
        (mode) =>
          typeof mode === "string" &&
          fortnitePlaylistModes.some((knownMode) => knownMode === mode),
      )
    ) {
      return {
        outcome: "QUARANTINE",
        reason: "FORTNITE_PLAYLIST_MODE_INVALID",
        record: null,
      };
    }
  } else {
    return {
      outcome: "QUARANTINE",
      reason: "FORTNITE_RECORD_KIND_INVALID",
      record: null,
    };
  }

  return validateGameDataRecord(
    "fortnite",
    source,
    {
      externalId: value.externalId,
      entityType: value.entityType,
      name: value.name,
    },
    authorization,
  );
}
