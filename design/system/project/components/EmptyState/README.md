# EmptyState

What to show when a list has nothing, fails, or is loading.

- **Empty**: a dashed `subtle` frame, a 48px icon disc, a short title, one helpful sentence, and **one** action that fixes it (ideally the specific filter to remove, with the count it would give).
- **Error**: same layout, a solid tone, a "Try again" primary button, and reassurance that nothing was lost.
- **Loading**: skeletons that match the final layout (a vehicle-card skeleton for result grids). Show them after 150ms to avoid flicker. Never leave skeletons indefinitely: switch to the error state after 10 seconds.

Consumer provides: icon, title, body, and action.
