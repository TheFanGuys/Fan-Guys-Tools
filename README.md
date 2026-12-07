> **This is the live Fan Guys Tools (V2 rebuild).** The previous version is saved on the `v1-backup` branch. Storage namespace is off here (`RELEASE_NAMESPACE=''`), so it reads the existing live jobs and rates and offers to recover each tool's older saved work into a job.

# Fan Guys Tools V2 - isolated test package

**Do not upload the `live-home-backup-patch/` folder into the V2 site.** Upload only the app root files and directories to `/Fan-Guys-Tools-V2/`. The separate patch folder contains a proposed replacement for the current live Home `index.html`, based on the originally attached live source. Compare it with the actual live file before applying.

## Storage isolation switch

`shared/store.js` defines `RELEASE_NAMESPACE='v2:'` in one place. All V2 localStorage keys, including project-scoped `fgt2:` keys, are physically prefixed with `v2:`. The Layout photo database is `v2:fanlayout_photos`. V2 does not read or write live localStorage or the live `fanlayout_photos` database. When replacing the live app after testing, set `RELEASE_NAMESPACE=''` and use the normal live app folder. Make a new full backup first. An existing V2 backup should be saved to Files before changing this switch; that switch does not itself migrate V2 data into live storage.

## Live backup migration

The original live Home backup omits Layout photos. `live-home-backup-patch/index.html` adds the full live photo database to its version 1 backup and stops if referenced photos are missing. Compare its source with the current deployed Home before replacing that one file. On your iPhone, create a new live Home backup, save the JSON in Files, then open the empty V2 test copy and select Settings -> Restore backup -> Import live backup. This reads the selected file only, copies its old drafts into the current project, and writes photos into the isolated V2 photo database. Check Survey, Estimate, Materials, Layout and photos by hand. An old backup made before the live patch cannot contain the missing Layout photos.

## Independent checks

Node.js is used only to run tests, not to build or deploy the app:

```
node verification/layout-engine.test.cjs
node verification/estimate-engine.test.cjs
node verification/materials-engine.test.cjs
node verification/survey-engine.test.cjs
node verification/v2-migration.test.cjs
```

The migration test includes a local IndexedDB test library under `verification/vendor/`; no install command is needed. Source tests run the shipped app code in a simulated browser. Test final behavior on an iPhone before replacing the live app.

## Layout plan imports

Layout opens on a start screen: New project or Open existing. New project asks for company, street, city, state and ZIP; the project name fills in as "Company – City" (Change to override) and the project is shared with every tool. Step 2 asks how to build the building: a print (Take photo, Picture, PDF/file), building size in feet, by address (pre-filled from the project), by GPS (walk the outside corners, then Close the outline), or draw it. A print opens a full-screen Check the print step: the reader keeps symbols that are about as wide as tall and solid in the middle (so number boxes and labels like "105ft" are skipped), across every color; you drag the orange corners onto the outside walls (fans outside, like a legend, are left out), tap a dot to drop it or an empty spot to add one, then type the building width and length. Two numbers scale each direction separately, which fixes stretched prints. The print reader finds colored fan symbols and wall lines and builds to scale; its sheet also offers "Just show it behind the plan". The first layout in a project is "Building 1"; tap its name at the top for other layouts. Bottom bar: Select, Fan, Wire, Devices (keypad, master controller, fire-alarm panel, 480V and 120/208V panels), Building (walls, rooms/offices, racking/areas, columns, column grid, outside walls) and Layers. Whenever a tool or mode is active, an orange bar at the top names it with one Done ✓ back to Select. Menu: Share (PDF, Image, Link, CSV), This plan (Job print, Auto-place fans, Project details, Rotate, Rename, Brands, Remove strays, Clear), Files (Save to file, Open file). 3D opens as its own page. The save label only appears if saving fails; the PDF label clears itself. Building footprints do not supply interior obstructions or mounting heights.

## Survey breaker planning

Circuit Summary shows Planning only - not verified, rounding 125% of the *reference* FLA to the next common ampere size. This is a planning number, not a breaker selection. Verify drive input, protective-device instructions and site conditions for the actual installation.

## Offline updates

Service-worker cache is `fanguys-field-live-4`. It registers relative to the folder. Home checks for updates when opened and announces when a new version is waiting; close all Tools tabs and reopen to activate it. Settings also has a manual update check. Test an airplane-mode cold open on your iPhone.

