# Feedbacks Backend — Google Sheets + Google Drive Setup

This is an ordered, step-by-step guide to connect the Feedbacks section (comments list + submission form) to:

1. Google Sheets — stores every submission and serves the comment list to the site.
2. Google Drive — hosts reviewer profile pictures (file IDs are stored in the Sheet).
3. Google Apps Script — the web app that bridges the static site to Sheets and Drive.

Files involved
- designer.html — Feedbacks section markup (placed after the Category cards section).
- style.css — Liquid glass styling for cards and form.
- script.js — FEEDBACKS_API_URL, frontend fetch, form submit handler, empty state.
- FEEDBACKS_BACKEND.md — this file.

---

## Step 1 — Create the Google Sheet

1. Open https://sheets.google.com and create a new spreadsheet, e.g. Designer Portfolio Feedbacks.
2. Rename the first sheet tab to Feedbacks.
3. In row 1, create this header row:

| Column | Header |
|--------|--------|
| A | timestamp |
| B | name |
| C | email |
| D | rating |
| E | message |
| F | photoUrl |

4. Copy the Spreadsheet ID from the browser URL:

https://docs.google.com/spreadsheets/d/<https://docs.google.com/spreadsheets/d/1BUeCq65arIdpwXJ6MQ-AvH-pFsQKtWpZtPYRwDcEk3A/edit?usp=sharing>/edit
                      ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                      copy this — it is your SHEET_ID

Keep this ID handy; you need it in Step 3.

---

## Step 2 — Create the Apps Script project

1. Inside your Google Sheet, open Extensions → Apps Script.
2. Delete any starter code in Code.gs and paste the complete script from Step 4 below.
3. Replace YOUR_GOOGLE_SHEET_ID with the ID copied in Step 1.4.
4. Save the project (click the floppy icon / File → Save), e.g. name it Portfolio Feedbacks.

---

## Step 3 — Deploy as a web app

1. In Apps Script, click Deploy → New deployment.
2. Click Select type and choose Web app.
3. Configure the deployment:
   - Execution as: Me (your-account@gmail.com)
   - Who has access: Anyone — required so anonymous site visitors can both read and submit feedback.
4. Click Deploy.
5. Authorize the script when prompted (review the permissions, then click Allow).
6. Copy the Web app URL — it looks like:

https://script.google.com/macros/s/AKfycbXXXXXXXXXXXXXXXX/exec

7. Keep this URL; you need it in Step 5.

> Note: Every time you edit Code.gs, redeploy via Deploy → Manage deployments → Edit → New version. The web app URL stays the same.

---

## Step 4 — Apps Script code (Code.gs)

Paste this entire block into Code.gs (from Step 2):

```gs
/**
 * Portfolio Feedback web app
 * - GET  : returns all feedback rows as JSON (supports ?callback= for JSONP)
 * - POST : appends a new feedback row (name, email, rating, message, photoUrl)
 */
const SHEET_ID = "YOUR_GOOGLE_SHEET_ID"; // <-- replace with your Sheet ID from Step 1
const SHEET_NAME = "Feedbacks";

function doGet(e) {
  try {
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return renderJson({ status: "error", error: "Sheet not found" }, e);
    }

    const rows = sheet.getDataRange().getValues();
    if (rows.length < 2) {
      return renderJson({ status: "ok", items: [], count: 0 }, e);
    }

    const headers = rows[0];
    const items = rows.slice(1).map(function (row) {
      const obj = {};
      headers.forEach(function (h, i) {
        obj[String(h)] = row[i] || "";
      });
      return {
        id: obj.timestamp || "",
        name: obj.name || "",
        email: obj.email || "",
        rating: Number(obj.rating) || 0,
        message: obj.message || "",
        photoUrl: obj.photoUrl || "",
        date: obj.timestamp || ""
      };
    });

    // Newest submissions first
    items.sort(function (a, b) {
      return new Date(b.date) - new Date(a.date);
    });

    return renderJson({ status: "ok", items: items, count: items.length }, e);
  } catch (err) {
    return renderJson({ status: "error", error: String(err) }, e);
  }
}

function doPost(e) {
  try {
    let data;
    if (e.parameter && e.parameter.name) {
      // Simple form post (application/x-www-form-urlencoded) — no CORS preflight
      data = {
        name: e.parameter.name || "",
        email: e.parameter.email || "",
        rating: Number(e.parameter.rating) || 0,
        message: e.parameter.message || "",
        photoUrl: e.parameter.photoUrl || "",
        date: new Date().toISOString()
      };
    } else if (e.postData && e.postData.contents) {
      data = JSON.parse(e.postData.contents);
      data.date = data.date || new Date().toISOString();
    } else {
      return renderJson({ status: "error", error: "No data received" }, null);
    }

    const ss = SpreadsheetApp.openById(SHEET_ID);
    const sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      return renderJson({ status: "error", error: "Sheet not found" }, null);
    }

    sheet.appendRow([
      data.date,
      data.name,
      data.email,
      data.rating,
      data.message,
      data.photoUrl
    ]);

    return renderJson({ status: "ok", message: "Feedback saved" }, null);
  } catch (err) {
    return renderJson({ status: "error", error: String(err) }, null);
  }
}

function renderJson(obj, e) {
  const json = JSON.stringify(obj);
  // JSONP support for cross-origin GET requests (Apps Script does not send CORS headers)
  if (e && e.parameter && e.parameter.callback) {
    return ContentService.createTextOutput(e.parameter.callback + "(" + json + ")")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}
```


