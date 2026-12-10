import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsDefined,
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";
import type {
  AttachmentCategory,
  AttachmentSlot,
  BuildMode,
} from "./warzone-meta.seed";

const attachmentSlots: readonly AttachmentSlot[] = [
  "MUZZLE",
  "BARREL",
  "UNDERBARREL",
  "MAGAZINE",
  "GRIP_OR_OPTIC",
];

export class ShareLocalizedTextDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  de!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  en!: string;
}

export class ShareAttachmentDto {
  @IsIn(attachmentSlots)
  slot!: AttachmentSlot;

  @IsOptional()
  @IsIn(["STANDARD", "APEX", "CONVERSION_KIT", "AFTERMARKET"])
  attachmentCategory?: AttachmentCategory;

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => ShareLocalizedTextDto)
  name!: ShareLocalizedTextDto;
}

export class ValidateShareDto {
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(64)
  weaponSlug!: string;

  @IsIn(["CASUAL", "COMPETITIVE"])
  mode!: BuildMode;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  title!: string;

  @IsArray()
  @IsObject({ each: true })
  @ArrayMinSize(5)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => ShareAttachmentDto)
  attachments!: ShareAttachmentDto[];
}
