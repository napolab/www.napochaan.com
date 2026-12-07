// Shared by the placeholder trigger (initial bundle) and the react-aria MenuTrigger's
// Button (lazy chunk), so the swap between them changes neither the accessible name
// nor a pixel of the face.

// Names the trigger (and, through it, the popover/menu) so the decorative ≡ glyph
// never leaks into the accessible name.
export const MENU_LABEL = 'グローバルナビゲーション';

// The trigger's accessible name must contain its visible text ("menu", WCAG 2.5.3
// Label in Name), so it leads with it. The menu itself keeps MENU_LABEL.
export const MENU_TRIGGER_LABEL = `menu ${MENU_LABEL}`;

export const TriggerFace = () => (
  <>
    <span aria-hidden="true">≡</span> menu
  </>
);
