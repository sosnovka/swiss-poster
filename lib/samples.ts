export type Sample = {
  id: string;
  label: string;
  text: string;
};

export const SQUARE = `The square at the end of the line still belongs to the people who wait there. Trams arrive on a two-minute headway after seven, and the clock on the pharmacy is three minutes fast, which everyone has agreed to ignore.

What changed last spring is the ground. The cobbles were lifted, numbered, and set back into a tighter bond so rain would leave toward the drains instead of the bakery door. A single row of lindens was added along the north edge, not as decoration, but to cut the west wind that used to push waiting riders into the traffic lane.

The city published a long report. Most of it can be said in three lines. Give the stop a roof. Keep the trees. Let the crossing stay level with the pavement so a wheeled bag, a stroller, and a handcart all meet the tram at the same height.

None of this is a landmark. It is a correction. The best public rooms are the ones you stop noticing once they work.`;

export const MANIFESTO = `A poster is an argument you can cross a street and still read. Use one typeface. Align everything to a grid you could redraw from memory. Prefer a primary color to a mood. If a shape does not clarify the message, it is ornament, and ornament leaves.

Say less, larger. Leave a margin that feels deliberate. Number the parts. The reader should know, in one glance, what matters, what supports it, and where the note ends.`;

export const MARKET = `# Night market, week twelve

The stall at the corner of Canal and Third still sells broth until the noodles run out. Everything else is negotiation.

## Heat
The pots are kept just under a boil. A lid left off for a conversation drops the temperature, and the regulars can taste it. The cook now points at a chalk mark on the wall instead of answering.

## Queue
People form a line along the shutters, not across the walk. A child takes numbers on torn tickets. When it rains, the line folds under the awning and the tickets go soft.

## What to keep
- The chalk mark
- The torn tickets
- The rule that the last bowl is given, not sold, to whoever has waited longest

The market manager wants signage, lighting, and a logo. The cook wants the awning repaired before November.`;

export const SAMPLES: Sample[] = [
  { id: "square", label: "Square", text: SQUARE },
  { id: "manifesto", label: "Manifesto", text: MANIFESTO },
  { id: "market", label: "Market", text: MARKET },
];

export const CONCERT = `# musica viva

## Tonhalle Zürich
Grosser Saal

## 24. Oktober 1968
Donnerstag, 20 Uhr

## Werke von
Bartók, Berg, Webern`;
