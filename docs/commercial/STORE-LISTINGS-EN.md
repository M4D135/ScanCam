# ScanCam 1.8.0 — English candidate listing

Prepared for review; **not published**. Native functionality must pass the qualification described in [STORE-READINESS.md](STORE-READINESS.md) before this text is entered in a store console. This document does not claim a live price, reserved name, validated purchase or store ranking.

## Short fields

| Field | Proposed text | Length |
| --- | --- | --- |
| App Store / Google Play name | ScanCam - Inventory | 19 characters |
| Microsoft name | ScanCam | 7 characters |
| App Store subtitle | Codes, serials, Excel exports | 29 characters |
| Google Play short description | Scan codes, complete records and export your equipment inventory | 64 characters |
| App Store promotional text | Collect codes and serial numbers, add status, location and notes, then export to CSV or Excel. Back up your lists in JSON. | 122 characters |
| App Store keywords | datamatrix,barcode,serial,equipment,list,CSV,XLSX,OCR,backup | 60 UTF-8 bytes |

Verified limits: Apple name/subtitle 30 characters, promotional text 170, keywords 100 bytes; Google short description 80 characters. Keep OCR keywords only when the native service is qualified for the target. Sources: [Apple app information](https://developer.apple.com/help/app-store-connect/reference/app-information/app-information/), [Apple version information](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information), [Google Play presentation](https://support.google.com/googleplay/android-developer/answer/9866151).

## Proposed main description

ScanCam collects equipment codes in inventory lists. Read Data Matrix, QR codes and barcodes with your camera or an image, or enter information manually.

Complete each record with its serial number, product reference, status, location, equipment type and notes. A list context prepares new records. Extracted fields and your corrections remain distinct, so you control what is saved.

Reading a code already present in the same list updates its date and read count. The count measures scans, not equipment quantity. Lists and the collection journal help you find previous results.

Use the data in your own tools: copy a field, export CSV or a real XLSX workbook, and back up or restore lists in JSON. Workbook identifiers are text cells to preserve leading zeroes and long digit sequences. JSON preserves complete ScanCam data; CSV is an exchange format.

Codes and inventory images are processed on your device. No ScanCam account is required. Store and native component communications are explained in the privacy policy. The app has no advertisements or subscriptions.

Discovery allows 1 list and 30 distinct codes stored at a time. Reading an existing code again in its list does not use another slot; deleting an entry frees one. A single purchase permanently unlocks the app for the store used. The exact price is shown by that store before confirmation. Purchases from different stores are separate.

Viewing, copying, exporting and restoring remain available when the discovery limit is reached or a purchase entitlement is no longer available. Data restored above the quota is preserved; new additions remain subject to the edition’s limits.

Ordinary unlocked capacity is 100 lists, with 2,000 codes per list and a journal of 1,000 reads. A restored backup exceeding these limits is not truncated. The web file and recognized existing free installations retain their free use.

## Native paragraph to add after qualification

| Store | Platform text |
| --- | --- |
| Google Play | On-device OCR helps read label text. Review the proposed text before saving it: O/0 and I/1 are never automatically substituted. Volume buttons can trigger a manual scan. Saving and sharing use Android system pickers. |
| App Store | On-device OCR helps read label text. Review the proposed text before saving it: O/0 and I/1 are never automatically substituted. Save with Files and share through iOS actions. |
| Microsoft Store | Use your webcam or an image, and save exports in your chosen folder. On-device OCR requires a compatible OCR language installed in Windows. Manual entry remains available. |

Do not use the Microsoft paragraph for the portable ZIP, where OCR is unavailable. No OCR accuracy rate, measured speed or universal device compatibility has been established. Availability and limits are covered in the help document.

## Proposed release notes

Expanded inventory records with list context, editable fields and recorded corrections. XLSX exports, JSON backup and restore. Essential workflows in French and English. Native file, on-device OCR and permanent unlock services according to edition. Migration of existing data with continued access.

## Screenshot captions

1. **Read a code** — Aim at a label or open an image to add results to the active list.
2. **Organize the collection** — Find codes, serials, locations and dates in your lists.
3. **Review the record** — Complete fields and confirm corrections before saving.
4. **Use your data** — Export CSV or Excel and keep a complete JSON backup.

## Console information still required

Working target for France: **€2.99, one-time purchase**, to be configured separately in each console; do not hardcode it in international descriptions. Suggested category: Productivity, subject to each console. Legal publisher, support contact and publicly hosted privacy policy URL must be supplied. The [project repository](https://github.com/M4D135/ScanCam) exists; it alone does not establish those details. Prepared policy: [PRIVACY.md](PRIVACY.md). No store download URL has been invented.
