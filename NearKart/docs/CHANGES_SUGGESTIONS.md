# NearKart: Suggested Changes

**Goal:** make NearKart easy for customers and businesses, and make the two sides look different.

**Status:** suggestions only. Nothing here is built yet.

**User** means a customer who books. **Business** means a studio owner.

---

## Backend Changes

### Business Flow

1. **Show who is coming.** Add the customer's first name and last initial to business bookings. Today the business gets only a customer ID.
2. **Today's bookings: no backend change needed.** The bookings API already has `fromDate` and `toDate` filters. The app can send the start and end of the day in the studio's timezone.

### User Flow

1. **Next open day.** Add an API that returns the next day with open times for a service. Today the app can only ask about one day at a time.
2. **Already reviewed.** Tell the app if a booking already has a review, so the review form is not shown again.
3. **Saved studios (later).** Let users save and remove favorite studios. This needs a new database table.

---

## Frontend Changes

### Business Flow

**Different look**

1. Use indigo as the main color, with a dark side menu and a "Business" label.
2. Remove the shopping menu and footer from business pages.
3. On phones, use a bottom menu: Today, Bookings, Services, Hours, More.
4. Add a "Switch to booking" link for owners who also book as customers.

**Easier to use**

5. Make the first page "Today": tasks that need attention first, then appointments, then numbers.
6. Split the long settings form into Details, Address, Booking Rules and Photos.
7. Add "Copy to all open days" for working hours.
8. Warn before unsaved changes are lost.
9. Use simple words, such as "Gap between bookings" instead of "Buffer".

### User Flow

**Different look**

1. Keep the green marketplace look and the top menu.
2. Replace the dashboard side menu with simple tabs: Home, My Bookings, Profile.
3. Show the next appointment first on the dashboard.

**Easier to use**

4. Mark closed days and add a "Find next open day" button.
5. Keep booking notes when the user has to sign in.
6. Ask the user to choose a time before asking them to sign in.
7. If a time was just taken, show the message next to the time list.
8. Tell the user when a typed location was not picked from the list.
9. Apply the price filter after typing is finished, not on every digit.
10. Do not show the notification request during booking or payment.
11. On phones, show today's hours and directions near the top of the studio page.
12. Start reviews with no stars selected.

---

## Suggested Order

1. Separate business and user look (frontend only).
2. Fix the user booking and search steps.
3. Improve the business Today page, hours and settings.
4. Add the backend changes.

"Find next open day" can start without the new API by checking one day at a time.
