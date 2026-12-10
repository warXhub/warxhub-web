import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  WARZONE_META_CATALOG,
  type BuildMode,
  type EditorialBuild,
  type MetaAttachment,
  type MetaWeapon,
  type WarzoneMetaCatalog,
} from "./warzone-meta.seed";
import type { ValidateShareDto } from "./validate-share.dto";

export interface ValidatedWarzoneShare {
  weapon: MetaWeapon;
  build: {
    mode: BuildMode;
    title: string;
    shareCode: string;
    attachments: readonly MetaAttachment[];
    stats: EditorialBuild["stats"];
  };
}

@Injectable()
export class CodService {
  getWarzoneMeta(): WarzoneMetaCatalog {
    return WARZONE_META_CATALOG;
  }

  getWarzoneWeapon(slug: string): MetaWeapon {
    const weapon = WARZONE_META_CATALOG.weapons.find(
      (candidate) => candidate.slug === slug,
    );

    if (!weapon) {
      throw new NotFoundException("Warzone weapon was not found.");
    }

    return weapon;
  }

  validateWarzoneShare(payload: ValidateShareDto): ValidatedWarzoneShare {
    const weapon = this.getWarzoneWeapon(payload.weaponSlug);
    const editorialBuild = weapon.editorialBuilds[payload.mode];
    const expectedAttachments = new Map(
      editorialBuild.attachments.map((attachment) => [
        attachment.slot,
        attachment,
      ]),
    );
    const suppliedSlots = new Set(
      payload.attachments.map((attachment) => attachment.slot),
    );
    const attachmentsMatch =
      suppliedSlots.size === expectedAttachments.size &&
      payload.attachments.every((attachment) => {
        const expected = expectedAttachments.get(attachment.slot);
        return (
          expected !== undefined &&
          (attachment.attachmentCategory ?? "STANDARD") ===
            (expected.attachmentCategory ?? "STANDARD") &&
          attachment.name.de === expected.name.de &&
          attachment.name.en === expected.name.en
        );
      });

    if (!attachmentsMatch) {
      throw new BadRequestException(
        "Share attachments do not match the selected weapon build.",
      );
    }

    const title = payload.title
      .replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
      .trim();

    if (title.length === 0) {
      throw new BadRequestException("Share title must not be empty.");
    }

    return {
      weapon,
      build: {
        mode: payload.mode,
        title,
        shareCode: editorialBuild.shareCode,
        attachments: editorialBuild.attachments,
        stats: editorialBuild.stats,
      },
    };
  }
}
