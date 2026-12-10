export type WeaponClass = "AR" | "SMG" | "SNIPER";
export type MetaTier = "TOP_META" | "META" | "CONTENDER";
export type ImpactType = "BUFF" | "NERF" | "ADJUSTED";
export type BuildMode = "CASUAL" | "COMPETITIVE";
export type AttachmentSlot =
  | "MUZZLE"
  | "BARREL"
  | "UNDERBARREL"
  | "MAGAZINE"
  | "GRIP_OR_OPTIC";
export type AttachmentCategory =
  | "STANDARD"
  | "APEX"
  | "CONVERSION_KIT"
  | "AFTERMARKET";

export interface LocalizedText {
  de: string;
  en: string;
}

export interface MetaAttachment {
  slot: AttachmentSlot;
  name: LocalizedText;
  attachmentCategory?: AttachmentCategory;
}

export interface EditorialBuild {
  mode: BuildMode;
  title: LocalizedText;
  buildType: "EDITORIAL";
  attachments: readonly MetaAttachment[];
  shareCode: string;
  stats: {
    ttkMs: number;
    adsMs: number;
    effectiveRangeM: number;
    recoilRating: number;
  };
}

export interface LatestImpact {
  impactType: ImpactType;
  patchId: string;
  versionLabel: string;
  sequenceNumber: number;
  summary: LocalizedText;
}

export interface MetaWeapon {
  id: string;
  slug: string;
  name: string;
  weaponClass: WeaponClass;
  tier: MetaTier;
  latestImpact: LatestImpact | null;
  editorialBuilds: Record<BuildMode, EditorialBuild>;
}

export interface WarzoneMetaCatalog {
  source: "CURATED_SEED";
  weapons: readonly MetaWeapon[];
}

const attachmentSlots: readonly AttachmentSlot[] = [
  "MUZZLE",
  "BARREL",
  "UNDERBARREL",
  "MAGAZINE",
  "GRIP_OR_OPTIC",
];

function localized(de: string, en: string): LocalizedText {
  return { de, en };
}

function attachments(
  names: Record<AttachmentSlot, LocalizedText>,
): readonly MetaAttachment[] {
  return attachmentSlots.map((slot) => ({
    slot,
    name: names[slot],
    attachmentCategory: "STANDARD" as const,
  }));
}

function editorialBuild(
  mode: BuildMode,
  title: LocalizedText,
  shareCode: string,
  stats: EditorialBuild["stats"],
  attachmentNames: Record<AttachmentSlot, LocalizedText>,
): EditorialBuild {
  return {
    mode,
    title,
    buildType: "EDITORIAL",
    attachments: attachments(attachmentNames),
    shareCode,
    stats,
  };
}

function buildPair(
  casual: EditorialBuild,
  competitive: EditorialBuild,
): Record<BuildMode, EditorialBuild> {
  return { CASUAL: casual, COMPETITIVE: competitive };
}

