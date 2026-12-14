# Modal

A focused task that must be finished or cancelled before returning: test-drive request, contact seller, confirm delete, save search.

- Max width 480 (640 for forms with two columns), `radius-xl`, `shadow-lg`, over the `scrim`. On mobile it becomes a bottom sheet (`.mm-sheet`) with a grabber.
- Header: an h3-level title and a close button. Footer: Cancel (ghost) on the left and one primary action on the right.
- Trap focus, close on Esc and on a scrim click (unless the form is dirty, then confirm), and return focus to the trigger.
- Open with `duration-slow` fade and scale 0.98→1; respect reduced motion.

Consumer provides: title, body content, primary action, and onClose.
