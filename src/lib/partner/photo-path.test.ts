import { describe, expect, it } from "vitest";
import { menuPhotoObjectPath } from "./photo-path";

const rid = "8062b4a0-9fb2-512e-a885-1d200a5cbdd6";

describe("menuPhotoObjectPath", () => {
  it("returns the object path of a bucket photo", () => {
    expect(
      menuPhotoObjectPath(
        `https://qvxqginaegdmhhzwmeaj.supabase.co/storage/v1/object/public/menu-images/${rid}/a1.webp`,
      ),
    ).toBe(`${rid}/a1.webp`);
  });

  it("ignores sample photos, other buckets and empty values", () => {
    expect(menuPhotoObjectPath("/sample/dishes/jumbo-koshary.webp")).toBeNull();
    expect(
      menuPhotoObjectPath(`https://x.supabase.co/storage/v1/object/public/avatars/${rid}/a1.webp`),
    ).toBeNull();
    expect(
      menuPhotoObjectPath(`https://x.supabase.co/storage/v1/object/public/menu-images/../a.webp`),
    ).toBeNull();
    expect(menuPhotoObjectPath(null)).toBeNull();
    expect(menuPhotoObjectPath("")).toBeNull();
  });
});
