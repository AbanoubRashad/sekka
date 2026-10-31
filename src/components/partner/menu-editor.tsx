"use client";

import { startTransition, useId, useRef, useState, useTransition, type ComponentProps } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, ImagePlus, Pencil, Plus, Star, Trash2 } from "lucide-react";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  deleteCategory,
  deleteMenuItem,
  saveCategory,
  saveMenuItem,
  setItemAvailability,
} from "@/lib/partner/actions";
import type { PartnerCategory, PartnerMenuItem } from "@/lib/partner/data";
import { uploadMenuPhoto } from "@/lib/partner/upload-photo";
import { formatEGP } from "@/lib/format";
import { cn, fill } from "@/lib/utils";
import { EditorDialog } from "./editor-dialog";
import { OptionGroupsDialog } from "./option-groups-dialog";

type T = Dictionary["partner"];
type ET = T["editor"];
type Restaurant = { id: string; slug: string; cover: string | null };

type Editing =
  | { kind: "item"; categoryId: string; item: PartnerMenuItem | null }
  | { kind: "options"; item: PartnerMenuItem }
  | { kind: "category"; category: PartnerCategory | null }
  | null;

/** The partner's menu: availability switches plus a full editor for items, categories and photos. */
export function MenuEditor({
  restaurant,
  menu,
  locale,
  t,
}: {
  restaurant: Restaurant;
  menu: PartnerCategory[];
  locale: Locale;
  t: T;
}) {
  const e = t.editor;
  const [editing, setEditing] = useState<Editing>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const name = (x: { nameAr: string; nameEn: string }) => (locale === "ar" ? x.nameAr : x.nameEn);

  function done(message: string) {
    setEditing(null);
    setNotice(message);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 text-sm text-muted">{t.menuHint}</p>
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/${locale}/r/${restaurant.slug}`} target="_blank">
            <ExternalLink aria-hidden="true" className="size-4" />
            {e.viewPage}
          </Link>
        </Button>
        <Button variant="dark" size="sm" onClick={() => setEditing({ kind: "category", category: null })}>
          <Plus aria-hidden="true" className="size-4" />
          {e.addCategory}
        </Button>
      </div>

      <p
        role="status"
        className={cn("rounded-button bg-mint-soft p-3 text-sm font-bold text-mint-ink", !notice && "hidden")}
      >
        {notice}
      </p>

      {menu.map((c) => (
        <section
          key={c.id}
          aria-labelledby={`cat-${c.id}`}
          className="rounded-card border-2 border-line bg-card p-4"
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 id={`cat-${c.id}`} className="me-auto text-lg font-extrabold">
              {name(c)}
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label={fill(e.editLabel, { name: name(c) })}
              onClick={() => setEditing({ kind: "category", category: c })}
            >
              <Pencil aria-hidden="true" className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditing({ kind: "item", categoryId: c.id, item: null })}
            >
              <Plus aria-hidden="true" className="size-4" />
              {e.addItem}
            </Button>
          </div>
          {c.items.length ? (
            <ul className="grid gap-2 md:grid-cols-2">
              {c.items.map((i) => (
                <ItemRow
                  key={i.id}
                  item={i}
                  cover={restaurant.cover}
                  locale={locale}
                  t={t}
                  onEdit={() => setEditing({ kind: "item", categoryId: c.id, item: i })}
                />
              ))}
            </ul>
          ) : (
            <p className="rounded-button border-2 border-dashed border-line p-5 text-center text-sm text-muted">
              {e.emptyCategory}
            </p>
          )}
        </section>
      ))}

      {editing?.kind === "item" ? (
        <ItemDialog
          key={editing.item?.id ?? `new-${editing.categoryId}`}
          restaurantId={restaurant.id}
          categoryId={editing.categoryId}
          categoryName={name(menu.find((c) => c.id === editing.categoryId) ?? { nameAr: "", nameEn: "" })}
          item={editing.item}
          locale={locale}
          e={e}
          onClose={() => setEditing(null)}
          onDone={() => done(e.saved)}
          onEditOptions={
            editing.item ? () => setEditing({ kind: "options", item: editing.item! }) : undefined
          }
        />
      ) : null}
      {editing?.kind === "options" ? (
        <OptionGroupsDialog
          key={editing.item.id}
          restaurantId={restaurant.id}
          item={editing.item}
          locale={locale}
          e={e}
          onClose={() => setEditing(null)}
          onDone={() => done(e.saved)}
        />
      ) : null}
      {editing?.kind === "category" ? (
        <CategoryDialog
          key={editing.category?.id ?? "new"}
          restaurantId={restaurant.id}
          category={editing.category}
          e={e}
          onClose={() => setEditing(null)}
          onDone={() => done(e.saved)}
        />
      ) : null}
    </div>
  );
}

function ItemRow({
  item,
  cover,
  locale,
  t,
  onEdit,
}: {
  item: PartnerMenuItem;
  cover: string | null;
  locale: Locale;
  t: T;
  onEdit: () => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [override, setOverride] = useState<boolean | null>(null);
  const available = override ?? item.available;
  const name = locale === "ar" ? item.nameAr : item.nameEn;
  const photo = item.image ?? cover;

  function toggle() {
    const next = !available;
    setOverride(next);
    start(async () => {
      const res = await setItemAvailability({ itemId: item.id, available: next });
      if (!res.ok) setOverride(!next);
      router.refresh();
    });
  }

  return (
    <li
      className={cn(
        "flex items-center gap-3 rounded-button border-2 p-2.5",
        available ? "border-line" : "border-pink bg-pink-soft/50",
      )}
    >
      <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-paper">
        {photo ? (
          <Image
            src={photo}
            alt=""
            fill
            sizes="56px"
            className={cn("object-cover", !item.image && "opacity-40 grayscale")}
          />
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("flex items-center gap-1 font-bold", !available && "line-through decoration-2")}>
          <span className="truncate">{name}</span>
          {item.popular ? (
            <Star aria-label={t.editor.popular} className="size-4 shrink-0 fill-butter text-violet" />
          ) : null}
        </span>
        <span className="text-sm text-muted">{formatEGP(item.price, locale)}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={available}
        aria-label={name}
        disabled={pending}
        onClick={toggle}
        className={cn(
          "h-11 shrink-0 rounded-full px-3 text-sm font-bold",
          available ? "bg-mint text-violet" : "bg-pink text-white",
        )}
      >
        {available ? t.available : t.soldOut}
      </button>
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label={fill(t.editor.editLabel, { name })}>
        <Pencil aria-hidden="true" className="size-4" />
      </Button>
    </li>
  );
}

function ItemDialog({
  restaurantId,
  categoryId,
  categoryName,
  item,
  locale,
  e,
  onClose,
  onDone,
  onEditOptions,
}: {
  restaurantId: string;
  categoryId: string;
  categoryName: string;
  item: PartnerMenuItem | null;
  locale: Locale;
  e: ET;
  onClose: () => void;
  onDone: () => void;
  /** Existing items only: switch to the sizes-and-extras dialog. */
  onEditOptions?: () => void;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const photoHintId = useId();
  const [image, setImage] = useState<string | null>(item?.image ?? null);
  const [popular, setPopular] = useState(item?.popular ?? false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();
  const title = item
    ? fill(e.editItem, { name: locale === "ar" ? item.nameAr : item.nameEn })
    : fill(e.newItem, { category: categoryName });

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      setImage(await uploadMenuPhoto(file, restaurantId));
    } catch {
      setError(e.uploadFailed);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function submit(form: FormData) {
    const price = Math.round(Number(String(form.get("price") ?? "").replace(",", ".")) * 100);
    if (!Number.isFinite(price) || price < 0) return setError(e.invalid);
    setError(null);
    start(async () => {
      const res = await saveMenuItem({
        id: item?.id,
        restaurantId,
        categoryId,
        nameAr: String(form.get("nameAr") ?? ""),
        nameEn: String(form.get("nameEn") ?? ""),
        descriptionAr: String(form.get("descriptionAr") ?? ""),
        descriptionEn: String(form.get("descriptionEn") ?? ""),
        price,
        popular,
        image,
      });
      if (!res.ok) return setError(res.error === "invalid" ? e.invalid : e.failed);
      // close together with the refreshed menu, so reopening never shows stale data
      startTransition(() => {
        router.refresh();
        onDone();
      });
    });
  }

  function remove() {
    if (!item) return;
    if (!confirmDelete) return setConfirmDelete(true);
    start(async () => {
      const res = await deleteMenuItem({ id: item.id, restaurantId });
      if (!res.ok) return setError(e.failed);
      // close together with the refreshed menu, so reopening never shows stale data
      startTransition(() => {
        router.refresh();
        onDone();
      });
    });
  }

  return (
    <EditorDialog title={title} closeLabel={e.cancel} onClose={onClose}>
      <form action={submit} className="flex flex-col gap-4">
        {/* photo */}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">{e.photo}</span>
          <div className="flex items-center gap-4">
            <span className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-card border-2 border-dashed border-violet bg-paper">
              {image ? (
                <Image src={image} alt="" fill sizes="96px" className="object-cover" />
              ) : (
                <span className="px-2 text-center text-xs text-muted">{e.noPhoto}</span>
              )}
              {uploading ? (
                <span className="absolute inset-0 animate-pulse bg-violet/30 motion-reduce:animate-none" />
              ) : null}
            </span>
            <div className="flex flex-col items-start gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                // opened by the visible button below; hidden so screen readers don't hear two buttons
                hidden
                tabIndex={-1}
                onChange={(ev) => pickPhoto(ev.target.files?.[0])}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                aria-describedby={photoHintId}
              >
                <ImagePlus aria-hidden="true" className="size-4" />
                {uploading ? e.uploading : image ? e.changePhoto : e.uploadPhoto}
              </Button>
              {image ? (
                <Button type="button" variant="ghost" size="sm" onClick={() => setImage(null)}>
                  {e.removePhoto}
                </Button>
              ) : null}
              <span id={photoHintId} className="text-xs text-muted">
                {e.photoHint}
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={e.nameAr}
            name="nameAr"
            defaultValue={item?.nameAr}
            required
            maxLength={80}
            dir="rtl"
            lang="ar"
          />
          <Input
            label={e.nameEn}
            name="nameEn"
            defaultValue={item?.nameEn}
            required
            maxLength={80}
            dir="ltr"
            lang="en"
          />
        </div>
        <TextArea
          label={e.descriptionAr}
          name="descriptionAr"
          defaultValue={item?.descriptionAr}
          dir="rtl"
          lang="ar"
        />
        <TextArea
          label={e.descriptionEn}
          name="descriptionEn"
          defaultValue={item?.descriptionEn}
          dir="ltr"
          lang="en"
        />
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <Input
            label={e.price}
            name="price"
            inputMode="decimal"
            required
            pattern="[0-9]+([.,][0-9]{1,2})?"
            defaultValue={item ? String(item.price / 100) : ""}
            dir="ltr"
          />
          <label className="flex h-13 cursor-pointer items-center gap-3 rounded-button border-2 border-line px-4 has-[:checked]:border-violet has-[:checked]:bg-butter">
            <input
              type="checkbox"
              checked={popular}
              onChange={(ev) => setPopular(ev.target.checked)}
              className="size-5 accent-[var(--violet)]"
            />
            <Star aria-hidden="true" className={cn("size-5", popular && "fill-violet")} />
            <span className="font-bold">{e.popular}</span>
          </label>
        </div>

        {item && onEditOptions ? (
          <div className="flex flex-wrap items-center gap-3 rounded-button border-2 border-line p-3">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold">{e.options}</span>
              <span className="text-sm text-muted">
                {item.optionGroups.length
                  ? item.optionGroups.map((g) => (locale === "ar" ? g.nameAr : g.nameEn)).join(" · ")
                  : e.noOptions}
              </span>
            </span>
            <Button type="button" variant="outline" size="sm" onClick={onEditOptions}>
              {e.editOptions}
            </Button>
          </div>
        ) : null}

        <p
          role="alert"
          className={cn(
            "rounded-button bg-pink-soft p-3 text-sm font-semibold text-pink-ink",
            !error && "hidden",
          )}
        >
          {error}
        </p>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending || uploading}>
            {pending ? e.saving : e.save}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            {e.cancel}
          </Button>
          {item ? (
            <Button
              type="button"
              variant={confirmDelete ? "danger" : "ghost"}
              onClick={remove}
              disabled={pending}
              className="ms-auto"
            >
              <Trash2 aria-hidden="true" className="size-4" />
              {confirmDelete ? e.confirmDelete : e.delete}
            </Button>
          ) : null}
        </div>
      </form>
    </EditorDialog>
  );
}

function CategoryDialog({
  restaurantId,
  category,
  e,
  onClose,
  onDone,
}: {
  restaurantId: string;
  category: PartnerCategory | null;
  e: ET;
  onClose: () => void;
  onDone: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(form: FormData) {
    start(async () => {
      const res = await saveCategory({
        id: category?.id,
        restaurantId,
        nameAr: String(form.get("nameAr") ?? ""),
        nameEn: String(form.get("nameEn") ?? ""),
      });
      if (!res.ok) return setError(res.error === "invalid" ? e.invalid : e.failed);
      // close together with the refreshed menu, so reopening never shows stale data
      startTransition(() => {
        router.refresh();
        onDone();
      });
    });
  }

  function remove() {
    if (!category) return;
    if (category.items.length) return setError(e.categoryNotEmpty);
    start(async () => {
      const res = await deleteCategory({ id: category.id, restaurantId });
      if (!res.ok) return setError(res.error === "not_empty" ? e.categoryNotEmpty : e.failed);
      // close together with the refreshed menu, so reopening never shows stale data
      startTransition(() => {
        router.refresh();
        onDone();
      });
    });
  }

  return (
    <EditorDialog title={category ? e.editCategory : e.addCategory} closeLabel={e.cancel} onClose={onClose}>
      <form action={submit} className="flex flex-col gap-4">
        <Input
          label={e.nameAr}
          name="nameAr"
          defaultValue={category?.nameAr}
          required
          maxLength={60}
          dir="rtl"
          lang="ar"
        />
        <Input
          label={e.nameEn}
          name="nameEn"
          defaultValue={category?.nameEn}
          required
          maxLength={60}
          dir="ltr"
          lang="en"
        />
        <p
          role="alert"
          className={cn(
            "rounded-button bg-pink-soft p-3 text-sm font-semibold text-pink-ink",
            !error && "hidden",
          )}
        >
          {error}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? e.saving : e.save}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            {e.cancel}
          </Button>
          {category ? (
            <Button type="button" variant="ghost" onClick={remove} disabled={pending} className="ms-auto">
              <Trash2 aria-hidden="true" className="size-4" />
              {e.deleteCategory}
            </Button>
          ) : null}
        </div>
      </form>
    </EditorDialog>
  );
}

function TextArea({ label, ...props }: { label: string } & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={240}
        className="rounded-button border-2 border-line bg-card p-3 text-base focus:border-violet focus:outline-none"
        {...props}
      />
    </div>
  );
}