---

## Step 5 — Connect the frontend

1. Open script.js in your code editor.
2. Find the FEEDBACKS_API_URL constant at the top of the Feedbacks module:

```js
const FEEDBACKS_API_URL = ""; // TODO: set your Google Apps Script Web App URL
```

3. Replace the empty string with the Web app URL copied in Step 3.7:

```js
const FEEDBACKS_API_URL = "https://script.google.com/macros/s/AKfycb.../exec";
```

4. Save script.js.

How the frontend uses it
- Loading comments: loadFeedbacks() fetches FEEDBACKS_API_URL, sorts newest-first, and renders up to 15 comments. See More expands to all of them. If the sheet is empty, an empty-state message (No feedbacks yet…) is shown instead.
- Submitting feedback: the form POSTs name, email, rating, message, photoUrl, and date as application/x-www-form-urlencoded (a simple CORS request, no preflight). On success, the new card is added to the list immediately.

---

## Step 6 — Profile pictures via Google Drive

Real Gmail profile photos are not publicly fetchable by email address (Google does not expose them without OAuth), so the practical pattern is to host review photos on Drive and reference them by file ID.

1. Upload each reviewer's profile photo to Google Drive (e.g. a folder named Portfolio Feedback Photos).
2. Open the file's sharing link and copy the file ID from the URL:

https://drive.google.com/file/d/<FILE_ID>/view
                            ^^^^^^^^^^^^
                            this is the FILE_ID

3. Make the file viewable by anyone with the link (right-click → Share → Change to Anyone with the link → Viewer). Otherwise the thumbnail will not load on the public site.
4. Paste the Drive sharing link (or just the file ID) into the photoUrl column of the Sheet for that review.
5. The frontend renders the image via Drive's thumbnail endpoint:

https://drive.google.com/thumbnail?id=<FILE_ID>&sz=w160

   with fallback https://lh3.googleusercontent.com/d/<FILE_ID>=w160.
6. If the image fails to load (no photo, broken link, or restricted access), the card shows a letter avatar built from the reviewer's email initials — no broken images.

Optional form field: the submission form includes an optional Profile picture (Google Drive sharing link) field so visitors can paste a Drive link. A fully server-side file upload from a static HTML page to Drive requires OAuth 2.0 (a Google Cloud project, consent screen, and an auth flow); the link-based approach above is the recommended no-OAuth pattern.

---

## Step 7 — Test everything

1. Open designer.html in a browser.
2. Scroll to the Feedbacks section (after the Category cards).
   - Desktop: the section fades/slides in as the Category cards scroll finish (no photo cards repeated).
   - Mobile/tablet: no custom transition — reach Feedbacks by normal vertical scrolling.
3. With an empty Sheet, confirm the empty-state message appears.
4. Submit the form with a name, Gmail address, 1–5 star rating, review, and optional Drive photo link.
5. Confirm:
   - A new row appears in your Google Sheet.
   - The new comment card appears at the top of the Feedbacks list.
   - The profile picture (or letter avatar) displays correctly.
6. On mobile, verify you can reach Feedbacks by scrolling and that no custom scroll animation runs.

---

## Pre-launch checklist

- [ ] Google Sheet created with header row: timestamp, name, email, rating, message, photoUrl.
- [ ] SHEET_ID set in Code.gs.
- [ ] Apps Script deployed as a web app with access set to Anyone.
- [ ] FEEDBACKS_API_URL set in script.js.
- [ ] Test submission creates a Sheet row and the comment appears on the site.
- [ ] Drive photo links render thumbnails (or letter-avatar fallback shows).
- [ ] Empty state displays when the Sheet has no rows.
- [ ] Mobile can reach Feedbacks via normal scroll; desktop scroll reveal works.

