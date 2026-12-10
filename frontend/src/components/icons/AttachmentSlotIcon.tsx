import type { AttachmentSlot } from "@/lib/api";

interface AttachmentSlotIconProps {
  slot: AttachmentSlot;
}

const slotPaths: Record<AttachmentSlot, string> = {
  MUZZLE: "M4 10h13l3 2v4l-3 2H4V10Zm16 2h2v4h-2M7 10V7h5v3",
  BARREL: "M3 10h18v4H3zM6 14v3h12v-3M7 10V7h10v3",
  UNDERBARREL: "M3 9h18v4H3zM9 13l2 7h3l2-7",
  MAGAZINE: "M7 4h10v7H7zM8 11l2 9h4l2-9M9 7h6",
  GRIP_OR_OPTIC:
    "M4 8h7v4H4zM7 12v8M14 8h6v7h-6zM17 5v3M14 12h6",
};

export function AttachmentSlotIcon({ slot }: AttachmentSlotIconProps) {
  return (
    <svg
      aria-hidden="true"
      className="attachment-slot-icon"
      fill="none"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d={slotPaths[slot]}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}