export const WARZONE_META_CATALOG: WarzoneMetaCatalog = {
  source: "CURATED_SEED",
  weapons: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      slug: "xm4",
      name: "XM4",
      weaponClass: "AR",
      tier: "TOP_META",
      latestImpact: null,
      editorialBuilds: buildPair(
        editorialBuild(
          "CASUAL",
          localized("Stabiler Allrounder", "Stable all-rounder"),
          "WX-XM4-CAS-01",
          { ttkMs: 280, adsMs: 250, effectiveRangeM: 38, recoilRating: 7.8 },
          {
            MUZZLE: localized("Schalldämpfer", "Suppressor"),
            BARREL: localized("Verstärkter Lauf", "Reinforced Barrel"),
            UNDERBARREL: localized(
              "Vertikaler Vordergriff",
              "Vertical Foregrip",
            ),
            MAGAZINE: localized(
              "Erweitertes Magazin I",
              "Extended Mag I",
            ),
            GRIP_OR_OPTIC: localized("Kommando-Griff", "Commando Grip"),
          },
        ),
        editorialBuild(
          "COMPETITIVE",
          localized("Präzisions-Setup", "Precision setup"),
          "WX-XM4-CMP-01",
          { ttkMs: 255, adsMs: 215, effectiveRangeM: 42, recoilRating: 8.2 },
          {
            MUZZLE: localized("Kompensator", "Compensator"),
            BARREL: localized("Verstärkter Lauf", "Reinforced Barrel"),
            UNDERBARREL: localized(
              "Vertikaler Vordergriff",
              "Vertical Foregrip",
            ),
            MAGAZINE: localized(
              "Erweitertes Magazin II",
              "Extended Mag II",
            ),
            GRIP_OR_OPTIC: localized("Kommando-Griff", "Commando Grip"),
          },
        ),
      ),
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      slug: "gpr-91",
      name: "GPR 91",
      weaponClass: "AR",
      tier: "META",
      latestImpact: null,
      editorialBuilds: buildPair(
        editorialBuild(
          "CASUAL",
          localized("Reichweiten-Kontrolle", "Range control"),
          "WX-GPR91-CAS-01",
          { ttkMs: 300, adsMs: 260, effectiveRangeM: 40, recoilRating: 7.2 },
          {
            MUZZLE: localized("Kompensator", "Compensator"),
            BARREL: localized("Langer Lauf", "Long Barrel"),
            UNDERBARREL: localized("Ranger-Vordergriff", "Ranger Foregrip"),
            MAGAZINE: localized(
              "Erweitertes Magazin I",
              "Extended Mag I",
            ),
            GRIP_OR_OPTIC: localized("Kommando-Griff", "Commando Grip"),
          },
        ),
        editorialBuild(
          "COMPETITIVE",
          localized("Schnelles Zielbild", "Fast target acquisition"),
          "WX-GPR91-CMP-01",
          { ttkMs: 282, adsMs: 230, effectiveRangeM: 45, recoilRating: 7.6 },
          {
            MUZZLE: localized("Kompensator", "Compensator"),
            BARREL: localized("Verstärkter Lauf", "Reinforced Barrel"),
            UNDERBARREL: localized("Ranger-Vordergriff", "Ranger Foregrip"),
            MAGAZINE: localized(
              "Erweitertes Magazin II",
              "Extended Mag II",
            ),
            GRIP_OR_OPTIC: localized("Schnellzieh-Griff", "Quickdraw Grip"),
          },
        ),
      ),
    },
    {
      id: "00000000-0000-4000-8000-000000000003",
      slug: "jackal-pdw",
      name: "Jackal PDW",
      weaponClass: "SMG",
      tier: "TOP_META",
      latestImpact: null,
      editorialBuilds: buildPair(
        editorialBuild(
          "CASUAL",
          localized("Mobiler Nahkampf", "Mobile close-range"),
          "WX-JACKAL-CAS-01",
          { ttkMs: 245, adsMs: 205, effectiveRangeM: 24, recoilRating: 7.2 },
          {
            MUZZLE: localized("Schalldämpfer", "Suppressor"),
            BARREL: localized("Langer Lauf", "Long Barrel"),
            UNDERBARREL: localized("Ranger-Vordergriff", "Ranger Foregrip"),
            MAGAZINE: localized(
              "Erweitertes Magazin I",
              "Extended Mag I",
            ),
            GRIP_OR_OPTIC: localized("Ergonomischer Griff", "Ergonomic Grip"),
          },
        ),
        editorialBuild(
          "COMPETITIVE",
          localized("Aggressiver Push", "Aggressive push"),
          "WX-JACKAL-CMP-01",
          { ttkMs: 225, adsMs: 185, effectiveRangeM: 26, recoilRating: 7.5 },
          {
            MUZZLE: localized("Kompensator", "Compensator"),
            BARREL: localized("Verstärkter Lauf", "Reinforced Barrel"),
            UNDERBARREL: localized("Leichter Vordergriff", "Light Foregrip"),
            MAGAZINE: localized(
              "Erweitertes Magazin II",
              "Extended Mag II",
            ),
            GRIP_OR_OPTIC: localized("Schnellzieh-Griff", "Quickdraw Grip"),
          },
        ),
      ),
    },
    {
      id: "00000000-0000-4000-8000-000000000004",
      slug: "pp-919",
      name: "PP-919",
      weaponClass: "SMG",
      tier: "CONTENDER",
      latestImpact: null,
      editorialBuilds: buildPair(
        editorialBuild(
          "CASUAL",
          localized("Großes Magazin", "High-capacity magazine"),
          "WX-PP919-CAS-01",
          { ttkMs: 300, adsMs: 250, effectiveRangeM: 27, recoilRating: 8.5 },
          {
            MUZZLE: localized("Schalldämpfer", "Suppressor"),
            BARREL: localized("Gain-Twist-Lauf", "Gain-Twist Barrel"),
            UNDERBARREL: localized(
              "Vertikaler Vordergriff",
              "Vertical Foregrip",
            ),
            MAGAZINE: localized("Schnellmagazin II", "Fast Mag II"),
            GRIP_OR_OPTIC: localized("Ergonomischer Griff", "Ergonomic Grip"),
          },
        ),
        editorialBuild(
          "COMPETITIVE",
          localized("Kontrollierter Sprint", "Controlled sprint"),
          "WX-PP919-CMP-01",
          { ttkMs: 285, adsMs: 220, effectiveRangeM: 30, recoilRating: 8.7 },
          {
            MUZZLE: localized("Kompensator", "Compensator"),
            BARREL: localized("Verstärkter Lauf", "Reinforced Barrel"),
            UNDERBARREL: localized("Leichter Vordergriff", "Light Foregrip"),
            MAGAZINE: localized("Schnellmagazin I", "Fast Mag I"),
            GRIP_OR_OPTIC: localized("Schnellzieh-Griff", "Quickdraw Grip"),
          },
        ),
      ),
    },
    {
      id: "00000000-0000-4000-8000-000000000005",
      slug: "kar98k",
      name: "Kar98k",
      weaponClass: "SNIPER",
      tier: "META",
      latestImpact: null,
      editorialBuilds: buildPair(
        editorialBuild(
          "CASUAL",
          localized("Präzisions-Visier", "Precision optic"),
          "WX-KAR98K-CAS-01",
          { ttkMs: 620, adsMs: 420, effectiveRangeM: 65, recoilRating: 6.8 },
          {
            MUZZLE: localized("Schalldämpfer", "Suppressor"),
            BARREL: localized("Präzisionslauf", "Precision Barrel"),
            UNDERBARREL: localized("Leichtes Zweibein", "Light Bipod"),
            MAGAZINE: localized("Schnellmagazin", "Fast Mag"),
            GRIP_OR_OPTIC: localized("Präzisions-Zielfernrohr", "Precision Scope"),
          },
        ),
        editorialBuild(
          "COMPETITIVE",
          localized("Schneller Repeater", "Fast follow-up shots"),
          "WX-KAR98K-CMP-01",
          { ttkMs: 560, adsMs: 380, effectiveRangeM: 72, recoilRating: 7.1 },
          {
            MUZZLE: localized("Kompensator", "Compensator"),
            BARREL: localized("Verstärkter Lauf", "Reinforced Barrel"),
            UNDERBARREL: localized("Leichtes Zweibein", "Light Bipod"),
            MAGAZINE: localized("Schnellmagazin", "Fast Mag"),
            GRIP_OR_OPTIC: localized("Schnell-Zielfernrohr", "Quick Scope"),
          },
        ),
      ),
    },
    {
      id: "00000000-0000-4000-8000-000000000006",
      slug: "c9",
      name: "C9",
      weaponClass: "SMG",
      tier: "META",
      latestImpact: null,
      editorialBuilds: buildPair(
        editorialBuild(
          "CASUAL",
          localized("Ausgewogener Einstieg", "Balanced starter"),
          "WX-C9-CAS-01",
          { ttkMs: 260, adsMs: 210, effectiveRangeM: 25, recoilRating: 7.6 },
          {
            MUZZLE: localized("Schalldämpfer", "Suppressor"),
            BARREL: localized("Verstärkter Lauf", "Reinforced Barrel"),
            UNDERBARREL: localized("Ranger-Vordergriff", "Ranger Foregrip"),
            MAGAZINE: localized(
              "Erweitertes Magazin I",
              "Extended Mag I",
            ),
            GRIP_OR_OPTIC: localized("Ergonomischer Griff", "Ergonomic Grip"),
          },
        ),
        editorialBuild(
          "COMPETITIVE",
          localized("Schneller Einstieg", "Fast entry"),
          "WX-C9-CMP-01",
          { ttkMs: 240, adsMs: 190, effectiveRangeM: 28, recoilRating: 8.0 },
          {
            MUZZLE: localized("Kompensator", "Compensator"),
            BARREL: localized("Langer Lauf", "Long Barrel"),
            UNDERBARREL: localized("Leichter Vordergriff", "Light Foregrip"),
            MAGAZINE: localized(
              "Erweitertes Magazin II",
              "Extended Mag II",
            ),
            GRIP_OR_OPTIC: localized("Schnellzieh-Griff", "Quickdraw Grip"),
          },
        ),
      ),
    },
  ],
};
