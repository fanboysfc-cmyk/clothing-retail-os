# Critical RetailOS test plan

## Transaction integrity

- Double submission with the same idempotency key returns the original sale and never changes stock twice.
- A sale fails atomically when one item has insufficient stock.
- Selling the last item produces one completed sale and zero remaining units.
- A payment total that differs from the server-calculated total is rejected.
- Concurrent sales of the same item cannot oversell.

## Refund and receiving

- A refund restores stock only after server confirmation and creates an auditable movement.
- A printed receipt can be reprinted without creating a second sale or stock movement.
- Partial supplier receiving updates the purchase order and stock once per receiving event.
- A repeated goods receipt submission cannot duplicate stock.

## Permissions and privacy

- Cashiers cannot edit products or unauthorized stock adjustments.
- Managers cannot change owner-only configuration.
- Users cannot read another business or branch's records.
- Product storage objects cannot be publicly enumerated or downloaded without authorization.

## Normal-user scenarios

- Capitalized email addresses authenticate to the intended account.
- Apostrophes in customer names round-trip correctly.
- Phone photo uploads accept supported image types and reject unsafe types.
- Password reset uses secure Supabase email flow.
- Timestamp display remains consistent across Ghana and remote time zones.
- A disconnected POS workflow cannot claim payment or stock completion; reconciliation occurs only from server state.
- A customer deletion request follows verified handling and retention exceptions.

## POS sample catalog

- In a test business/branch, an owner or manager can use **Load / restore POS test catalog** to add three fictional clothing products and six size/colour variants, with eight units per variant.
- Sample SKUs use the `POS-TEST-` prefix. Repeating the action must not duplicate products or variants; it tops up stock to eight when lower, using audited inventory adjustments, and never reduces higher stock.
- Search by product name or SKU, add an item to the cart, change quantity, and verify the displayed total. Complete a sale only in a test business because the sale is a permanent transaction.
- Do not load sample inventory into a live business/branch used for real sales.

Load testing and real-device acceptance require a staging environment and must not use production customer data.
