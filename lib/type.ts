/** Four sizes for the whole poster. Every role has exactly one. */
export const TYPE_ROLES = {
  display: [84],
  title: [28],
  text: [16],
  note: [13],
} as const;

/**
 * The body line is the module of the grid.
 * A text line is one unit, a title line is two, a display line is four.
 */
export const TEXT_LINE = 24;

export function lineUnit(role: TypeRole): number {
  if (role === "display") return TEXT_LINE * 4;
  if (role === "title") return TEXT_LINE * 2;
  return TEXT_LINE;
}

export type TypeRole = keyof typeof TYPE_ROLES;

export function chooseTypeSize(role: TypeRole, width: number, height: number, text: string, leading: number): number {
  void width;
  void height;
  void text;
  void leading;
  return TYPE_ROLES[role][0];
}

export function showKicker(text: string): string {
  return text;
}

export function showHeadline(text: string): string {
  return text;
}

export function showHeading(text: string): string {
  return text;
}
