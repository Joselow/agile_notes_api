import { createNote } from "./noteService.js";
import { NOTE_TYPE, NOTE_TYPE_OPTIONS, type NoteTypeT } from "../constants/noteType.js";
import type { NoteCategoryKey } from "../constants/noteCategory.js";
import { isCompletableCategory, normalizeCategory, parseExternalNoteContent } from "../helpers/noteCategory.js";
import { isAppOrigin, normalizeNoteOrigin } from "../helpers/noteOrigin.js";
import { BadRequestError400 } from "../errors/BadRequestError400.js";
import { InternalServerError505 } from "../errors/InternalServerError505.js";

export type RegisterNoteInput = {
  type: unknown;
  content: unknown;
  category?: unknown;
  is_completed?: unknown;
  origin?: unknown;
};

function isNoteType(type: unknown): type is NoteTypeT {
  return typeof type === "string" && NOTE_TYPE_OPTIONS.includes(type);
}

export async function registerExternalNote(input: RegisterNoteInput) {
  const { type, content, category, is_completed, origin } = input;

  if (!type || content === undefined || content === "") {
    throw new BadRequestError400("Type and content are required");
  }

  if (!isNoteType(type)) {
    throw new BadRequestError400(
      "Invalid note type, the options are: " + NOTE_TYPE_OPTIONS.join(", "),
    );
  }

  const noteType = NOTE_TYPE[type];
  const defaultUserId = process.env.DEFAULT_USER_ID;

  if (!defaultUserId) {
    throw new InternalServerError505("User not provided");
  }

  const originVal = normalizeNoteOrigin(origin);

  let finalContent = String(content);
  let cat: NoteCategoryKey;

  if (isAppOrigin(originVal)) {
    cat = normalizeCategory(category as string | undefined);
  } else {
    const parsed = parseExternalNoteContent(finalContent);
    finalContent = parsed.content;
    cat = parsed.category;
  }

  const completed = isCompletableCategory(cat) ? Boolean(is_completed) : false;

  return createNote({
    user_id: Number(defaultUserId),
    type: noteType.id,
    content: finalContent,
    category: cat,
    is_completed: completed,
    origin: originVal,
  });
}
