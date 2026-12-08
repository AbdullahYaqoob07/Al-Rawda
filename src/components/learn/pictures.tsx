import { Apple, BookOpen, Cat, DoorOpen, Droplet, House, Moon, Pencil, Sun, TreeDeciduous, type LucideIcon } from "lucide-react";
import type { PictureId } from "@/lib/types";

export const PICTURES: Record<PictureId, { Icon: LucideIcon; name: string }> = {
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
      <Icon className={className} aria-hidden="true" strokeWidth={1.6} />
    </span>
  ) : (
    <Icon className={className} aria-hidden="true" strokeWidth={1.6} />
  );
}
