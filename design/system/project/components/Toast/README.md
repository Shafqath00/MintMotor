# Toast

Toasts confirm a completed action or report a failure without blocking. Notices are inline, persistent messages within the page.

- Toast: `ink` ground, white title, `on-ink-muted` body, `mint` success icon; it appears bottom-centre on mobile and bottom-left on desktop, stays 5 seconds (errors stay until dismissed), and offers at most one action link.
- Error toast: `danger-tint` with `danger` text, `role="alert"`.
- Notices: info (`info-tint`), warning, and error. Use them for finance disclaimers, vehicle warnings and failed sections.
- Write what happened and what to do next: "Message not sent. Check your connection and try again."

Consumer provides: tone, title, body, optional action {label, onClick}, and duration.