## Field navigation in this revision

On Home, **Continue** opens the last tool used for the current project. In a tool, tap the project name at the top to switch projects. The back arrow returns to the project dashboard. The **Tools** control opens all five tools in one sheet. Survey uses Job, Fans, Access, Photos, Clearance, Review; Estimate uses Fans, Costs, Travel, Review. **Next section** advances the current task. Layout keeps its drawing dock at the bottom and moves **Tools** into the header so the two bars do not stack. Its drawing engine and saved layout data are unchanged by this navigation edit.

The last-tool preference is saved as `v2:fgt-last-tool` in the isolated V2 copy (the namespace switch controls the prefix); backup includes it. This is a new preference key, not a saved job format change. Estimates use the same input and calculation engine, but the on-screen input sections are reordered into Fans, Costs, Travel. No saved project data is rewritten by this change.

## Field List and visual help

Field List opens with compact categories, a local illustrated guide, search, a counted-item filter and a selected-item summary. Tap a category to see its materials; search expands matching categories. Product illustrations are bundled SVG components and remain visible offline. Job details are collapsed but editable. Clear list removes quantities and custom items while keeping the job details. The materials save key and its JSON fields are unchanged. Tool headers include a `?` quick guide; Layout has the same guide in its Tools menu. No account, external asset request, or runtime dependency was added. See `DESIGN-AND-TOOLS.md` for reviewed $0 tools and limits.

## Your work

Each project has separate Survey, Estimate, Materials, Layout plans, VFD captures, and estimate labor-rate snapshots. Layout’s Plans are alternatives inside the active project. Archive keeps records recoverable.

For a low-risk migration, structured records continue to use browser localStorage behind a shared, job-scoped adapter. Layout photos remain in IndexedDB. This avoids converting every mature tool’s persistence engine at once. Storage is on your device, not GitHub. This release does not implement an IndexedDB-only record database.

Settings → Full backup includes every project, retained legacy records, global rates, technical customizations, and all locally available Layout photos. A missing referenced Layout photo stops backup rather than producing an incomplete file. API keys are excluded. Keep regular backup files outside the app.

Restore validates the version and record structure before writing. Matching records are replaced after confirmation; unrelated records remain. It does not create duplicate import copies. Export your current backup first. There is no cloud synchronization.

## Offline and updates

The service worker installs local pages, scripts, fonts, icons, and React/Babel libraries. GitHub Pages supplies the HTTPS needed for installation. External manuals, maps, videos, catalog pictures and AI require a connection; no offline availability is claimed for them.

After changing files in the future, change CACHE in sw.js to a new version and update its FILES list if you add local assets. Existing tabs retain the current version until closed. Settings includes an update check. No build step is needed.

## Changes

- New responsive field workspace, original interactive six-blade SVG fan, shared project header/navigation, daylight/dark themes, reduced-motion support.
- Correct balanced three-phase voltage-drop factor; explicit copper temperature correction and checked examples.
- Corrected downtube warning and explicit unchecked survey states.
- Estimate overrides survive reload; custom fan overrides use stable IDs.
- Per-model/scope missing-rate protection; incomplete estimates cannot export as completed pricing checks.
- Complete job-scoped storage and deliberate legacy recovery.
- Photo-inclusive backup and validated restore.
- Zoom restrictions removed; custom fan attribute text escaped.
- Workdays, rental days, hotel nights, margin and markup displayed together.

## Scope

The original modules remain. The functional audit also repairs Layout persistence, Undo, layers, tap attachments, routed wire takeoffs and export projection; Survey supply/protection assumptions; and Materials quantity/export behavior. Manufacturer content has not been exhaustively revalidated.

51 source-level regression checks pass, including 25 Layout checks. Browser interaction verified navigation between Survey and Estimate, the tool sheet and Layout controls at desktop width. Earlier browser interaction verified placement, reload, move/Undo, wall drawing, layer visibility and JSON export. Real iOS hardware, HTTPS offline cold-start, mobile viewport and native PDF/share delivery remain release gates. Use one editing tab per tool. See TEST-REPORT.md for the evidence and limits. Optional annual-maintenance fan records/QR labels are not included yet.

See TEST-REPORT.md for verification and remaining device checks.
