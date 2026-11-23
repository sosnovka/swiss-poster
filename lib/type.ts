/** Four roles, two or three sizes each. A poster never invents a size between them. */
export const TYPE_ROLES = {
  display: [48, 64, 84],
  title: [21, 28, 36],
  text: [16, 21],
  note: [13, 16],
} as const;

export type TypeRole = keyof typeof TYPE_ROLES;

export function chooseTypeSize(
  role: TypeRole,
  width: number,
  height: number,
  text: string,
  leading: number,
): number {
  const steps = [...TYPE_ROLES[role]].sort((left, right) => right - left);
  const chars = Math.max(1, Array.from(text).length);
  for (const font of steps) {
    const line = Math.max(1, Math.floor(font * leading));
    if (line > height) continue;
    const perLine = Math.max(1, Math.floor(width / (font * 0.62)));
    const needed = Math.ceil(chars / perLine);
    if (needed <= Math.floor(height / line)) return font;
  }
  return steps[steps.length - 1];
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
