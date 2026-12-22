import { BookOpen, Cat, DoorOpen, Droplet, House, Moon, Pencil, Sun, TreeDeciduous } from "@/components/ui/icons";
import type { PictureId } from "@/lib/types";

function Apple({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" stroke="#75361f">
      <path fill="#ec8464" d="M24 15C5 4 2 27 13 41q4 5 11 1 7 4 11-1C46 27 43 4 24 15Z" />
      <path d="M24 16q0-8-5-12" fill="none" />
      <path d="M24 12Q25 2 37 3 35 13 24 12Z" fill="#80b785" stroke="#174b33" />
      <path d="M12 25q0-5 4-6" stroke="#fff2d6" fill="none" />
    </svg>
  );
}

type PictureIcon = React.ComponentType<{ className?: string }>;

export const PICTURES: Record<PictureId, { Icon: PictureIcon; name: string }> = {
  book: { Icon: BookOpen, name: "book" },
  pencil: { Icon: Pencil, name: "pencil" },
  door: { Icon: DoorOpen, name: "door" },
  house: { Icon: House, name: "house" },
  sun: { Icon: Sun, name: "sun" },
  moon: { Icon: Moon, name: "moon" },
  cat: { Icon: Cat, name: "cat" },
  apple: { Icon: Apple, name: "apple" },
  tree: { Icon: TreeDeciduous, name: "tree" },
  water: { Icon: Droplet, name: "water" },
};

export function Picture({ id, className, label }: { id: PictureId; className?: string; label?: string }) {
  const { Icon, name } = PICTURES[id];
  return label ? (
    <span role="img" aria-label={label ?? `Picture of a ${name}`} className="inline-flex">
      <Icon className={className} aria-hidden="true" />
    </span>
  ) : (
    <Icon className={className} aria-hidden="true" />
  );
}
