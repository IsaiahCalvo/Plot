// First: its key listener stands ahead of every other one.
import "./shell/keyboards.ts";
import type { DropSpot } from "./sheet/desk-underlay.ts";
import { isGeneratedPage } from "./document/page-sources.ts";
import { placePicture } from "./sheet/picture-ui.ts";
import "./shell/key-custom.ts";
import { giveEarlyPress } from "./shell/early-press.ts";
import { installViewCard } from "./shell/view-card.ts";
import { watchLightMenu } from "./shell/menu-away.ts";
import { installViewLooks } from "./shell/view-looks.ts";
import { marksHidden } from "./shell/view-store.ts";
import "./shell/list-card.ts";
import { isShapeLocked, stampNewMarks } from "./document/mark-facts.ts";
import { startTeamsTab } from "./suite/teams.ts";
import { exportVisio } from "./document/visio-export.ts";
import { bomBase, changedDevices, copyLinkedExcel, excelLink, exportLinkedExcel, previewLinkedExcel, pullLinkedExcel, pushLinkedExcel, type ExcelLink } from "./suite/microsoft-excel-sync.ts";
import { swapSelectButtons } from "./shell/home-select-motion.ts";
import { watchHomeTyping } from "./shell/home-typing.ts";
import { openFileWindow, warmFileWindow } from "./shell/file-window.ts";
import { googleDriveAvailable } from "./shell/google-drive-picker.ts";
import { cloudFormats, openSaveToGoogle, openSaveToOneDrive, type SaveJob } from "./shell/save-to-drive.ts";
import { disconnectMicrosoft, DriveError, MicrosoftDrive, finishMicrosoftSignIn } from "./suite/microsoft-drive.ts";
import { pageDxf } from "./document/dxf-page.ts";
import { isUuid, keepShare } from "./document/suite-link.ts";
import { paintAnnotationStyles } from "./shell/contracts.ts";
import { installFillStyleListeners } from "./shell/fill-style-bind.ts";
import { imageBlock, importBlockFile, importedWords, showImported } from "./shell/custom-block-import.ts";
import { frontOf } from "./document/front-matter.ts";
import { isNightly } from "./document/nightly.ts";
import { companyLabor, jobEstimate } from "./document/labor/table.ts";
import { jobLaborTable } from "./document/labor/job.ts";
import { laborFileName, laborXlsx } from "./document/labor/export.ts";
import { loadCompanyLabor, saveCompanyLabor } from "./sheet/labor-rates-client.ts";
import { rehomedWords } from "./document/closet-homes.ts";
import { pointPromptActive } from "./sheet/snap-override.ts";
import { installPlanLineSnap } from "./sheet/underlay-vector-cache.ts";
import { duplicateGeneratedPage } from "./sheet/sheet-menu.ts";
import "./shell/menu-keys.ts";
import "./shell/focus-ring-source.ts";
import "./shell/strip-tab-order.ts";
import { FLOOR_HINT, floorLabel, floorPlanTitle, parseFloor } from "./document/floor-label.ts";
import { notesGoTo } from "./sheet/notes-goto.ts";
import { framePickedOn, syncFramePick } from "./sheet/frame-pick.ts";
import { devicesLandedOn, landedOnWords } from "./document/landed-on.ts";
import { onPlanTextRead, usePdfjs, usePicturePixels, type PdfjsLike } from "./document/plan-text-read.ts";
import { openMenuAt } from "./sheet/context-menu-bind.ts";
import { rowsAllowed, rowsFor } from "./sheet/context-menu.ts";
import { currentItems } from "./sheet/edit-command.ts";
import { canMoveToSheet, moveToSheetRows } from "./sheet/move-to-sheet-ui.ts";
import { newProjectDocument, withProjectSite } from "./document/new-project.ts";
import { companyChrome, keptCompanyDetails } from "./suite/company-details.ts";
import { NO_COMPANY, type CompanyChrome } from "./document/template.ts";
import { importSvg } from "./sheet/svg-import-ui.ts";
import { checkImportFile, FILE_KINDS, fileRoute, newestPick } from "./shell/file-import.ts";
import { normalizePlanImage } from "./document/image-normalize.ts";
import { applyTabularSteps, planTabularImport, readTabularSheets, type ImportStep } from "./document/csv-import.ts";
import { showTabularImport } from "./shell/tabular-import-modal.ts";
import { openSaveJobTemplate } from "./shell/job-template-save.ts";
import { bindJobTemplates, jobFromPickedTemplate, jobTemplateDocument, jobTemplateStartHtml, pickedJobTemplate, pickHomeTemplate, homePickedTemplate, refreshJobTemplates, resetJobTemplateStart } from "./shell/job-templates.ts";
import { projectDropListHtml, readProjectOrder, writeProjectOrder } from "./shell/home.ts";
import { countHtml, homeCount, accountInitials, accountMenuHtml, accountMenuState, accountName, avatarFill, sectionMenuState, setAccountMenu, setSectionMenu, bindHomeLibrary, homeProjects, toggleHomeLabels, LOCAL_DRAWINGS, localGroupFolder, orderedHomeProjects, sortedHomeProjects, homeProjectId, homeProjectMessage, sharedList, homeLibraryCountText, homeTypicalsHtml, type HomeDestination } from "./shell/home.ts";
import { changeJobState, listProjectMembers } from "./suite/suite-account.ts";
import { archiveRefusal, inUseFirst, lockRefusal, sharedForWalk, sharedJob } from "./suite/walk-job.ts";
import { type ArchiveType, archiveDir, archiveMatches, bulkMenuHtml, clip, docName, docPreviewHtml, editedDate, FILE_PENDING, formatSize, NOT_YOURS_TO_DELETE, lockedReason, homeLoadErrorHtml, phoneMetaText, projectTeam, setProjectTeam, teamHtml } from "./shell/home-docs.ts";
import { jobBack } from "./shell/job-back.ts";
import { shutTop } from "./shell/shut-top.ts";
import { bindSwipeRows, isPhone as isPhoneHome, openDetailsSheet, pushBackLayer, showMenuHtml, type SwipeAction } from "./shell/home-phone.ts";
import { previewSlotHtml } from "./shell/home-preview.ts";
import { DOCS_VIEWS, docsNavHasActive, docsNavOpenNow, docsViewCounts, inDocsView, PHONE_DEVICE_QUERY, previewPaneFits, readDocsView, toggleDocsNav, type DocsView } from "./shell/home-docs-nav.ts";
import { icon } from "./shell/icons.ts";
import { fillHomePreviews, homePagePicture } from "./shell/home-preview.ts";
import { addLabels, allLabels, EDITED_CHOICES, LIST_DENSITIES, relativeTime, filterPopoverHtml, homeLedgerColumns, labelCounts, labelPopoverHtml, NO_FILTER, nextSelection, parseLabelInput, passesFilter, readColumns, readHomeSort, readListView, removeLabel, toggleColumn, writeColumns, writeHomeSort, writeListView, densityRow, hasLabel, type EditedWithin, type HomeColumn, type HomeDensity, type HomeFilter, type LabelBook } from "./shell/home-ledger.ts";
import { docKey, isJobKey, markKey, markOpened, markOwner, migrateMarkKeys, moveMarks, readLabelBook, readOpened, writeLabelBook } from "./shell/home-marks.ts";
import { syncHomeSelects } from "./shell/home-select.ts";
import { importManyFiles } from "./shell/home-import-many.ts";
import { lockId, lockOf, readLocks } from "./shell/home-locks.ts";
import { archiveSends, docFacts, inArchive, knownArchived, onlineRow, queueArchiveSend, remoteId, safeToRemoveCopy } from "./shell/home-online.ts";
import { bringHere, followOnlineLists, forgetOnline, installHomeOnline, makingOffline, readOnline, sendArchive, toggleLock, toggleOffline } from "./shell/home-online-ui.ts";
import { forgetAccountMarks, onAccountMarks, sendLabelChanges, sendOpened, syncAccountMarks } from "./shell/home-marks-account.ts";
import { askApps, askSameWalk, showHomeImport } from "./shell/home-import.ts";
import { bindLoadAgain } from "./shell/load-again.ts";
import { bindHomeProjects, drawProjectApps, leaveSelecting, leavingProjects, loadArchivedProjects, moveArchivedProjects } from "./shell/home-projects.ts";
import { deleteProjectForever } from "./suite/suite-projects.ts";
import { archivedProjects, fileOwner, projectFilesHeadHtml, projectListHeadHtml, projectsHtml, projectView, shownProjects } from "./shell/home-project-page.ts";
import { keepLastPage, readLastPage } from "./shell/home-last-page.ts";
import { keepJobPage, keepJobView, lastJobPage, lastJobView } from "./shell/last-job-page.ts";
import { bindHomeLibraryPage } from "./shell/home-library-page.ts";
import { inspectUnderlayFile } from "./sheet/underlay-source.ts";
import { readImportFile } from "./sheet/read-import-file.ts";
import { bindScrollAreas } from "./shell/scroll-area.ts";
import { bindModalTraps, modalShown } from "./shell/modal-trap.ts";
import { bindDialogFade } from "./shell/dialog-fade.ts";
import { bindDialogGrow } from "./shell/dialog-grow.ts";
import { bindOwnMenu } from "./shell/own-menu.ts";
import { bindSafariFirstFrames } from "./shell/safari-first-frames.ts";
import { bindLeaveFade } from "./shell/leave-fade.ts";
import { aroundWholePaint, bindDockSwap } from "./shell/dock-swap.ts";
import { bindPaneSlide } from "./shell/pane-slide.ts";
import { holdOpenMenus, placeFlyouts } from "./shell/flyouts.ts";
import { keyText, matchesShortcut, viewKey } from "./shell/keymap.ts";
import { installReadOnlyFields, isReadOnlyTab } from "./shell/read-only.ts";
import { focusDeskForKeys, heldByKeys, installTabStart } from "./shell/tab-start.ts";
import { installFirstPress } from "./shell/first-press.ts";
import { installLiftMove } from "./shell/lift-move.ts";
import { fieldAtRest, installFieldRest, showSavedInFieldAtRest } from "./shell/field-rest.ts";
import { installRevisionList } from "./shell/revisions-list.ts";
import { NOTES_ROOM_IN } from "./sheet/notes-spot.ts";
import { calibrate, calibrateUnits, clearCalibrate } from "./sheet/calibrate-ui.ts";
import { deskScaleLabel, liveCamFor, liveExtraViewport, liveViewScaleLabel, nearestStandardScale } from "./sheet/live-viewport.ts";
import { forgetNotesSettle, giveUpNotesSettle, notesAwaitSettle, pickNotesCorner, settleNotesSpot } from "./sheet/notes-settle.ts";
import { GENERAL_NOTES_WIDTH_IN } from "./document/general-notes.ts";
import { warmSetPrintedWords } from "./document/set-printed-words.ts";
import { warmMadeSheets } from "./sheet/page-state-view.ts";
import { isDeviceHidden, isDeviceLocked, isLayerHidden, isLayerLocked, lockLayerOf } from "./document/layers.ts";
import { fanShifts } from "./document/device-fan.ts";
import { noteStack } from "./sheet/stack-pick.ts";
import { isHiddenOnDesk } from "./sheet/object-view.ts";
import type { PickTransform } from "./sheet/desk-tools.ts";
import { selectionSheetId } from "./document/select.ts";
import { takeDragHeld, takeFrameHold } from "./document/frame-keep.ts";
import { reachOf, holdDelta, placedDeviceBox, shapePaintBox } from "./document/frame-hold.ts";
import { jsonBody } from "./document/save-body.ts";
import { installCleanPaste } from "./shell/clean-paste.ts";
import { JOBS_CHANGED, tellTabs } from "./shell/tab-news.ts";
import { openedRevision, blocksEdits, closed as guardClosed, configureSaveGuard, followTheirs, guardedRename, guardedSave, followLock, holdSaving, PROJECT_GONE, opened as guardOpened, openViewOnly, reportOpenError, takeOverToEdit, typingNotSaved } from "./shell/save-guard.ts";
import {
  applyBatchWithHistory,
  createHistory,
  historyLabel,
  nameTheStep,
  isRedoKeyEvent,
  isTextEntryTarget,
  isUndoKeyEvent,
  type CheckpointPolicy,
} from "./document/history.ts";
import {
  activeTool,
  armTool,
  cameraApi,
  deskFocus,
  historyFacts,
  repaintApp,
  repaintDock,
  paintsSoFar,
  fillSlot,
  currentDocument,
  showStatus,
  historyStep,
  pickVerb,
  setPlainScale,
  saveState,
  setHostedSaveWord,
  SAVED_HERE,
  sharedSaveWord,
  selection,
  selectItems as selectItemsSlot,
  setArrowheads,
  setSnap,
  statusFacts,
  editTableCells,
} from "./shell/contracts.ts";
import { putCoverPicture } from "./shell/front-picture-panel.ts";
import {
  applyAction,
  applyActionHoldingPages,
  settleDragPages,
  previewAction,
  PatchingClashError,
  ScheduleClashError,
  selectedDeviceIds,
  selectionItems,
  sheetToOpen,
  type CalibrateDrawingScaleInput,
  type DeviceDeleteMode,
  type OpenScheduleKind,
  type PickItem,
  type PlotAction,
  type PlotDocument,
  type PlotSelection,
  type PatchingClashResolution,
  type PatchingCopyRow,
  type PatchingExcelRow,
  type PatchingField,
  type ScheduleClashChoice,
  type ScheduleClashResolution,
  type ScheduleExcelRow,
  type SectionLetter,
  type TitleBlockEdit,
  type PrintScope,
  type Underlay,
} from "./document/model.ts";
import { installWebMcp } from "./agent/webmcp.ts";
import { browserToolExecutor } from "./agent/browser-tools.ts";
import { currentLibrary, loadLibrary } from "./sheet/typicals-library-client.ts";
import { kvjobZip, withoutSentMarks } from "./document/kvjob.ts";
import { acceptActions, fieldChangesIn, fieldSuggestions, awayJobWords, otherJobWords, plotReturnJobId, readFieldPackage, sameSuggestions, type FieldPackage, type FieldSuggestion } from "./document/field-changes.ts";
import { fieldFileAge } from "./document/field-file-age.ts";
import { walkPageTurns } from "./document/walk-page.ts";
import { surveyJobIds, withOwnPages } from "./document/walk-own-pages.ts";
import { openFieldReview } from "./sheet/field-review.ts";
import { packPdf } from "./document/pdf-pack.ts";
import { openWalkReview } from "./sheet/walk-review.ts";
import { readCompanyPicks, rowsToKeep, saveCompanyPicks, withCompanyPicks } from "./suite/company-picks.ts";
import { closetsWords } from "./document/walk-closets.ts";
import { addedSentence, changedSentence, leftOutSentence, planWalkImport, readWalkFile, settleWalkImport, settleWalkOnLatest, type WalkFile, type WalkPlan } from "./document/walk-import.ts";
import { draftPdfName, inspectIssuePdf, issuedPdfName, renderDraftPdf, renderIssuePdf, renderPreviewPdf, sheetsForIssue as issuedSheetsInScope, warmIssueReads } from "./document/print.ts";
import { powerPointFromPdf } from "./document/pptx-export.ts";
import { dxfOffered, exportPageDxf } from "./sheet/dxf-export.ts";
import { parsePlot, serializePlot } from "./document/model.ts";
import { attachedPageCount } from "./document/print-attachments.ts";
import { plotBusy, printDraftNow } from "./shell/print-draft-slot.ts";
import { canLock, isLocked, withLockedCopies } from "./document/recipes/page-state.ts";
import { sheetCountOnPaper } from "./document/print-paper.ts";
import { loadVendorArt, vendorArtReady } from "./shell/vendor-art-boot.ts";
import { watchDragCursor } from "./shell/drag-cursor.ts";
import { artReady, loadArt } from "./document/typical-gen/art.ts";
import { issueRecordOf, type RecordFields } from "./sheet/print-issue-record.ts";
import { isCustomTableKind, isReadOnlyScheduleKind, isScheduleKind, parseScheduleTsv, parseScheduleXlsx, serializeScheduleTsv, serializeScheduleXlsx } from "./document/schedule.ts";
import { SET_SCHEDULE_INFO, warmNextSetSchedule } from "./document/set-schedules/index.ts";
import { isSetScheduleSheet, setScheduleSheetsOf } from "./document/set-schedules/sheets.ts";
import { panelTableSheet } from "./document/panel-sheets.ts";
import { printedSheetIds } from "./sheet/schedule-print.ts";
import { printedTitle } from "./document/schedule-actions.ts";
import type { TableView } from "./document/schedule-placement.ts";
import { printedKindOf } from "./sheet/schedule-sync.ts";
import { serializeAllSchedulesBook, serializeModelTableTsv, serializeModelTableXlsx, tableFileName, tableSpec, tableSpecsOf, TABLE_SPECS } from "./document/tables/index.ts";
import { frontSheetOf } from "./document/front-sheets.ts";
import { installNotesLibraryPane } from "./sheet/notes-library-pane.ts";
import { clearNotesLiveReport, installNotesLivePane, makeLiveOnOpen } from "./sheet/notes-live-pane.ts";
import { installNoteRefPicker } from "./sheet/note-ref-picker.ts";
import {
  isPatchingSheet,
  parsePatchingTsv,
  parsePatchingXlsx,
  serializePatchingTsv,
  serializePatchingXlsx,
} from "./document/patching.ts";
import { defaultStroke, type ArcConstruction, type CircleConstruction, type StrokeStyle } from "./document/shapes.ts";
import { watchStrayDrops } from "./shell/stray-drop.ts";
import { startSheetRename } from "./shell/sheet-rename.ts";
import { installManage } from "./sheet/manage-ui.ts";
import { currentLayout, installSplitView, routeDevicePick, syncSplitView } from "./shell/split-view.ts";
import { installWholeSet, seedWholeSetView, showOpenPage, syncWholeSet, wholeSetOnFor, wholeSetShown, wholeSetViewToKeep } from "./shell/whole-set.ts";
import { pickedRowSelector, setOutlinePagesShown } from "./shell/show-on.ts";
import { noteFromToastHtml, removeToastNoteElement, renderToastHtml, TAG_ONLY_MOVE_HINT, TAG_ONLY_MOVE_HINT_MS } from "./shell/status-strip.ts";
import { outlineSelectors } from "./document/where-shown.ts";
import { sheetToShowStep } from "./shell/step-sheet.ts";
import { allSheets, drawingNumber, findSheet, TITLE_BLOCK_TEXT_FIELDS, viewportBoxInches, type Sheet, type TitleBlockTextField } from "./document/sheet.ts";
import { PLOT_NAME_MAX, validateJobFolderName, validatePlotName, withoutPltExtension } from "./document/names.ts";
import { missingPlotWords, plotPathForBoot, sessionPathOk } from "./document/boot-plot.ts";
import { viewportWorldToLocal } from "./sheet/viewport-camera.ts";
import { cameraFor, bindDesk, releaseDesk, enterTracking, forgetDeskViews, mainViewportViews, onPlanViewLeft, onViewportViewMoved, viewCommits, seedSheetView, seedViewportViews, sheetViewToKeep, viewportCamFor, rebindDockControls, layerZoomFor, repaintShapeLayers, stashUnderlayGraphic, switchDeskMode, updateDeskLive, repaintPickFrame } from "./sheet/desk.ts";
import { isPlainMode, setDockMode, skeletonInMode, stripSlot, withoutTitleEdit } from "./shell/mode-paint.ts";
import { endJobOpening, showJobOpening } from "./shell/job-opening.ts";
import { bindDeskScope, releaseDeskScope } from "./shell/bind-scope.ts";
import { applyChromeEdits, applyStripEdits, caughtUp, chromeEdits, chromeShapeDiff, onlyAttrs, onlyToolDiffers, onlyWords, splitDesk, splitStrip, WORD_ATTRS } from "./shell/sheet-paint.ts";
import { repaintViewCones } from "./sheet/view-cone-layer.ts";
import { repaintRanges } from "./sheet/range-layer.ts";
import { pathwayDrawAction, pathwayDrawnStatus } from "./sheet/pathway-command.ts";
import { editPathwayOn } from "./document/pathway-actions.ts";
import { holdOverRuns, overRunsOwed, repaintPathways, previewDeviceDrag, setOverRunsLate } from "./sheet/pathway-layer.ts";
import { PX_PER_IN } from "./sheet/camera.ts";
import { heldOwed, setHoldLate } from "./shell/hold-late.ts";
import { keepScroll } from "./shell/keep-scroll.ts";
import { holdStill } from "./shell/hold-still.ts";
import { captureRowMoves, changedSlots, clearDirtySlots, dropSettleAhead, fillCam, markSlotDirty, measureSettleAhead, onSlotPatched, patchCam, patchSlots, slot, splitSlots, type SplitPaint } from "./shell/paint-slots.ts";
import { layoutDeviceTags } from "./sheet/device-tags.ts";
import { layoutViewTags } from "./sheet/view-tags.ts";
import { adoptDeviceLayer, patchDeviceLayer, renderDeviceLayerHtml } from "./sheet/device-layer.ts";
import { holdPaperTags, holdTagFit, paperTagsFor, tagDropFor, tagFitOf, tagSpotsToKeep } from "./document/print-devices.ts";
import type { TagDropPreview } from "./sheet/device-drag.ts";
import { loadPlanText, planTextNow, planTextPending } from "./document/plan-text-read.ts";
import type { PlanTextBox } from "./document/plan-text.ts";
import { goToPlace } from "./sheet/place-marks.ts";
import { clearFoundWords, markFoundWords } from "./sheet/find-mark.ts";
import { pagePictureOff } from "./sheet/page-picture-off.ts";
import { copyPictureNow, copyViewPicture, openPicturePdf, pagePdfForPicture, pdfPagePicture } from "./sheet/copy-picture.ts";
import { TAG_AT_MAX_IN, type DevicePin } from "./document/device.ts";
import { frameToolBarHtml, renderAppFrameHtml } from "./shell/frame.ts";
import { closeTab, forgetTab, noteOpenJob, openTabs, pathsToClose, renameTab, renderTopBarHtml, steppedTab } from "./shell/open-tabs.ts";
import { toggleFullScreen } from "./shell/full-screen.ts";
import { startMeasure } from "./sheet/dimension-run.ts";
import { aroundTabPaint, bindTabStrip } from "./shell/app-tab-strip.ts";
import { inCard, pressesButton } from "./shell/own-keys.ts";
import { keepPanelFocus, burstAction, burstQuiet, panelAction } from "./shell/selection-panel.ts";
import { closetStepsOwed, setClosetStepsLate } from "./shell/page-rail.ts";
import "./shell/map-dialog.ts";
import { wallDrawAction, wallDrawStatus } from "./sheet/wall-tools.ts";
import { setFocusedOpening } from "./sheet/wall-focus.ts";
import { isWall } from "./document/wall-actions.ts";
import { applyChromeState, bindAppFrame, closeOverlaidLeftPanel, closePhoneDrawer } from "./shell/bind-chrome.ts";
import { setRealSize } from "./shell/real-size.ts";
import { chromeState, eraseRadiusIn, openLeftPanel, setChromeState, toggleDrawRepeat, type DrawRepeat } from "./shell/chrome-state.ts";
import { openCommandLine } from "./shell/command-line.ts";
import { goToSetting } from "./shell/setting-commands.ts";
import { allCommands, commandById, exactShortName, registerCommand, registerFinder, runCommand } from "./shell/command-registry.ts";
import { findItemCommands, hiddenDeviceWords } from "./shell/find-commands.ts";
import { closetsOf } from "./document/links/types.ts";
import { liveLayersOf } from "./sheet/live-viewport.ts";
import { enlargedPlanApply } from "./sheet/enlarged-plan-bind.ts";
import { addPlanView, installEnlargedPlanCommand } from "./sheet/enlarged-plan-command.ts";
import { installFloorAreaCommand } from "./sheet/floor-area-command.ts";
import { installFloorAreaDesk } from "./sheet/floor-area-bind.ts";
import { installMenuCommands } from "./sheet/menu-commands.ts";
import { CHROME_SURFACES } from "./shell/layout.ts";
import { setPolylineArc } from "./sheet/polyline-command.ts";
import { leavesPicked } from "./sheet/draft-look.ts";
import { TOOL_LETTERS } from "./shell/tool-labels.ts";
import { letterMeans } from "./shell/key-custom.ts";
import { hitAt } from "./document/select.ts";
import { calloutKneeAt, commandPrompt, paintTypedCallout, currentDrawSession, isDrafting, finishDraw, finishStandingRun, isDrawTool, isTraceMode, resetDrawSession, setPolarLock, setSnapping, type DrawCommit, type DeskTool } from "./sheet/draw-ui.ts";
import { DEFAULT_SNAP_KINDS_OFF, setSnapKindsOff } from "./document/snap-curves.ts";
import { setShiftStepDeg } from "./document/geom.ts";
import { nextMatchTarget } from "./sheet/match-line-panel.ts";
import { bindAnnotate } from "./sheet/annotate-wire.ts";
import { installChoiceKeys } from "./shell/choice-keys.ts";
import { selectedNoteOf, syncMarkerNumbers } from "./sheet/notes.ts";
import { focusNoteRow, installNotesList, keepNoteFocus, notesListActions } from "./sheet/notes-list-bind.ts";
import { keepListFocus } from "./shell/keep-keys.ts";
import { bindStencil, renderDeleteDialogHtml, renderStencilHtml, tileWords } from "./sheet/stencil.ts";
import { bindDuplicateExtras, nextDuplicateFloor, renderDuplicateDialogHtml, suggestedDuplicateTitle, type DuplicatePrompt } from "./sheet/duplicate-ui.ts";
import {
  bindScheduleClashDialog,
  bindSchedulePasteDialog,
  bindScheduleView,
  bindSyncLine,
  clashKey,
  renderScheduleClashDialogHtml,
  renderScheduleHtml,
  renderSchedulePasteDialogHtml,
  type ScheduleClashPrompt,
  resetScheduleFull,
  scheduleIsFull,
} from "./sheet/schedule-ui.ts";
import { closeRailLayers, openWindowKey } from "./shell/rail-more.ts";
import { bindAreaFilter } from "./sheet/area-filter-pick.ts";
import { finishScheduleTyping, mountScheduleGrid, refreshScheduleGrid, setScheduleColumnWidths, stashScheduleGrid, type GridHandlers } from "./sheet/schedule-grid.ts";
import { scheduleDockEdgeHtml } from "./sheet/schedule-dock.ts";
import { openImportReview, reviewBlockOptions } from "./sheet/import-review.ts";
import { hasPreviewChanges, importPreviewOf, openImportPreview } from "./sheet/import-preview.ts";
import { installFind } from "./sheet/find-ui.ts";
import type { FindHit } from "./sheet/find-search.ts";
import { dismissDeviceCard, installDeviceCard, isPhone, showNoteCard, withoutPhoneSchedule } from "./sheet/device-card.ts";
import { installPatchingJump, revealDevice } from "./sheet/schedule-link.ts";
import { focusScheduleGrid, linkScheduleRow } from "./sheet/schedule-grid.ts";
import { loadGridEngine } from "./sheet/grid-engine.ts";
import { copyPickOn, zoomToSelection } from "./sheet/edit-clipboard.ts";
import { planRoomsOf, roomsForBlankLocations } from "./sheet/room-labels.ts";
import { autoRoomsFor, withAutoLocations } from "./document/auto-location.ts";
import { derivedRooms, setDerivedRooms, withDerivedLocations, withRoomsFilled } from "./sheet/derived-rooms.ts";
import { installSheetStrip, syncSheetStrip } from "./shell/sheet-strip.ts";
import { installDeviceKeys, keepDeviceFocus, syncDeviceTabStop } from "./sheet/device-keys.ts";
import { blockArtSvg } from "./sheet/block-art.ts";
import { installKeyPlace, provideKeyPlace, syncKeyPlace } from "./sheet/key-place.ts";
import { SYMBOL } from "./sheet/key-place-link.ts";
import { placeSymbolByKey, symbolForKeys } from "./sheet/library-place.ts";
import { importSummary, skippedColumnsLine, type ImportReport } from "./document/excel-import.ts";
import { applyScheduleExcelOn, scheduleTitle, skippedScheduleColumns } from "./document/schedule.ts";
import { applyPatchingExcelOn, withWroteFor } from "./document/patching.ts";
import { actionsForEdits, gridViewOf, type GridEdit, type GridEditAction, type GridPastePlan } from "./sheet/schedule-grid-map.ts";
import { createWidthSteps } from "./sheet/column-width-steps.ts";
import { commitGridEdits, keepScheduleOpen, pasteGridActions, pastedWords } from "./sheet/schedule-grid-commit.ts";
import { importTableRows, tableFileRows } from "./sheet/table-import.ts";
import type { TableClashResolution } from "./document/tables/excel.ts";
import { allPdfPages, lastPickedPageTitle, pageScaleNotes, prepareUnderlay, readPdfPages, type PagePick } from "./sheet/page-picker.ts";
import { pagesInWords, putPagesIn } from "./document/pages-in.ts";
import { decodeUnderlayBytes, type PlaceUnderlayInput } from "./document/underlay.ts";
import { openDxfPlan } from "./sheet/dxf-plan.ts";
import { isDwgFile, isDxfFile } from "./document/dxf-tags.ts";
import { measureOfPlaceInput, measureOfUnderlay, placedLook } from "./sheet/underlay-measure.ts";
import { unmeasuredPlanSteps } from "./document/underlay-settle.ts";
import { sameUnderlaySize } from "./document/underlay-carry.ts";
import { devicesAtPlanChanges } from "./document/plan-diff.ts";
import { clearPlanChanges, comparePlans, followPlanChanges, showPlanChanges, stepPlanChange } from "./sheet/plan-changes.ts";
import { placeMode, setPlacing, setPlacingMarker } from "./shell/place-bar.ts";
import { editHost } from "./sheet/edit-spec.ts";
import { setDeskFocus } from "./sheet/move-plan.ts";
import { setWarnings } from "./document/issue-checks.ts";
import { cloudsFromPastIssues, pastCloudActions, pastCloudRemovals } from "./document/cloud-delta.ts";
import { newDeviceCloudActions } from "./document/new-device-clouds.ts";
import { landAllPlans } from "./document/land-all.ts";
import { modelProblems } from "./document/links/document.ts";
import { checkPrintedNow, type PrintedCheck, cloudNewDevicesNow, landAllNow, landOffersOf, newCloudsOf, pickDevicesNow, placeAmpsNow, placePanelsNow, putInRevisionNow, removePastCloudsNow, renumberTypicalsNow, setPastCloudsNow, showIssueSheet, showPatchingRow, showTbdDevice, showTitleField } from "./sheet/print-ui.ts";
import { renumberTypicalActions, typicalGaps } from "./document/typical-numbers.ts";
import { typicalOfDevice } from "./document/systems/host.ts";
import { pagingPlaces } from "./document/systems/place-amps.ts";
import { typicalCode } from "./document/typicals.ts";
import { toastWithAddedSheets } from "./sheet/typical-fields.ts";
import { bindTypicalsPanel } from "./sheet/typicals-bind.ts";
import { typicalsPaneState } from "./sheet/typicals-pane.ts";
import { bindClosetsPanel } from "./sheet/closets-bind.ts";
import { bindRiserTrace, flushClosetMove } from "./sheet/riser-trace.ts";
import { bindSystemDiagramOpen } from "./sheet/system-diagram-open.ts";
import { deleteToast, keepDeleteChoice } from "./document/delete-choice.ts";
import { bindEditKeys } from "./sheet/edit-keys.ts";
import { bindCanvasMenu } from "./sheet/context-menu-bind.ts";
import { bindMinimap } from "./sheet/minimap.ts";
import { bindSelectionBar, paintSelectionBarSoon } from "./sheet/selection-bar.ts";
import { bindPickClearOfBars } from "./sheet/pick-clear-of-bars.ts";
import { selectMode, setPickMode, type SelectMode } from "./sheet/select-mode.ts";
import { installWordSelect, paintWordPick, wordsPicked } from "./sheet/word-select.ts";
import { MAX_WEIGHT_IN } from "./document/shapes.ts";
import { WORD_MARK_PAINT, wordMarkLine, type WordMark, type WordPiece } from "./document/word-pick.ts";
import type { DeskFocus } from "./sheet/title-block.ts";
import { installDockFit } from "./shell/dock-fit.ts";
import { installSheetManage } from "./sheet/sheet-bind.ts";
import { editBarHtml, LEAVE_MODE_CODE, provideViewLock } from "./sheet/edit-mode.ts";
import { nextFloor, sheetHost } from "./sheet/sheet-manage.ts";
import { sheetIdAfter } from "./document/sheet-actions.ts";
import { bindHistoryPanel, historyJump } from "./sheet/history-panel.ts";
import { amendKeepingLate, settleTopStep } from "./document/late-pages.ts";
import { writeXlsxSheet } from "./document/xlsx.ts";
import { bindPagePictures } from "./sheet/page-pictures.ts";
import { noteActivity, startActivity, withActivity } from "./sheet/activity-log.ts";
import { bindMarkupsPanel, goToMarks, markupsSummaryRows } from "./sheet/markups-panel.ts";
import { bindLinksPanel, showLinkedDevice } from "./sheet/links-panel.ts";
import { editShapeTextInPlace, provideShapeTextEditing, reattachTextEditor } from "./sheet/text-edit.ts";
import { bindTextEditBar } from "./sheet/text-edit-bar.ts";
import { editDeviceTag } from "./sheet/tag-edit.ts";
import {
  bindPrintDialog,
  printPromptFrom,
  renderPrintDialogHtml,
  scopeFromPrompt,
  styleFromPrompt,
  type PrintPrompt,
} from "./sheet/print-ui.ts";
import {
  CHROME_CLOSED,
  clearPortaledPopovers,
  isChromeMenu,
  matchingPlots,
  renderCreateProjectDialogHtml,
  renderFileMenuHtml,
  renderLandingDeskHtml,
  renderLandingResultsHtml,
  renderOpenPlotsDialogHtml,
  sheetNeighbors,
  toggleChrome,
  type ChromeOpen,
  type LandingPlot,
  type LandingSort,
  type LandingSortDir,
  firstSortDir,
  landingSortKey,
  documentListCsv, documentListName,
  sortLabels,
} from "./sheet/chrome-ui.ts";
import { isPaintTool, newTextRow, nextFill, paintForTool, trackingSettings, withToolPaint } from "./document/tool-settings.ts";
import { setTracking } from "./sheet/tracking-ui.ts";
import { parseWordMarks, wordsInk } from "./document/word-marks.ts";
import { hasBorder, type TextBackground } from "./document/text-background.ts";
import { DEFAULT_TEXT_SIZE_PT, firstTextSizePt, textRowOf, textSideOf } from "./document/text-size.ts";
import type { TextLook } from "./document/text-look.ts";
import { shapeTextHeightIn } from "./document/print-text.ts";
import { heldForPan } from "./sheet/pan-hold.ts";
import { draftPaint } from "./sheet/draft-paint.ts";
import { historyHtml, syncSnapMenu } from "./shell/zoom-control.ts";
import { loadToolSettings, onToolSettingsChange, setToolSettings, toolSettings } from "./sheet/tool-settings-client.ts";
import { plainLoadWords, stopIfUnloaded } from "./shell/load-failure.ts";
import { hasOAuthIntent, takeOAuthIntent } from "./suite/oauth-intent.ts";
import { deviceJobsImporter } from "./suite/device-jobs.ts";
import { askForWaitingCode, finishPasskey, showExpiredLink, showOAuthReturnError, bindShareButtons, bindCopyButtons, bindSuiteLanding, createShareHtml, createShareLink, landingAccount, openShareFor, openSignIn, openConnectedAccounts, addLogin, removeLogin, resetCreateShare, landingRows, copyHere, putInProject, lastEditOwed, notOnlineWhy, sendLastEdits, sendShared, sendWaiting, jobsWaiting, signOutNow, startSuiteLanding, suiteAvailable, suiteDialogNow, takePasskeyAnswer } from "./suite/suite-main.ts";
import { dropExcelLink, excelLinks, readExcelLink, saveExcelLink } from "./suite/excel-links.ts";
import { plansAddress } from "./suite/plans.ts";
import { connectedActions } from "./suite/connected-services.ts";
import { keepLastJob, lastJobToOpen } from "./shell/start-screen.ts";
import { readEmailOff, readPlan, saveEmailOff, createSuiteProject, deleteAccount as deleteSuiteAccount, downloadAccountData, jobsMadeFrom, onSuiteChange, refreshSuite, savePassword, saveProfileName, sendResetLink, signInServer, suiteRpc, suiteSession, suiteState } from "./suite/suite-account.ts";
import { plotFileKey, walkSource, type SuiteJob, canEdit as canEditSuiteProject, projectAccess, viewsOnly } from "./suite/suite-jobs.ts";
import { openSendDialog, sendProblem } from "./suite/send-dialog.ts";
import { openTransferTab, type TransferTab } from "./suite/transfer-tab.ts";
import { downloadSuiteTransfer, uploadSuiteTransfer, readSuiteTransfer, transferUrl, downloadSurveyAsset, type CrossAppAsset, type TransferTarget } from "./suite/suite-transfer.ts";
import { fetchWalkTransfer, readWalkTransfer, walkTransferJobId, walkTransferNames, type WalkTransfer } from "./suite/walk-transfer.ts";
import { installClientErrorReporter, installCrashLog } from "./suite/client-errors.ts";
import { installHeadMenus, setAccountSource, type ExportFormat } from "./shell/head-menus.ts";
import { openExportPdfDialog, type ExportChoice, type ExportInfo, type ExportKind } from "./shell/export-pdf-dialog.ts";
import { printPdf } from "./shell/print-pdf.ts";
import { exportFileName, exportPageCount, exportPageOf, pagesWithMarks, withoutMarks } from "./document/export-pages.ts";
import { installSettingsWindow, openSettings, refreshSettings } from "./shell/settings-window.ts";
import type { SyncFacts } from "./shell/settings-sync.ts";
import { loadCompany } from "./shell/settings-company.ts";
import { markPlotBuild, plotBuild } from "./shell/build-id.ts";
import { openShortcutSheet } from "./shell/shortcuts.ts";
import { bindMenuGlide } from "./shell/menu-glide.ts";
import { homeMenuPlace } from "./shell/home-menu-place.ts";
import { openHomeHelp } from "./shell/home-help.ts";
import { inDesktopApp, placeWords } from "./shell/desktop-words.ts";
import { bindHomeProjectDrag } from "./shell/home-project-drag.ts";
import { homeConfirm, homePrompt, openHomeDialog } from "./shell/home-dialog.ts";
import { captureListRows, listsThatGrew } from "./shell/list-glide.ts";
import { hideHomeToast, homeUndoIsUp, showHomeToast } from "./shell/home-toast.ts";
import { fadeHomeFills, homeFills } from "./shell/home-fade.ts";
import { focusByKey, focusKeyOf, typingSpot } from "./shell/home-focus.ts";
import { openMoveCopyDialog } from "./shell/home-move-copy.ts";
import { failureWords } from "./vendor/survey-feel/failureWords.js";
import { freeCopyName } from "./vendor/survey-feel/home/projectNameRules.js";

type JobsRootResponse = { jobsRoot: string };
type JobsResponse = { jobFolders: string[] };
type PlotsResponse = { plots: LandingPlot[]; canDelete?: boolean };
type FileDialog = "create" | "open" | null;
type PlotResponse = { document: PlotDocument; path: string; revision?: string };
type ErrorResponse = { error: string };

type AppState = {
  jobsRoot: string;
  jobFolder: string;
  projectName: string;
  openPath: string | null;
  document: PlotDocument | null;
  selectedSheetId: string | null;
  focus: DeskFocus;
  liveViewId: string | null;
  jobFolders: string[];
  plots: LandingPlot[];
  /** False until the first job list comes back: the Projects page shows skeleton rows, not "No Projects yet". */
  plotsListed: boolean;
  /** The last try at the list failed: with nothing to show, Home says so instead of "No documents yet". */
  plotsFailed: boolean;
  canDeletePlots: boolean;
  fileDialog: FileDialog;
  status: string;
  statusKind: "ok" | "error";
  /** A toast may offer one step: open the Sheet it just made. */
  statusGoSheet?: string | null;
  jobError: string;
  nameError: string;
  busy: boolean;
  selectedDeviceId: string | null;
  pendingBlockId: string | null;
  pendingMarkerNoteId: string | null;
  pendingMarkerPuff: boolean;
  deletePromptId: string | null;
  deletePromptIds: string[];
  duplicatePrompt: DuplicatePrompt | null;
  printPrompt: PrintPrompt | null;
  clashPrompt: ScheduleClashPrompt | null;
  pastePrompt: { error: string } | null;
  pendingScheduleRows: readonly ScheduleExcelRow[] | null;
  pendingPatchingRows: readonly PatchingExcelRow[] | null;
  newSheetFloor: number;
  tool: DeskTool;
  circleConstruction: CircleConstruction;
  arcConstruction: ArcConstruction;
  stroke: StrokeStyle;
  chrome: ChromeOpen;
};

/** The job's Excel holds edits the job lacks: the Patching Schedule shows Apply in its toolbar (refreshJobExcelEdits). */
let jobExcelEdits = false;

const SESSION_KEY = "plot.session.v1";

const state: AppState = {
  jobsRoot: "",
  jobFolder: "",
  projectName: "",
  openPath: null,
  document: null,
  selectedSheetId: null,
  focus: "sheet",
  liveViewId: null,
  jobFolders: [],
  plots: [],
  plotsListed: false,
  plotsFailed: false,
  canDeletePlots: false,
  fileDialog: null,
  status: "",
  statusKind: "ok",
  jobError: "",
  nameError: "",
  busy: false,
  selectedDeviceId: null,
  pendingBlockId: null,
  pendingMarkerNoteId: null,
  pendingMarkerPuff: false,
  deletePromptId: null,
  deletePromptIds: [],
  duplicatePrompt: null,
  printPrompt: null,
  clashPrompt: null,
  pastePrompt: null,
  pendingScheduleRows: null,
  pendingPatchingRows: null,
  newSheetFloor: 1,
  tool: "select",
  circleConstruction: "box",
  arcConstruction: "3point",
  stroke: defaultStroke(),
  chrome: { ...CHROME_CLOSED },
};

let fieldSaveTimer: number | undefined;

/**
 * Title block typing is one undo step per field, not one per letter (Calc,
 * Word, Survey). Each keystroke writes the document with `skip`; the step is
 * recorded once, when he leaves the field, moves to another, or anything else
 * is written. The `skip` then `normal` pattern the drags already use.
 */
/** `pick` is what was picked when the run of writes began: Undo of the step gives it back (history.ts). */
let fieldSession: { key: string; label?: string; pick?: PlotSelection } | null = null;
let nudgeTimer: number | undefined;

/** A nudge burst, a View's wheel and a Layer's Opacity end their own undo step when they pause, not on a paint. */
function closesOnPause(key: string): boolean {
  return key === "nudge" || key.startsWith("nudge:") || key.startsWith("wheel:") || key.startsWith("layer-opacity:");
}

function closeFieldSession(): void {
  const open = fieldSession;
  fieldSession = null;
  window.clearTimeout(nudgeTimer);
  if (open && state.document) {
    if (pagesLate) lateDocs.set(state.document, lateFrom ?? state.document);
    history.checkpoint({ document: state.document, label: open.label ?? historyLabel({ type: "editTitleBlockField" } as PlotAction) ?? "Edit the title block", pickBefore: open.pick });
  }
}

/**
 * Arrow keys nudge the pick: Shapes and Devices together, one undo step per
 * burst of presses (Rayon, draw.io, Visio). With nothing picked they still pan.
 * The burst is the title block's field session: `skip` writes, then one
 * checkpoint when the keys stop or anything else is written.
 */
function nudgeSelection(dxIn: number, dyIn: number): void {
  const sheet = selectedSheet();
  if (!state.document || !sheet) {
    return;
  }
  // A table that fills the canvas covers the plan: the arrows move nothing he cannot see.
  if (scheduleIsFull()) {
    return;
  }
  // A pick on another Sheet is not this Sheet's to move (desk-tools.ts `selected`).
  if (state.document.selection.kind !== "none" && state.document.selection.sheetId !== sheet.id) {
    return;
  }
  const items = selectionItems(state.document.selection);
  const shapeIds = items.filter((item) => item.kind === "shape").map((item) => item.id).filter((id) => {
    const shape = sheet.shapes.find((entry) => entry.id === id);
    return shape ? !isShapeLocked(sheet, shape) : false;
  });
  // Devices on a locked Layer stay too; they used to move (broken-feel audit, 2026-11-10).
  const deviceIds = items.filter((item) => item.kind === "device").map((item) => item.id).filter((id) => {
    const device = state.document?.devices.find((entry) => entry.id === id);
    return !device || !isDeviceLocked(sheet.layerStates, device);
  });
  const pathwayIds = pickedPathwayIds();
  if (shapeIds.length + deviceIds.length + pathwayIds.length === 0) {
    // Everything picked is locked: the key says why nothing moved.
    sayLockedPick("move");
    return;
  }
  const key = "nudge";
  if (fieldSession?.key !== key) {
    closeFieldSession();
  }
  // Shapes and Devices go as two writes; hold the pick as one first, so a
  // mixed pick stops at the frame's edge together (frame-hold.ts).
  const boxes = [
    ...sheet.shapes.filter((shape) => shapeIds.includes(shape.id)).map(shapePaintBox),
    ...state.document.devices.filter((device) => deviceIds.includes(device.id)).flatMap((device) => placedDeviceBox(device) ?? []),
  ];
  const hold = holdDelta(boxes, dxIn, dyIn, reachOf(sheet));
  if (hold.held && Math.hypot(hold.dxIn, hold.dyIn) < 1e-6) {
    setStatus(HELD_WORDS);
    render();
    return;
  }
  dxIn = hold.dxIn;
  dyIn = hold.dyIn;
  const before = state.document;
  try {
    // Picked routes ride the last write, so the Devices they serve do not bend them a second time.
    const routes = pathwayIds.length ? { pathwayIds } : {};
    if (shapeIds.length > 0 || deviceIds.length === 0) {
      state.document = applyTracked({ document: state.document, action: { type: "moveShapes", sheetId: sheet.id, shapeIds, dxIn, dyIn, ...(deviceIds.length ? {} : routes) }, policy: "skip", fieldSession: key });
    }
    if (deviceIds.length > 0) {
      state.document = applyTracked({ document: state.document, action: { type: "moveDevices", sheetId: sheet.id, deviceIds, dxIn, dyIn, ...routes }, policy: "skip", fieldSession: key });
    }
    if (hold.held) sayHeld();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't nudge that", "error");
  }
  fieldSession = { key, label: shapeIds.length + deviceIds.length + pathwayIds.length === 1 ? "Nudge" : `Nudge ${shapeIds.length + deviceIds.length + pathwayIds.length}`, pick: fieldSession?.pick ?? before.selection };
  window.clearTimeout(nudgeTimer);
  nudgeTimer = window.setTimeout(() => {
    if (fieldSession?.key === key) {
      closeFieldSession();
      render();
    }
  }, 600);
  // A nudge paints as a frame of a drag does: the plan's own layers in place, and the rest (the
  // card's X and Y, the bars) once the key rests. A full paint was 39 ms of script a press on a
  // job of 143 Devices, so a held arrow ran at under 30 steps a second (paint audit, 2026-11-10).
  if (!hold.held && before && state.document !== before && state.statusKind !== "error" && nudgeFrame(before, sheet)) {
    restPaintSoon();
  } else {
    render();
  }
  saveSoon("Saved");
}

/** The whole app paints once the hand rests, after an edit that painted the plan in place. */
function restPaintSoon(afterMs = NUDGE_REST_MS): void {
  nudgePaintOwed = true;
  window.clearTimeout(nudgePaintTimer);
  nudgePaintTimer = window.setTimeout(() => {
    if (!nudgePaintOwed) return;
    // A drag that began in the meantime holds its marks in its own wrapper: the whole paint would
    // set them home for a frame. It waits for the release.
    if (gestureLive || document.querySelector(".device-drag-layer")) restPaintSoon(NUDGE_REST_MS);
    else render();
  }, afterMs);
}

/**
 * A pick shows on the plan in the frame of the press: the marks' pick, the frame and its grips,
 * painted in place. The card and the bars follow in the very next task, after that frame is on
 * screen. One whole paint was 21 to 33 ms of a click on a plan of 79 Devices (paint audit, 2026-11-10).
 */
function paintPickInPlace(before: PlotDocument, sheetId: string, status: string): boolean {
  if (state.status !== status) return false;
  return paintPlanFirst(before, sheetId);
}

/** The plan's own layers in place now; the whole app in the task after that frame. False: paint in full. */
function paintPlanFirst(before: PlotDocument, sheetId: string): boolean {
  const doc = state.document;
  if (!doc || doc === before || state.statusKind === "error" || state.printPrompt || selectedSheet()?.kind !== "plan") return false;
  if (!paintTransformFrame(before, sheetId)) return false;
  // The bar by the pick, and whatever else follows the pick, hear of it now.
  selection.set(doc.selection);
  nudgePaintOwed = true;
  window.clearTimeout(nudgePaintTimer);
  window.requestAnimationFrame(() => {
    if (nudgePaintOwed) restPaintSoon(0);
  });
  return true;
}
/** A release's tags ease to their new spots over 200 ms (draw.css `--dur-settle`); the whole paint waits for them. */
const RELEASE_REST_MS = 240;

/**
 * A drag's release paints as its frames did: the plan's own layers in place, the tags laid out
 * afresh, and the whole app (the card, the bars) once the hand rests. The whole paint was 49 ms of
 * the release on a plan of 79 Devices (paint audit, 2026-11-10). Only when the edit left the pick
 * and the status line as they were: a new pick shows its card at once.
 *
 * In two frames (Davion B01, every Layer on, 2026-11-12: one task of 31 to 48 ms). The frame of the
 * release sets the marks down with their tags as they rode the drag (`holdPaperTags`), the routes
 * and the pick's frame. The frame after lays every tag out afresh and draws the camera views and
 * the reach rings, which stood at the old spot through the whole drag anyway. The tags ease from
 * the first frame's style, which the browser has drawn by then, so no style is read by hand.
 */
function paintReleaseInPlace(before: PlotDocument, sheetId: string, status: string): boolean {
  const doc = state.document;
  if (!doc || doc === before || state.status !== status || state.statusKind === "error") return false;
  if (JSON.stringify(doc.selection) !== JSON.stringify(before.selection)) return false;
  const was = findSheet(before, sheetId);
  if (!was) return false;
  const fit = tagFitOf(before);
  holdPaperTags({ sheetId, tags: paperTagsFor(before, was, planTextNow(was)) });
  try {
    if (!paintTransformFrame(before, sheetId, fit, undefined, "set-down")) return false;
  } finally {
    holdPaperTags(null);
  }
  restPaintSoon(RELEASE_REST_MS);
  const settle = (): void => {
    // Another edit, or a drag that began since, paints for itself; the whole paint then owes nothing here.
    if (state.document !== doc || state.selectedSheetId !== sheetId || !nudgePaintOwed || document.querySelector(".device-drag-layer")) return;
    if (paintTransformFrame(before, sheetId, fit, undefined, "settle")) restPaintSoon(RELEASE_REST_MS);
  };
  // After the release's own frame is on screen: a frame callback alone runs before that frame is drawn.
  window.requestAnimationFrame(() => window.setTimeout(settle, 0));
  return true;
}

/** A nudge's paint in place, the tags riding with their Devices as they stood (print-devices.ts `holdPaperTags`). */
function nudgeFrame(before: PlotDocument, was: NonNullable<ReturnType<typeof selectedSheet>>): boolean {
  // Read once, at the first press of a run: the frames after it hold what that press saw.
  // The too-long runs too: read from each press's own job, the Cable Schedule's lengths were 9 ms of
  // every press on the sample school (2026-11-10). The whole paint after the run reads them fresh.
  if (nudgeRun?.sheetId !== was.id) nudgeRun = { sheetId: was.id, fit: tagFitOf(before), tags: paperTagsFor(before, was, planTextNow(was)), over: { document: before, sheet: was } };
  holdPaperTags(nudgeRun);
  try {
    return paintTransformFrame(before, was.id, nudgeRun.fit, nudgeRun.over);
  } finally {
    holdPaperTags(null);
  }
}
/** The ring size and tag layout a run of nudges holds; the next whole paint drops it. */
let nudgeRun: { sheetId: string; fit: ReturnType<typeof tagFitOf>; tags: ReturnType<typeof paperTagsFor>; over: { document: PlotDocument; sheet: NonNullable<ReturnType<typeof selectedSheet>> } } | null = null;

/** How long after the last nudge the whole app paints: past a key's repeat (33 ms), short of a second look. */
const NUDGE_REST_MS = 100;
let nudgePaintOwed = false;
let nudgePaintTimer = 0;

/**
 * A frame of the pick box's scale or turn, painted in place: the plan's own layers and the pick's
 * frame, nothing else. A full paint of the desk took 25 ms of every frame on a real job, a turn at
 * under 30 frames a second (drag audit, 2026-11-09); the release paints the rest. False when this
 * desk cannot be painted in place (Title block mode, a page that is not a plan), and the caller paints in full.
 */
function paintTransformFrame(base: PlotDocument, sheetId: string, fit = tagFitOf(base), over?: { document: PlotDocument; sheet: NonNullable<ReturnType<typeof selectedSheet>> }, part: FramePart = "all"): boolean {
  holdTagFit(fit);
  try {
    return paintFrameInPlace(base, sheetId, over, part);
  } finally {
    holdTagFit(null);
  }
}

/** A release's two frames (`paintReleaseInPlace`): the marks set down, then the tags and the overlays settled. */
type FramePart = "all" | "set-down" | "settle";
function paintFrameInPlace(base: PlotDocument, sheetId: string, over?: { document: PlotDocument; sheet: NonNullable<ReturnType<typeof selectedSheet>> }, part: FramePart = "all"): boolean {
  const doc = state.document;
  const sheet = doc ? findSheet(doc, sheetId) : undefined;
  const was = findSheet(base, sheetId);
  if (!doc || !sheet || !was || !updateDeskLive(sheet, doc)) return false;
  // On a floor plan's page as it opens (Sheet mode) the layers are the same ones, so a pick and a drag there are as
  // quick as inside the plan. They waited for the whole paint, a third of a second on a slow laptop (KAL-1016).
  if (state.focus !== "viewport" && !(state.focus === "sheet" && sheet.kind === "plan")) return false;
  const zoom = layerZoomFor(sheet.id);
  // Inside an added view the live layers draw the Sheet as that view sees it, as the whole paint
  // does (desk.ts `renderPaperHtml`). The still pictures in the other views follow at the whole
  // paint, as a drag's do: AutoCAD too shows a drag only in the viewport it runs in.
  const live = liveLayersOf(sheet, doc);
  if (part !== "settle") {
    renderDeviceLayerHtml({ document: live.document, sheetId, selectedDeviceId: state.selectedDeviceId, pxPerIn: PX_PER_IN, zoom });
    if (!patchDeviceLayer(document)) return false;
    markSlotDirty("devices");
    repaintShapeLayers(live.sheet, doc.selection);
  }
  if (part !== "set-down") {
    repaintViewCones({ document: live.document, sheet: live.sheet, pxPerIn: PX_PER_IN, zoom });
    repaintRanges({ document: live.document, sheet: live.sheet, pxPerIn: PX_PER_IN, zoom });
  }
  if (part !== "settle") repaintPathways({ document: live.document, sheet: live.sheet, pxPerIn: PX_PER_IN, zoom, overFrom: over ?? { document: base, sheet: was } });
  repaintPickFrame(live.sheet, live.document);
  return true;
}

/**
 * The multi-selection box's handles (feel audit 9): every frame scales or turns
 * the pick from where it stood when the drag began, as one Scale or Rotate, and
 * the release is the one undo step.
 */
function transformPick(edit: PickTransform, policy: CheckpointPolicy): void {
  const base = gestureStart ?? state.document;
  const sheetId = state.selectedSheetId;
  if (!base || !sheetId) {
    return;
  }
  // Cable routes and Markers scale and turn with the rest, as the typed Scale and Rotate do. The box left
  // them where they were, and a pick of routes alone had a box whose handles did nothing (KAL-972).
  const items = selectionItems(base.selection).filter((item) => item.kind !== "note");
  if (policy !== "skip") {
    gestureStart = null;
  }
  try {
    const action: PlotAction = { type: "editVerb", sheetId, edit: { ...edit, items } };
    // A frame paints from the edit alone; the release works the schedules and drawn pages out, once.
    if (policy === "skip") {
      if (blocksEdits()) return;
      if (fieldSession) closeFieldSession();
      state.document = previewAction({ document: base, action });
    } else {
      // The frames were previews of the job at the press. The release is written from that job, as the
      // open one, so it is a quick edit: its pages come with the save. Worked in full it was 115 ms
      // of a pick box's release on a job of 143 Devices (2026-11-10).
      state.document = base;
      state.document = applyTracked({ document: base, action, policy });
    }
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't change the pick", "error");
  }
  if (policy === "skip" && paintTransformFrame(base, sheetId)) return;
  if (policy !== "skip" && paintPlanFirst(base, sheetId)) {
    saveSoon("Saved");
    return;
  }
  // A frame's paint reads the too-long runs from the job as it stood at the press, not the whole
  // Cable Schedule again (a third of each frame on a real job); the release reads them fresh.
  const heldSheet = policy === "skip" ? findSheet(base, sheetId) : undefined;
  holdOverRuns(heldSheet ? { document: base, sheet: heldSheet } : null);
  try {
    render();
  } finally {
    holdOverRuns(null);
  }
  if (policy !== "skip") {
    saveSoon("Saved");
  }
}

/** One write a moment after the last small edit, so a burst of edits is one save. */
function saveSoon(okPrefix: string): void {
  // Nothing a read-only tab does waits to be saved, so its dot never says it does.
  if (isReadOnlyTab()) return;
  if (saveState.get() === "saved") saveState.set("unsaved");
  // Counted from the first edit that waits, so strokes that follow each other closely are still written.
  if (fieldSaveTimer === undefined) saveAskedAt = performance.now();
  const asked = saveAskedAt;
  const arm = (afterMs: number): void => {
    window.clearTimeout(fieldSaveTimer);
    fieldSaveTimer = window.setTimeout(() => {
      // Pages a quick edit owes are laid out with this write, one task of 100 to 170 ms on a job of
      // 143 Devices. A hand still moving is about to press: the write waits for it to rest, a
      // few seconds at most, so that task does not land under the next press (2026-11-10). The write itself
      // reads the whole job again on the web, which is as long: it waits too.
      if (performance.now() - handAt < HAND_REST_MS && performance.now() - asked < SAVE_WAIT_MAX_MS) {
        arm(HAND_REST_MS);
        return;
      }
      // The schedules those pages print, one a turn, before the write lays the pages out: the settle then finds
      // them worked out, and a key pressed meanwhile waits for one schedule and not for all of them (the settle
      // was one task of 150 to 250 ms on a 537 Device job, most of it the Cable Schedule and the parts list).
      if (pagesLate && state.document && !gestureLive && warmNextSetSchedule(state.document)) {
        arm(0);
        return;
      }
      // The pages in a turn of their own; the Next card and the rest that waited follow with the write (writeOpen).
      if (pagesLate && state.document && !gestureLive && !pagesTurn) {
        pagesTurn = true;
        if (settleLatePages()) render();
        arm(0);
        return;
      }
      pagesTurn = false;
      fieldSaveTimer = undefined;
      void persistOpen(okPrefix);
    }, afterMs);
  };
  arm(280);
}
let saveAskedAt = 0;
/** The save on its way has had its turn for the late pages: it does not wait for them again. */
let pagesTurn = false;
/** When the pointer last moved or a key or button last went down. */
let handAt = 0;
/** When a button or key last went down or the wheel last turned. */
let pressAt = 0;
const HAND_REST_MS = 150;
const SAVE_WAIT_MAX_MS = 3000;
if (typeof window !== "undefined") {
  const seen = (): void => {
    handAt = performance.now();
  };
  for (const kind of ["pointermove", "pointerdown", "keydown", "wheel"] as const) window.addEventListener(kind, seen, { capture: true, passive: true });
  // A view changes only under a press, a key or the wheel; the pointer passing over the desk moves nothing.
  const pressed = (): void => {
    pressAt = performance.now();
  };
  for (const kind of ["pointerdown", "keydown", "wheel"] as const) window.addEventListener(kind, pressed, { capture: true, passive: true });
}

// Critique 6, finding 5: a reload inside those 280 ms asked "Leave site?" and,
// on Leave, dropped the edit. The waiting save starts now instead; the
// question gives it the moment it needs, and a small job goes out keepalive.
window.addEventListener("beforeunload", (event) => {
  // The others would keep the save before this one until this computer opens Plot again: send it, and ask (KAL-996).
  const link = state.document?.project.suite;
  const saved = openedRevision();
  if (lastEditOwed(link && saved ? { jobId: link.jobId, revision: saved } : null)) {
    sendLastEdits();
    event.preventDefault();
    event.returnValue = "";
  }
  leavePage();
  // Stayed on the page: saves wait for the frame again.
  window.setTimeout(() => {
    leavingPage = false;
  }, 0);
});
// A page can go with no question first (a phone, a tab the browser closes itself): the same steps, which do nothing twice.
window.addEventListener("pagehide", () => leavePage());
window.addEventListener("pageshow", () => {
  leavingPage = false;
});

/** The page goes away: everything he did is on its way to where it is kept. */
function leavePage(): void {
  leavingPage = true;
  // Words typed in a box go in the job when he leaves the box; closing or
  // reloading the page leaves it too (#942: they were dropped with no question).
  finishScheduleTyping();
  keepStandingRun();
  if (typingNotSaved()) (document.activeElement as HTMLElement).blur();
  keepOpenView();
  if (fieldSaveTimer !== undefined) {
    void flushPendingFieldSave();
  }
  for (const go of [...waitingForPaint]) go();
}
// A hidden tab gets no next frame, its timers slow down and its computer may be shut: what he just drew is saved now,
// not when he comes back to it.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  if (fieldSaveTimer !== undefined) void flushPendingFieldSave();
  keepOpenView();
  for (const go of [...waitingForPaint]) go();
});

/**
 * Undo and redo keep what he had picked, where it still exists (draw.io keeps
 * the selection across undo). When none of it does, the pick that step saved
 * comes back with it.
 */
function carrySelection(before: PlotDocument, stepped: PlotDocument, pickBefore?: PlotSelection, redone = false, shown?: string): PlotDocument {
  const after = keepShare(before, stepped);
  // A step that took him to its own Sheet shows its pick there: what he had picked on the Sheet he left is not in sight.
  const sheetId = shown ?? selectionSheetId(before.selection) ?? state.selectedSheetId;
  const sheet = sheetId ? findSheet(after, sheetId) : undefined;
  const was = sheetId ? findSheet(before, sheetId) : undefined;
  if (!sheetId || !sheet) {
    return after;
  }
  // The step's job comes back with its pages as they were, and a pick changes none of them. Worked
  // in full, the pick asked afresh where the Board Schedule prints: about 95 ms of each Ctrl+Z on a
  // job of 143 Devices (2026-11-10).
  const pick = applyActionHoldingPages;
  const onSheet = (doc: PlotDocument, id: string): boolean =>
    doc.devices.some((device) => device.id === id && device.placement.kind === "placed" && device.placement.sheetId === sheetId);
  // A door or window the step brought back to a Wall that stood comes back
  // picked in that Wall, as a Shape the step brings back does.
  const doors = (from: typeof sheet | undefined): { wallId: string; openingId: string }[] =>
    from?.shapes.flatMap((shape) => (isWall(shape) ? shape.geom.openings.map((opening) => ({ wallId: shape.id, openingId: opening.id })) : [])) ?? [];
  const had = new Set(doors(was).map((door) => door.openingId));
  const back = doors(sheet).filter((door) => !had.has(door.openingId) && was?.shapes.some((shape) => shape.id === door.wallId));
  if (back.length === 1) {
    try {
      const picked = pick({ document: after, action: { type: "selectItems", sheetId, items: [{ kind: "shape", id: back[0]!.wallId }] } });
      setFocusedOpening(back[0]!);
      return picked;
    } catch {
      // Fall through to the usual carry.
    }
  }
  const stands = (item: PickItem): boolean =>
    item.kind === "shape"
      ? sheet.shapes.some((shape) => shape.id === item.id)
      : item.kind === "device"
        ? onSheet(after, item.id)
        : item.kind === "pathway"
          ? Boolean(sheet.pathways?.some((route) => route.id === item.id))
          : item.kind === "marker"
            ? sheet.markers.some((marker) => marker.id === item.id)
            : false;
  const keep = selectionItems(before.selection).filter(stands);
  // Nothing he had picked is left (he undid its drawing, or redid a delete):
  // pick what the step brought back instead, as draw.io does.
  const revived: PickItem[] = keep.length > 0 ? [] : [
    ...sheet.shapes.filter((shape) => !was?.shapes.some((old) => old.id === shape.id)).map((shape) => ({ kind: "shape" as const, id: shape.id })),
    ...after.devices.filter((device) => onSheet(after, device.id) && !onSheet(before, device.id)).map((device) => ({ kind: "device" as const, id: device.id })),
    // A Pathway comes back picked too, as a Line does (annotation tools audit).
    ...(sheet.pathways ?? []).filter((route) => !was?.pathways?.some((old) => old.id === route.id)).map((route) => ({ kind: "pathway" as const, id: route.id })),
    ...sheet.markers.filter((marker) => !was?.markers.some((old) => old.id === marker.id)).map((marker) => ({ kind: "marker" as const, id: marker.id })),
  ];
  // A step done again leaves picked what it left picked the first time (the copy a Duplicate made).
  const again = redone && selectionSheetId(after.selection) === sheetId ? selectionItems(after.selection).filter(stands) : [];
  const items = again.length > 0 ? again : keep.length > 0 ? keep : revived;
  if (items.length === 0) {
    // On a page Plot draws (a wall layout, a riser) a Device pick names the plan the Devices sit on.
    // A Delete undone there brings them back picked on that plan, as on the plan itself: the box stayed
    // outlined while the card said nothing was picked (broken-feel audit, fault 97).
    const away = pickBefore ? selectionSheetId(pickBefore) : null;
    if (pickBefore && away && away !== sheetId && before.selection.kind === "none") {
      const placedOn = (doc: PlotDocument, id: string): boolean => doc.devices.some((device) => device.id === id && device.placement.kind === "placed" && device.placement.sheetId === away);
      const broughtBack = selectionItems(pickBefore).filter((item) => item.kind === "device" && placedOn(after, item.id) && !placedOn(before, item.id));
      if (broughtBack.length > 0) {
        try {
          return pick({ document: after, action: { type: "selectItems", sheetId: away, items: broughtBack } });
        } catch {
          // Fall through.
        }
      }
    }
    const lost = keep.length === 0 && selectionItems(before.selection).length > 0;
    if (lost || shown) {
      // The step took away what was picked and brought nothing back (he undid a
      // Duplicate or a Paste): the pick goes back to what it was before that
      // step. Word and Visio do the same. So does a step undone from another
      // Sheet: the thing it moved back comes up picked, or he cannot tell what
      // changed on the Sheet he was just taken to (broken-feel audit, 2026-11-10).
      const earlier = pickBefore && selectionSheetId(pickBefore) === sheetId ? selectionItems(pickBefore).filter(stands) : [];
      if (earlier.length > 0) {
        try {
          return pick({ document: after, action: { type: "selectItems", sheetId, items: earlier } });
        } catch {
          // Fall through to no pick.
        }
      }
      // The job the step brings back also carries the pick of when it was saved, often on the Sheet he left:
      // the panel beside the Sheet he was taken to read "That Annotation is gone" (KAL-972).
      if (lost || after.selection.kind !== "none") return pick({ document: after, action: { type: "clearSelection" } });
    }
    return after;
  }
  try {
    return pick({ document: after, action: { type: "selectItems", sheetId, items } });
  } catch {
    return after;
  }
}

function typeIntoField(key: string, action: PlotAction, label?: string): void {
  if (!state.document) {
    return;
  }
  if (fieldSession?.key !== key) {
    closeFieldSession();
  }
  const before = state.document;
  const fresh = fieldSession === null;
  state.document = applyTracked({ document: state.document, action, policy: "skip", fieldSession: key });
  const plain = label ?? historyLabel(action);
  fieldSession = { key, label: plain ? nameTheStep(plain, action, before, state.document) : undefined, pick: fieldSession?.pick ?? before.selection };
  // A step typed where no paint follows (a Note in the Notes panel): the Undo button kept the last paint's
  // words, "Undo Add note", over an "Edit note" step (round four, fault 87). Its slot alone is painted again.
  if (fresh) paintSlotOnly("history", historyHtml());
}

/**
 * A drag that writes on every frame is one undo step: frames write with `skip`
 * and the release (or a pause, for a wheel) records the step.
 */
function dragWrite(key: string, action: PlotAction, label: string, end: "release" | "pause" = "release"): void {
  const fresh = fieldSession?.key !== key;
  typeIntoField(key, action, label);
  const close = (): void => {
    if (fieldSession?.key === key) {
      closeFieldSession();
      render();
    }
  };
  if (end === "pause") {
    // A slider still held is one drag, however long he rests on it (a Layer's Opacity).
    const rest = (): void => {
      if (document.querySelector("input[type='range']:active")) nudgeTimer = window.setTimeout(rest, 600);
      else close();
    };
    window.clearTimeout(nudgeTimer);
    nudgeTimer = window.setTimeout(rest, 600);
  } else if (fresh) {
    window.addEventListener("pointerup", close, { once: true });
  }
}

/**
 * A drag that turns or sizes one Device: each frame paints from a light copy of the job (the edit
 * alone, no schedules or drawn pages worked out again) and the release writes the one real step
 * from the job as it stood at the press. A written frame cost over 30 ms on a real job, because
 * every schedule follows a Device (drag audit, 2026-11-09).
 */
let lightDrag: { key: string; base: PlotDocument; action: PlotAction; label: string } | null = null;

function dragPreview(key: string, action: PlotAction, label: string): void {
  if (!state.document || blocksEdits()) return;
  if (lightDrag?.key !== key) {
    settleLightDrag();
    if (!state.document) return;
    closeFieldSession();
    lightDrag = { key, base: state.document, action, label };
    window.addEventListener("pointerup", settleLightDrag, { once: true });
  }
  lightDrag.action = action;
  state.document = previewAction({ document: lightDrag.base, action });
}

/** The release: one undo step, or none when the Device is back as it was (Esc in a turn). */
function settleLightDrag(): void {
  const live = lightDrag;
  lightDrag = null;
  window.removeEventListener("pointerup", settleLightDrag);
  if (!live || !state.document) return;
  const id = "deviceId" in live.action ? live.action.deviceId : null;
  const of = (from: PlotDocument): string => JSON.stringify(from.devices.find((device) => device.id === id) ?? null);
  const moved = id === null || of(state.document) !== of(live.base);
  state.document = live.base;
  if (moved) {
    try {
      state.document = applyTracked({ document: live.base, action: live.action, label: live.label });
      saveSoon("Saved");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Plot can't make that change", "error");
    }
  }
  // The release shows on the plan now and the whole app in the next task. A Device corner's release
  // was 249 ms on a job of 143 Devices, pages and whole paint together (2026-11-10).
  if (moved && state.selectedSheetId && paintPlanFirst(live.base, state.selectedSheetId)) return;
  render();
}

/** Esc in a handle drag: the job is already back as it was, so the release has nothing to write. */
function dropLightDrag(): void {
  lightDrag = null;
  window.removeEventListener("pointerup", settleLightDrag);
}
let statusClearTimer: number | undefined;
let persistChain: Promise<unknown> = Promise.resolve();
/** The last frame of a route point drag: what the release writes (onEditPathway). */
let pathwayLive: { action: Extract<PlotAction, { type: "editPathway" }> } | null = null;

/** The release of a route point drag: one undo step, or nothing when the point is back where it was (Esc). */
function commitPathwayDrag(): void {
  const live = pathwayLive;
  pathwayLive = null;
  if (!live || !state.document) return;
  const sheet = findSheet(state.document, live.action.sheetId);
  if (!sheet) return;
  try {
    const of = (from: typeof sheet): string => JSON.stringify(from.pathways?.find((item) => item.id === live.action.pathwayId));
    if (of(editPathwayOn(sheet, state.document.devices, live.action)) !== of(sheet)) {
      const before = state.document;
      const was = sheet.pathways?.find((item) => item.id === live.action.pathwayId)?.points ?? [];
      const now = live.action.patch.points ?? was;
      // Every point moved by the same step: the drag was by the body, not by a grip.
      const whole = was.length > 1 && was.length === now.length && was.every((p, i) => Math.abs(now[i]!.xIn - p.xIn - (now[0]!.xIn - was[0]!.xIn)) < 1e-6 && Math.abs(now[i]!.yIn - p.yIn - (now[0]!.yIn - was[0]!.yIn)) < 1e-6);
      state.document = applyTracked({ document: before, action: live.action, label: whole ? "Move pathway" : "Move pathway point" });
      saveSoon("Saved pathway");
      // A quick edit, as a Shape's release is: the plan now, the whole app in the next task.
      if (paintPlanFirst(before, live.action.sheetId)) return;
    }
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't move that point", "error");
  }
  render();
}
/** The document as it was when a handle drag started, for `Esc` to put back. */
let gestureStart: PlotDocument | null = null;
/**
 * True while a pointer is holding a Shape. A full repaint would take the desk
 * the gesture is standing on off the page, so a selection reported by the press
 * paints the Shape layers only and the rest of the desk catches up on release.
 */
let gestureLive = false;
let gestureOwesRender = false;
/** True when frames of the live drag left the schedule pages unworked (applyTracked): the next write settles them. */
let pagesOwed = false;
/**
 * True when a quick edit on the plan left the schedule and drawn pages unworked: the save that
 * follows 280 ms after the last edit settles them, and so does anything that reads them sooner
 * (`settleLatePages`). Every Device drop, nudge and move laid every schedule out before it painted:
 * 126 to 150 ms of document work on Hillsdale's 143 Devices, 5 ms held (2026-11-10).
 */
let pagesLate = false;

/** Device edits on a plan Sheet that paint first and lay the schedules out a moment later. */
const QUICK_EDITS: ReadonlySet<PlotAction["type"]> = new Set<PlotAction["type"]>(["moveDevices", "dropDevice", "deleteSelection", "setDevicesField", "editScheduleField", "setDeviceRotation", "setDeviceTag", "editVerb", "moveShapes", "resizeShape", "rotateShape", "setShapeEnd", "editShapeVertex", "resizeDevice", "setDeviceView", "setDeviceRange", "editPathway"]);

/** The jobs a quick edit left with pages unworked: an undo step that holds one lays it out before it shows. */
/** Actions that only change what is picked, or which table is open. */
const PICKS: ReadonlySet<PlotAction["type"]> = new Set<PlotAction["type"]>(["selectItems", "selectWindow", "selectCrossing", "selectLasso", "selectNote", "selectMarker", "clearSelection", "openSchedule", "closeSchedule"]);
const lateDocs = new WeakMap<PlotDocument, PlotDocument>();
/** The job before the first quick edit since the pages were last laid out: where the issues follow each page from. */
let lateFrom: PlotDocument | null = null;

/** A step out of the history, with its pages laid out if a quick edit left them. */
function settledStep(document: PlotDocument): PlotDocument {
  const from = lateDocs.get(document);
  if (!from) return document;
  const settled = settleDragPages(document, from);
  lateDocs.delete(settled);
  if (history.current() === document) history.amendCurrent(settled);
  return settled;
}

/**
 * A step to show. On a plan its owed pages wait, as they do after the edit itself: laid out first, an Undo right
 * after a few moves stood still for half a second on a slow computer. The write that follows lays them out.
 */
function landStep(document: PlotDocument): PlotDocument {
  const from = lateDocs.get(document);
  const waits = from !== undefined && !state.printPrompt && findSheet(document, state.selectedSheetId ?? "")?.kind === "plan";
  pagesLate = waits;
  lateFrom = waits ? from : null;
  return waits ? document : settledStep(document);
}

/** The pages a quick edit owes, laid out now. True when the job changed, so the caller paints. `quiet`: an Undo's own words stay. */
function settleLatePages(quiet = false): boolean {
  if (!pagesLate || !state.document || gestureLive) return false;
  pagesLate = false;
  const before = state.document;
  const from = lateFrom ?? undefined;
  lateFrom = null;
  const settled = settleDragPages(before, from);
  // The undo step keeps the settled job too, so Undo back to it shows no stale Sheet tab.
  settleTopStep(history, lateDocs, before, settled, settleDragPages);
  if (settled === before) return false;
  // A first Block of a kind brings its Pages (riser, details, schedule). Say which, so the set
  // doesn't grow from 4 Pages to 11 with no word (real-user audit, Nov 17).
  const had = new Set(pageIdsOf(before));
  const added = pageIdsOf(settled).filter((id) => !had.has(id)).map((id) => drawingNumber(id));
  state.document = settled;
  if (added.length > 0 && !quiet) {
    pagesNews = `Added ${added.length === 1 ? `Page ${added[0]}` : `Pages ${added.slice(0, -1).join(", ")} and ${added.at(-1)}`} to the set`;
    setStatus(pagesNews);
  }
  return true;
}

/** The last "Added Pages …" line, so a drop's own words after its save don't hide it. */
let pagesNews: string | null = null;

function pageIdsOf(document: PlotDocument): string[] {
  return document.sections.flatMap((section) => section.sheets.map((one) => one.id));
}

/** The late pages, then the Next card's closet steps (page-rail.ts) and the too-long marks (pathway-layer.ts) that waited with them. True when either wants a paint. */
function settleLatePagesAndCard(quiet = false): boolean {
  const pages = settleLatePages(quiet);
  const card = !pagesLate && state.document ? closetStepsOwed(state.document) : false;
  const marks = !pagesLate && state.document ? overRunsOwed(state.document, selectedSheet()) : false;
  const words = !pagesLate && state.document ? heldOwed(state.document) : false;
  return pages || card || marks || words;
}
/**
 * True from an Undo or Redo until its write: the step paints first, and what reads every cable of its job (the Next
 * card's closet steps, the too-long marks) follows in the write. Worked out before the paint, it held each Ctrl+Z for
 * 600 ms on a job of 1,825 Devices.
 */
let stepPaint = false;
setClosetStepsLate(() => pagesLate || stepPaint);
setOverRunsLate(() => pagesLate || stepPaint);
setHoldLate(() => pagesLate || stepPaint);

// The open Sheet goes with each step, so Undo of a Duplicate goes back to the Sheet it was made from.
const history = createHistory({ openSheet: () => state.selectedSheetId, onStep: (step) => noteActivity(step, state.selectedSheetId) });

/** The order kept on this device; Plot's own word for Last edited is "saved". */
function savedLandingSort(): { sort: LandingSort; dir: LandingSortDir } {
  const { key, dir } = readHomeSort();
  return { sort: landingSortKey(key), dir };
}
/** Survey's heads: a click sorts by that column, a second click turns it round. */
function sortLandingBy(key: LandingSort): void {
  landingView.dir = key === landingView.sort ? (landingView.dir === "asc" ? "desc" : "asc") : firstSortDir(key);
  landingView.sort = key;
  writeHomeSort({ key: key === "saved" ? "edited" : key, dir: landingView.dir });
}
/** The Projects page's search and order (UI audit 25); Open lists in the same order. */
const landingView: { sort: LandingSort; dir: LandingSortDir; query: string; projectQuery: string; destination: HomeDestination; projectId: string | null; picked: string | null; previewClosed: boolean; docsView: DocsView } = {
  ...savedLandingSort(), query: "", projectQuery: "", destination: homeProjectId(window.location.search) ? "projects" : readLastPage(), projectId: homeProjectId(window.location.search),
  picked: null, previewClosed: false, docsView: "all",
};
/**
 * KAL-907 round 4: Home's columns and view (kept per device), the Filter
 * (Show is landingView.docsView; projects, labels and Edited here, for the
 * visit), Select mode with what is ticked (by row key), and the list's last
 * width, so the first paint already drops the columns that do not fit.
 */
const homeExtras = {
  columns: readColumns() as HomeColumn[],
  density: readListView() as HomeDensity,
  filter: NO_FILTER as HomeFilter,
  filterOpen: false,
  selectMode: false,
  selected: new Set<string>(),
  anchor: null as string | null,
  /** The list's content width on Documents and on a picked project, as last measured (0 until then). */
  listWidth: { documents: 0, projects: 0 },
  labelsOpenFor: null as { keys: string[]; at: DOMRect; back: HTMLElement | null } | null,
};
/**
 * This person's labels, keyed by job id (home-marks.ts markKey). Signed in, the
 * Kal Voe account is the store and the book on this device is its copy
 * (home-marks-account.ts); signed out, the device's guest book. Read once per
 * account, and kept in memory if the browser keeps no storage.
 */
let labelCache: { owner: string; book: LabelBook } | null = null;
/** The job list the old path keys were last moved to job ids for (home-marks.ts migrateMarkKeys), once per list. */
let marksMigratedFor: { plots: readonly LandingPlot[]; jobs: unknown } | null = null;
function labelBook(): LabelBook {
  const owner = markOwner(suiteState());
  if (labelCache?.owner !== owner) labelCache = { owner, book: readLabelBook(owner) };
  return labelCache.book;
}
function saveLabelBook(book: LabelBook): void {
  const owner = markOwner(suiteState());
  const before = labelBook();
  labelCache = { owner, book };
  const kept = writeLabelBook(owner, book);
  const userId = suiteState().userId;
  if (userId) void sendLabelChanges(userId, before, book);
  else if (!kept) sayNow(placeWords("This browser keeps no storage, so the labels last only for this visit."), "error");
}

/** The Project New Document makes its job in; null for New Project (KAL-907: both buttons show on Projects). */
let createIn: string | null = null;
/** The Create dialog's own heading, when it is not New Document (New template). */
let createTitle: string | null = null;
const NEW_TEMPLATE = "New template";
let pendingWalk = readWalkTransfer(window.location.search);
let attemptedWalk: WalkTransfer | null = null;
let loadingWalk = false;
let pendingTransfer = readSuiteTransfer(window.location.search);
let attemptedTransfer = "";
let resolvingSharedJob = false;
const archiveKey = "plot.home.archive.v1";
function archivedPaths(): Set<string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(archiveKey) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((path): path is string => typeof path === "string") : []);
  } catch {
    return new Set();
  }
}

function updateArchive(path: string, archive: boolean): void {
  const paths = archivedPaths();
  if (archive) paths.add(path);
  else paths.delete(path);
  localStorage.setItem(archiveKey, JSON.stringify([...paths]));
  // When each went to Archive, for its Archived column (KAL-907 round 5); a failed write only costs the date.
  try {
    const at = archivedAt();
    if (archive) at[path] = new Date().toISOString();
    else delete at[path];
    localStorage.setItem(archiveAtKey, JSON.stringify(at));
  } catch {
    // Private mode: the date shows as a dash.
  }
  if (archive) forgetTab(path);
}

/** Archive's path for a whole project (KAL-1001 E80). */
const ARCHIVED_PROJECT = "project:";
const archiveAtKey = "plot.home.archive.at.v1";
function archivedAt(): Record<string, string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(archiveAtKey) ?? "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter((entry): entry is [string, string] => typeof entry[1] === "string")) : {};
  } catch {
    return {};
  }
}

/** Archive's search, sort, pick and Select mode (Survey's ArchiveScreen), for the visit. */
const archiveView: { type: ArchiveType; query: string; sort: "archived" | "name"; dir: "asc" | "desc" | undefined; selectMode: boolean; selected: Set<string>; picked: string | null; previewClosed: boolean } = { type: "all", query: "", sort: "archived", dir: undefined, selectMode: false, selected: new Set(), picked: null, previewClosed: false };

/** Every document Home knows: the ones here, the ones only online, and Archive's (this device's marks and the server's). */
function homeDocuments() {
  const account = landingAccount(landingView.projectId);
  const suite = suiteState();
  const book = { marks: archivedPaths(), sends: archiveSends(), known: knownArchived() };
  const here = new Set(state.plots.map((plot) => plot.share?.suite?.jobId));
  const online = [...(account.elsewhere ?? []), ...(suite.archivedJobs ?? []).filter((job) => job.canManage && !here.has(job.id))];
  const inBook = (jobId: string) => inArchive({ path: "", remote: { id: jobId, available: true } }, book);
  const saved = new Set(savedHomeProjects().map((project) => project.id));
  // The copies here of a project in Archive are part of it, and come back with it (KAL-1001 E80).
  const gone = new Set(archivedProjects(suite.userId).map((project) => project.id));
  const { projects, documents } = homeProjects(state.plots.filter((plot) => !inArchive(plot, book) && !gone.has(plot.share?.suite?.projectId ?? "")), account.projects, online.filter((job) => !inBook(job.id)), (folder) => saved.has(`local:${folder}`));
  const names = new Map(account.projects.map((project) => [project.id, project.name] as const));
  const archived: LandingPlot[] = [...state.plots.filter((plot) => inArchive(plot, book)), ...online.filter((job) => inBook(job.id)).map((job) => onlineRow(job, names.get(job.projectId) ?? ""))];
  const facts = { projects: suite.projects, jobs: [...suite.jobs, ...(suite.archivedJobs ?? [])], locks: readLocks(), making: makingOffline };
  for (const plot of [...documents, ...archived]) plot.facts = docFacts(plot, facts);
  const dates = archivedAt();
  const archivedOn = Object.fromEntries(archived.map((plot) => [plot.path, book.known[plot.remote?.id ?? plot.share?.suite?.jobId ?? ""] ?? dates[plot.path] ?? ""]));
  for (const project of archivedProjects(suite.userId)) {
    const path = `${ARCHIVED_PROJECT}${project.id}`;
    archived.push({ name: project.name, projectName: project.name, path, archivedProject: project.id });
    archivedOn[path] = project.archivedAt ?? "";
  }
  return { account, projects, documents, archived, archivedOn };
}

/** One of Home's documents by its row's path, archived or not. */
function homePlot(path: string): LandingPlot | undefined {
  const { documents, archived } = homeDocuments();
  return [...documents, ...archived].find((plot) => plot.path === path) ?? state.plots.find((plot) => plot.path === path);
}

function landingScope() {
  keepOldProjects();
  const { account, projects: known, documents: all, archived, archivedOn } = homeDocuments();
  const unread = sharedList(suiteState());
  const projects = known.filter((project) => !leavingProjects.has(project.id));
  if (unread !== "known") for (const project of projects) if (isUuid(project.id)) project.counting = true;
  const documents = all.filter((plot) => !leavingProjects.has(plot.homeProjectId));
  const selectedShared = account.projects.find((project) => project.id === landingView.projectId);
  for (const local of savedHomeProjects()) {
    const group = projects.find((project) => project.id === local.id);
    if (group) group.name = local.name;
    else projects.push(local);
    for (const doc of documents) if (doc.homeProjectId === local.id) doc.projectLabel = local.name;
  }
  // A desk's Projects page opens on its first project, as Survey's and Walkthru's; a phone shows the list first.
  // On this device is no project: it opens by itself only when there is nothing else.
  if (landingView.destination === "projects" && !landingView.projectId && state.plotsListed && projects.length && !isPhoneHome()) {
    const rows = shownProjects(projects, landingView.projectQuery);
    const first = rows.find((project) => project.id !== LOCAL_DRAWINGS);
    // His own projects are on their way: wait for them, or On this device would open and stay (KAL-1016).
    if (first || unread !== "reading") {
      landingView.projectId = (first ?? rows[0] ?? projects[0]!).id;
      return landingScope();
    }
  }
  const selectedProject = projects.find((project) => project.id === landingView.projectId);
  // KAL-907: each document's labels and Last opened, this person's, keyed by the job's own id: from the
  // Kal Voe account when signed in (its copy on this device), else this device's book (home-marks.ts).
  if (state.plotsListed && (marksMigratedFor?.plots !== state.plots || marksMigratedFor.jobs !== suiteState().jobs)) {
    marksMigratedFor = { plots: state.plots, jobs: suiteState().jobs };
    if (migrateMarkKeys(documents)) labelCache = null;
  }
  const owner = markOwner(suiteState());
  const book = labelBook();
  const opened = readOpened(owner);
  const makers = new Map(suiteState().jobs.map((job) => [job.id, job.createdBy] as const));
  const me = { id: suiteState().userId, name: accountName(suiteState()) };
  for (const doc of documents) {
    const key = markKey(doc);
    doc.labels = book[key] ?? [];
    if (opened[key]) doc.openedAt = opened[key];
    if (landingView.destination === "projects") doc.owner = fileOwner(doc.homeProjectId, doc.remote?.id || doc.share?.suite?.jobId ? makers.get(doc.remote?.id ?? doc.share!.suite!.jobId) : null, me);
  }
  // The rail's Documents fold (KAL-907 round 3): All files, Shared by me and Shared with me, from the
  // Kal Voe projects' roles Plot already reads (home-docs-nav.ts).
  const sharing = suiteState().projects;
  const docsView = landingView.destination === "documents" ? landingView.docsView : "all";
  const docsCounts = docsViewCounts((state.plotsListed || documents.length) && unread !== "reading" ? documents : null, sharing);
  const filter = homeExtras.filter;
  const plots = landingView.destination === "archive" ? archived
    : landingView.destination === "documents"
      ? documents.filter((plot) => inDocsView(plot, docsView, sharing) && passesFilter({ projectKey: plot.homeProjectId, labels: plot.labels ?? [], modifiedAt: plot.modifiedAt }, filter))
      : documents.filter((plot) => plot.homeProjectId === landingView.projectId);
  // What the Filter offers: the projects that hold files ("Not in a project" for the ones in none) and the labels in use.
  const labelsOf = new Map(documents.map((doc) => [markKey(doc), doc.labels ?? []] as const));
  const labelRows = labelCounts(labelsOf, [...labelsOf.keys()]);
  const filterProjects = [...projects]
    .filter((project) => project.count > 0 || filter.projects.includes(project.id))
    .map((project) => ({ key: project.id, name: project.id === LOCAL_DRAWINGS ? "Not in a project" : project.name }))
    .sort((a, b) => Number(a.key === LOCAL_DRAWINGS) - Number(b.key === LOCAL_DRAWINGS) || a.name.localeCompare(b.name));
  // Select mode keeps only rows still in the list.
  if (homeExtras.selectMode && state.plotsListed) {
    const keys = new Set(plots.map((plot) => docKey(plot)));
    for (const key of homeExtras.selected) if (!keys.has(key)) homeExtras.selected.delete(key);
  }
  // Archive's too, and with nothing left to select its Select mode ends (A112).
  if (archiveView.selectMode) {
    const paths = new Set(archived.map((plot) => plot.path));
    for (const path of archiveView.selected) if (!paths.has(path)) archiveView.selected.delete(path);
    if (state.plotsListed && !archived.length) archiveView.selectMode = false;
  }
  const listTitle = landingView.destination === "documents" || selectedProject ? "Documents" as const : "Projects" as const;
  const projectMessage = landingView.projectId && !selectedProject ? homeProjectMessage(suiteState()) : null;
  return {
    profile: suiteState(), account: { ...account, afterHtml: "" }, projects, selectedProject, plots, listTitle, projectMessage, loadingWalk, openPath: state.openPath,
    archive: { ...archiveView, archivedAt: archivedOn },
    docsView, docsCounts, docsNavOpen: docsNavOpenNow(docsNavHasActive(docsView, landingView.destination === "documents" && filter.labels.length ? filter.labels[0]! : null)),
    sharedProjects: sharing, me: suiteState().userId,
    extras: { ...ledgerLook(), listWidth: ledgerWidthNow(landingView.destination === "projects" ? "projects" : "documents"), selectMode: homeExtras.selectMode, selected: homeExtras.selected, ...(landingView.destination === "projects" ? { project: { viewer: Boolean(selectedShared && !canEditSuiteProject(selectedShared)) } } : {}) },
    filter, filterOpen: homeExtras.filterOpen && landingView.destination === "documents", filterProjects,
    labelsInUse: allLabels(labelsOf), labelRows: state.plotsListed || documents.length ? labelRows : null,
    transferSignIn: Boolean(pendingTransfer?.projectId === null && suiteState().ready && !suiteState().userId),
    transferToReview: Boolean(state.plotsListed && pendingTransfer && suiteState().online && (pendingTransfer.projectId === null || selectedShared?.id === pendingTransfer.projectId)),
    projectReadOnly: Boolean(selectedShared && !canEditSuiteProject(selectedShared)),
    walkToReview: Boolean(state.plotsListed && pendingWalk && selectedShared?.id === pendingWalk.projectId && canEditSuiteProject(selectedShared) && suiteState().online),
  };
}

function bindOpenRows(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-open-path]").forEach((button) => {
    button.addEventListener("click", () => {
      const filePath = button.dataset.openPath;
      if (filePath) {
        void openExisting(filePath);
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-delete-plot]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const filePath = button.dataset.deletePlot;
      const name = button.dataset.deletePlotName || filePath || "this job";
      if (!filePath || state.busy) return;
      if (landingView.destination !== "archive") {
        archiveWithUndo([filePath]);
        return;
      }
      // Survey's in-app confirm (DialogCard), not the browser's box (P12).
      deleteForever([filePath]);
    });
  });
}

/* ------------------------------------------------------------------ */
/* KAL-907 round 5: Rename, Duplicate, Move and Copy to project         */
/* ------------------------------------------------------------------ */

function jobFolderOf(path: string): string {
  return path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
}

async function openStored(path: string): Promise<PlotDocument> {
  const online = remoteId(path);
  if (online) return readOnline(online);
  return (await api<PlotResponse>("/api/plots/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path }) })).document;
}

/**
 * A new job file from a document: a fresh project id and its own link, or none, in the job folder given. `shared`
 * is the Kal Voe project the copy goes in.
 */
async function saveCopy(document: PlotDocument, jobFolder: string, name: string, id: string = crypto.randomUUID(), shared: { readonly id: string; readonly name: string } | null = null): Promise<string> {
  const now = new Date().toISOString();
  const { suite: _link, ...project } = document.project;
  const copy: PlotDocument = { ...document, project: { ...project, id, name, createdAt: now, updatedAt: now, ...(shared ? { suite: { jobId: id.toLowerCase(), projectId: shared.id, projectName: shared.name } } : {}) } };
  const reply = await api<{ path: string }>("/api/plots/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: jsonBody({ jobFolder, document: copy, create: true }) });
  return reply.path;
}

let homeBusyWith = "";
/**
 * One Home file job at a time; it says what went wrong in a toast. A job whose result shows in the list
 * (a rename, a duplicate) returns no words and says nothing more, as Survey's.
 */
async function homeFileJob(words: string, job: () => Promise<string | null>): Promise<void> {
  if (homeBusyWith || state.busy) return;
  homeBusyWith = words;
  try {
    const done = await job();
    await refreshAllPlots({ quiet: true });
    if (done) showHomeToast({ text: done });
  } catch (error) {
    showHomeToast({ text: failureWords(`Plot couldn't ${words}`, error), kind: "error" });
  } finally {
    homeBusyWith = "";
  }
}

/** Rename (Survey's prompt): the job's name and its file follow, its labels and Last opened too. */
async function renameHomeDocument(path: string): Promise<void> {
  const plot = homePlot(path);
  if (!plot) return;
  const before = docName(plot);
  const name = await homePrompt({ title: "Rename document", label: "Name", value: before, confirm: "Save", maxLength: PLOT_NAME_MAX });
  if (!name || name === before) return;
  await homeFileJob("rename this document", async () => {
    // One that is only online comes down first; its new name goes back up on its own.
    const row = path;
    path = await bringHere(row);
    if (landingView.picked === row) landingView.picked = path;
    const document = await openStored(path);
    // The same rename as File's: sheets and title blocks that printed the old name follow (KAL-960, #949).
    const renamed: PlotDocument = applyAction({ document, action: { type: "renameProject", name } });
    const reply = await api<{ path: string }>("/api/plots/rename", { method: "POST", headers: { "Content-Type": "application/json" }, body: jsonBody({ path, name, document: renamed }) });
    if (reply.path !== path) {
      moveMarks(path, reply.path);
      if (landingView.picked === path) landingView.picked = reply.path;
    }
    // Its tab stays where it is, under the new name.
    renameTab(path, { path: reply.path, name });
    tellTabs({ path, to: reply.path, name });
    return null;
  });
}

/** The Kal Voe project a document is in, when he can add to it: its copies go there too. */
function sharedHome(path: string): { id: string; name: string } | null {
  const id = homePlot(path)?.share?.suite?.projectId;
  const project = suiteState().projects.find((each) => each.id === id);
  return project && canEditSuiteProject(project) ? { id: project.id, name: project.name } : null;
}

/** Duplicate (Survey's): "Name (copy)" beside it, in the same project. */
async function duplicateHomeDocuments(paths: readonly string[]): Promise<void> {
  await homeFileJob(paths.length === 1 ? "duplicate this document" : "duplicate these documents", async () => {
    const taken = new Set(landingScope().plots.map((each) => docName(each).toLowerCase()));
    for (const path of paths) {
      const document = await openStored(path);
      const name = freeCopyName(document.project.name, taken);
      taken.add(name.toLowerCase());
      const shared = sharedHome(path);
      const id = crypto.randomUUID();
      await saveCopy(document, shared || remoteId(path) ? id : jobFolderOf(path), name, id, shared);
    }
    return null;
  });
}

/** Paste (Survey's): the copied documents into the project that is open, or beside themselves. */
async function pasteHomeDocuments(): Promise<void> {
  const paths = clip.paths().filter((path) => homePlot(path));
  if (!paths.length) {
    showHomeToast({ text: "The copied document is gone. Copy it again." });
    return;
  }
  const open = landingView.destination === "projects" ? landingScope().selectedProject : undefined;
  if (!open || open.id === LOCAL_DRAWINGS) return duplicateHomeDocuments(paths);
  await homeFileJob(paths.length === 1 ? "paste this document" : "paste these documents", async () => {
    await moveCopyFiles(paths, "copy", open);
    return null;
  });
}

/** The projects a document can go in: the ones on this device, and the Kal Voe ones he can add to. */
function takesDocuments(id: string): boolean {
  return Boolean(localGroupFolder(id)) || suiteState().projects.some((project) => project.id === id && canEditSuiteProject(project));
}

/** False, once it has said why, when one of these can't leave its project: it is locked, or he can only view it. */
function canMove(plots: readonly LandingPlot[]): boolean {
  const locked = lockedReason(plots, "move");
  const held = plots.find((plot) => plot.facts?.edit === false);
  if (locked || held) showHomeToast({ text: locked ?? `You can view ${docName(held!)}, not move it`, kind: "error" });
  return !locked && !held;
}

/** Move to project… and Copy to project… (Survey's MoveCopyModal, KAL-988): every project he can put a file in. */
function openMoveCopy(paths: readonly string[], kind: "move" | "copy"): void {
  if (!paths.length) return;
  const { projects } = landingScope();
  const going = paths.map((path) => homePlot(path)).filter((plot): plot is LandingPlot & { homeProjectId?: string } => Boolean(plot));
  if (kind === "move" && !canMove(going)) return;
  const here = new Set(going.map((plot) => plot.homeProjectId ?? ""));
  openMoveCopyDialog({
    mode: kind,
    count: paths.length,
    name: going.length === 1 ? docName(going[0]!) : "",
    projects: orderedHomeProjects(sortedHomeProjects(projects.filter((project) => takesDocuments(project.id)))).map((project) => ({ id: project.id, name: project.name, here: here.size === 1 && here.has(project.id) })),
    run: async (id, mode) => {
      const project = projects.find((each) => each.id === id);
      if (!project) throw new Error("That project is gone.");
      const count = await moveCopyFiles(paths, mode, project);
      homeExtras.selected = new Set();
      await refreshAllPlots({ quiet: true });
      showHomeToast({ text: `${mode === "move" ? "Moved" : "Copied"} ${count === 1 ? "1 document" : `${count} documents`} to ${project.name}` });
    },
  });
}

/**
 * Move or copy documents into a project: how many went. One kept on this device is a job folder here; a Kal Voe
 * project is the link the file carries, and the list goes up on its own.
 */
async function moveCopyFiles(paths: readonly string[], kind: "move" | "copy", project: { readonly id: string; readonly name: string }): Promise<number> {
  const folder = localGroupFolder(project.id);
  const { documents } = homeDocuments();
  const going = kind === "copy" ? [...paths] : paths.filter((path) => documents.find((plot) => plot.path === path)?.homeProjectId !== project.id);
  const taken = new Set(documents.filter((each) => each.homeProjectId === project.id).map((each) => docName(each).toLowerCase()));
  for (const row of going) {
    if (kind === "copy") {
      const document = await openStored(row);
      const id = crypto.randomUUID();
      const name = taken.has(document.project.name.toLowerCase()) ? freeCopyName(document.project.name, taken) : document.project.name;
      taken.add(name.toLowerCase());
      await saveCopy(document, folder ?? id, name, id, folder ? null : project);
      continue;
    }
    const path = await bringHere(row);
    if (landingView.picked === row) landingView.picked = path;
    if (!folder) {
      await putInProject(path, project.id);
      continue;
    }
    const oldId = String((await openStored(path)).project.id ?? "").toLowerCase();
    // Out of its Kal Voe project first: when that is refused, nothing here has changed.
    const wasShared = Boolean(state.plots.find((plot) => plot.path === path)?.share?.suite);
    if (wasShared) await putInProject(path, null);
    const document = await openStored(path);
    const own = document.project.name;
    const name = taken.has(own.toLowerCase()) ? freeCopyName(own, taken) : own;
    taken.add(name.toLowerCase());
    // A move keeps the job's own id, so its labels and Last opened (keyed by it) stay with it; one that was
    // shared takes a new id, so its shared row is left alone, and its marks move to the new id (KAL-907).
    const newId = !wasShared && isJobKey(oldId) ? document.project.id : crypto.randomUUID();
    const to = await saveCopy(document, folder, name, newId);
    await api("/api/plots/delete", { method: "POST", body: JSON.stringify({ path }) });
    moveMarks(path, to);
    if (isJobKey(oldId) && newId.toLowerCase() !== oldId) {
      moveMarks(oldId, newId.toLowerCase());
      const book = labelBook();
      if (book[oldId]) {
        const next = { ...book, [newId.toLowerCase()]: book[oldId]! };
        delete next[oldId];
        saveLabelBook(next);
      }
    }
    renameTab(path, { path: to, name });
    if (landingView.picked === path) landingView.picked = to;
  }
  return going.length;
}

/** Documents dropped on a project: Survey's words, for the files that moved. */
function dropOnProject(paths: readonly string[], project: { readonly id: string; readonly name: string }): void {
  if (!paths.length) return;
  const { documents } = homeDocuments();
  const going = documents.filter((plot) => paths.includes(plot.path));
  if (going.every((plot) => plot.homeProjectId === project.id)) {
    showHomeToast({ text: `Already in ${project.name}` });
    return;
  }
  if (!canMove(going)) return;
  void homeFileJob("move these documents", async () => {
    const moved = await moveCopyFiles(paths, "move", project);
    homeExtras.selected = new Set();
    return `Moved ${moved === 1 ? "1 document" : `${moved} documents`} to ${project.name}`;
  });
}

/**
 * Put a document in Archive or bring it back. One in a Kal Voe project that is his to delete goes there for
 * everyone, as Survey's; the server hears of it now, or when the connection is back. Anything else is this device's.
 */
function setArchived(path: string, archive: boolean): void {
  const plot = homePlot(path);
  const jobId = plot?.remote?.id ?? plot?.share?.suite?.jobId;
  const { jobs, archivedJobs } = suiteState();
  const shared = jobId && [...jobs, ...(archivedJobs ?? [])].some((job) => job.id === jobId && job.canManage);
  if (shared) queueArchiveSend(jobId, archive);
  if (!shared || !archive) updateArchive(path, archive);
  if (archive) forgetTab(path);
}

const isShelved = (plot: LandingPlot): boolean => inArchive(plot, { marks: archivedPaths(), sends: archiveSends(), known: knownArchived() });

/**
 * A walk or a Survey job came again for a document in Archive: the document goes back in use first (KAL-1055). Left there, it took the
 * changes on this computer only, and nobody else ever saw them. Throws the reason when it isn't his to restore.
 */
async function outOfArchive(plot: LandingPlot | undefined, shelved: SuiteJob | undefined): Promise<void> {
  if (shelved) {
    const refusal = archiveRefusal(shelved);
    if (refusal) throw new Error(refusal);
    queueArchiveSend(shelved.id, null);
    await changeJobState("restore", shelved.id);
    if (plot) updateArchive(plot.path, false);
  } else if (plot && isShelved(plot)) {
    setArchived(plot.path, false);
    void sendArchive();
  } else return;
  sayNow(`“${shelved?.name ?? docName(plot!)}” is back from Archive.`);
}

/** Stops with the reason when the document a walk or a Survey job belongs in is locked: before anything is asked, opened or taken out of Archive. */
function refuseIfLocked(plot: LandingPlot | undefined, job: SuiteJob | undefined): void {
  const id = job?.id ?? lockId({ id: plot?.share?.projectId ?? "", suite: plot?.share?.suite ?? null });
  const lock = lockOf(id);
  if (!job?.lockedAt && !lock) return;
  // One locked only on this device is his.
  throw new Error(lockRefusal(job?.name ?? docName(plot!), job ? job.canManage === true : !lock?.server));
}

/** The shared job of a document here, in use or in Archive. */
const sharedOf = (plot: LandingPlot): SuiteJob | undefined => {
  const { remote, shelved } = sharedJob(plot.share?.suite?.jobId ?? "", suiteState());
  return remote ?? shelved;
};

/** The Projects this person can change documents in. */
const editableProjects = (): string[] => suiteState().projects.filter((project) => canEditSuiteProject(project)).map((project) => project.id);

/** A shared document this computer has no copy of: out of Archive when it is there, then copied here. Answers with its path here. */
async function fetchShared({ remote, shelved }: { readonly remote?: SuiteJob; readonly shelved?: SuiteJob }): Promise<string | null> {
  await outOfArchive(undefined, shelved);
  const job = remote ?? shelved;
  return job ? copyHere(job.id) : null;
}

/** Restore from Archive, with Undo in the toast (Survey's). */
function restoreWithUndo(picked: readonly string[]): void {
  if (!picked.length) return;
  const projects = picked.filter((path) => path.startsWith(ARCHIVED_PROJECT));
  if (projects.length) {
    void restoreProjectsWithUndo(projects, picked.filter((path) => !projects.includes(path)));
    return;
  }
  const paths = picked;
  const only = paths.length === 1 ? homePlot(paths[0]!) : undefined;
  try {
    for (const path of paths) setArchived(path, false);
  } catch {
    showHomeToast({ text: paths.length === 1 ? "Plot couldn't restore this document." : "Plot couldn't restore these documents.", kind: "error" });
    return;
  }
  for (const path of paths) archiveView.selected.delete(path);
  render();
  void sendArchive();
  showHomeToast({
    text: only ? `Restored “${docName(only)}”` : `Restored ${paths.length} items`,
    action: { label: "Undo", run: () => { for (const path of paths) setArchived(path, true); render(); void sendArchive(); } },
  });
}

/** Archived projects go back on the server, with any files picked beside them, and Undo puts all of it back. */
async function restoreProjectsWithUndo(projects: readonly string[], paths: readonly string[]): Promise<void> {
  const name = projects.length + paths.length === 1 ? docName(homePlot(projects[0]!)!) : "";
  const { done, note, failed } = await moveArchivedProjects(projects.map((path) => path.slice(ARCHIVED_PROJECT.length)), false);
  if (!failed) for (const path of paths) setArchived(path, false);
  const count = done.length + (failed ? 0 : paths.length);
  for (const path of [...projects, ...paths]) archiveView.selected.delete(path);
  render();
  void sendArchive();
  if (failed) showHomeToast({ text: failed, kind: "error" });
  if (!count) return;
  showHomeToast({
    text: name ? note ?? `Restored “${name}”` : [`Restored ${count} ${count === 1 ? "item" : "items"}`, note].filter(Boolean).join(". "),
    action: { label: "Undo", run: () => {
      if (!failed) for (const path of paths) setArchived(path, true);
      void sendArchive();
      void moveArchivedProjects(done, true).then((again) => {
        render();
        if (again.failed) showHomeToast({ text: again.failed, kind: "error" });
      });
    } },
  });
}

/** Delete forever, after Survey's in-app question; one file after another. */
function deleteForever(paths: readonly string[]): void {
  const plots = paths.map((path) => homePlot(path)).filter((plot): plot is LandingPlot => Boolean(plot));
  if (!plots.length) return;
  // Asked from a row's menu: the menu stayed open under the question.
  closeHomeMenus();
  const many = plots.length > 1;
  const whole = plots.filter((plot) => plot.archivedProject).length;
  void homeConfirm({
    title: many ? `Delete ${plots.length} items forever?` : `Delete "${docName(plots[0]!)}" forever?`,
    message: `${whole ? `All archived files in ${whole === 1 ? "the project" : "the projects"} go too, including files archived separately. Any linked Walkthru walks stay in Walkthru.` : `${many ? "Their" : "Its"} Pages, Blocks, Tags and drawings go too.`} This can't be undone.`,
    confirm: "Delete forever",
    busy: "Deleting…",
    danger: true,
    run: async () => {
      const failed: string[] = [];
      let why: unknown = null;
      const online = new Set((suiteState().archivedJobs ?? []).map((job) => job.id));
      for (const plot of plots) {
        const jobId = plot.remote?.id ?? plot.share?.suite?.jobId;
        try {
          if (plot.archivedProject) {
            await deleteProjectForever(plot.archivedProject);
            for (const copy of state.plots.filter((each) => each.share?.suite?.projectId === plot.archivedProject)) await deleteStoredPlot(copy.path, docName(copy), { quiet: true });
            continue;
          }
          if (jobId && (online.has(jobId) || archiveSends()[jobId])) await forgetOnline(jobId);
          if (!plot.remote && !(await deleteStoredPlot(plot.path, docName(plot), { quiet: true }))) throw new Error("");
        } catch (error) {
          failed.push(docName(plot));
          why = error;
        }
      }
      archiveView.selected = new Set();
      if (whole) {
        await refreshSuite();
        await loadArchivedProjects();
      }
      render();
      const gone = plots.length - failed.length;
      const items = (count: number) => `${count} ${count === 1 ? "item" : "items"}`;
      showHomeToast(!failed.length ? { text: many ? `Deleted ${items(gone)}` : `Deleted “${docName(plots[0]!)}”` }
        : { text: failureWords(`${gone ? `Deleted ${items(gone)}. ` : ""}Plot couldn't delete ${failed.slice(0, 3).join(", ")}${failed.length > 3 ? ` and ${failed.length - 3} more` : ""}`, why), kind: "error" });
    },
  });
}

/**
 * Survey's Delete on Home (P13): the files go to Archive and a toast at the
 * bottom says so with Undo, which puts them back.
 */
function archiveWithUndo(asked: readonly string[]): void {
  const locked = lockedReason(asked.flatMap((path) => homePlot(path) ?? []), "delete");
  if (locked) {
    showHomeToast({ text: locked, kind: "error" });
    return;
  }
  const paths = asked.filter((path) => homePlot(path)?.facts?.remove !== false);
  if (!paths.length) {
    if (asked.length) showHomeToast({ text: NOT_YOURS_TO_DELETE, kind: "error" });
    return;
  }
  try {
    for (const path of paths) setArchived(path, true);
  } catch {
    // Try again asks for the same files, as Survey's.
    showHomeToast({ text: paths.length === 1 ? "Plot couldn't move this document to Archive." : "Plot couldn't move these documents to Archive.", kind: "error", action: { label: "Try again", run: () => archiveWithUndo(paths) } });
    return;
  }
  for (const path of paths) homeExtras.selected.delete(path);
  if (paths.includes(landingView.picked ?? "")) landingView.picked = null;
  render();
  void sendArchive();
  if (paths.length < asked.length) showHomeToast({ text: `${asked.length - paths.length === 1 ? "1 document stays" : `${asked.length - paths.length} documents stay`}. ${NOT_YOURS_TO_DELETE}.`, kind: "warn" });
  // A second Archive while Undo is still up adds to it, so Undo brings all of them back (Survey's).
  undoArchive = homeUndoIsUp() ? [...undoArchive, ...paths] : [...paths];
  const all = undoArchive;
  showHomeToast({
    text: all.length === 1 ? "Moved to Archive" : `Moved ${all.length} documents to Archive`,
    undo: all.length === 1 ? "one" : "many",
    action: {
      label: "Undo",
      run: () => {
        undoArchive = [];
        try {
          for (const path of all) setArchived(path, false);
        } catch {
          showHomeToast({ text: "Plot couldn't put them back.", kind: "error" });
          return;
        }
        render();
        void sendArchive();
      },
    },
  });
}
let undoArchive: readonly string[] = [];

/**
 * A finger, a pen, a phone, or a Documents card too narrow for its Preview pane opens a row at once, as
 * Survey's does: there is no pane to show the pick in (KAL-907 6(b), home.css @container home-page).
 */
function opensOnTap(event: MouseEvent): boolean {
  const pointer = (event as PointerEvent).pointerType;
  if (pointer === "touch" || pointer === "pen" || window.matchMedia?.(PHONE_DEVICE_QUERY).matches === true) return true;
  const card = document.querySelector<HTMLElement>(".home-ledger");
  return landingView.destination === "documents" && card !== null && !previewPaneFits(card.clientWidth);
}

/**
 * The rail's chevron (KAL-907 round 3): the fold glides open or shut in place (fold.css) and the choice is
 * kept on this device; the count moves between the Documents row (folded) and All files (open), as Survey's.
 */
function foldDocsNav(root: ParentNode): void {
  const open = toggleDocsNav();
  const toggle = root.querySelector<HTMLButtonElement>("[data-docs-nav-toggle]");
  toggle?.setAttribute("aria-expanded", String(open));
  toggle?.setAttribute("aria-label", open ? "Hide document filters" : "Show document filters");
  if (toggle) toggle.innerHTML = icon(open ? "chev" : "chevRight", 12);
  root.querySelector("[data-docs-nav-fold]")?.classList.toggle("is-shut", !open);
  const count = root.querySelector<HTMLElement>("[data-docs-nav-row] .home-nav-count");
  if (count) count.hidden = open;
}

/** All files, Shared by me or Shared with me: the Documents page, narrowed to that view. */
function pickDocsView(view: DocsView): void {
  if (landingView.destination !== "documents") setSelectMode(false);
  landingView.destination = "documents";
  landingView.projectId = null;
  landingView.docsView = view;
  // A view picked in the rail stands alone, as Survey's: a label picked there lets go.
  homeExtras.filter = { ...homeExtras.filter, labels: [] };
  landingView.query = "";
  landingView.picked = null;
  landingView.previewClosed = false;
  const url = new URL(window.location.href);
  url.searchParams.delete("project");
  window.history.replaceState(null, "", url);
  render();
  document.querySelector<HTMLElement>(`[data-home-docs-view="${view}"]`)?.focus({ preventScroll: true });
}

/** The panel time from the tokens (0 under reduced motion). */
function panelMs(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--motion-panel").trim();
  const ms = raw.endsWith("ms") ? parseFloat(raw) : raw.endsWith("s") ? parseFloat(raw) * 1000 : 200;
  return Number.isFinite(ms) ? ms : 200;
}

/**
 * The Preview pane glides, as Survey's (hub.css, P17): the card's columns
 * move over the panel time and the pane keeps its width as it slides in from
 * the right or out past it; it is drawn away only once it has gone.
 */
let previewGlide = 0;
function glidePreview(way: "open" | "close"): void {
  const card = document.querySelector<HTMLElement>(".home-ledger.has-preview");
  const ms = panelMs();
  const serial = ++previewGlide;
  if (way === "close") {
    if (!card || ms <= 0) {
      landingView.previewClosed = true;
      render();
      return;
    }
    card.classList.add("is-shut");
    window.setTimeout(() => {
      if (serial !== previewGlide) return;
      landingView.previewClosed = true;
      render();
    }, ms);
    return;
  }
  if (!card || ms <= 0) return;
  // The paint may have measured the open card already: from there "shut" would itself start a glide, and
  // taking it off at once would turn that one round on the spot. Shut it with no motion, then let it open.
  card.style.transition = "none";
  card.classList.add("is-shut");
  void card.offsetWidth;
  card.style.transition = "";
  card.classList.remove("is-shut");
}

/** Change Archive and paint it; its Preview glides open or shut when the change moved it (Survey's useStaysForExit). */
function changeArchive(change: () => void, focus: string | null): void {
  const pane = () => document.querySelector<HTMLElement>(".home-archive.has-preview");
  const before = pane();
  const wasShut = before?.classList.contains("is-shut");
  change();
  renderKeeping(focus);
  const card = pane();
  if (!before || !card || panelMs() <= 0) return;
  const shut = card.classList.contains("is-shut");
  if (shut === wasShut) return;
  card.style.transition = "none";
  card.classList.toggle("is-shut", !shut);
  void card.offsetWidth;
  card.style.transition = "";
  card.classList.toggle("is-shut", shut);
}

/** The archived rows on screen: what Select all takes, and what a search keeps picked (Survey's). */
function archivedRowPaths(): string[] {
  return archiveMatches(landingScope().plots, { ...archiveView, archivedAt: archivedAt() }).map((plot) => plot.path);
}

/**
 * A pick moves one mark and shows another file in the Preview, so only those change. Drawing the whole page again made
 * every row new: with 900 files a click stood still for more than a second (KAL-1016). False sends the caller to a paint.
 */
function pickInPlace(path: string): boolean {
  const pane = document.querySelector<HTMLElement>(".home-ledger.has-preview:not(.is-shut) > .home-preview[data-home-preview]");
  const results = document.querySelector<HTMLElement>("[data-landing-results]");
  const plot = homePlot(path);
  const button = results?.querySelector<HTMLElement>(`[data-home-pick="${CSS.escape(path)}"]`);
  if (!pane?.querySelector("[data-home-open-picked]") || !results || !plot || !button || landingView.destination !== "documents" || homeExtras.selectMode || homeExtras.selected.size > 0) return false;
  results.querySelectorAll<HTMLElement>("[data-home-doc].is-picked").forEach((row) => {
    row.classList.remove("is-picked");
    row.querySelector("[data-home-pick]")?.setAttribute("aria-pressed", "false");
  });
  button.closest("[data-home-doc]")?.classList.add("is-picked");
  button.setAttribute("aria-pressed", "true");
  const fresh = document.createElement("template");
  fresh.innerHTML = docPreviewHtml(plot, { suite: landingRows(), canDelete: state.canDeletePlots }).trim();
  const next = fresh.content.firstElementChild;
  if (!(next instanceof HTMLElement)) return false;
  pane.replaceWith(next);
  bindHomeRows(next);
  bindShareButtons(next);
  bindCopyButtons(next);
  fillHomePreviews(next);
  fillHomeTeams();
  return true;
}

/** Pick a Document's row: the Preview pane shows it (KAL-907). Focus stays on the row through the repaint. */
function pickHomeDocument(path: string): void {
  const wasClosed = landingView.previewClosed;
  landingView.picked = path;
  landingView.previewClosed = false;
  if (wasClosed || !pickInPlace(path)) render();
  if (wasClosed) glidePreview("open");
  document.querySelector<HTMLElement>(`[data-home-pick="${CSS.escape(path)}"]`)?.focus({ preventScroll: true });
}

/** Close the open Home menus: each fades out over the menu exit time (80ms), Survey's, then hides. */
function closeHomeMenus(except?: Element | null): void {
  document.querySelectorAll<HTMLElement>(".home-menu:not([hidden]):not(.is-leaving)").forEach((menu) => {
    if (menu === except) return;
    menu.parentElement?.querySelector("[data-home-menu]")?.setAttribute("aria-expanded", "false");
    menu.classList.add("is-leaving");
    const done = () => {
      if (!menu.classList.contains("is-leaving")) return;
      menu.classList.remove("is-leaving", "is-steady");
      menu.hidden = true;
    };
    menu.addEventListener("animationend", done, { once: true });
    window.setTimeout(done, 200);
  });
}

/**
 * Open a Home menu fixed on the page (Survey's menuAtButton): under its
 * button with the right edges in line and 4px between, or over it when it
 * would run past the window's foot; at a right-click, 2px from the pointer.
 * Too tall for both sides, it scrolls (home-menu-place.ts).
 */
function openHomeMenu(menu: HTMLElement, at: { button?: HTMLElement; x?: number; y?: number }, fromKeys: boolean): void {
  closeHomeMenus(menu);
  menu.classList.remove("is-leaving", "is-steady");
  menu.hidden = false;
  menu.style.right = "auto";
  menu.style.bottom = "auto";
  // Measured whole: a cap left from the last opening (a shorter window) would hide rows from the sum.
  menu.style.maxHeight = "";
  menu.scrollTop = 0;
  const box = at.button?.getBoundingClientRect();
  const place = homeMenuPlace(
    box ? { kind: "button", top: box.top, bottom: box.bottom, right: box.right } : { kind: "point", x: at.x ?? 0, y: at.y ?? 0 },
    { width: menu.offsetWidth, height: menu.offsetHeight },
    { width: window.innerWidth, height: window.innerHeight },
  );
  at.button?.setAttribute("aria-expanded", "true");
  menu.style.left = `${place.left}px`;
  menu.style.top = `${place.top}px`;
  // Too tall for either side of its button (a phone 320 or 360 wide, #967): it scrolls in the room it has.
  if (place.maxHeight !== null) menu.style.maxHeight = `${place.maxHeight}px`;
  const up = place.up;
  menu.classList.toggle("opens-up", up);
  bindMenuGlide(menu);
  // Survey's focus rule: from the keyboard the first row takes it; from a pointer the menu itself.
  const first = [...menu.querySelectorAll<HTMLElement>("[role^='menuitem']")].find((row) => row.getClientRects().length > 0);
  if (fromKeys) first?.focus();
  else {
    menu.tabIndex = -1;
    menu.focus({ preventScroll: true });
  }
}

/** One Home menu's own clicks and keys: a row picks and closes, the arrows, Home and End move, Escape and Tab close. */
function bindHomeMenu(menu: HTMLElement): void {
  menu.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("[role^='menuitem']")) {
      // A press let go beside its row cancels the click. The menu lies in its document's row, which would take the click, draw the list again and lose the menu.
      event.stopPropagation();
      return;
    }
    // A row that can't work now keeps the menu up; the page says why (bindHomeExtras).
    if (event.target.closest('[aria-disabled="true"]')) return;
    closeHomeMenus();
    // The focus goes back to the ⋮ first, so a dialog the row opens hands it back there (Survey's).
    menu.parentElement?.querySelector<HTMLElement>("[data-home-menu]")?.focus({ preventScroll: true });
  });
  menu.addEventListener("keydown", (event) => {
    const items = [...menu.querySelectorAll<HTMLElement>("[role^='menuitem']:not(:disabled)")].filter((row) => row.getClientRects().length > 0);
    const at = items.indexOf(document.activeElement as HTMLElement);
    const back = () => menu.parentElement?.querySelector<HTMLElement>("[data-home-menu]")?.focus();
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeHomeMenus();
      back();
    } else if (event.key === "Tab") {
      // Survey's menus hold Tab: it closes the menu and the focus goes back to its button.
      event.preventDefault();
      closeHomeMenus();
      back();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      items[at < 0 ? (event.key === "ArrowDown" ? 0 : items.length - 1) : (at + (event.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      items[event.key === "Home" ? 0 : items.length - 1]?.focus();
    }
  });
}

/** The menu of a right-clicked row (or the menu key on one): its own, or the selection's when it is one of several picked. */
function openRowContextMenu(row: HTMLElement, at: { x: number; y: number }, fromKeys: boolean): void {
  const archived = row.dataset.homeArchived;
  if (archived !== undefined) {
    if (!archiveView.selectMode && archiveView.picked !== archived) {
      archiveView.picked = archived;
      render();
    }
    const menu = document.querySelector<HTMLElement>(`[data-home-archived="${CSS.escape(archived)}"] > .home-menu`);
    if (menu) openHomeMenu(menu, at, fromKeys);
    return;
  }
  const path = row.dataset.homeDoc ?? "";
  const plot = homePlot(path);
  if (!plot) return;
  const documents = landingView.destination === "documents";
  if (documents && homeExtras.selected.size >= 2 && homeExtras.selected.has(docKey(plot))) {
    row.querySelector(":scope > .home-bulk-menu")?.remove();
    row.insertAdjacentHTML("beforeend", bulkMenuHtml([...homeExtras.selected].flatMap((path) => homePlot(path) ?? []), { canDelete: state.canDeletePlots, canShare: Boolean(suiteState().email) }));
    const menu = row.querySelector<HTMLElement>(":scope > .home-bulk-menu")!;
    bindHomeMenu(menu);
    openHomeMenu(menu, at, fromKeys);
    return;
  }
  if (documents && (homeExtras.selected.size || landingView.picked !== path)) {
    homeExtras.selected = new Set();
    homeExtras.anchor = path;
    landingView.picked = path;
    if (!pickInPlace(path)) render();
  } else if (landingView.destination === "projects" && landingView.picked !== path) {
    landingView.picked = path;
    document.querySelectorAll<HTMLElement>("[data-home-pick]").forEach((each) => {
      each.setAttribute("aria-pressed", String(each.dataset.homePick === path));
      each.closest(".home-row")?.classList.toggle("is-picked", each.dataset.homePick === path);
    });
  }
  const now = document.querySelector<HTMLElement>(`:is(.home-row, .home-tile)[data-home-doc="${CSS.escape(path)}"]`);
  const menu = now?.querySelector<HTMLElement>(":scope > .home-menu");
  if (menu) openHomeMenu(menu, at, fromKeys);
}

/**
 * Home's rows, built as Survey's: a click picks, a double-click or Enter
 * opens, and the ⋯ button opens the row's menu.
 */
function bindHomeRows(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-home-pick]").forEach((button) => {
    const path = button.dataset.homePick ?? "";
    button.addEventListener("click", (event) => {
      if (!path || state.busy) return;
      // Select mode (KAL-907 round 4): a click ticks the row, Shift ticks the run from the last one.
      if (homeExtras.selectMode) {
        tickHomeRow(path, event.shiftKey);
        renderKeeping(`[data-home-pick="${CSS.escape(path)}"]`);
        return;
      }
      // Survey's desktop picks (DocumentsLedger.jsx): Ctrl or Cmd adds or takes away one, Shift takes the run
      // from the last one; two or more show the "N selected" pane. A plain click goes back to one.
      if (landingView.destination === "documents" && (event.ctrlKey || event.metaKey || event.shiftKey) && !opensOnTap(event)) {
        event.preventDefault();
        if (!homeExtras.selected.size && landingView.picked) {
          homeExtras.selected = new Set([landingView.picked]);
          homeExtras.anchor = landingView.picked;
        }
        tickHomeRow(path, event.shiftKey);
        if (homeExtras.selected.size === 1) landingView.picked = [...homeExtras.selected][0]!;
        const wasClosed = landingView.previewClosed;
        landingView.previewClosed = false;
        renderKeeping(`[data-home-pick="${CSS.escape(path)}"]`);
        if (wasClosed) glidePreview("open");
        return;
      }
      if (homeExtras.selected.size && landingView.destination === "documents") {
        homeExtras.selected = new Set();
        homeExtras.anchor = path;
      }
      if (opensOnTap(event) || landingView.destination === "projects" && event.detail > 1) {
        void openExisting(path);
        return;
      }
      if (event.detail > 1) return;
      if (landingView.destination === "projects") {
        landingView.picked = path;
        root.querySelectorAll<HTMLButtonElement>("[data-home-pick]").forEach((each) => {
          each.setAttribute("aria-pressed", String(each === button));
          each.closest(".home-row")?.classList.toggle("is-picked", each === button);
        });
        return;
      }
      if (landingView.picked !== path || landingView.previewClosed || document.querySelector("[data-home-bulk-pane]")) pickHomeDocument(path);
    });
    button.addEventListener("dblclick", (event) => {
      // Two quick Ctrl or Shift clicks change the selection twice; they never open a file (Survey's).
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (path && !state.busy && !(homeExtras.selectMode)) void openExisting(path);
    });
    button.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || !path) return;
      event.preventDefault();
      if (homeExtras.selectMode) {
        tickHomeRow(path, event.shiftKey);
        renderKeeping(`[data-home-pick="${CSS.escape(path)}"]`);
        return;
      }
      void openExisting(path);
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-home-menu]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const menu = button.parentElement?.querySelector<HTMLElement>(".home-menu");
      if (!menu) return;
      if (!menu.hidden && !menu.classList.contains("is-leaving")) {
        closeHomeMenus();
        return;
      }
      openHomeMenu(menu, { button }, event.detail === 0);
    });
  });
  // A right-click on a row or a tile opens its menu at the pointer, as Survey's (P9, KAL-988): a row
  // outside the selection is picked and previewed first; inside a selection of two or more the menu
  // acts on all of them. In Select mode the browser keeps its own menu.
  root.querySelectorAll<HTMLElement>(".home-row[data-home-doc], .home-tile[data-home-doc], .home-row[data-home-archived]").forEach((row) => {
    row.addEventListener("contextmenu", (event) => {
      if (event.shiftKey && event.button === 2 || (event.target instanceof Element && event.target.closest("input, textarea, .home-menu"))) return;
      if (homeExtras.selectMode) return;
      if (!row.querySelector(":scope > .home-menu")) return;
      event.preventDefault();
      openRowContextMenu(row, { x: event.clientX, y: event.clientY }, event.button !== 2 && !event.ctrlKey);
    });
  });
  // A project's row opens its menu at the pointer too, and is not picked by it (Survey's ProjectsFolderTree).
  root.querySelectorAll<HTMLElement>(".home-project-item").forEach((row) => {
    row.addEventListener("contextmenu", (event) => {
      if (event.target instanceof Element && event.target.closest(".home-menu")) return;
      event.preventDefault();
      const menu = row.querySelector<HTMLElement>(":scope > .home-menu");
      if (menu) openHomeMenu(menu, { x: event.clientX, y: event.clientY }, event.button !== 2 && !event.ctrlKey);
      else closeHomeMenus();
    });
  });
  root.querySelectorAll<HTMLElement>(".home-menu").forEach(bindHomeMenu);
  root.querySelectorAll<HTMLButtonElement>("[data-home-open-picked]").forEach((button) => {
    button.addEventListener("click", () => {
      const path = button.dataset.homeOpenPicked;
      if (path) void openExisting(path);
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-home-preview-close]").forEach((button) => {
    button.addEventListener("click", () => glidePreview("close"));
  });
  root.querySelectorAll<HTMLButtonElement>("[data-landing-sort-key], [data-phone-sort]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = landingSortKey(button.dataset.landingSortKey ?? button.dataset.phoneSort);
      sortLandingBy(key);
      const trigger = document.querySelector<HTMLButtonElement>(".home-phone-sort [data-home-menu]");
      document.querySelectorAll<HTMLButtonElement>("[data-phone-sort]").forEach((option) => {
        const selected = option.dataset.phoneSort === key;
        const label = option.dataset.label ?? "";
        option.textContent = label + (selected ? (landingView.dir === "asc" ? " ↑" : " ↓") : "");
        const caption = trigger?.querySelector("span");
        if (selected && caption) caption.textContent = label;
      });
      if (button.dataset.phoneSort) trigger?.focus();
      redrawLandingRows();
    });
  });
}

let homeMenuWatch = false;
/** Once: a press outside an open row menu, or Escape, closes it. */
function watchHomeMenus(): void {
  if (homeMenuWatch) return;
  homeMenuWatch = true;
  document.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest(".home-menu, [data-home-menu]")) closeHomeMenus();
  });
  // A scroll of the list moves the rows from under a fixed menu: it closes, as Survey's.
  document.addEventListener("scroll", (event) => {
    // The menu's own scroll (a tall menu on a phone, #967) sits inside the list too: it keeps the menu open.
    if (event.target instanceof Element && event.target.closest(".home-menu")) return;
    if (event.target instanceof Element && event.target.closest(".home-ledger-list, .home-detail-body, .home-list-body")) closeHomeMenus();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeHomeMenus();
  });
}

/**
 * Back to the Projects list from a project that is gone: one whose last Document he deleted or archived
 * (a local project lives only while it holds a Document), or one this account can't open. It said "This
 * account doesn't have access to this shared project" for his own project, and Home kept that page (#818).
 */
function leaveGoneProject(): void {
  landingView.destination = "projects";
  landingView.projectId = null;
  landingView.query = "";
  landingView.picked = null;
  const url = new URL(window.location.href);
  url.searchParams.delete("project");
  window.history.replaceState(null, "", url);
}

/** Returns true once the file is gone. `quiet` leaves the words to the caller. */
async function deleteStoredPlot(filePath: string, name: string, options: { quiet?: boolean } = {}): Promise<boolean> {
  if (state.busy) return false;
  state.busy = true;
  render();
  try {
    await api<{ deleted: string }>("/api/plots/delete", {
      method: "POST",
      body: JSON.stringify({ path: filePath }),
    });
    try { updateArchive(filePath, false); } catch { /* The file has already been deleted. */ }
    forgetTab(filePath);
    if (state.openPath === filePath) {
      state.document = null;
      state.openPath = null;
      state.selectedSheetId = null;
      state.selectedDeviceId = null;
      state.fileDialog = null;
    }
    await refreshAllPlots({ quiet: true });
    if (!options.quiet) setStatus(`Deleted ${name}`);
    return true;
  } catch (error) {
    if (!options.quiet) setStatus(error instanceof Error ? error.message : "Plot can't delete that job", "error");
    return false;
  } finally {
    state.busy = false;
    render();
  }
}

/** Search and the column sorts redraw the rows only, so the field keeps the cursor and the pane stays. */
function redrawLandingRows(): void {
  const results = document.querySelector<HTMLElement>("[data-landing-results]");
  if (!results) return;
  const { plots, listTitle, extras } = landingScope();
  const picked = document.querySelector<HTMLElement>("[data-home-preview] [data-home-open-picked]")?.dataset.homeOpenPicked ?? landingView.picked;
  const inProject = results.classList.contains("home-project-files");
  results.innerHTML = renderLandingResultsHtml(plots, { ...landingView, listTitle, picked, openPath: state.openPath, extras }, landingRows(), state.canDeletePlots);
  bindOpenRows(results);
  bindHomeRows(results);
  bindShareButtons(results);
  bindCopyButtons(results);
  markDraggableRows();
  // The new rows' page pictures: the ones already drawn are in the markup; the rest are asked for as they come into view.
  fillHomePreviews(results);
  // Survey counts what the search leaves, and shuts the Preview while nothing matches.
  const found = matchingPlots(plots, landingView.query).length;
  if (inProject) {
    const head = document.querySelector<HTMLElement>("[data-project-files-head]");
    if (head) head.outerHTML = projectFilesHeadHtml({ shown: found, selecting: extras.selectMode, selected: extras.selected.size, canArchive: state.canDeletePlots, canShare: Boolean(landingRows()), loading: false });
    drawProjectApps();
    return;
  }
  const count = document.querySelector<HTMLElement>('.home-head .home-count');
  if (count && !extras.selectMode) count.innerHTML = countHtml(homeCount(found, "file"));
  results.closest(".home-ledger.has-preview")?.classList.toggle("is-shut", found === 0);
  // Nothing listed, nothing to export (Survey's).
  document.querySelectorAll<HTMLButtonElement>(".home-head [data-export-list]").forEach((button) => { button.disabled = found === 0; });
  // Nor to select, and the note about files on this device goes with its rows (A59).
  const select = document.querySelector<HTMLButtonElement>("[data-home-page] [data-home-select], .home-count-band [data-home-select]");
  if (select && !extras.selectMode) select.disabled = found === 0;
  const note = document.querySelector<HTMLElement>(".home-device-note");
  if (note) note.hidden = found === 0;
}

/** Export list (Survey's): the rows as listed, or the ticked ones, as "Documents <date>.csv". */
function exportHomeList(plots: readonly LandingPlot[], query = landingView.query): void {
  const count = matchingPlots(plots, query).length;
  if (!count) return;
  downloadBytes(new TextEncoder().encode(documentListCsv(plots, { ...landingView, query })), documentListName(), "text/csv;charset=utf-8");
  showHomeToast({ text: `Exported ${count === 1 ? "1 document" : `${count} documents`}` });
}

/** Keep the full label for screen readers while the phone toolbar gets a shorter hint. */
function syncDocumentSearchHint(): void {
  const input = document.querySelector<HTMLInputElement>(".home-head [data-landing-search]");
  if (!input) return;
  const phone = window.matchMedia?.(PHONE_DEVICE_QUERY).matches;
  input.placeholder = phone ? "Search" : "Search documents";
  // It finds labels too: say so, in Survey's words.
  input.setAttribute("aria-label", "Search documents and labels");
}

function bindLandingTools(): void {
  syncDocumentSearchHint();
  document.querySelectorAll("[data-export-list]").forEach((button) => {
    button.addEventListener("click", () => exportHomeList(landingScope().plots));
  });
  document.querySelector<HTMLInputElement>("[data-landing-search]")?.addEventListener("input", (event) => {
    landingView.query = (event.target as HTMLInputElement).value;
    redrawLandingRows();
  });
  // Archive's head search (Survey's): the page redraws and the field keeps the cursor at its end.
  document.querySelector<HTMLInputElement>("[data-home-archive-search]")?.addEventListener("input", (event) => {
    archiveView.query = (event.target as HTMLInputElement).value;
    // A row the search hides is no longer picked, so Delete forever never takes one you can't see (Survey's).
    const shown = new Set(archivedRowPaths());
    for (const path of archiveView.selected) if (!shown.has(path)) archiveView.selected.delete(path);
    render();
    const field = document.querySelector<HTMLInputElement>("[data-home-archive-search]");
    field?.focus({ preventScroll: true });
    field?.setSelectionRange(field.value.length, field.value.length);
  });
  // Projects' head search narrows the project list by name and redraws only the list, so the field keeps the cursor.
  document.querySelector<HTMLInputElement>("[data-home-project-search]")?.addEventListener("input", (event) => {
    landingView.projectQuery = (event.target as HTMLInputElement).value;
    const list = document.querySelector<HTMLElement>("[data-home-project-list]");
    const { projects, selectedProject, sharedProjects } = landingScope();
    if (list && projects.length) {
      list.innerHTML = projectsHtml(projects, selectedProject?.id ?? null, landingView.projectQuery, sharedProjects);
      bindHomeRows(list);
      const head = document.querySelector<HTMLElement>("[data-projects-head]");
      if (head) head.outerHTML = projectListHeadHtml({ shown: shownProjects(projects, landingView.projectQuery), loading: false, shared: sharedProjects });
    }
  });
}

async function openLinkedSharedJob(): Promise<void> {
  if (resolvingSharedJob || state.document || state.busy || !state.plotsListed || !suiteState().online || pendingTransfer || pendingWalk) return;
  const url = new URL(window.location.href);
  const jobId = url.searchParams.get("job");
  const projectId = landingView.projectId;
  const suite = suiteState();
  if (!isUuid(jobId) || !projectId) return;
  const canOpen = suite.projects.some((project) => project.id === projectId);
  if (!canOpen && !suite.listRead) return;
  resolvingSharedJob = true;
  try {
    url.searchParams.delete("job");
    window.history.replaceState(window.history.state, "", url);
    // By its id alone: an old link still opens a document that somebody moved to another Project since (KAL-1055).
    const drawing = state.plots.find((plot) => plot.share?.suite?.jobId === jobId);
    const { remote, shelved } = sharedJob(jobId, suite);
    if (shelved || (drawing && !remote && isShelved(drawing))) {
      const refusal = shelved && archiveRefusal(shelved, "link");
      if (refusal) return sayNow(refusal, "error");
      const restore = async () => {
        try {
          await outOfArchive(drawing, shelved);
          if (state.document) return;
          if (drawing) await openExisting(drawing.path);
          else await copyHere(jobId, true);
        } catch (error) {
          sayNow(failureWords("Couldn't restore this document", error), "error");
        }
      };
      showHomeToast({ text: `“${shelved?.name ?? docName(drawing!)}” is in Archive.`, action: { label: "Restore and open", run: () => void restore() }, ms: 20000 });
      return;
    }
    if (drawing) {
      await openExisting(drawing.path);
      return;
    }
    // Not on this device yet: fetch it, as a double-click on its row does, then open it.
    if (remote) await copyHere(jobId, true);
    else sayNow(canOpen ? "This document is no longer in this project. Somebody took it out or deleted it." : "You can't open the project this link is for. It may be in Archive. Ask its owner to share it with you or restore it.", "error");
  } finally {
    resolvingSharedJob = false;
  }
}

const localProjectsKey = "plot.home.projects.v1";
function savedHomeProjects(): { id: string; name: string; count: number }[] {
  try {
    const raw = JSON.parse(localStorage.getItem(localProjectsKey) ?? "[]");
    return Array.isArray(raw) ? raw.filter((entry) => entry && localGroupFolder(entry.id) && typeof entry.name === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Once: a folder that holds two documents or more was put together on purpose, from before Plot kept a list of
 * projects, so it stays a project. A document alone in its own folder is only where Plot saved it (A80).
 */
function keepOldProjects(): void {
  const key = "plot.home.projects.kept.v1";
  try {
    if (!state.plotsListed || localStorage.getItem(key)) return;
    const saved = savedHomeProjects();
    const old = homeProjects(state.plots, suiteState().projects).projects
      .filter((project) => project.count > 1 && localGroupFolder(project.id) && !saved.some((each) => each.id === project.id));
    if (old.length) localStorage.setItem(localProjectsKey, JSON.stringify([...saved, ...old.map(({ id, name }) => ({ id, name, count: 0 }))]));
    localStorage.setItem(key, "1");
  } catch {
    // No storage: the folders show under On this device.
  }
}

let homeDragWatch = false;
/** Survey's picture for documents on the move (makeDocumentDragGhost): up to three cards, each turned a little, and a count. */
function dragGhost(names: readonly string[]): HTMLElement {
  const ghost = document.createElement("div");
  ghost.className = "home-drag-ghost";
  const shown = names.slice(0, 3);
  shown.forEach((name, index) => {
    const card = document.createElement("div");
    card.className = "home-drag-card";
    card.style.transform = `translate(${index * -3}px, ${index * -3}px) rotate(${index === 0 ? 0 : index % 2 ? -5 : 5}deg)`;
    card.style.zIndex = String(10 - index);
    card.textContent = name;
    ghost.append(card);
  });
  if (names.length > 1) {
    const count = document.createElement("span");
    count.className = "home-drag-count";
    count.textContent = String(names.length);
    ghost.append(count);
  }
  document.body.append(ghost);
  return ghost;
}

/**
 * Drag on Home (P19): a document dragged from a row shows the rail's drop
 * list (Survey's ProjectDropList) and the Projects list takes it too; a drop
 * moves it. The project grips move on home-project-drag.ts.
 */
function watchHomeDrag(): void {
  if (homeDragWatch) return;
  homeDragWatch = true;
  const DOCS = "application/x-plot-docs";
  bindHomeProjectDrag((ids, moved, fromKeys) => {
    writeProjectOrder(ids);
    renderKeeping(fromKeys ? `[data-home-project-grip="${CSS.escape(moved)}"]` : `[data-home-project="${CSS.escape(moved)}"]`);
  });
  let dragging: { paths: string[] } | null = null;
  let paintAfterDrag = false;
  const clear = () => {
    dragging = null;
    if (paintAfterDrag) {
      paintAfterDrag = false;
      landingView.previewClosed = false;
      window.setTimeout(() => { if (!state.document) render(); }, 0);
    }
    document.querySelector("[data-home-rail-drop]")?.remove();
    document.querySelectorAll(".is-drop-target, .is-dragging").forEach((node) => node.classList.remove("is-drop-target", "is-dragging"));
  };
  // The drag names the row, never what in it was pressed.
  let pressedMenu = false;
  document.addEventListener("pointerdown", (event) => { pressedMenu = event.target instanceof Element && event.target.closest(".home-menu") !== null; }, true);
  document.addEventListener("dragstart", (event) => {
    if (state.document || !(event.target instanceof Element) || !event.dataTransfer) return;
    const row = event.target.closest<HTMLElement>("li.home-row[data-home-doc]");
    if (!row || isPhoneHome()) return;
    // A row's menu lies inside it: a press on "Open" that moved a little picked the document up and shut the menu.
    if (pressedMenu) {
      event.preventDefault();
      return;
    }
    // In Select mode a press ticks a row; nothing drags (Survey's).
    if (homeExtras.selectMode) {
      event.preventDefault();
      return;
    }
    const path = row.dataset.homeDoc ?? "";
    const own = homePlot(path);
    const many = own !== undefined && homeExtras.selected.size > 1 && homeExtras.selected.has(docKey(own));
    const picked = many ? selectedHomeDocs().map((plot) => plot.path) : [path];
    if (!many && landingView.picked !== path) {
      // A row dragged is a row picked. Only its look changes now: a paint would take it from under the drag.
      homeExtras.selected = new Set();
      homeExtras.anchor = path;
      landingView.picked = path;
      paintAfterDrag = true;
      document.querySelectorAll<HTMLElement>("li.home-row[data-home-doc]").forEach((each) => each.classList.toggle("is-picked", each === row));
    }
    dragging = { paths: picked };
    event.dataTransfer.setData(DOCS, JSON.stringify(picked));
    event.dataTransfer.effectAllowed = "move";
    const ghost = dragGhost(picked.map((each) => { const plot = homePlot(each); return plot ? docName(plot) : "Document"; }));
    event.dataTransfer.setDragImage(ghost, 24, 18);
    requestAnimationFrame(() => ghost.remove());
    closeHomeMenus();
    row.classList.add("is-dragging");
    if (!document.querySelector("[data-home-rail-drop]")) {
      const folders = landingScope().projects.filter((project) => takesDocuments(project.id));
      document.querySelector('.home-side .home-nav [data-home-view="projects"]')?.insertAdjacentHTML("afterend", projectDropListHtml(folders));
    }
  });
  const targetOf = (event: DragEvent) => {
    const at = event.target instanceof Element ? event.target : null;
    return dragging ? at?.closest<HTMLElement>("[data-home-drop-project], .home-project-item") ?? null : null;
  };
  document.addEventListener("dragover", (event) => {
    const target = targetOf(event);
    document.querySelectorAll(".is-drop-target").forEach((node) => { if (node !== target) node.classList.remove("is-drop-target"); });
    if (!target) return;
    const id = target.dataset.homeDropProject ?? target.dataset.homeProjectRow ?? "";
    if (!takesDocuments(id)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    target.classList.add("is-drop-target");
  });
  document.addEventListener("drop", (event) => {
    const target = targetOf(event);
    const now = dragging;
    if (!target || !now) return;
    event.preventDefault();
    const id = target.dataset.homeDropProject ?? target.dataset.homeProjectRow ?? "";
    clear();
    const project = landingScope().projects.find((each) => each.id === id);
    if (project && takesDocuments(project.id)) dropOnProject(now.paths, project);
  });
  document.addEventListener("dragend", clear);
}

/** Desktop rows drag (to a project); a phone's rows slide instead. */
function markDraggableRows(): void {
  if (isPhoneHome()) return;
  document.querySelectorAll<HTMLElement>("li.home-row[data-home-doc]").forEach((row) => { row.draggable = true; });
}

function openHomeImport(): void {
  const account = suiteState();
  const projectId = landingView.projectId;
  warmFileWindow();
  showHomeImport({
    userId: account.userId,
    projects: account.projects.map((project) => ({ ...project, editable: canEditSuiteProject(project) })),
    signIn: openSignIn,
    microsoft: () => importFromDrive("home"),
    google: () => importFromDrive("home", undefined, "google"),
    blank: () => openCreateDialog(undefined, undefined, null, projectId),
    files: (files) => importHomeFiles(files, projectId),
    check: async (file) => {
      if (OPENS_AS_IT_IS.test(file.name)) return;
      await checkImportFile(file, readImportFile);
    },
    surveyPdf: importHomeSurveyPdf,
    // Survey's "Kal Voe transfer link" field: the link's project and transfer open the review here.
    transfer: (link) => {
      let transfer: ReturnType<typeof readSuiteTransfer> = null;
      try {
        transfer = readSuiteTransfer(new URL(link).search);
      } catch {
        transfer = null;
      }
      if (!transfer) return false;
      const url = new URL(window.location.href);
      url.search = new URLSearchParams({ ...(transfer.projectId ? { project: transfer.projectId } : {}), transfer: transfer.transferId }).toString();
      window.location.assign(url.toString());
      return true;
    },
  });
}

async function importHomeSurveyPdf(projectId: string, asset: CrossAppAsset): Promise<void> {
  if (state.document || state.busy || loadingWalk) throw new Error("Wait for Plot to finish, then try again.");
  const startingProject = landingView.projectId;
  state.busy = true;
  render();
  try {
    const session = await suiteSession();
    if (!session) throw new Error("Sign in to import a Survey PDF.");
    const file = await downloadSurveyAsset(projectId, asset);
    await importHomeFile(file, { projectId, userId: session.user.id, startingProject });
  } finally {
    state.busy = false;
    render();
  }
}

/** The jobs file from Settings' "Download my jobs as a file": its jobs, libraries and settings come in at once, so Plot loads again. */
async function bringInJobs(file: File, bring: (file: File) => Promise<string>): Promise<void> {
  if (state.document || state.busy) return;
  try {
    const words = await bring(file);
    const dialog = openHomeDialog({
      title: "Jobs file",
      message: words,
      footerHtml: '<button type="button" class="home-dialog-btn is-primary" data-home-dialog-ok>OK</button>',
      onClose: () => window.location.reload(),
    });
    dialog.card.querySelector("[data-home-dialog-ok]")?.addEventListener("click", () => dialog.close());
  } catch (error) {
    sayNow(error instanceof Error ? error.message : "Plot can't read that file.", "error");
  }
}

/** One file opens New document; several each become a document of their own (home-import-many.ts, A79). */
function importHomeFiles(files: readonly File[], projectId = landingView.projectId): void {
  if (files.length === 1) {
    void importHomeFile(files[0]!, undefined, projectId);
    return;
  }
  void homeFileJob("import these files", async () => {
    const taken = new Set(landingScope().plots.map((plot) => docName(plot).toLowerCase()));
    const shared = suiteState().projects.find((project) => project.id === projectId && canEditSuiteProject(project)) ?? null;
    await importManyFiles(files, async (fileName, plan) => {
      const name = taken.has(fileName.toLowerCase()) ? freeCopyName(fileName, taken) : fileName;
      const made = newProjectDocument({ name, company: deskCompany() });
      const sheet = allSheets(made).find((page) => page.kind === "plan");
      if (!sheet) throw new Error("Plot couldn't make a floor plan for it");
      const drawing = await withWholePlan(made, sheet, plan);
      const id = made.project.id;
      await saveCopy({ ...drawing, lastOpenSheetId: sheet.id }, localGroupFolder(projectId) ?? id, name, id, shared);
      taken.add(name.toLowerCase());
    }, async (file) => taken.add((await keepBackup(file, taken, shared, projectId)).name.toLowerCase()));
    return null;
  });
}

/** Files that are not a plan: a job file, a saved copy, the jobs file. Each says itself what is wrong with it. */
const OPENS_AS_IT_IS = /\.(kvjob|plt|json)$/i;

/** Which Home file pick is newest (importHomeFile). */
const homePick = newestPick();

/** Writes a backup's job beside the ones here, under a name none of them has. */
async function keepBackup(file: File, taken: ReadonlySet<string>, shared: Parameters<typeof saveCopy>[4], projectId: string | null): Promise<{ name: string; path: string }> {
  if (!file.size) throw new Error("The file is empty.");
  const document = parsePlot(await file.text());
  const name = taken.has(document.project.name.toLowerCase()) ? freeCopyName(document.project.name, taken) : document.project.name;
  const id = crypto.randomUUID();
  return { name, path: await saveCopy(document, localGroupFolder(projectId) ?? id, name, id, shared) };
}

/** A copy (Save a copy of this job's .plt) comes in as a job of its own, beside any job it was made from, and opens. */
async function importHomeBackup(file: File, projectId: string | null): Promise<void> {
  let made = "";
  await homeFileJob("open that backup", async () => {
    const taken = new Set(landingScope().plots.map((plot) => docName(plot).toLowerCase()));
    const shared = suiteState().projects.find((project) => project.id === projectId && canEditSuiteProject(project)) ?? null;
    made = (await keepBackup(file, taken, shared, projectId)).path;
    return null;
  });
  if (made && !state.document) await openExisting(made);
}

type SurveyImportContext = { projectId: string; userId: string; startingProject: string | null };

function importHomeFile(file: File, survey?: SurveyImportContext, projectId = landingView.projectId): void | Promise<void> {
  // Every pick is the newest one, so an older pick's slow check can't open a dialog over it.
  const isNewest = homePick();
  const title = file.name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]/g, " ").trim();
  if (survey) return saveHomeSurveyPdf(file, title, survey);
  if (/\.kvjob$/i.test(file.name)) {
    void importHomePackage(file);
    return;
  }
  if (/\.plt$/i.test(file.name)) return importHomeBackup(file, projectId);
  const bringJobs = deviceJobsImporter();
  if (bringJobs && /\.json$/i.test(file.name)) return bringInJobs(file, bringJobs);
  // A file Plot can't read is refused here, before the New Document dialog, so no blank document is left (#896).
  // Only the newest pick opens the dialog, and only while Home still shows: a slow check that ends after a later pick,
  // after a job opened, or after another project showed does nothing. If Plot is busy when the check ends (a job
  // opening, a Survey PDF downloading), it waits for that to finish and then looks again, so opening a job stays quiet
  // and a failed download doesn't drop the file.
  const movedOn = () => !isNewest() || !!state.document || landingView.projectId !== projectId;
  // A big file takes seconds to read: say so, or Home looks as if nothing happened.
  const reading = window.setTimeout(() => { if (isNewest() && !state.document) showHomeToast({ text: `Reading ${file.name}…`, ms: 120_000 }, "reading"); }, 400);
  const done = () => { window.clearTimeout(reading); if (isNewest()) hideHomeToast("reading"); };
  return checkImportFile(file, readImportFile).finally(done).then(
    async () => {
      while (!movedOn() && (state.busy || loadingWalk)) await new Promise((done) => setTimeout(done, 200));
      if (movedOn()) return;
      // Any window still open (the package review, the New / Import window after a failed Survey import, another
      // dialog, native or role="dialog") keeps it: New Document never opens on top of one (PR #913 review).
      if (!state.fileDialog && !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) openCreateDialog(undefined, title, file, projectId);
      else sayNow(`${file.name} didn't open because another window is open. Choose it again.`, "error");
    },
    (error: unknown) => {
      if (isNewest()) sayNow(error instanceof Error ? error.message : "Plot can't read that file.", "error");
    },
  );
}

/**
 * The firm a new document's title block starts with. Plot is sold to any contractor, so a Blank document has no
 * firm's lines until he types his own, unless his company has them in Settings > Company > Logo and address. Eastern
 * DataComm's come with Plot Nightly (docs/suite/plot-nightly.md), as EDC's other trial features do, or from a job
 * template made from an EDC job.
 */
function deskCompany(): CompanyChrome | undefined {
  return isNightly() ? undefined : companyChrome(keptCompanyDetails(suiteState().userId)) ?? NO_COMPANY;
}

/** A new document with every page of a plan file on a Page of its own: nobody is asked which. */
async function withWholePlan(made: PlotDocument, sheet: Sheet, source: PlaceUnderlayInput): Promise<PlotDocument> {
  if (source.mimeType !== "application/pdf" || (source.pageCount ?? 1) < 2) return applyAction({ document: made, action: { type: "placeUnderlay", sheetId: sheet.id, ...source, ...(source.levels === undefined ? placedLook(await measureOfPlaceInput(source)) : {}) } });
  const picks = await allPdfPages(decodeUnderlayBytes(source.bytesBase64));
  const pages = await readPdfPages(source, picks, viewportBoxInches(sheet), made.printPaper === "ansiB" ? "half" : "arch-d");
  return putPagesIn(made, sheet.id, pages).document;
}

async function saveHomeSurveyPdf(file: File, title: string, context: SurveyImportContext): Promise<void> {
  const source = await inspectUnderlayFile(file);
  const candidate = title.replace(/[\u0000-\u001f]/g, " ").slice(0, PLOT_NAME_MAX).trim();
  let name: string;
  try {
    name = validatePlotName(candidate, "Drawing name");
  } catch {
    name = "Survey plan";
  }
  const project = suiteState().projects.find((entry) => entry.id === context.projectId);
  const session = await suiteSession();
  if (session?.user.id !== context.userId || !project) throw new Error("Sign in to the same Kal Voe account and try again.");
  const made = newProjectDocument({ name, company: deskCompany() });
  const sheet = allSheets(made).find((page) => page.kind === "plan");
  if (!sheet) throw new Error("Plot couldn't create a floor plan.");
  const drawing = await withWholePlan(made, sheet, source);
  // The PDF is readable by project viewers. Only an editor can add the new drawing to the shared project.
  const shared = canEditSuiteProject(project);
  if (shared) await checkSuiteProjectEditor(project.id, context.userId);
  if (state.document || landingView.projectId !== context.startingProject) {
    throw new Error("The open project changed. Import the PDF again.");
  }
  const jobId = drawing.project.id;
  const target = shared ? { ...drawing.project, suite: { jobId, projectId: project.id, projectName: project.name } } : drawing.project;
  const document = { ...drawing, project: target, lastOpenSheetId: sheet.id };
  const saved = await api<PlotResponse>("/api/plots/save", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: jsonBody({ jobFolder: jobId, document, fileName: `${jobId}.plt`, create: true, waitForCommit: true }),
  });
  state.busy = false;
  await openExisting(saved.path);
  await refreshAllPlots({ quiet: true });
  if (state.openPath === saved.path) sayNow(shared ? `Imported ${name} into ${project.name}.` : `Imported ${name} to this device.`);
}

/** A new document from a walk opens on the walk's first plan, now and the next time, not on its cover. */
function openOnFirstPlan(document: PlotDocument, plan: WalkPlan): PlotDocument {
  const first = plan.pages.find((page) => page.isNew)?.sheet;
  const sheet = first ? allSheets(document).find((page) => drawingNumber(page.id) === first) : undefined;
  return sheet ? { ...document, lastOpenSheetId: sheet.id } : document;
}

/** `sent`: a package from another app that comes in as a new document of its own, in no Project. */
async function importHomePackage(file: File, sent?: { transfer: NonNullable<typeof pendingTransfer>; userId: string; app: TransferTarget }): Promise<void> {
  if (state.document || state.busy || (loadingWalk && !sent)) return;
  const projectId = landingView.projectId;
  const isCurrent = () => !state.document && landingView.projectId === projectId && (!sent || pendingTransfer === sent.transfer);
  try {
    if (file.size > 150 * 1024 * 1024) throw new Error("Use a package under 150 MB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const walk = readWalkFile(bytes, sent ? sent.app : "any");
    if (!isCurrent()) return;
    // A Plot job sent back on its own still belongs on the job it came from,
    // and a walk sent again on the document it made.
    if (!sent || sent.transfer.projectId === null) {
      const finish = () => { if (sent && pendingTransfer === sent.transfer) finishWalkTransfer(); };
      if (await openPlotReturn(walk, bytes, isCurrent, finish)) return;
      // Done with only once its changes are saved: canceled, or not saved, a reload offers the walk again.
      if (await openSameWalk(walk, isCurrent, finish)) return;
    }
    const away = awayJobWords(readFieldPackage(fieldChangesIn(bytes)));
    const { title } = walkTransferNames(walk.pkg.job?.name, crypto.randomUUID());
    const made = newProjectDocument({ name: title, company: deskCompany(), firstPlan: false });
    const project = sent ? undefined : suiteState().projects.find((entry) => entry.id === projectId);
    const shared = project && canEditSuiteProject(project) ? project : undefined;
    // Named after its walk, so the same walk opened on another computer finds it. A second document of the walk has a name of its own.
    const fromWalk = shared && walk.pkg.job?.suiteJobId?.trim() && (walk.pkg.sourceApp === "walkthru" || walk.pkg.sourceApp === "survey")
      ? await walkTransferJobId({ projectId: shared.id, walkId: walk.pkg.job.suiteJobId.trim() }) : undefined;
    const taken = fromWalk && ((await api<PlotsResponse>("/api/plots")).plots.some((plot) => plot.share?.suite?.jobId === fromWalk || plot.share?.projectId === fromWalk)
      || Object.keys(sharedJob(fromWalk, suiteState())).length > 0);
    const jobId = fromWalk && !taken ? fromWalk : made.project.id;
    const before = shared
      ? { ...made, project: { ...made.project, id: jobId, suite: { jobId, projectId: shared.id, projectName: shared.name } } }
      : made;
    await reviewWalk(before, walk, isCurrent, async (plan) => {
      if (!isCurrent() || state.busy) return;
      state.busy = true;
      try {
        const document = openOnFirstPlan(await settleWalkImport(before, plan, measureOfUnderlay), plan);
        if (sent && (await suiteSession())?.user.id !== sent.userId) {
          throw new Error("Sign in to the same Kal Voe account and try again.");
        }
        if (!isCurrent()) throw new Error("The project changed. Open the package again.");
        if (before.project.suite && !canEditSuiteProject(suiteState().projects.find((entry) => entry.id === projectId))) {
          throw new Error("You need edit access to import into this project.");
        }
        const saved = await api<PlotResponse>("/api/plots/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: jsonBody({ jobFolder: localGroupFolder(projectId) ?? made.project.id, document,
            fileName: `${made.project.id}.plt`, create: true, waitForCommit: true }),
        });
        if (sent) finishWalkTransfer();
        state.busy = false;
        await openExisting(saved.path);
        await refreshAllPlots({ quiet: true });
        sayNow(`Imported ${title}.${addedSentence(plan)}`);
      } finally {
        state.busy = false;
        render();
      }
    }, { away, newDocumentIn: project?.name ?? "Plot on this device" });
  } catch (error) {
    sayNow(error instanceof Error ? error.message : "Plot couldn't open that package.", "error");
  }
}

/**
 * A Plot job that Survey sent back, opened from Home: its changes belong on the job it came from, so Plot opens that
 * one and lists them there. As a new document its printed pages came in as plans, a title block inside each (#882).
 */
async function openPlotReturn(walk: WalkFile, bytes: Uint8Array, isCurrent: () => boolean, finish: () => void): Promise<boolean> {
  const changes = fieldChangesIn(bytes);
  const jobId = plotReturnJobId(readFieldPackage(changes));
  if (!jobId) return false;
  const listed = await api<PlotsResponse>("/api/plots");
  if (!isCurrent()) return true;
  const matches = inUseFirst(listed.plots.filter((plot) => plot.share?.projectId === jobId || plot.share?.suite?.jobId === jobId), isShelved);
  if (matches.length > 1) throw new Error("More than one document on this device matches this file. Open the one you want, then use File, Import field changes.");
  const match = matches[0];
  if (!match) {
    // Someone else's computer made it, or this one lost its copy: fetch the shared one and list the changes there.
    if (suiteState().email) await refreshSuite();
    const shared = sharedJob(jobId, suiteState());
    const online = shared.remote ?? shared.shelved;
    if (online && editableProjects().includes(online.projectId)) {
      refuseIfLocked(undefined, online);
      const path = isCurrent() ? await fetchShared(shared) : null;
      if (!path || !isCurrent()) return true;
      await openExisting(path);
      if (state.openPath === path) await reviewFieldPackage(changes, "Survey", { beforeSave: async () => {}, onSaved: finish });
      return true;
    }
  }
  // Not on this device: an older file still holds its drawings, so it opens as a document of its own.
  if (!match && (walk.pkg.pages ?? []).some((page) => page.file && walk.files[page.file])) return false;
  if (!match) throw new Error("This file holds Survey's changes to a Plot document that is not on this device. Copy that document here, then import the file again.");
  if (match.share?.suite && suiteState().email) await refreshSuite();
  if (!isCurrent()) return true;
  refuseIfLocked(match, sharedOf(match));
  await outOfArchive(match, sharedJob(match.share?.suite?.jobId ?? "", suiteState()).shelved);
  await openExisting(match.path);
  // Done with only once its changes are saved: canceled, a reload offers them again.
  if (state.openPath === match.path) await reviewFieldPackage(changes, "Survey", { beforeSave: async () => {}, onSaved: finish });
  return true;
}

/** Which walk or Survey job a package is, and which documents here were made from it. */
function sameWalkAs(walk: WalkFile): { readonly survey: boolean; readonly walkId: string | undefined; readonly ids: readonly string[]; readonly madeFrom: ReadonlySet<string>; readonly madeIt: (plot: LandingPlot) => boolean } {
  const survey = walk.pkg.sourceApp === "survey";
  const walkId = survey || walk.pkg.sourceApp === "walkthru" ? walk.pkg.job?.suiteJobId?.trim() || undefined : undefined;
  // A walk made from a job in Walkthru is that job's too, before it has ever come back.
  const madeFrom = new Set((walk.pkg.pages ?? []).flatMap((page) => (page.cameFrom?.app === "plot" && page.cameFrom.jobId ? [page.cameFrom.jobId] : [])));
  const ids = survey ? surveyJobIds(walk.pkg) : walkId ? [walkId] : [];
  const madeIt = (plot: LandingPlot) => Boolean((survey ? plot.share?.surveyIds : plot.share?.walkIds)?.some((id) => ids.includes(id))) || madeFrom.has(plot.share?.projectId ?? "");
  return { survey, walkId, ids, madeFrom, madeIt };
}

/** The document in use that was saved last, else the last one in Archive. */
const lastSaved = (plots: readonly LandingPlot[]): LandingPlot | undefined =>
  [...inUseFirst(plots, isShelved)].sort((a, b) => (b.modifiedAt ?? "").localeCompare(a.modifiedAt ?? ""))[0];

/** The jobs a walk was made from, and the shared ones the server says were made from it. */
async function madeFromToo(ids: readonly string[], survey: boolean, madeFrom: ReadonlySet<string>): Promise<ReadonlySet<string>> {
  if (!suiteState().email) return madeFrom;
  // The last few versions are enough: each send notes its own.
  return new Set([...madeFrom, ...(await Promise.all(ids.slice(0, 8).map((id) => jobsMadeFrom(walkSource(id, survey))))).flat()]);
}

/**
 * The document in this Project that a walk or a Survey job sent to it already made, when it was opened with no Project
 * and shared later: its id says nothing of the walk then (KAL-1055). One still in no Project is asked about, and goes
 * into this one. Answers with its job id, undefined when the walk is new here, null when the designer picks neither.
 */
async function documentOfWalk(walk: WalkFile, project: { readonly id: string; readonly name: string }): Promise<string | undefined | null> {
  const { survey, walkId, ids, madeFrom, madeIt } = sameWalkAs(walk);
  if (!walkId) return undefined;
  const made = (await api<PlotsResponse>("/api/plots")).plots.filter(madeIt);
  const here = lastSaved(made.filter((plot) => plot.share?.suite?.projectId === project.id));
  if (here) return here.share!.suite!.jobId;
  const { remote, shelved } = await sharedForWalk(ids, [project.id], suiteState(), { madeFrom: await madeFromToo(ids, survey, madeFrom) });
  const online = remote ?? shelved;
  if (online) return online.id;
  const loose = lastSaved(made.filter((plot) => plot.share && !plot.share.suite));
  if (!loose) return undefined;
  const answer = await askSameWalk({ walk: walk.pkg.job?.name?.trim() || (survey ? "Survey" : "Walkthrough"), document: docName(loose), survey, project: project.name });
  if (answer !== "update") return answer === "new" ? undefined : null;
  refuseIfLocked(loose, undefined);
  await outOfArchive(loose, undefined);
  await refreshAllPlots({ quiet: true });
  await putInProject(loose.path, project.id);
  return (await api<PlotsResponse>("/api/plots")).plots.find((plot) => plot.path === loose.path)?.share?.suite?.jobId;
}

/**
 * A walk, or a drawing that started in Survey, this device has a document of already (KAL-1005): ask whether to update that one, which opens it and lists what
 * changed, or to make a second. The one saved last when there are several. Answers true when there is nothing left to do.
 */
async function openSameWalk(walk: WalkFile, isCurrent: () => boolean, finish: () => void): Promise<boolean> {
  const { survey, walkId, ids, madeFrom, madeIt } = sameWalkAs(walk);
  if (!walkId) return false;
  const listed = await api<PlotsResponse>("/api/plots");
  if (!isCurrent()) return true;
  const match = lastSaved(listed.plots.filter(madeIt));
  // Not on this computer: the document this walk made may be shared in one of his Projects (KAL-1055).
  if ((!match || match.share?.suite) && suiteState().email) await refreshSuite();
  if (!isCurrent()) return true;
  const shared = match ? {} : await sharedForWalk(ids, editableProjects(), suiteState(), { madeFrom: await madeFromToo(ids, survey, madeFrom), onScreen: landingView.projectId });
  if (!isCurrent()) return true;
  const online = shared.remote ?? shared.shelved;
  if (!match && !online) return false;
  const answer = await askSameWalk({ walk: walk.pkg.job?.name?.trim() || (survey ? "Survey" : "Walkthrough"), document: match ? docName(match) : online!.name, survey });
  if (answer === null || !isCurrent()) return true;
  if (answer === "new") return false;
  refuseIfLocked(match, match ? sharedOf(match) : online);
  if (match) await outOfArchive(match, sharedJob(match.share?.suite?.jobId ?? "", suiteState()).shelved);
  const path = match?.path ?? await fetchShared(shared);
  if (!path || !isCurrent()) return true;
  await openExisting(path);
  const before = state.document as PlotDocument | null;
  if (!before || state.openPath !== path) return true;
  await reviewWalk(before, walk, () => state.openPath === path,
    async (plan, source, replan) => {
      if (await landWalk(plan, source, before, path, replan)) finish();
    }, { onNoChanges: finish });
  return true;
}

/* ------------------------------------------------------------------ */
/* KAL-907 round 4: Filter, Select mode, labels, views, Download        */
/* ------------------------------------------------------------------ */

/** Paint again and put the focus back on the control that had it (the paint makes new elements). */
function renderKeeping(selector: string | null): void {
  swapSelectButtons(render);
  if (selector) document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
}

function focusSelector(element: Element | null): string | null {
  if (!(element instanceof HTMLElement)) return null;
  for (const name of ["data-home-filter-show", "data-home-filter-edited", "data-home-filter-project", "data-home-filter-column", "data-home-filter-label", "data-home-check", "data-home-label-pick"]) {
    const value = element.getAttribute(name);
    if (value !== null) return `[${name}="${CSS.escape(value)}"]`;
  }
  for (const name of ["data-home-filter-button", "data-home-select", "data-home-select-all", "data-home-check-all", "data-home-view-button", "data-home-filter-clear"]) {
    if (element.hasAttribute(name)) return `[${name}]`;
  }
  return null;
}

/** The documents Select mode acts on, in the list's order: the rows ticked. */
function selectedHomeDocs(): LandingPlot[] {
  return landingScope().plots.filter((plot) => homeExtras.selected.has(docKey(plot)));
}

function homeOrder(): string[] {
  const rows = [...document.querySelectorAll<HTMLElement>("[data-home-check], [data-home-pick]")];
  const keys: string[] = [];
  for (const row of rows) {
    const key = row.dataset.homeCheck ?? row.dataset.homePick;
    if (key && !keys.includes(key)) keys.push(key);
  }
  return keys;
}

let unbackSelect: (() => void) | null = null;
function setSelectMode(on: boolean): void {
  // On a phone, Back leaves Select mode before it leaves Home (Survey's back layer).
  if (on && !homeExtras.selectMode && !unbackSelect) {
    unbackSelect = pushBackLayer(() => {
      unbackSelect = null;
      setSelectMode(false);
      renderKeeping("[data-home-select]");
    });
  } else if (!on && unbackSelect) {
    const off = unbackSelect;
    unbackSelect = null;
    off();
  }
  homeExtras.selectMode = on;
  homeExtras.selected = new Set();
  homeExtras.anchor = null;
  homeExtras.filterOpen = false;
}

/**
 * A tick in Select mode: one row, or with Shift the run from the last one ticked, added to the rest. Out
 * of Select mode a Shift click picks that run and nothing else, as Survey's and every file list's.
 */
function tickHomeRow(key: string, shift: boolean): void {
  const next = nextSelection({ order: homeOrder(), selected: homeExtras.selected, anchor: homeExtras.anchor, id: key, mode: shift ? (homeExtras.selectMode ? "range" : "run") : "toggle" });
  homeExtras.selected = next.selected;
  homeExtras.anchor = next.anchor;
}

/** Share asks about the file on this device, so one that is only online comes down first. */
function shareHomeDocument(plot: LandingPlot): void {
  void bringHere(plot.path).then((path) => openShareFor({ path, name: docName(plot) }), (error: unknown) => {
    showHomeToast({ text: failureWords(`Plot couldn't share ${docName(plot)}`, error), kind: "error" });
  });
}

let homeDownloading = false;
/**
 * Download from Home: the drawing PDF, the whole set as Issue prints it
 * (every Page, packed), made here without opening the job. Several files go
 * one after another, each its own PDF, as Survey's.
 */
async function downloadHomeDocuments(paths: readonly string[]): Promise<void> {
  if (!paths.length || homeDownloading) return;
  homeDownloading = true;
  let done = 0;
  try {
    for (const path of paths) {
      const plot = homePlot(path);
      const name = plot ? docName(plot) : fileNameFromRelativePath(path).replace(/\.plt$/i, "");
      sayNow(paths.length > 1 ? `Making ${name}'s PDF (${done + 1} of ${paths.length})…` : `Making ${name}'s PDF…`);
      const stored = await withNotesSettled(await openStored(path));
      const rooms = await roomsForBlankLocations(stored).catch(stopIfUnloaded);
      const printed = withLockedCopies(withRoomsFilled(stored, rooms), (copy) => withRoomsFilled(copy, rooms));
      await Promise.all([vendorArtReady(), loadArt()]);
      const bytes = await packPdf(await renderIssuePdf(printed, { kind: "all" }));
      downloadBytes(bytes, `${name.replace(/[<>:"/\\|?*]/g, "-").trim() || "Plot"}.pdf`, "application/pdf");
      done += 1;
    }
    sayNow(done === 1 ? "Exported the PDF" : `Exported ${done} PDFs`);
  } catch (error) {
    sayNow(error instanceof Error ? `Plot couldn't make the PDF: ${error.message}` : "Plot couldn't make the PDF. Try again.", "error");
  } finally {
    homeDownloading = false;
  }
}

/** A popover's layer leaves as Survey's do: the card fades over the menu exit time (80ms), then the layer goes. */
function leaveLayer(layer: HTMLElement, card: string): void {
  const pop = layer.querySelector<HTMLElement>(card);
  layer.classList.add("is-leaving");
  layer.inert = true;
  if (!pop) {
    layer.remove();
    return;
  }
  pop.classList.add("is-leaving");
  const gone = () => layer.remove();
  pop.addEventListener("animationend", gone, { once: true });
  window.setTimeout(gone, 200);
}

/**
 * The Filter popover (KAL-907 round 5, P15): laid over the page under its
 * button, as Survey's portal. A toggle inside changes the list and redraws
 * only the popover's insides in place, so its 8px slide plays once, on open.
 */
function paintFilterPopover(): void {
  const existing = document.querySelector<HTMLElement>("[data-home-filter-layer]:not(.is-leaving)");
  const button = document.querySelector<HTMLElement>("[data-home-filter-button]");
  if (!homeExtras.filterOpen || state.document || !button || landingView.destination !== "documents") {
    if (existing) leaveLayer(existing, "[data-home-filter-pop]");
    return;
  }
  const scope = landingScope();
  const html = filterPopoverHtml({ show: landingView.docsView, shows: DOCS_VIEWS, filter: homeExtras.filter, projects: scope.filterProjects, labels: scope.labelsInUse, columns: homeExtras.columns });
  const box = button.getBoundingClientRect();
  let pop = existing?.querySelector<HTMLElement>("[data-home-filter-pop]") ?? null;
  if (existing && pop) {
    const fresh = document.createRange().createContextualFragment(html).firstElementChild as HTMLElement | null;
    if (fresh) pop.innerHTML = fresh.innerHTML;
  } else {
    const layer = document.createElement("div");
    layer.className = "home-pop-layer";
    layer.setAttribute("data-home-filter-layer", "");
    layer.innerHTML = html;
    document.body.append(layer);
    pop = layer.querySelector<HTMLElement>("[data-home-filter-pop]")!;
    bindFilterPop(pop);
  }
  const width = pop.offsetWidth || 300;
  pop.style.position = "fixed";
  pop.style.left = `${Math.round(Math.max(8, Math.min(box.left, window.innerWidth - width - 8)))}px`;
  pop.style.top = `${Math.round(box.bottom + 6)}px`;
  pop.style.maxHeight = `${Math.max(160, Math.round(window.innerHeight - box.bottom - 14))}px`;
}

/** Repaint the page and the open popover's insides, and put the focus back on the control that had it. */
function refreshFilter(keep: string | null): void {
  render();
  paintFilterPopover();
  if (keep) document.querySelector<HTMLElement>(keep)?.focus({ preventScroll: true });
}

function bindFilterPop(pop: HTMLElement): void {
  pop.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const keep = focusSelector(target.closest("button, input"));
    const filterLabel = target.closest<HTMLElement>("[data-home-filter-label]")?.dataset.homeFilterLabel;
    if (filterLabel) {
      const on = hasLabel(homeExtras.filter.labels, filterLabel);
      homeExtras.filter = { ...homeExtras.filter, labels: on ? homeExtras.filter.labels.filter((each) => each.toLowerCase() !== filterLabel.toLowerCase()) : [...homeExtras.filter.labels, filterLabel] };
      landingView.picked = null;
      refreshFilter(keep);
    } else if (target.closest("[data-home-filter-clear]")) {
      homeExtras.filter = NO_FILTER;
      landingView.docsView = "all";
      landingView.picked = null;
      refreshFilter("[data-home-filter-pop] input");
    }
  });
  pop.addEventListener("change", (event) => {
    const input = event.target instanceof HTMLInputElement ? event.target : null;
    if (!input) return;
    const keep = focusSelector(input);
    if (input.dataset.homeFilterShow !== undefined) {
      landingView.docsView = readDocsView(input.value);
    } else if (input.dataset.homeFilterEdited !== undefined) {
      homeExtras.filter = { ...homeExtras.filter, edited: input.value as EditedWithin };
    } else if (input.dataset.homeFilterProject !== undefined) {
      const key = input.value;
      homeExtras.filter = { ...homeExtras.filter, projects: input.checked ? [...homeExtras.filter.projects.filter((each) => each !== key), key] : homeExtras.filter.projects.filter((each) => each !== key) };
    } else if (input.dataset.homeFilterColumn !== undefined && input.value !== "file") {
      homeExtras.columns = toggleColumn(homeExtras.columns, input.value as HomeColumn);
      writeColumns(homeExtras.columns);
    } else {
      return;
    }
    landingView.picked = null;
    refreshFilter(keep);
  });
  pop.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    homeExtras.filterOpen = false;
    renderKeeping("[data-home-filter-button]");
  });
}

/** The label popover (Survey's TagPopover), over the page at the button that opened it. */
function paintLabelPopover(focusField = false): void {
  const open = homeExtras.labelsOpenFor;
  const existing = document.querySelector<HTMLElement>("[data-home-label-layer]:not(.is-leaving)");
  if (!open || state.document) {
    existing?.remove();
    return;
  }
  const book = labelBook();
  const known = allLabels(new Map(Object.entries(book)));
  const plots = landingScope().plots;
  const names = open.keys.map((key) => plots.find((plot) => markKey(plot) === key)).filter((plot): plot is LandingPlot => Boolean(plot)).map((plot) => docName(plot));
  const title = open.keys.length === 1 ? names[0] ?? "This document" : `${open.keys.length} documents`;
  const html = labelPopoverHtml({ title, known, on: (label) => open.keys.length > 0 && open.keys.every((key) => hasLabel(book[key], label)) });
  // Open already: only its insides change, in place, so its entry never plays again (P15).
  if (existing) {
    const pop = existing.querySelector<HTMLElement>("[data-home-label-pop]");
    const fresh = document.createRange().createContextualFragment(html).firstElementChild as HTMLElement | null;
    if (pop && fresh) {
      const typed = pop.querySelector<HTMLInputElement>("input")?.value ?? "";
      pop.innerHTML = fresh.innerHTML;
      pop.classList.add("is-steady");
      const input = pop.querySelector<HTMLInputElement>("input");
      if (input) input.value = typed;
      bindLabelPop(pop, open);
      return;
    }
  }
  const layer = document.createElement("div");
  layer.className = "home-pop-layer";
  layer.setAttribute("data-home-label-layer", "");
  layer.innerHTML = html;
  document.body.append(layer);
  const pop = layer.querySelector<HTMLElement>("[data-home-label-pop]")!;
  const width = pop.offsetWidth || 300;
  const height = pop.offsetHeight || 200;
  let top = open.at.bottom + 6;
  if (top + height > window.innerHeight - 8) top = Math.max(8, open.at.top - height - 6);
  const left = Math.max(8, Math.min(open.at.left, window.innerWidth - width - 8));
  pop.style.top = `${Math.round(top)}px`;
  pop.style.left = `${Math.round(left)}px`;
  bindLabelPop(pop, open);
  const input = pop.querySelector<HTMLInputElement>("input")!;
  if (focusField) requestAnimationFrame(() => input.focus({ preventScroll: true }));
}

/** The label popover's field, its chips and Escape; bound again each time its insides are drawn. */
function bindLabelPop(pop: HTMLElement, open: { keys: string[] }): void {
  const input = pop.querySelector<HTMLInputElement>("input")!;
  const add = pop.querySelector<HTMLButtonElement>("button[type=submit]")!;
  add.disabled = parseLabelInput(input.value).length === 0;
  input.addEventListener("input", () => { add.disabled = parseLabelInput(input.value).length === 0; });
  pop.querySelector("form")!.addEventListener("submit", (event) => {
    event.preventDefault();
    const labels = parseLabelInput(input.value);
    if (!labels.length) return;
    saveLabelBook(addLabels(labelBook(), open.keys, labels));
    input.value = "";
    render();
    paintLabelPopover();
    document.querySelector<HTMLInputElement>("[data-home-label-pop] input")?.focus();
  });
  if (pop.dataset.bound) return;
  pop.dataset.bound = "1";
  pop.addEventListener("click", (event) => {
    const chip = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("[data-home-label-toggle]") : null;
    const label = chip?.dataset.homeLabelToggle;
    if (!label || !homeExtras.labelsOpenFor) return;
    const keys = homeExtras.labelsOpenFor.keys;
    const on = chip.getAttribute("aria-pressed") === "true";
    saveLabelBook(on ? removeLabel(labelBook(), keys, label) : addLabels(labelBook(), keys, [label]));
    render();
    paintLabelPopover();
    document.querySelector<HTMLElement>(`[data-home-label-toggle="${CSS.escape(label)}"]`)?.focus();
  });
  pop.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeLabelPopover(true);
    }
  });
}

function closeLabelPopover(refocus: boolean): void {
  const back = homeExtras.labelsOpenFor?.back ?? null;
  homeExtras.labelsOpenFor = null;
  document.querySelectorAll<HTMLElement>("[data-home-label-layer]:not(.is-leaving)").forEach((layer) => leaveLayer(layer, "[data-home-label-pop]"));
  if (refocus) {
    const selector = back?.dataset.homeLabels ? `[data-home-labels="${CSS.escape(back.dataset.homeLabels)}"]` : back?.hasAttribute("data-home-bulk-labels") ? "[data-home-bulk-labels]" : null;
    (selector ? document.querySelector<HTMLElement>(selector) : null)?.focus({ preventScroll: true });
  }
}

function openLabelPopover(keys: string[], from: HTMLElement): void {
  if (!keys.length) return;
  closeHomeMenus();
  // A menu item has gone with its menu: the popover opens at the row's ⋯ instead.
  const anchor = from.closest(".home-menu") ? from.closest(".home-row, .home-tile, .home-menu-anchor")?.querySelector<HTMLElement>("[data-home-menu]") ?? from : from;
  homeExtras.labelsOpenFor = { keys, at: anchor.getBoundingClientRect(), back: anchor };
  paintLabelPopover(true);
}

/**
 * Drop files on Home to bring them in (decision 15, Survey's useFileDropZone):
 * while files are over the page a dashed accent veil says where they go; a
 * drop brings them all in.
 */
let homeDropWatch = false;
function watchHomeDrop(): void {
  if (homeDropWatch) return;
  homeDropWatch = true;
  let depth = 0;
  const isFiles = (event: DragEvent) => [...(event.dataTransfer?.types ?? [])].includes("Files");
  const veil = () => document.querySelector<HTMLElement>("[data-home-drop-veil]");
  const hide = () => {
    depth = 0;
    veil()?.remove();
  };
  const onHome = (event: DragEvent) => !state.document && isFiles(event) && !document.querySelector("[data-home-import], [role=dialog][aria-modal=true], dialog[open]") && Boolean((event.target as Element | null)?.closest?.("[data-empty-desk]"));
  document.addEventListener("dragenter", (event) => {
    if (!onHome(event)) return;
    event.preventDefault();
    depth++;
    if (veil()) return;
    const main = document.querySelector<HTMLElement>("[data-empty-desk] .home-main");
    if (!main) return;
    const box = main.getBoundingClientRect();
    const el = document.createElement("div");
    el.className = "home-drop-veil";
    el.setAttribute("data-home-drop-veil", "");
    el.style.cssText = `left:${box.left + 8}px;top:${box.top + 8}px;width:${box.width - 16}px;height:${box.height - 16}px`;
    el.innerHTML = `<span>${icon("sUpload", 24)}Drop to import<small>${FILE_KINDS}</small></span>`;
    document.body.append(el);
  });
  document.addEventListener("dragover", (event) => {
    if (!onHome(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  });
  document.addEventListener("dragleave", (event) => {
    if (!veil() || !isFiles(event)) return;
    depth = Math.max(0, depth - 1);
    if (!depth) hide();
  });
  document.addEventListener("drop", (event) => {
    if (!veil()) return;
    hide();
    if (!onHome(event)) return;
    event.preventDefault();
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length) importHomeFiles(files);
  });
  window.addEventListener("blur", hide);
}

let homeExtrasWatch = false;
/** Once: a press outside the Filter or label popover closes it; Escape closes it, or leaves Select mode. */
function watchHomeExtras(): void {
  if (homeExtrasWatch) return;
  homeExtrasWatch = true;
  document.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (homeExtras.labelsOpenFor && !target?.closest("[data-home-label-layer], [data-home-labels], [data-home-bulk-labels]")) closeLabelPopover(false);
    // Only the popover goes: a paint here took the row from under the same press, and its click was lost (KAL-988).
    if (homeExtras.filterOpen && !target?.closest(".home-filter-anchor, [data-home-filter-layer]")) {
      homeExtras.filterOpen = false;
      document.querySelector("[data-home-filter-button]")?.setAttribute("aria-expanded", "false");
      paintFilterPopover();
    }
  });
  // Ctrl or Cmd+A on Documents picks every row, as Survey's (not while typing in a field).
  document.addEventListener("keydown", (event) => {
    if (state.document || landingView.destination !== "documents" || event.key.toLowerCase() !== "a" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("input, textarea, select, [contenteditable=true], [role=dialog], [role=menu]")) return;
    if (document.querySelector("dialog[open], [role=dialog][aria-modal=true]")) return;
    const keys = matchingPlots(landingScope().plots, landingView.query).map((plot) => docKey(plot));
    if (!keys.length) return;
    event.preventDefault();
    homeExtras.selected = new Set(keys);
    homeExtras.anchor = keys[0]!;
    const wasClosed = landingView.previewClosed;
    landingView.previewClosed = false;
    renderKeeping(target?.closest<HTMLElement>("[data-home-pick]") ? `[data-home-pick="${CSS.escape(target.closest<HTMLElement>("[data-home-pick]")!.dataset.homePick ?? "")}"]` : null);
  });
  // Capture: seen before the row menus' own Escape shuts them, so one Escape does one thing.
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || state.document || homeExtras.labelsOpenFor) return;
    if (homeExtras.filterOpen) {
      homeExtras.filterOpen = false;
      renderKeeping("[data-home-filter-button]");
      return;
    }
    if (document.querySelector(".home-menu:not([hidden])")) return;
    if (!homeExtras.selectMode && homeExtras.selected.size && !document.querySelector("dialog[open], [role=dialog][aria-modal=true]")) {
      homeExtras.selected = new Set();
      renderKeeping(landingView.picked ? `[data-home-pick="${CSS.escape(landingView.picked)}"]` : null);
      return;
    }
    if (archiveView.selectMode && landingView.destination === "archive" && !document.querySelector("[role=dialog][aria-modal=true]")) {
      changeArchive(() => {
        archiveView.selectMode = false;
        archiveView.selected = new Set();
      }, "[data-home-archive-select]");
      return;
    }
    if (homeExtras.selectMode && !document.querySelector("dialog[open], [role=dialog][aria-modal=true]")) {
      setSelectMode(false);
      renderKeeping("[data-home-select]");
    }
  }, true);
}

/** The columns and rows of the list that shows: a project's are Name, Owner and Edited, as a list or a grid (A84). */
function ledgerLook(): { columns: HomeColumn[]; density: HomeDensity } {
  if (landingView.destination !== "projects") return { columns: homeExtras.columns, density: homeExtras.density };
  return { columns: ["owner", "edited"], density: projectView.grid ? "tiles" : homeExtras.density === "tiles" ? "medium" : homeExtras.density };
}

/**
 * The list's width for its columns: as measured, or before the first
 * measure a guess from the window (the rail, the page's sides, and on
 * Documents the Preview's share; on Projects the 260px project list), so the
 * first paint already leaves out what will not fit.
 */
function ledgerWidthNow(page: "documents" | "projects"): number | undefined {
  const measured = homeExtras.listWidth[page];
  if (measured) return measured;
  if (typeof window === "undefined" || window.matchMedia?.(PHONE_DEVICE_QUERY).matches) return undefined;
  const card = window.innerWidth - 168 - 16 - 2;
  // Beside the project list and its Team column, inside the pane's 14px sides.
  if (page === "projects") return Math.max(0, card - 260 - 8 - 2 - 184 - 28);
  const preview = !landingView.previewClosed && !homeExtras.selectMode && previewPaneFits(card);
  return Math.max(0, Math.floor(preview ? (card * 2.2) / 3.2 - 1 : card));
}

/** The list's width picks its columns (Survey's homeLedgerColumns): a paint of the rows when a column comes or goes. */
let ledgerObserver: ResizeObserver | null = null;
function watchLedgerWidth(): void {
  ledgerObserver?.disconnect();
  const page = landingView.destination === "projects" ? "projects" : "documents";
  const list = document.querySelector<HTMLElement>(page === "projects" ? ".home-project-files" : ".home-ledger .home-ledger-list");
  if (!list || typeof ResizeObserver === "undefined") return;
  ledgerObserver = new ResizeObserver((entries) => {
    const width = Math.round(entries[0]?.contentRect.width ?? 0);
    if (!width || width === homeExtras.listWidth[page]) return;
    const { columns, density } = ledgerLook();
    const thumb = densityRow(density).thumb;
    const before = homeLedgerColumns({ width: ledgerWidthNow(page), visible: columns, thumb }).keys.join(" ");
    homeExtras.listWidth[page] = width;
    const after = homeLedgerColumns({ width, visible: columns, thumb }).keys.join(" ");
    if (before !== after && density !== "tiles") redrawLandingRows();
  });
  ledgerObserver.observe(list);
}


/* ------------------------------------------------------------------ */
/* Plot Home on a phone (KAL-907 round 5, decision 13)                 */
/* ------------------------------------------------------------------ */

let showMenuOpen = false;
let unbackShow: (() => void) | null = null;
let unbackSection: (() => void) | null = null;

/** The phone's Show / Sort menu, laid over the page under its button (Survey's documents-mobile-sort-menu). */
function paintShowMenu(focusFirst = false): void {
  const existing = document.querySelector<HTMLElement>("[data-home-show-layer]:not(.is-leaving)");
  const button = document.querySelector<HTMLElement>("[data-home-show-button]");
  if (!showMenuOpen || state.document || !button || landingView.destination !== "documents") {
    showMenuOpen = false;
    if (existing) leaveLayer(existing, "[data-home-show-menu]");
    if (unbackShow) { const off = unbackShow; unbackShow = null; off(); }
    button?.setAttribute("aria-expanded", "false");
    return;
  }
  button.setAttribute("aria-expanded", "true");
  const scope = landingScope();
  const html = showMenuHtml({
    view: landingView.docsView,
    views: DOCS_VIEWS,
    viewCounts: scope.docsCounts ?? {},
    labels: scope.labelRows ?? [],
    pickedLabel: homeExtras.filter.labels.length === 1 ? homeExtras.filter.labels[0]! : null,
    projects: scope.filterProjects,
    pickedProjects: homeExtras.filter.projects,
    edited: homeExtras.filter.edited,
    editedChoices: EDITED_CHOICES,
    sorts: Object.entries(sortLabels),
    sort: landingView.sort,
    dir: landingView.dir ?? firstSortDir(landingView.sort),
    densities: LIST_DENSITIES.filter(([key]) => key !== "tiles"),
    density: homeExtras.density,
    canExport: scope.plots.length > 0,
    hasDocs: state.plots.length > 0,
  });
  const box = button.getBoundingClientRect();
  let menu = existing?.querySelector<HTMLElement>("[data-home-show-menu]") ?? null;
  if (existing && menu) {
    const fresh = document.createRange().createContextualFragment(html).firstElementChild as HTMLElement | null;
    if (fresh) menu.innerHTML = fresh.innerHTML;
  } else {
    const layer = document.createElement("div");
    layer.className = "home-pop-layer";
    layer.setAttribute("data-home-show-layer", "");
    layer.innerHTML = html;
    document.body.append(layer);
    menu = layer.querySelector<HTMLElement>("[data-home-show-menu]")!;
    bindShowMenu(menu);
    if (!unbackShow) unbackShow = pushBackLayer(() => { unbackShow = null; closeShowMenu(true); });
  }
  menu.style.position = "fixed";
  menu.style.top = `${Math.round(box.bottom + 6)}px`;
  menu.style.right = `${Math.round(Math.max(8, window.innerWidth - box.right))}px`;
  menu.style.maxHeight = `${Math.max(160, Math.round(window.innerHeight - box.bottom - 18))}px`;
  if (focusFirst) menu.querySelector<HTMLElement>("button:not([disabled])")?.focus({ preventScroll: true });
}

function closeShowMenu(focusButton: boolean): void {
  showMenuOpen = false;
  paintShowMenu();
  if (focusButton) document.querySelector<HTMLElement>("[data-home-show-button]")?.focus({ preventScroll: true });
}

function bindShowMenu(menu: HTMLElement): void {
  menu.addEventListener("click", (event) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
    if (!item || item.disabled) return;
    const d = item.dataset;
    if (d.homeShowView !== undefined) {
      showMenuOpen = false;
      pickDocsView(readDocsView(d.homeShowView));
    } else if (d.homeShowTag !== undefined) {
      const tag = d.homeShowTag;
      const only = homeExtras.filter.labels.length === 1 && hasLabel(homeExtras.filter.labels, tag);
      homeExtras.filter = { ...homeExtras.filter, labels: only ? [] : [tag] };
      landingView.docsView = "all";
      landingView.picked = null;
      showMenuOpen = false;
      renderKeeping("[data-home-show-button]");
    } else if (d.homeShowProject !== undefined) {
      // Project is a tick list that stays open for more ticks (Survey's).
      const key = d.homeShowProject;
      const on = homeExtras.filter.projects.includes(key);
      homeExtras.filter = { ...homeExtras.filter, projects: on ? homeExtras.filter.projects.filter((each) => each !== key) : [...homeExtras.filter.projects, key] };
      landingView.picked = null;
      render();
      document.querySelector<HTMLElement>(`[data-home-show-project="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
    } else if (d.homeShowEdited !== undefined) {
      homeExtras.filter = { ...homeExtras.filter, edited: d.homeShowEdited as EditedWithin };
      landingView.picked = null;
      showMenuOpen = false;
      renderKeeping("[data-home-show-button]");
    } else if (d.homeShowSort !== undefined) {
      const key = landingSortKey(d.homeShowSort);
      sortLandingBy(key);
      showMenuOpen = false;
      renderKeeping("[data-home-show-button]");
    } else if (d.homeShowDensity !== undefined) {
      homeExtras.density = d.homeShowDensity as HomeDensity;
      writeListView(homeExtras.density);
      showMenuOpen = false;
      renderKeeping("[data-home-show-button]");
    } else if (d.homeShowExport !== undefined) {
      exportHomeList(landingScope().plots);
      closeShowMenu(true);
    }
  });
  menu.addEventListener("keydown", (event) => {
    const items = [...menu.querySelectorAll<HTMLElement>("button:not([disabled])")];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeShowMenu(true); }
    else if (event.key === "ArrowDown") { event.preventDefault(); items[(at + 1) % items.length]?.focus(); }
    else if (event.key === "ArrowUp") { event.preventDefault(); items[(at - 1 + items.length) % items.length]?.focus(); }
    else if (event.key === "Home") { event.preventDefault(); items[0]?.focus(); }
    else if (event.key === "End") { event.preventDefault(); items[items.length - 1]?.focus(); }
    else if (event.key === "Tab") closeShowMenu(false);
  });
}

/** The phone's ☰ title menu (Survey's MobileRailNav): open and shut in place, so its 140ms slide plays. */
function setSectionOpen(open: boolean, focus: "first" | "button" | null = null): void {
  setSectionMenu(open);
  const root = document.querySelector<HTMLElement>("[data-home-section]");
  root?.classList.toggle("is-open", open);
  root?.querySelector("[data-home-section-btn]")?.setAttribute("aria-expanded", String(open));
  if (open && !unbackSection) unbackSection = pushBackLayer(() => { unbackSection = null; setSectionOpen(false, "button"); });
  if (!open && unbackSection) { const off = unbackSection; unbackSection = null; off(); }
  if (focus === "first") requestAnimationFrame(() => root?.querySelector<HTMLElement>("[data-home-section-item]")?.focus({ preventScroll: true }));
  if (focus === "button") root?.querySelector<HTMLElement>("[data-home-section-btn]")?.focus({ preventScroll: true });
}

/** The Details sheet for one document (Survey's documents-mobile-detail). */
async function openHomeDetails(path: string): Promise<void> {
  closeHomeMenus();
  const plot = landingScope().plots.find((each) => each.path === path) ?? homePlot(path);
  if (!plot) return;
  const name = docName(plot);
  const pages = plot.share?.sheets;
  const meta = [plot.projectLabel ?? "", formatSize(plot.bytes), pages ? `${pages} ${pages === 1 ? "page" : "pages"}` : ""].filter(Boolean).join(" · ");
  const profile = suiteState();
  const inProject = Boolean(plot.share?.suite?.projectId);
  const me = profile.email ? accountName(profile) : "";
  const pending = openDetailsSheet({
    name,
    meta,
    pageHtml: plot.damage ? `<div class="home-preview-page is-note"><span class="home-preview-note">${escapeHtml(String(plot.damage))}</span></div>` : previewSlotHtml({ kind: "plot", path: plot.path, savedAt: plot.modifiedAt }, `${name}, first page`),
    team: inProject && me ? [{ name: me, initials: accountInitials(me), fill: avatarFill(profile.userId || profile.email || me), you: true }] : undefined,
    facts: [
      ["Last edited", editedDate(plot.modifiedAt) || "—"],
      ["Created", editedDate(plot.createdAt) || "—"],
      ["Last opened", relativeTime(plot.openedAt) || "Not opened yet"],
      ["Labels", (plot.labels ?? []).join(", ") || "None"],
    ],
    canShare: Boolean(profile.email),
  });
  const layer = document.querySelector<HTMLElement>(".home-details-layer");
  if (layer) fillHomePreviews(layer);
  const choice = await pending;
  if (choice === "open") void openExisting(path);
  else if (choice === "download") void downloadHomeDocuments([path]);
  else if (choice === "share") document.querySelector<HTMLElement>(`[data-home-doc="${CSS.escape(path)}"] [data-suite-share]`)?.click();
}

let phoneWatch = false;
/** Once: the phone head's controls, by delegation, so a redraw never loses them. */
function watchPhoneHome(): void {
  if (phoneWatch) return;
  phoneWatch = true;
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || state.document) return;
    if (target.closest("[data-home-section-btn]")) {
      setSectionOpen(!sectionMenuState(), sectionMenuState() ? null : "first");
    } else if (target.closest("[data-home-section-item]")) {
      setSectionOpen(false);
    } else if (target.closest("[data-home-show-button]")) {
      showMenuOpen = !showMenuOpen;
      closeHomeMenus();
      paintShowMenu(showMenuOpen);
    } else if (target.closest("[data-home-details]")) {
      const path = target.closest<HTMLElement>("[data-home-details]")!.dataset.homeDetails;
      if (path) void openHomeDetails(path);
    }
  });
  document.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (sectionMenuState() && !target?.closest("[data-home-section]")) setSectionOpen(false);
    if (showMenuOpen && !target?.closest("[data-home-show-layer], [data-home-show-button]")) closeShowMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !sectionMenuState()) return;
    event.preventDefault();
    setSectionOpen(false, "button");
  });
}

/** Phone rows slide: Share (or Duplicate) from the left, Delete from the right (Survey's SwipeActionsRow). */
function bindPhoneRows(): void {
  const list = document.querySelector<HTMLElement>(".home-ledger-grid:not(.is-tiles) .home-rows");
  if (!list || !isPhoneHome()) return;
  const via = (row: HTMLElement, selector: string, key: string, label: string, glyph: SwipeAction["glyph"], danger = false): SwipeAction | undefined => {
    const item = row.querySelector<HTMLElement>(selector);
    return item ? { key, label, glyph, danger, run: () => item.click() } : undefined;
  };
  bindSwipeRows(list, {
    rowSelector: "li.home-row[data-home-doc]",
    enabled: () => !homeExtras.selectMode,
    actionsFor: (row) => ({
      leading: via(row, "[data-suite-share]", "share", "Share", "sShare") ?? via(row, "[data-home-duplicate]", "duplicate", "Duplicate", "sDuplicate"),
      trailing: via(row, "[data-delete-plot]", "delete", "Delete", "sTrash", true),
    }),
  });
}

/** Leave or enter a project on the Projects page (the phone's Back button drills out, Survey's). */
function openHomeProject(id: string | null): void {
  if (id !== landingView.projectId) setSelectMode(false);
  landingView.destination = "projects";
  landingView.projectId = id;
  landingView.query = "";
  landingView.picked = null;
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("project", id);
  else url.searchParams.delete("project");
  window.history.replaceState(window.history.state, "", url);
  renderKeeping(id ? null : "[data-home-project-list] [aria-current]");
}

let unbackDrill: (() => void) | null = null;
/** On a phone, a project drilled into is a layer: Back leaves it before it leaves Home. */
function syncDrillBack(): void {
  const project = landingView.destination === "projects" && Boolean(landingView.projectId);
  const template = landingView.destination === "templates" && Boolean(homePickedTemplate());
  const drilled = (project || template) && !state.document;
  if (drilled && !unbackDrill) unbackDrill = pushBackLayer(() => {
    unbackDrill = null;
    if (landingView.destination === "templates") pickHomeTemplate(null);
    else openHomeProject(null);
  });
  if (!drilled && unbackDrill) { const off = unbackDrill; unbackDrill = null; off(); }
}

/** The Preview's Team: each shared project's people, read once a visit and drawn in place (P56). */
function fillHomeTeams(): void {
  document.querySelectorAll<HTMLElement>("[data-home-team]").forEach((section) => {
    const id = section.dataset.homeTeam ?? "";
    if (!id || projectTeam(id) !== undefined) return;
    setProjectTeam(id, "loading");
    const me = suiteState().userId;
    void listProjectMembers(id).then((members) => {
      setProjectTeam(id, members.map((person) => ({ name: accountName({ email: "", name: person.name, online: true }), role: person.role, you: Boolean(me && person.userId === me), fill: avatarFill(person.userId || person.name), initials: accountInitials(person.name) })));
    }).catch(() => setProjectTeam(id, "failed")).finally(() => {
      document.querySelectorAll<HTMLElement>(`[data-home-team="${CSS.escape(id)}"]`).forEach((node) => { node.outerHTML = teamHtml(id); });
    });
  });
}

/** On a phone the Documents field says only "Search" (Survey's), its desktop words stay for the screen reader. */
function phoneSearchWords(): void {
  if (!isPhoneHome()) return;
  const field = document.querySelector<HTMLInputElement>("[data-landing-search]");
  if (field && field.placeholder === "Search documents") field.placeholder = "Search";
}

/** Home's round-4 controls: one click and one change listener on the page, bound after each paint. */
/** Home could not load its files: the card says so with Try again (Survey's HubLoadError), never "No documents yet". */
function showHomeLoadError(): void {
  const page = document.querySelector<HTMLElement>("[data-home-page]");
  const name = page?.dataset.homePage ?? "";
  if (!page || !state.plotsFailed || state.plots.length || !["documents", "projects", "archive"].includes(name) || page.querySelector(".home-row")) return;
  page.innerHTML = homeLoadErrorHtml(name);
  document.querySelector(".home-count-band")?.replaceChildren();
  page.querySelector<HTMLButtonElement>("[data-home-reload]")?.addEventListener("click", () => {
    state.plotsListed = false;
    render();
    void refreshAllPlots({ quiet: true });
  });
}

/** The project page and the project list (home-projects.ts): what it asks of Home. */
function bindProjects(): void {
  bindLoadAgain();
  bindHomeProjects({
    active: () => !state.document && landingView.destination === "projects",
    scope: () => ({ ...landingScope(), loading: !state.plotsListed }),
    documents: () => homeDocuments().documents,
    query: () => landingView.query,
    projectQuery: () => landingView.projectQuery,
    bindRows: bindHomeRows,
    paint: (keep = null) => { if (!state.document) renderKeeping(keep); },
    redrawRows: redrawLandingRows,
    open: openHomeProject,
    openImport: openHomeImport,
    openDocument: (path) => void openExisting(path),
    refresh: async () => {
      await refreshSuite();
      await loadArchivedProjects();
      await refreshAllPlots({ quiet: true });
    },
    copyFiles: (paths, project) => moveCopyFiles(paths, "copy", project),
    importFiles: importHomeFiles,
    importSurvey: importHomeSurveyPdf,
    exportFiles: (paths) => void downloadHomeDocuments(paths),
    send: sendHomeDocument,
    setArchived: (path, archive) => {
      setArchived(path, archive);
      void sendArchive();
    },
    readLocal: savedHomeProjects,
    writeLocal: (projects) => localStorage.setItem(localProjectsKey, JSON.stringify(projects)),
  });
}

/** Send to Survey, Send to Walkthru from Home: the job opens and goes. */
function sendHomeDocument(path: string, app: TransferTarget): void {
  const online = remoteId(path) !== null;
  void openExisting(path).then(() => {
    if (state.document && (online || state.openPath === path)) void sendToSuite(state.document, app);
  });
}

function bindHomeExtras(): void {
  bindHomeLibraryPage({ bindRows: bindHomeRows, signIn: openSignIn });
  showHomeLoadError();
  watchHomeExtras();
  watchHomeTyping();
  watchHomeDrop();
  watchLedgerWidth();
  if (homeExtras.labelsOpenFor) paintLabelPopover();
  paintFilterPopover();
  watchPhoneHome();
  paintShowMenu();
  bindPhoneRows();
  phoneSearchWords();
  syncDrillBack();
  fillHomeTeams();
  watchHomeDrag();
  markDraggableRows();
  const layout = document.querySelector<HTMLElement>("[data-empty-desk] .landing-layout");
  if (!layout) return;
  layout.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const check = target.closest<HTMLElement>("[data-home-check]")?.dataset.homeCheck;
    const labelsKey = target.closest<HTMLElement>("[data-home-labels]");
    const density = target.closest<HTMLElement>("[data-home-density]")?.dataset.homeDensity as HomeDensity | undefined;
    const download = target.closest<HTMLElement>("[data-home-download]")?.dataset.homeDownload;
    const railLabel = target.closest<HTMLElement>("[data-home-label-pick]")?.dataset.homeLabelPick;
    const keep = focusSelector(target.closest("button, input"));
    const off = target.closest<HTMLElement>(':is(.home-bulk-actions, .home-menu) [aria-disabled="true"]');
    if (off) {
      showHomeToast({ text: off.dataset.tip ?? "Not available" });
      return;
    }
    const archivePick = target.closest<HTMLElement>("[data-home-archive-pick]")?.dataset.homeArchivePick;
    const archiveCheck = target.closest<HTMLElement>("[data-home-archive-check]")?.dataset.homeArchiveCheck;
    const archiveSort = target.closest<HTMLElement>("[data-home-archive-sort]")?.dataset.homeArchiveSort;
    if (archiveCheck || (archivePick && archiveView.selectMode)) {
      const path = (archiveCheck ?? archivePick)!;
      if (archiveView.selected.has(path)) archiveView.selected.delete(path);
      else archiveView.selected.add(path);
      renderKeeping(archiveCheck ? `[data-home-archive-check="${CSS.escape(path)}"]` : `[data-home-archive-pick="${CSS.escape(path)}"]`);
      return;
    }
    if (archivePick) {
      // A finger on a phone starts Select with the card picked, as Survey's (matrix 59); a click picks it for the Preview.
      if (window.matchMedia?.(PHONE_DEVICE_QUERY).matches) {
        archiveView.selectMode = true;
        archiveView.selected = new Set([archivePick]);
        renderKeeping(`[data-home-archive-pick="${CSS.escape(archivePick)}"]`);
        return;
      }
      changeArchive(() => {
        archiveView.picked = archivePick;
        archiveView.previewClosed = false;
      }, `[data-home-archive-pick="${CSS.escape(archivePick)}"]`);
      return;
    }
    if (target.closest("[data-home-archive-preview-close]")) {
      changeArchive(() => { archiveView.previewClosed = true; }, null);
      return;
    }
    const archiveCol = target.closest<HTMLElement>("[data-home-archive-col]")?.dataset.homeArchiveCol;
    if (archiveCol === "archived" || archiveCol === "name") {
      // A click sorts by that column, a second click turns it round.
      archiveView.dir = archiveView.sort === archiveCol ? (archiveDir(archiveView) === "asc" ? "desc" : "asc") : undefined;
      archiveView.sort = archiveCol;
      renderKeeping(`[data-home-archive-col="${archiveCol}"]`);
      return;
    }
    if (target.closest("[data-home-archive-check-all], [data-home-archive-all]")) {
      const keys = archivedRowPaths();
      archiveView.selected = keys.every((key) => archiveView.selected.has(key)) ? new Set() : new Set(keys);
      renderKeeping(target.closest("[data-home-archive-all]") ? "[data-home-archive-all]" : "[data-home-archive-check-all]");
      return;
    }
    if (target.closest("[data-home-archive-select]")) {
      changeArchive(() => {
        archiveView.selectMode = !archiveView.selectMode;
        archiveView.selected = new Set();
      }, "[data-home-archive-select]");
      return;
    }
    const archiveType = target.closest<HTMLElement>("[data-home-archive-type]")?.dataset.homeArchiveType;
    if (archiveType === "all" || archiveType === "documents" || archiveType === "projects") {
      archiveView.type = archiveType;
      closeHomeMenus();
      renderKeeping(".home-archive-sort [data-home-menu]");
      return;
    }
    if (target.closest("[data-home-archive-restore-selected]")) {
      restoreWithUndo([...archiveView.selected]);
      return;
    }
    if (target.closest("[data-home-archive-forever-selected]")) {
      deleteForever([...archiveView.selected]);
      return;
    }
    if (archiveSort === "archived" || archiveSort === "name") {
      archiveView.sort = archiveSort;
      archiveView.dir = undefined;
      closeHomeMenus();
      render();
      return;
    }
    if (target.closest("[data-home-archive-clear-search]")) {
      archiveView.query = "";
      renderKeeping("[data-home-archive-search]");
      return;
    }
    if (target.closest("[data-home-clear-selection]")) {
      homeExtras.selected = new Set();
      renderKeeping(landingView.picked ? `[data-home-pick="${CSS.escape(landingView.picked)}"]` : null);
      return;
    }
    if (target.closest("[data-home-projects-clear-search]")) {
      landingView.projectQuery = "";
      renderKeeping("[data-home-project-search]");
      return;
    }
    if (target.closest("[data-home-clear-search]")) {
      // Survey's quiet Clear search under "No documents match your search" (KAL-907 round 5, P59).
      landingView.query = "";
      const field = document.querySelector<HTMLInputElement>("[data-landing-search]");
      if (field) field.value = "";
      redrawLandingRows();
      field?.focus({ preventScroll: true });
      return;
    }
    if (target.closest(".home-device-note [data-suite-sign-in], .home-project-detail [data-suite-sign-in]")) {
      openSignIn();
      return;
    }
    if (target.closest("[data-home-filter-button]")) {
      homeExtras.filterOpen = !homeExtras.filterOpen;
      render();
      const pop = document.querySelector<HTMLElement>("[data-home-filter-pop]:not(.is-leaving)");
      (pop?.querySelector<HTMLElement>("input:not(:disabled), button:not(:disabled)") ?? document.querySelector<HTMLElement>("[data-home-filter-button]"))?.focus({ preventScroll: true });
    } else if (target.closest("[data-home-filter-clear]")) {
      homeExtras.filter = NO_FILTER;
      landingView.docsView = "all";
      landingView.picked = null;
      renderKeeping(homeExtras.filterOpen ? "[data-home-filter-pop] input" : "[data-home-filter-button]");
    } else if (target.closest("[data-home-select]")) {
      setSelectMode(!homeExtras.selectMode);
      renderKeeping("[data-home-select]");
    } else if (target.closest("[data-home-select-all]")) {
      const keys = matchingPlots(landingScope().plots, landingView.query).map((plot) => docKey(plot));
      homeExtras.selected = keys.every((key) => homeExtras.selected.has(key)) ? new Set() : new Set(keys);
      renderKeeping("[data-home-select-all]");
    } else if (target.closest("[data-home-check-all]")) {
      const keys = matchingPlots(landingScope().plots, landingView.query).map((plot) => docKey(plot));
      homeExtras.selected = keys.every((key) => homeExtras.selected.has(key)) ? new Set() : new Set(keys);
      renderKeeping("[data-home-check-all]");
    } else if (check) {
      event.stopPropagation();
      tickHomeRow(check, (event as MouseEvent).shiftKey);
      renderKeeping(keep);
    } else if (target.closest("[data-home-bulk-duplicate]")) {
      void duplicateHomeDocuments(selectedHomeDocs().map((plot) => plot.path));
    } else if (target.closest("[data-home-bulk-move]")) {
      openMoveCopy(selectedHomeDocs().map((plot) => plot.path), "move");
    } else if (target.closest("[data-home-bulk-copy]")) {
      openMoveCopy(selectedHomeDocs().map((plot) => plot.path), "copy");
    } else if (target.closest("[data-home-bulk-share]")) {
      const [one] = selectedHomeDocs();
      if (one) shareHomeDocument(one);
    } else if (target.closest("[data-home-bulk-export]")) {
      exportHomeList(selectedHomeDocs(), "");
    } else if (target.closest('[data-suite-share^="remote:"]')) {
      const one = homePlot(target.closest<HTMLElement>("[data-suite-share]")!.dataset.suiteShare ?? "");
      if (one) shareHomeDocument(one);
    } else if (target.closest("[data-home-clip-copy]")) {
      const path = target.closest<HTMLElement>("[data-home-clip-copy]")!.dataset.homeClipCopy ?? "";
      const plot = homePlot(path);
      if (!plot) return;
      clip.take([path]);
      render();
      showHomeToast({ text: `Copied ${docName(plot)}` });
    } else if (target.closest("[data-home-clip-paste]")) {
      void pasteHomeDocuments();
    } else if (target.closest("[data-home-lock]")) {
      void toggleLock(target.closest<HTMLElement>("[data-home-lock]")!.dataset.homeLock ?? "");
    } else if (target.closest("[data-home-offline]")) {
      void toggleOffline(target.closest<HTMLElement>("[data-home-offline]")!.dataset.homeOffline ?? "");
    } else if (target.closest("[data-home-rename]")) {
      void renameHomeDocument(target.closest<HTMLElement>("[data-home-rename]")!.dataset.homeRename ?? "");
    } else if (target.closest("[data-home-duplicate]")) {
      void duplicateHomeDocuments([target.closest<HTMLElement>("[data-home-duplicate]")!.dataset.homeDuplicate ?? ""]);
    } else if (target.closest("[data-home-move]")) {
      openMoveCopy([target.closest<HTMLElement>("[data-home-move]")!.dataset.homeMove ?? ""], "move");
    } else if (target.closest("[data-home-copy]")) {
      openMoveCopy([target.closest<HTMLElement>("[data-home-copy]")!.dataset.homeCopy ?? ""], "copy");
    } else if (target.closest("[data-home-bulk-download]")) {
      void downloadHomeDocuments(selectedHomeDocs().map((plot) => plot.path));
    } else if (target.closest("[data-home-bulk-labels]")) {
      openLabelPopover(selectedHomeDocs().map((plot) => markKey(plot)), target.closest<HTMLElement>("[data-home-bulk-labels]")!);
    } else if (target.closest("[data-home-bulk-archive]")) {
      archiveWithUndo(selectedHomeDocs().map((plot) => plot.path));
    } else if (labelsKey && !target.closest("[data-home-label-layer]")) {
      event.stopPropagation();
      const key = labelsKey.dataset.homeLabels!;
      if (homeExtras.labelsOpenFor?.keys.length === 1 && homeExtras.labelsOpenFor.keys[0] === key && !labelsKey.closest(".home-menu")) closeLabelPopover(false);
      else openLabelPopover([key], labelsKey);
    } else if (density) {
      homeExtras.density = density;
      writeListView(density);
      closeHomeMenus();
      renderKeeping("[data-home-view-button]");
    } else if (download) {
      void downloadHomeDocuments([download]);
    } else if (railLabel) {
      const only = homeExtras.filter.labels.length === 1 && hasLabel(homeExtras.filter.labels, railLabel);
      homeExtras.filter = { ...homeExtras.filter, labels: only ? [] : [railLabel] };
      if (landingView.destination !== "documents") {
        landingView.destination = "documents";
        landingView.projectId = null;
        const url = new URL(window.location.href);
        url.searchParams.delete("project");
        window.history.replaceState(null, "", url);
      }
      landingView.picked = null;
      landingView.previewClosed = false;
      renderKeeping(`[data-home-label-pick="${CSS.escape(railLabel)}"]`);
    } else if (target.closest("[data-home-labels-fold]")) {
      const open = toggleHomeLabels();
      const toggle = target.closest<HTMLElement>("[data-home-labels-fold]")!;
      toggle.setAttribute("aria-expanded", String(open));
      toggle.querySelector("svg")?.replaceWith(document.createRange().createContextualFragment(icon(open ? "chev" : "chevRight", 12)));
      document.getElementById("home-nav-labels")?.classList.toggle("is-shut", !open);
    }
  });
}

/**
 * The account menu (KAL-907 round 5, P10-P17, interaction P1-P5): Survey's
 * ProfileMenu. It opens above the chip inside the rail and slides up 8px;
 * it leaves with an 80ms fade. A press outside lands on a clear layer and
 * only closes it; Escape closes it and gives the chip the focus; Tab out of
 * it closes it; opened from the keyboard, the first row takes the focus and
 * the arrows, Home and End move along the rows. Sign out asks first, inside
 * the menu, as Survey's.
 */
function accountMenuEl(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-home-profile] > [data-home-profile-menu]:not(.is-leaving)");
}

function accountRows(): HTMLElement[] {
  return [...(accountMenuEl()?.querySelectorAll<HTMLElement>("[role=menuitem], .home-signout-buttons > button") ?? [])].filter((row) => row.getClientRects().length > 0);
}

function openAccountMenu(fromKeys: boolean): void {
  const holder = document.querySelector<HTMLElement>("[data-home-profile]");
  if (!holder || accountMenuEl()) return;
  holder.querySelectorAll(".home-profile-menu.is-leaving").forEach((ghost) => ghost.remove());
  setAccountMenu(true);
  holder.classList.add("is-open");
  holder.querySelector("[data-home-profile-chip]")?.setAttribute("aria-expanded", "true");
  holder.insertAdjacentHTML("beforeend", accountMenuHtml(suiteState(), plotBuild()));
  if (fromKeys) accountRows()[0]?.focus();
}

function closeAccountMenu(refocus: boolean): void {
  setAccountMenu(false);
  const holder = document.querySelector<HTMLElement>("[data-home-profile]");
  if (!holder) return;
  holder.classList.remove("is-open");
  const chip = holder.querySelector<HTMLElement>("[data-home-profile-chip]");
  chip?.setAttribute("aria-expanded", "false");
  const menu = accountMenuEl();
  if (menu) {
    menu.classList.add("is-leaving");
    menu.inert = true;
    const gone = () => menu.remove();
    menu.addEventListener("animationend", gone, { once: true });
    window.setTimeout(gone, 300);
  }
  if (refocus) chip?.focus({ preventScroll: true });
}

/** The sign-out question in place of the row, or the row back: the menu redraws still. */
function paintAccountMenu(confirm: boolean): void {
  const menu = accountMenuEl();
  if (!menu) return;
  setAccountMenu(true, confirm);
  menu.outerHTML = accountMenuHtml(suiteState(), plotBuild(), true);
  (confirm ? accountMenuEl()?.querySelector<HTMLElement>("[data-home-signout-cancel]") : accountMenuEl()?.querySelector<HTMLElement>("[data-home-signout]"))?.focus({ preventScroll: true });
}

watchLightMenu({
  isOpen: () => Boolean(accountMenuEl()),
  holds: (target) => Boolean(target.closest("[data-home-profile]")),
  close: () => closeAccountMenu(false),
  anyPress: true,
});

// The menu button's list had no way to hear a press on a bar or a panel, so it stood open beside the next menu.
watchLightMenu({
  isOpen: () => state.chrome.file,
  holds: (target) => Boolean(target.closest(".file-popover, [data-rail-file]")),
  close: () => {
    closeChromeMenus();
    document.querySelectorAll(".file-popover").forEach((menu) => menu.setAttribute("hidden", ""));
    document.querySelector("[data-rail-file]")?.setAttribute("aria-expanded", "false");
    // Painted shut once this press is over: a paint in the middle of a press loses its click.
    const paint = (): void => {
      window.removeEventListener("click", paint, true);
      window.clearTimeout(late);
      window.setTimeout(render, 0);
    };
    const late = window.setTimeout(paint, 400);
    window.addEventListener("click", paint, true);
  },
  anyPress: true,
});

function bindAccountMenu(layout: HTMLElement | Document, within = ""): void {
  layout.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest(`${within}[data-home-profile]`)) return;
    if (target.closest("[data-home-profile-chip]")) {
      if (accountMenuEl()) closeAccountMenu(false);
      else openAccountMenu((event as MouseEvent).detail === 0);
    } else if (target.closest("[data-home-signout]")) {
      paintAccountMenu(true);
    } else if (target.closest("[data-home-signout-cancel]")) {
      paintAccountMenu(false);
    } else if (target.closest("[data-home-signout-ok]")) {
      closeAccountMenu(false);
      signOutNow();
    } else if (target.closest(".home-profile-menu [data-suite-sign-in]")) {
      openSignIn();
    } else if (target.closest("[data-home-shortcuts]")) {
      openShortcutSheet();
    } else if (target.closest("[data-home-help]")) {
      // Its row goes with the menu: the focus comes back to the picture, and Keyboard shortcuts opened from Help too (KAL-988).
      layout.querySelector<HTMLElement>("[data-home-profile-chip]")?.focus({ preventScroll: true });
      openHomeHelp({ build: plotBuild(), shortcuts: openShortcutSheet });
    }
  });
  layout.addEventListener("keydown", (event) => {
    const menu = accountMenuEl();
    if (!menu || !(event instanceof KeyboardEvent) || !(event.target instanceof Element) || !event.target.closest(`${within}[data-home-profile]`)) return;
    const rows = accountRows();
    const at = rows.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeAccountMenu(true);
    } else if (event.key === "Tab" && menu.contains(event.target)) {
      event.preventDefault();
      closeAccountMenu(true);
    } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) && rows.length) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? rows.length - 1 : at < 0 ? 0 : (at + (event.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length;
      rows[next]?.focus();
    }
  });
}

/** The Templates and Typicals pages read their lists when they show: on a click, and when Home opens on one. */
function readHomePageLists(): void {
  if (landingView.destination === "templates") {
    bindJobTemplates();
    void refreshJobTemplates();
  }
  if (landingView.destination === "typicals") {
    void loadLibrary().then(() => {
      const list = document.querySelector<HTMLElement>("[data-home-typicals]");
      if (list) {
        list.innerHTML = homeTypicalsHtml();
        bindHomeLibrary(list);
        const count = document.querySelector<HTMLElement>(".home-main .home-count");
        if (count && landingView.destination === "typicals") count.innerHTML = countHtml(homeLibraryCountText("typicals"));
      }
    });
  }
}

/** A link to a shared project, or a file sent here, opened with no account: ask for the sign-in at once, one time. */
let askedToSignIn = false;
function askToSignInForLink(): void {
  const { ready, email } = suiteState();
  if (askedToSignIn || state.document || !ready || email) return;
  if (!pendingTransfer && !isUuid(landingView.projectId)) return;
  askedToSignIn = true;
  queueMicrotask(openSignIn);
}

function bindHome(): void {
  askToSignInForLink();
  // First, so a click on the project page is its own and goes no further.
  if (!state.document) bindProjects();
  if (new URLSearchParams(window.location.search).has("job")) queueMicrotask(() => void openLinkedSharedJob());
  const scope = landingScope();
  if (scope.transferToReview && pendingTransfer && attemptedTransfer !== pendingTransfer.transferId) {
    attemptedTransfer = pendingTransfer.transferId;
    queueMicrotask(() => void reviewWalkTransfer());
  } else if (scope.walkToReview && pendingWalk && !pendingTransfer && !loadingWalk && !state.busy && attemptedWalk !== pendingWalk) {
    const walk = pendingWalk;
    attemptedWalk = walk;
    queueMicrotask(() => {
      if (pendingWalk === walk && !pendingTransfer) void reviewWalkTransfer();
    });
  }
  const layout = document.querySelector<HTMLElement>("[data-empty-desk] .landing-layout");
  layout?.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const view = target?.closest<HTMLButtonElement>("[data-home-view]");
    const project = target?.closest<HTMLButtonElement>("[data-home-project]");
    const template = target?.closest<HTMLButtonElement>("[data-home-template]")?.dataset.homeTemplate;
    const restore = target?.closest<HTMLElement>("[data-home-restore]")?.dataset.homeRestore;
    const send = target?.closest<HTMLElement>("[data-home-send]");
    // A row of the account menu does its job and the menu goes (Survey's); Sign out asks first.
    if (target?.closest(".home-profile-menu [role=menuitem]") && !target.closest("[data-home-signout]")) closeAccountMenu(false);
    const docsViewPick = target?.closest<HTMLElement>("[data-home-docs-view]")?.dataset.homeDocsView;
    if (target?.closest("[data-docs-nav-toggle]")) {
      foldDocsNav(layout);
    } else if (docsViewPick !== undefined) {
      pickDocsView(readDocsView(docsViewPick));
    } else if (restore) {
      restoreWithUndo([restore]);
    } else if (send?.dataset.path) {
      sendHomeDocument(send.dataset.path, send.dataset.homeSend === "survey" ? "survey" : "walkthru");
    } else if (target?.closest("[data-home-new-template]")) {
      // A job template is a job set up the way you like: make the job, then
      // name it as a template so it shows here at once (KAL-917).
      openCreateDialog(undefined, NEW_TEMPLATE, null, null, NEW_TEMPLATE);
      afterCreate = () => openSaveJobTemplate(() => void refreshJobTemplates());
    } else if (target?.closest("[data-home-settings]")) {
      openSettings();
    } else if (target?.closest("[data-home-storage]")) {
      openSettings("connected-services");
    } else if (target?.closest("[data-home-desktop-app]")) {
      closeHomeMenus();
      window.open("/desktop-app.html", "_blank", "noopener");
    } else if (target?.closest("[data-review-walk], [data-review-suite-transfer]")) {
      void reviewWalkTransfer();
    } else if (template) {
      openCreateDialog(template);
    } else if (target?.closest("[data-home-template-back]")) {
      pickHomeTemplate(null);
      syncDrillBack();
    } else if (target?.closest("[data-home-template-pick]")) {
      pickHomeTemplate(target.closest<HTMLElement>("[data-home-template-pick]")?.dataset.homeTemplatePick ?? null);
      syncDrillBack();
    } else if (target?.closest("[data-home-retry-templates]")) {
      void refreshJobTemplates();
    } else if (target?.closest("[data-home-project-back]")) {
      openHomeProject(null);
    } else if (view || project) {
      if (target?.closest("[data-home-section-item]")) setSectionOpen(false);
      // Another page leaves Select mode and shuts the Filter (KAL-907 round 4), Archive's too (round 5).
      setSelectMode(false);
      if (view) {
        leaveSelecting();
        archiveView.selectMode = false;
        archiveView.selected = new Set();
      }
      if (view?.dataset.homeView === "documents") homeExtras.filter = { ...homeExtras.filter, labels: [] };
      landingView.destination = (view?.dataset.homeView ?? "projects") as HomeDestination;
      // The Documents row itself is All files (Survey's); a view is picked under it.
      landingView.docsView = "all";
      landingView.projectId = project?.dataset.homeProject ?? null;
      landingView.query = "";
      // Picking a project keeps the project search, as Survey's; another page clears it.
      if (view) landingView.projectQuery = "";
      landingView.picked = null;
      landingView.previewClosed = false;
      const url = new URL(window.location.href);
      url.searchParams.delete("job");
      if (landingView.projectId) url.searchParams.set("project", landingView.projectId);
      else url.searchParams.delete("project");
      if (pendingWalk?.projectId !== landingView.projectId) {
        pendingWalk = null;
        url.searchParams.delete("walk");
      }
      if ((pendingTransfer?.projectId ?? null) !== (landingView.projectId ?? null)) {
        pendingTransfer = null;
        url.searchParams.delete("transfer");
      }
      window.history.replaceState(null, "", url);
      render();
      document.querySelector<HTMLElement>(".landing-title")?.focus({ preventScroll: true });
      readHomePageLists();
    }
  });
  if (layout) bindAccountMenu(layout);
  document.querySelectorAll("[data-return-home]").forEach((button) => {
    button.addEventListener("click", () => void returnToHome());
  });
  document.querySelector("[data-menu-rename]")?.addEventListener("click", () => goToSetting('[data-pp-edit="project-name"]'));
}

/**
 * The tab strip across the top (open-tabs.ts). One listener for the whole page, so a repaint never
 * drops it: Home, a job's tab, its X and a middle click on it.
 */
function bindTopBar(): void {
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target?.closest("[data-top-bar]")) return;
    const close = target.closest<HTMLElement>("[data-app-tab-close]");
    if (close) {
      event.preventDefault();
      void closeJobTab(close.dataset.appTabClose ?? "");
      return;
    }
    const open = target.closest<HTMLElement>("[data-app-tab-open]");
    if (open) {
      event.preventDefault();
      void showJobTab(open.dataset.appTabOpen ?? "");
      return;
    }
    if (target.closest("[data-app-tab-home]")) {
      event.preventDefault();
      void returnToHome();
    }
  });
  // A middle click closes a tab, as in every browser and in Survey; its press starts no auto-scroll.
  document.addEventListener("mousedown", (event) => {
    if (event.button === 1 && event.target instanceof Element && event.target.closest("[data-app-tab]")) event.preventDefault();
  });
  document.addEventListener("auxclick", (event) => {
    const tab = event.button === 1 && event.target instanceof Element ? event.target.closest<HTMLElement>("[data-app-tab]") : null;
    if (!tab) return;
    event.preventDefault();
    void closeJobTab(tab.dataset.appTab ?? "");
  });
  // Drag to reorder, the right-click menu, and the list of every open job (app-tab-strip.ts).
  bindTabStrip({
    repaint: render,
    show: (path) => void showJobTab(path),
    close: (path) => void closeJobTab(path),
    closeAll: () => void closeJobTabs("all", ""),
    menu: openTabMenu,
  });
}

/** A tab's right-click menu: Survey's rows, in its words and order. */
function openTabMenu(path: string, at: { x: number; y: number }, byPointer: boolean): void {
  // Home never binds the desk, so its own menu keys may not be on yet.
  bindCanvasMenu();
  const here = path === state.openPath;
  openMenuAt(at.x, at.y, [
    { kind: "item", id: "tab-close", label: "Close tab", run: () => void closeJobTab(path) },
    { kind: "item", id: "tab-close-others", label: "Close other tabs", off: openTabs().length < 2, run: () => void closeJobTabs("others", path) },
    { kind: "item", id: "tab-close-all", label: "Close all tabs", run: () => void closeJobTabs("all", path) },
    { kind: "rule" },
    { kind: "item", id: "tab-download", label: "Export PDF", run: () => void downloadJobTab(path) },
    { kind: "item", id: "tab-rename", label: "Rename document", off: here ? blocksEdits() : !state.plots.some((plot) => plot.path === path && !plot.damage), run: () => void renameJobTab(path) },
  ], byPointer);
}

/** Close other tabs, Close all tabs. The job on screen is saved first, as its own X does. */
async function closeJobTabs(action: "others" | "all", path: string): Promise<void> {
  if (state.busy) return;
  const paths = pathsToClose(openTabs(), action, path);
  const leaves = state.openPath !== null && paths.includes(state.openPath);
  if (leaves && !(await settledToLeave())) return;
  for (const each of paths) closeTab(each);
  if (!leaves) render();
  else await leaveClosedJob(action === "others" ? path : null);
}

/** Download: the drawing PDF, as Home's. The job on screen is saved first, so the PDF holds his last edit. */
async function downloadJobTab(path: string): Promise<void> {
  if (path === state.openPath && !(await settledToLeave())) return;
  await downloadHomeDocuments([path]);
}

async function renameJobTab(path: string): Promise<void> {
  if (path !== state.openPath || !state.document) {
    await renameHomeDocument(path);
    render();
    return;
  }
  const before = state.document.project.name;
  const name = await homePrompt({ title: "Rename document", label: "Name", value: before, confirm: "Save", maxLength: PLOT_NAME_MAX });
  if (name && name !== before && path === state.openPath) await renameAndSave(name);
}

/** The work on screen is written, or he is told why not: what Home and a tab switch both need first. */
async function settledToLeave(): Promise<boolean> {
  keepStandingRun();
  await flushPendingFieldSave();
  await persistChain;
  const saved = saveState.get();
  if (saved !== "saved" && saved !== "readonly") {
    setStatus("Resolve the save notice before leaving this job.", "error");
    render();
    return false;
  }
  return true;
}

/** A job's tab: that job comes on screen, after this one is saved. */
async function showJobTab(path: string): Promise<void> {
  if (!path || state.busy || path === state.openPath) return;
  if (state.document && !(await settledToLeave())) return;
  // openJob opens one job over another, as the Menu's Open does: it forgets this job's views and claims the new one.
  await openExisting(path);
  // A job that is gone from this browser (deleted elsewhere) leaves the strip instead of failing again.
  if (state.openPath !== path && state.plotsListed && !state.plots.some((plot) => plot.path === path)) {
    forgetTab(path);
    render();
  }
}

/** The job on screen whose tab was just closed: a paint while the next job opens must not put its tab back. */
let leavingTab: string | null = null;

/** Leave the job on screen, its tab gone already, for another job or for Home. */
async function leaveClosedJob(next: string | null): Promise<void> {
  leavingTab = state.openPath;
  try {
    if (next === null) await returnToHome();
    else await openExisting(next);
  } finally {
    const stayed = leavingTab !== null && state.openPath === leavingTab;
    leavingTab = null;
    // The other job would not open: he is still here, so the tab comes back.
    if (stayed) render();
  }
}

/** A tab's X: it leaves the strip; closing the job on screen shows the tab beside it, or Home. */
async function closeJobTab(path: string): Promise<void> {
  if (!path || state.busy) return;
  if (path !== state.openPath) {
    closeTab(path);
    render();
    return;
  }
  if (!(await settledToLeave())) return;
  await leaveClosedJob(closeTab(path)?.path ?? null);
}

/** A local project (a job folder, or Local drawings) with no Document left is gone, not shared: leave it (#818). */
function leaveEmptyLocalProject(): void {
  const id = landingView.projectId;
  if (state.document || !state.plotsListed || !id || !(id === LOCAL_DRAWINGS || localGroupFolder(id))) return;
  if (!landingScope().selectedProject) leaveGoneProject();
}

/**
 * Settings > Delete account (KAL-907, Survey's): Survey's delete-account
 * removes the Kal Voe account for all three apps; then Plot is signed out
 * here, forgets this device's copy of that account's labels and Last opened,
 * closes Settings and lands on the signed-out Home. A failure throws Survey's
 * words for Settings to show, and nothing here changes.
 */
async function deleteAccountAndLeave(): Promise<void> {
  const gone = await deleteSuiteAccount();
  disconnectMicrosoft();
  // The rails kept for the next start hold that account's picture and name.
  (window as { railPaint?: { forget(): void } }).railPaint?.forget();
  forgetAccountMarks(gone);
  labelCache = null;
  closeRailLayers();
  if (state.document) await returnToHome();
  if (landingView.projectId) leaveGoneProject();
  render();
}

async function returnToHome(): Promise<void> {
  // Already Home, on a project that says it can't be opened: Home leaves it for the Projects list (#818).
  if (!state.document && !state.busy && landingView.projectId && !landingScope().selectedProject) {
    leaveGoneProject();
    render();
    return;
  }
  if (!state.document || state.busy) return;
  keepStandingRun();
  state.busy = true;
  try {
    await flushPendingFieldSave();
    await persistChain;
    const saved = saveState.get();
    if (saved !== "saved" && saved !== "readonly") {
      setStatus("Resolve the save notice before going Home.", "error");
      return;
    }
    guardClosed();
    forgetJobViews();
    state.document = null;
    state.openPath = null;
    state.selectedSheetId = null;
    state.selectedDeviceId = null;
    state.fileDialog = null;
    if (!hostedPlot()) state.jobFolder = "";
    state.projectName = "";
    closeChromeMenus();
    closePhoneDrawer();
    writeSession();
    setStatus("");
    // The job is closed: its last save goes to the others now (KAL-996).
    sendLastEdits();
  } finally {
    state.busy = false;
    render();
  }
}

/**
 * A read-only or locked job turned an edit down since his last press or key. The command that sent
 * it goes on to say "Margins trimmed" or "Words brought to front", which is not so: setStatus drops
 * those words, and the notice, which flashes, says why.
 */
let editRefused = false;
for (const kind of ["pointerdown", "keydown"] as const) document.addEventListener(kind, () => { editRefused = false; }, true);
// Nor does it ask for a file it can't place.
document.addEventListener("click", (event) => {
  if (!state.document || !(event.target instanceof Element) || !event.target.closest("[data-underlay-proxy], input[data-underlay-file], [data-place-picture], [data-import-svg]") || !blocksEdits()) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);

/**
 * The one door every document write goes through. It applies the action and
 * records the checkpoint together, so no call site can write the document and
 * forget the undo step.
 *
 * `policy: "skip"` is for live drag frames — the document is written, no
 * checkpoint is pushed, and the pointerup commit is the single step. §8.
 */
function applyTracked(input: {
  document: PlotDocument;
  action: PlotAction;
  now?: Date;
  policy?: CheckpointPolicy;
  label?: string;
  fieldSession?: string;
}): PlotDocument {
  // A read-only tab (another tab edits this job) drops the edit; the banner says why.
  // A pick is no edit: a person who may only look can still pick a Device and read its card, or open a schedule.
  if (!PICKS.has(input.action.type) && blocksEdits()) {
    if (historyLabel(input.action) !== null) editRefused = true;
    return input.document;
  }
  if (fieldSession && input.fieldSession !== fieldSession.key) {
    closeFieldSession();
  }
  takeFrameHold();
  // A frame of a pointer drag leaves the schedule pages as they were; the write that ends the drag
  // lays them out once, first, so its one step holds them as they should be.
  const frame = input.policy === "skip" && gestureLive && input.document === state.document;
  const onPlan = (): boolean => !state.printPrompt && selectedSheet()?.kind === "plan";
  // A quick edit on the plan paints first; the save that follows lays the schedules out (settleLatePages).
  const quick = !frame && input.document === state.document && QUICK_EDITS.has(input.action.type) && onPlan();
  // A pick or a view change moves no row: it neither lays the pages out nor waits for them.
  const passive = !frame && !quick && historyLabel(input.action) === null;
  let from = input.document;
  if (!frame && !quick && !passive) {
    if ((pagesOwed || pagesLate) && input.document === state.document) from = settleDragPages(input.document, (pagesLate ? lateFrom : gestureStart) ?? undefined);
    if (input.document === state.document) {
      pagesLate = false;
      lateFrom = null;
    }
    pagesOwed = false;
  }
  if (frame) pagesOwed = true;
  if (quick && !pagesLate) lateFrom = from;
  if (quick) {
    // Frames of a drag this edit ends owe their pages too: the same late settle lays them out.
    pagesLate = true;
    pagesOwed = false;
  }
  // A pick made while pages are owed holds them too: the step it rides in would lay the Board
  // Schedule's ride out again from the moved Devices, 100 ms of a drag's release on a job of 143.
  // So does any pick: it changes no row, and worked in full it still read the ride (7 ms of a
  // plain click). Pages owed stay owed; a job with none owed has none to lay out.
  const pick = passive && PICKS.has(input.action.type);
  const held = frame || quick || pick || (passive && pagesLate && input.document === state.document);
  const applied = held ? applyActionHoldingPages({ document: from, action: input.action, now: input.now }) : applyAction({ document: from, action: input.action, now: input.now });
  const next = passive || pick ? applied : withMarkStamps(from, applied, input.action);
  if (quick || (passive && pagesLate)) lateDocs.set(next, lateFrom ?? from);
  if (takeFrameHold() + Number(takeDragHeld()) > 0) sayHeld();
  const plain = input.label ?? historyLabel(input.action);
  const label = plain === null || input.label ? plain : nameTheStep(plain, input.action, input.document, next);
  history.checkpoint({
    document: next,
    label: label ?? input.action.type,
    // An action with no label is not a step: selection, view state, or IO.
    policy: label === null ? "skip" : (input.policy ?? "normal"),
    pickBefore: input.document.selection,
  });
  return next;
}

/** A mark drawn or copied on this Page says who made it and when, as Survey's do. Field marks come with their own story. */
function withMarkStamps(before: PlotDocument, after: PlotDocument, action: PlotAction): PlotDocument {
  if (before === after || action.type === "addFieldMarks" || action.type === "restoreMarks") return after;
  const sheetId = "sheetId" in action && typeof action.sheetId === "string" ? action.sheetId : state.selectedSheetId;
  const was = allSheets(before).filter((sheet) => sheet.id === sheetId);
  const now = allSheets(after).filter((sheet) => sheet.id === sheetId);
  if (was.length === 0) return after;
  const shapes = stampNewMarks(was, now, { by: suiteState().name ?? null, at: Date.now() }).get(sheetId!);
  if (!shapes) return after;
  return { ...after, sections: after.sections.map((section) => (section.sheets.some((sheet) => sheet.id === sheetId) ? { ...section, sheets: section.sheets.map((sheet) => (sheet.id === sheetId ? { ...sheet, shapes } : sheet)) } : section)) };
}

/** Exposed so W1's toolbar can bind Undo and Redo without importing main.ts. */
export const documentHistory = history;
// A nudge burst or a field being typed in is a step already, though it is recorded when it
// pauses: Undo is lit and names it at once (it read "Nothing to undo" for 600 ms after an arrow key).
historyFacts.provide({
  ...documentHistory,
  canUndo: () => fieldSession !== null || documentHistory.canUndo() || widthSteps.canUndo(state.document?.scheduleView ?? null),
  undoLabel: () => (fieldSession ? (fieldSession.label ?? "Edit the title block") : documentHistory.undoLabel()),
});

function readSession(): { jobFolder?: string; openPath?: string; selectedSheetId?: string } {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    const session = raw ? (JSON.parse(raw) as { jobFolder?: string; openPath?: string; selectedSheetId?: string }) : {};
    // Only a real job file path reopens (bughunt 12: a cut-off save once left "undefined" here).
    return sessionPathOk(session.openPath) ? session : { ...session, openPath: undefined };
  } catch {
    return {};
  }
}

function writeSession(): void {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      jobFolder: state.jobFolder,
      openPath: state.openPath,
      selectedSheetId: state.selectedSheetId,
    }),
  );
  if (state.document && state.openPath && state.selectedSheetId) keepJobPage(state.openPath, state.selectedSheetId);
  if (state.document) keepLastJob(state.openPath);
  if (!isPhoneHome()) {
    browserBack ??= jobBack({
      openPath: () => (state.document ? state.openPath : null),
      goHome: returnToHome,
      open: openExisting,
      homeUrl: () => {
        const url = new URL(window.location.href);
        if (landingView.projectId) url.searchParams.set("project", landingView.projectId);
        else url.searchParams.delete("project");
        return url.href;
      },
      shutTop,
    });
    browserBack.sync(landingView.projectId ? state.openPath : undefined);
  } else if (landingView.projectId && window.history.state?.projectDocument !== state.openPath) {
    window.history.replaceState({ projectDocument: state.openPath }, "");
  }
}

/** The browser's Back from a job, on a computer. A phone's Back closes Home's sheets (home-phone.ts). */
let browserBack: ReturnType<typeof jobBack> | undefined;

async function api<T extends object>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  // A web page came back where Plot's own answer should be: the program that keeps the jobs isn't running.
  const body = (await response.json().catch(() => {
    throw Object.assign(new Error("Plot can't read your jobs right now. Reload the page to try again."), { status: response.status });
  })) as T | ErrorResponse;
  if (!response.ok) {
    const message = "error" in body ? body.error : `The Plot server answered ${response.status}`;
    throw Object.assign(new Error(message), { status: response.status, body });
  }
  return body as T;
}

function closeChromeMenus(): void {
  state.chrome = { ...CHROME_CLOSED, stencil: state.chrome.stencil };
}

function chromeMenuOpen(): boolean {
  const open = state.chrome;
  return open.file || open.sheets || open.layers || open.draw || open.notes || open.schedules || Boolean(open.more);
}

/**
 * The File menu shuts the way desktop menus and Radix's DropdownMenu (modal by
 * default) do. Picking an item shuts it: "Project settings…" and "Save now"
 * left it open behind the window. A press on the paper only shuts it: the
 * desk's own press handlers stop the event, so the menu stayed open over the
 * plan, and a press that picked a shape under the menu was a surprise.
 */
function bindMenuDismiss(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotMenuDismiss) return;
  marks.__plotMenuDismiss = true;
  window.addEventListener("click", (event) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>(".file-popover [role='menuitem']") : null;
    if (!item || !state.chrome.file) return;
    closeChromeMenus();
    // Shut now, in the DOM too, so the item's own handlers see it shut (About, Keyboard shortcuts).
    item.closest<HTMLElement>(".file-popover")?.setAttribute("hidden", "");
    document.querySelector("[data-rail-file]")?.setAttribute("aria-expanded", "false");
    // Then paint it shut, so the next paint knows it is shut.
    window.setTimeout(() => render(), 0);
  }, true);
  let swallowClick = false;
  window.addEventListener("pointerdown", (event) => {
    swallowClick = false;
    const target = event.target instanceof Element ? event.target : null;
    if (!target || !chromeMenuOpen() || event.button !== 0) return;
    if (!target.closest(".desk-stack") || target.closest(`.tool-menu, .popover, .file-popover, [data-toggle-chrome], .stencil, .stencil-backdrop, [data-empty-desk], .dialog-backdrop, ${CHROME_SURFACES}`)) return;
    event.preventDefault();
    event.stopPropagation();
    swallowClick = true;
    closeChromeMenus();
    render();
  }, true);
  window.addEventListener("click", (event) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}

function statusCopy(message: string, kind: "ok" | "error"): string {
  if (kind === "ok" && message === "Back to Pages") {
    return "";
  }
  if (kind === "error") {
    return plainLoadWords(message);
  }
  // A file path is noise in a toast, but 3/16" = 1'-0" and 09/28/26 are the message.
  const pathToken = /\s+(?:\S*\\\S*|\/\S*|\S*[A-Za-z]\/\S*)/g;
  if (kind === "ok" && pathToken.test(message)) {
    return message.replace(pathToken, "").replace(/\s+·\s*$/g, "").trim() || "Saved";
  }
  return message;
}

/** A toast's one button other than "Go to", and what it does. */
let toastAction: { label: string; run: () => void } | null = null;

/**
 * A move the frame held at its edge says so, quietly, with whatever the edit
 * itself says (frame-keep.ts): "Moved · held inside the Viewport".
 */
const HELD_WORDS = "Held inside the Viewport";
let heldNote = false;

function sayHeld(): void {
  heldNote = true;
  setStatus(HELD_WORDS);
  window.setTimeout(() => {
    heldNote = false;
  }, 0);
}

function showSnapping(on: boolean): void {
  setSnapping(on);
  if (statusFacts.get().snapOn !== on) statusFacts.set({ ...statusFacts.get(), snapOn: on });
}

function setStatus(
  message: string,
  kind: "ok" | "error" = "ok",
  goSheet: string | null = null,
  action: { label: string; run: () => void } | null = null,
  durationMs?: number,
): void {
  if (editRefused && kind === "ok" && message) {
    if (state.status) clearStatus();
    return;
  }
  if (heldNote && kind === "ok" && message && message !== HELD_WORDS && !/held inside/i.test(message)) {
    message = `${message} · held inside the Viewport`;
  }
  // Words that end in "…" say what Plot is doing: they stay until the next words come, never a set three seconds.
  if (kind === "ok" && message.endsWith("…")) durationMs ??= 120_000;
  state.status = statusCopy(message, kind);
  state.statusKind = kind;
  state.statusGoSheet = goSheet;
  toastAction = action;
  if (state.status && (toastAction !== null || toastWorthy(state.status, state.statusKind))) {
    markSlotDirty("toast");
    // Home has no slot for it: Survey's toast at the bottom, with its action (KAL-907 round 5, P14).
    // One key: a job's next words ("Making…", then "Exported") take the first ones' place.
    if (!state.document) showHomeToast({ text: state.status, kind, action, ms: durationMs }, "status");
  }
  if (statusClearTimer !== undefined) {
    window.clearTimeout(statusClearTimer);
    statusClearTimer = undefined;
  }
  if (message && kind === "ok") {
    const timeoutMs = durationMs ?? (goSheet || action ? 8000 : 3000);
    // A toast with a step to take (or an explanatory hint) stays long enough to read.
    statusClearTimer = window.setTimeout(clearStatus, timeoutMs);
  }
}

function clearStatus(): void {
  if (statusClearTimer !== undefined) window.clearTimeout(statusClearTimer);
  statusClearTimer = undefined;
  state.status = "";
  state.statusGoSheet = null;
  toastAction = null;
  removeToastNoteElement(document);
  // The same words later paint a fresh toast, not the gone one's unchanged slot.
  markSlotDirty("toast");
}

/**
 * Rayon toasts rarely, and so does Plot now. The command bar already says what
 * a tool wants, and the tabs say which Sheet is open, so those echoes stay
 * quiet. Results ("Saved", "Issued 3 Arch D Sheets") and every error show.
 */
function toastWorthy(message: string, kind: "ok" | "error"): boolean {
  if (kind === "error") {
    return true;
  }
  if (message === "Select" || message === "Page" || /^(?:Sheet|Page) \S+$/.test(message)) {
    return false;
  }
  // A tool's own prompt is on its command bar already: Pen's "Drag to draw" and
  // Join's "Press Enter to join" also popped up as toasts on every arm.
  if (/^(Set|Click|Pick|Type|Drag|Choose|Press) /.test(message)) {
    return false;
  }
  // Critique 4, item 18: undo and redo say their step in the Undo button, and
  // leaving a tool or zooming shows on the canvas.
  if (/^(Undo|Redo) |^(Stopped placing|Done placing markers|Zoomed to the selection)$|^Note \d+$/.test(message)) {
    return false;
  }
  // Routine edits show on the canvas, and the Saved dot says they were written.
  // Rayon shows no toast for them (feel audit 19).
  if (/^(Opening|Symbol|Stroke|Block|Floor|Device|Shape|Dimension|Wall|Walls|Text) (moved|changed|turned|resized|updated)$/.test(message)) {
    return false;
  }
  // A Legend row's move, name, eye and Color/Line pick show on the row and on the
  // Legend sheet at once; a toast on top popped in over them on every edit.
  // An abbreviation's meaning typed over shows in its row as typed, a move or a sort in the list and on the sheet.
  if (/^\S+ (means .+|uses the company's meaning|moved in Abbreviations)$|^Abbreviations listed (A to Z|Z to A)$/.test(message)) {
    return false;
  }
  if (/^(Row (moved|shows|hidden) on the Legend|Legend row renamed|Legend row uses Plot's words|That symbol prints (as a plain line symbol|in EDC's colors))$/.test(message)) {
    return false;
  }
  // A closet, backbone or Typical part row appears or goes in its pane, a
  // Typical's field redraws its detail Sheet, and a Device picked from a list
  // opens its Sheet with it picked: all show where he looks (full job walk, 2026-10-21).
  // The same for a field typed in the Closets pane: the field and the riser show it (riser walk, 2026-10-21).
  if (/^(Closet (added|deleted|changed|floor changed)|Main closet set|Backbone (added|deleted|changed|cables changed|length set)|Building set|Riser filter changed|Floor (sent to that closet|back to the nearest closet)|Typical saved|Part (added|deleted))$/.test(message) || /^[A-Z][A-Z0-9]*-[A-Z0-9-]+ on [A-Z]+\d+$/.test(message)) {
    return false;
  }
  // A new Layer opens its name for typing in the list, which says it (UI audit 35).
  if (message === "Added a Layer") {
    return false;
  }
  // The eye and the lock show their own state on the row, so hiding, showing, locking and
  // unlocking a Layer are all quiet, as in Rayon (UI audit 36).
  if (/^(Hid|Showed|Locked|Unlocked) .+ on \S+$/.test(message)) {
    return false;
  }
  // A floor word typed into a Floor field is kept under a short code: say so, or "Mezzanine"
  // silently turns into M1 in the box (#567, #688). It starts with "Saved", which is quiet below.
  if (/^Saved ".+" as floor code \S+$/.test(message)) {
    return true;
  }
  if (/^(Drew|Placed|Moved|Pasted|Updated|Saved|Erased|Carved|Trimmed|Resized|Rotated|Scaled|Mirrored|Picked|Nothing in that pick|Grouped|Ungrouped|Nudged|Duplicated|Dropped|Aligned|Deleted \d+ Shapes?|Deleted the (pick|Shape)|Changed|Edited)\b/.test(message)) {
    return false;
  }
  return !/^[A-Z][a-z]+( [a-z]+)? · /.test(message);
}

function selectedSheet() {
  return state.document && state.selectedSheetId ? findSheet(state.document, state.selectedSheetId) : undefined;
}

function openSheet(id: string): void {
  turnToSheet(id);
  render();
}

/** openSheet without its paint, for a caller that changes more before it paints once (showDevice). */
function turnToSheet(id: string): void {
  if (id !== state.selectedSheetId) {
    keepStandingRun();
    clearNoteOrMarkerSelection();
    state.pendingMarkerNoteId = null;
  }
  state.selectedSheetId = id;
  state.focus = "sheet";
  closeChromeMenus();
  // An open Schedule stays up while he moves between Sheets; only its X or
  // Esc closes it.
  writeSession();
  setStatus(`Page ${drawingNumber(id)}`);
}

/**
 * The last full paint: its skeleton, its slots, and the bind-time inputs it was
 * bound with. A paint whose skeleton and inputs match is a patch (finding 14).
 */
let lastPaint: { skeleton: string; slots: Map<string, string>; key: string; focus: DeskFocus; sheetId: string | null } | null = null;

/**
 * Everything `bind()` and `bindDesk` capture at bind time, other than the
 * document. Not `busy`: it only greys buttons out (`disabled`), which nothing
 * reads at bind time, and is written in place (catchUpPaint). In the key, every
 * Add Sheet, Duplicate and save rebuilt the app twice, on the way in and out.
 */
function bindKey(focus: DeskFocus = state.focus, sheetId: string | null = state.selectedSheetId): string {
  return JSON.stringify([
    sheetId, focus, state.tool, state.pendingBlockId, state.pendingMarkerNoteId,
    state.pendingMarkerPuff, state.liveViewId, state.circleConstruction, state.arcConstruction, state.stroke,
    state.document?.selection.kind === "note", state.chrome, state.document?.scheduleView ?? null,
  ]);
}

/**
 * bindKey's slots a desk swap can take: the Sheet, the tool, the Stencil tile
 * being placed, the Note whose Marker is being placed and its puff, the circle
 * and arc construction, the pen, and whether a Note is picked. The desk is bound
 * again on each. Add note and Place marker rebuilt the whole app (a 340 ms
 * stall, control check 2026-10-22).
 */
const DESK_KEY_SLOTS = new Set([0, 2, 3, 4, 5, 7, 8, 9, 10]);

function onlyDeskInputsDiffer(before: string, after: string): boolean {
  if (before === after) return false;
  const a = JSON.parse(before) as unknown[];
  const b = JSON.parse(after) as unknown[];
  return a.length === b.length && a.every((value, index) => DESK_KEY_SLOTS.has(index) || JSON.stringify(value) === JSON.stringify(b[index]));
}

/** bindKey's slot for the chrome's open menus and panels. */
const CHROME_KEY_SLOT = 11;

/** Two bind keys that differ only in whether the Menu is open. */
function onlyMenuDiffers(before: string, after: string): boolean {
  if (before === after) return false;
  const a = JSON.parse(before) as unknown[];
  const b = JSON.parse(after) as unknown[];
  if (a.length !== b.length || !a.every((value, index) => index === CHROME_KEY_SLOT || JSON.stringify(value) === JSON.stringify(b[index]))) return false;
  const was = a[CHROME_KEY_SLOT] as Record<string, unknown>;
  const now = b[CHROME_KEY_SLOT] as Record<string, unknown>;
  const names = new Set([...Object.keys(was), ...Object.keys(now)]);
  return [...names].every((name) => name === "file" || JSON.stringify(was[name]) === JSON.stringify(now[name]));
}

/** What a Menu open or close changes on the chrome: its popover's `hidden` and its button's `aria-expanded`. */
const MENU_ATTRS = new Set(["hidden", "aria-expanded"]);

/**
 * The Menu opened or closed: its popover is drawn either way, so only its
 * `hidden` and the button's `aria-expanded` change. They are written in place
 * and the slots patched; nothing bound reads them. A full paint rebuilt the
 * app here, 200 to 400 ms (flash hunt leftover, 2026-10-21). False, with
 * nothing written, sends the caller on.
 */
function menuPaint(app: HTMLElement, paint: SplitPaint, key: string): boolean {
  const before = lastPaint!;
  const was = splitDesk(before.skeleton);
  const now = splitDesk(paint.skeleton);
  if (!was || !now || was.desk !== now.desk || before.focus !== state.focus || before.sheetId !== state.selectedSheetId) return false;
  const edits = chromeEdits(was.chrome, now.chrome);
  // With a left panel open the last skeleton is behind the screen: the rail opened the panel in
  // place. Those edits are on screen already (`caughtUp`), so the Menu still opens in place. It
  // rebuilt the app with any panel open, and the desk blinked (flash hunt, 2026-11-09).
  if (!edits || !(onlyAttrs(was.chrome, edits, MENU_ATTRS) || caughtUp(app, was.chrome, edits, MENU_ATTRS))) return false;
  if (!applyChromeEdits(app, was.chrome, edits)) return false;
  lastPaint = { ...before, skeleton: paint.skeleton, key };
  if (!patchPaint(app, paint)) {
    lastPaint = null;
    return false;
  }
  lastPaint = { ...paint, key, focus: state.focus, sheetId: state.selectedSheetId };
  applyChromeState();
  placeFlyouts();
  return true;
}

/** What a catch-up paint may write besides what the screen shows already: words, and Plot's busy greying. */
const CATCH_UP_ATTRS = new Set([...WORD_ATTRS, "disabled", "aria-disabled", "aria-busy"]);

/**
 * The chrome's skeleton changed only where the screen already shows the change
 * (the rail opened a panel in place; sheet-paint.ts `caughtUp`), plus words:
 * write it and patch the slots. False, with nothing written, sends the caller on.
 */
function catchUpPaint(app: HTMLElement, paint: SplitPaint, key: string): boolean {
  const before = lastPaint!;
  if (before.focus !== state.focus || before.sheetId !== state.selectedSheetId) return false;
  const was = splitDesk(before.skeleton);
  const now = splitDesk(paint.skeleton);
  if (!was || !now || was.desk !== now.desk) return false;
  const edits = chromeEdits(was.chrome, now.chrome);
  if (!edits || !caughtUp(app, was.chrome, edits, CATCH_UP_ATTRS)) return false;
  if (!applyChromeEdits(app, was.chrome, edits)) return false;
  lastPaint = { ...before, skeleton: paint.skeleton, key };
  if (!patchPaint(app, paint)) {
    lastPaint = null;
    modePaintMiss = "sheet switch: catch-up patch failed";
    return false;
  }
  lastPaint = { ...paint, key, focus: state.focus, sheetId: state.selectedSheetId };
  return true;
}

/** bindKey's slot for the open Schedule. */
const SCHEDULE_KEY_SLOT = 12;

function onlyScheduleDiffers(before: string, after: string): boolean {
  if (before === after) return false;
  const a = JSON.parse(before) as unknown[];
  const b = JSON.parse(after) as unknown[];
  return a.length === b.length && a.every((value, index) => index === SCHEDULE_KEY_SLOT || JSON.stringify(value) === JSON.stringify(b[index]));
}

const DOCK_OPEN = '<aside class="schedule-dock">';

/** A paint's markup with the Schedule dock and the app's `has-schedule` cut out, and the dock. Null on markup it does not follow. */
function cutScheduleDock(html: string): { rest: string; dock: string } | null {
  const at = html.indexOf(DOCK_OPEN);
  let rest = html;
  let dock = "";
  if (at >= 0) {
    const end = html.indexOf("</aside>", at);
    if (end < 0 || html.indexOf("<aside", at + 1) < end && html.indexOf("<aside", at + 1) >= 0) return null;
    dock = html.slice(at, end + "</aside>".length);
    rest = html.slice(0, at) + html.slice(end + "</aside>".length);
  }
  const app = rest.indexOf('<div class="app is-desk ');
  const close = rest.indexOf(">", app);
  if (app < 0 || close < 0) return null;
  return { rest: rest.slice(0, app) + rest.slice(app, close).replace(" has-schedule", " ") + rest.slice(close), dock };
}

/**
 * A Schedule opened, closed or switched for another: only the dock under the
 * canvas and the app's `has-schedule` change, with the slots (the Schedules
 * list's pressed card). The dock alone is built and bound again; the grid moves
 * across as a full paint would carry it. A full paint rebuilt the app here:
 * 280 to 490 ms each way (2026-10-21). False, before anything is written when
 * it can tell, sends the caller on.
 */
function schedulePaint(app: HTMLElement, paint: SplitPaint, key: string): boolean {
  const before = lastPaint!;
  if (before.focus !== state.focus || before.sheetId !== state.selectedSheetId || !bindScheduleDockNow) return false;
  const was = cutScheduleDock(before.skeleton);
  const now = cutScheduleDock(paint.skeleton);
  if (!was || !now) return false;
  // The rest may differ only where the screen shows it already (a panel the rail opened).
  const wasSplit = splitDesk(was.rest);
  const nowSplit = splitDesk(now.rest);
  if (!wasSplit || !nowSplit || wasSplit.desk !== nowSplit.desk) return false;
  const edits = was.rest === now.rest ? [] : chromeEdits(wasSplit.chrome, nowSplit.chrome);
  if (!edits) return false;
  const root = app.querySelector<HTMLElement>(":scope > .app");
  const frame = root?.querySelector<HTMLElement>(":scope > [data-app-frame]");
  const old = root?.querySelector<HTMLElement>(":scope > .schedule-dock") ?? null;
  if (!root || !frame || Boolean(old) !== Boolean(was.dock)) return false;
  const filled = now.dock ? cutScheduleDock(fillSlots(paint))?.dock ?? null : "";
  if (filled === null) return false;
  const inDock = new Set(splitSlots(filled).slots.keys());
  const names = changedSlots(before.slots, paint.slots).filter((name) => !inDock.has(name));
  lastPaint = null;
  stashScheduleGrid();
  old?.remove();
  root.classList.toggle("has-schedule", Boolean(now.dock));
  // With the old dock out, the chrome on screen is the cut skeleton's (a full paint follows a miss).
  if (edits.length > 0 && (!caughtUp(app, wasSplit.chrome, edits, CATCH_UP_ATTRS) || !applyChromeEdits(app, wasSplit.chrome, edits))) return false;
  if (filled) frame.insertAdjacentHTML("afterend", filled);
  if (!patchSlots(app, paint.slots, names)) return false;
  lastPaint = { ...paint, key, focus: state.focus, sheetId: state.selectedSheetId };
  const dock = root.querySelector<HTMLElement>(":scope > .schedule-dock");
  if (dock) bindScheduleDockNow(dock);
  mountScheduleGrid({
    slot: dock?.querySelector<HTMLElement>("[data-schedule-grid-slot]") ?? null,
    document: state.document,
    kind: state.document?.scheduleView ?? null,
    handlers: scheduleGridHandlers,
  });
  placeFlyouts();
  return true;
}

/** The Schedule dock's half of `bind()`, kept so opening a Schedule can bind the dock alone. */
let bindScheduleDockNow: ((dock: HTMLElement) => void) | null = null;

let paintSerial = 0;
/** Why the last mode flip could not patch, for `__plotPaintWhy`. */
let modePaintMiss = "";

/** Full paints and patches since load; the scale walk reads them (scripts/perf). */
const paintCounts = { full: 0, patch: 0 };
(globalThis as { __plotPaints?: typeof paintCounts }).__plotPaints = paintCounts;
const paintWhy: string[] = [];
(globalThis as { __plotPaintWhy?: string[] }).__plotPaintWhy = paintWhy;

/** One line on why a paint could not patch: the first place the skeleton changed, or what else stopped it. */
function fullPaintReason(last: { key: string; skeleton: string } | null, next: { skeleton: string }, key: string): string {
  if (!last) return "first paint";
  if (last.key !== key) return `mode ${last.key} -> ${key}`;
  if (last.skeleton === next.skeleton) return "a slot was missing";
  let at = 0;
  while (at < last.skeleton.length && last.skeleton[at] === next.skeleton[at]) at += 1;
  return `skeleton at ${at}: ${JSON.stringify(last.skeleton.slice(Math.max(0, at - 60), at + 60))} -> ${JSON.stringify(next.skeleton.slice(Math.max(0, at - 60), at + 60))}`;
}

/**
 * Paint once this task is done, unless something paints first. A release both
 * ends the gesture and commits it; the two used to paint twice.
 */
function renderSoon(): void {
  const at = paintSerial;
  queueMicrotask(() => {
    if (paintSerial === at) {
      render();
    }
  });
}

/**
 * Notes he has not moved go to the corner with the most blank paper once the
 * desk has drawn the Sheet (sheet/notes-settle.ts). The move rides on the
 * step that changed the paper, so it makes no undo step of its own.
 */
let notesSettleTimer = 0;
let notesSettleTries = 0;
function scheduleNotesSettle(retry = false): void {
  window.clearTimeout(notesSettleTimer);
  notesSettleTries = retry ? notesSettleTries + 1 : 0;
  if (notesSettleTries > 20) {
    if (state.selectedSheetId) giveUpNotesSettle(state.selectedSheetId);
    markNotesSettling();
    return;
  }
  // Notes kept out of sight for their first look are wanted soon; a later re-measure can wait.
  const sheetNow = selectedSheet();
  const soon = sheetNow && notesAwaitSettle(sheetNow);
  notesSettleTimer = window.setTimeout(() => {
    const doc = state.document;
    const sheetId = state.selectedSheetId;
    if (!doc || !sheetId || gestureLive || fieldSession || !notesSettleFocus()) return;
    const sheet = findSheet(doc, sheetId);
    if (!sheet) return;
    const spot = settleNotesSpot(doc, sheet);
    if (spot === "wait") {
      scheduleNotesSettle(true);
      return;
    }
    if (!spot) {
      markNotesSettling();
      return;
    }
    const next = settleNotesTo(doc, sheetId, spot);
    if (next === doc) return;
    state.document = next;
    render();
    void persistOpen("Saved");
  }, soon ? 60 : 500);
}

/** The step that puts an untouched list in the corner Plot picked. */
function notesMove(sheetId: string, spot: { xIn: number; yIn: number; widthIn?: number; heightIn?: number }): PlotAction {
  return spot.widthIn !== undefined && spot.heightIn !== undefined
    ? { type: "resizeNotes", sheetId, xIn: spot.xIn, yIn: spot.yIn, widthIn: spot.widthIn, heightIn: spot.heightIn, auto: true }
    : { type: "moveNotes", sheetId, xIn: spot.xIn, yIn: spot.yIn, auto: true };
}

/**
 * The notes' move to their corner, with no undo step. The step he undoes to
 * keeps them there too: an Undo right after opening a job put them back in the
 * default corner, and the bubbles round it hopped to dodge them.
 */
function settleNotesTo(
  doc: PlotDocument,
  sheetId: string,
  spot: { xIn: number; yIn: number; widthIn?: number; heightIn?: number },
): PlotDocument {
  const move = notesMove(sheetId, spot);
  const next = applyTracked({ document: doc, action: move, policy: "skip" });
  const current = history.current();
  if (next !== doc && current && findSheet(current, sheetId)) {
    try {
      amendKeepingLate(history, lateDocs, applyAction({ document: current, action: move }));
    } catch {
      // A step without this Sheet's notes keeps what it had.
    }
  }
  return next;
}

/**
 * The job with the notes of every Page nobody opened moved to their blank corner, as the desk moves them on the Page it
 * shows (notes-settle-set.ts). A set printed or exported before every Page was looked at had them over the Blocks
 * (KAL-1016). The open job keeps the new spots too, so the Page he opens later is the one that went out.
 */
async function withNotesSettled(doc: PlotDocument): Promise<PlotDocument> {
  try {
    const { notesSpotsForSet, rememberNotesSettled } = await import("./sheet/notes-settle-set.ts");
    const path = state.openPath;
    const spots = await notesSpotsForSet(doc);
    const move = (job: PlotDocument, apply: typeof settleNotesTo): PlotDocument => {
      let next = job;
      for (const { sheetId, spot } of spots) {
        const was = findSheet(doc, sheetId)?.notes;
        const now = findSheet(next, sheetId)?.notes;
        // He may have moved or removed a list while the plans were read.
        if (was && now && now.placed === false && now.xIn === was.xIn && now.yIn === was.yIn) next = apply(next, sheetId, spot);
      }
      return next;
    };
    const live = state.openPath === path && state.document?.project.id === doc.project.id ? state.document : null;
    if (!live) return spots.length === 0 ? doc : move(doc, (job, sheetId, spot) => applyAction({ document: job, action: notesMove(sheetId, spot) }));
    if (spots.length === 0) {
      rememberNotesSettled(doc);
      return doc;
    }
    const settled = move(live, settleNotesTo);
    rememberNotesSettled(settled);
    if (settled !== live) {
      state.document = settled;
      void persistOpen("Saved");
    }
    return live === doc ? settled : move(doc, (job, sheetId, spot) => applyAction({ document: job, action: notesMove(sheetId, spot) }));
  } catch (error) {
    // The set still goes out, with those notes where they stand. Not when the part that moves them didn't load.
    stopIfUnloaded(error);
    return doc;
  }
}

/** Whole set and a split show Pages he hasn't opened: their notes settle once per job, as the view comes up. */
let setNotesFor: string | null = null;
function settleShownSetNotes(): void {
  const path = state.openPath;
  if (!state.document || !path || setNotesFor === path || state.busy || gestureLive || fieldSession) return;
  setNotesFor = path;
  const before = state.document;
  void withNotesSettled(before).then(() => {
    if (state.document !== before && state.openPath === path) render();
  }, () => {
    // The part didn't load: the next look at the set tries again.
    if (setNotesFor === path) setNotesFor = null;
  });
}

/**
 * Notes find their corner in Sheet mode and in the Viewport too: placing a
 * floor plan opens the Viewport, and the notes waited there in the old corner
 * until he left (full job walk, 2026-10-21).
 */
function notesSettleFocus(): boolean {
  return state.focus === "sheet" || state.focus === "viewport";
}

/** Notes waiting for their first spot stay out of sight; once it is known they show, in place (notes-settle.ts). */
function markNotesSettling(): void {
  const frame = document.querySelector<HTMLElement>("[data-notes-frame]");
  const sheet = selectedSheet();
  if (!frame || !sheet) return;
  const wait = notesAwaitSettle(sheet) && notesSettleFocus() && !gestureLive && !fieldSession;
  frame.classList.toggle("is-settling", wait);
}

let quickInsertTypical: { blockId: string; typicalId: string } | null = null;

/**
 * A paint that takes away the field he is typing in makes the browser close that field in the middle of the paint:
 * its words are saved, and the save asks for a paint of its own. Run there, that second paint pulled the panel out from
 * under the first, which then stopped on an error or put the older words back (KAL-1016). It waits for the first to end.
 */
let painting = false;
let paintOwed = false;

function render(): void {
  if (painting) {
    paintOwed = true;
    return;
  }
  if (heldForPan(render)) return;
  if (quickInsertTypical?.blockId !== state.pendingBlockId) quickInsertTypical = null;
  paintSerial += 1;
  setRealSize(state.document?.printPaper);
  // Print this draft greys out while Plot is busy, as Issue does (UI audit 40).
  plotBusy.set(state.busy);
  // The split view's other panes follow this paint on the next frame (split-view.ts).
  syncSplitView();
  // So does the whole set view's board (whole-set.ts).
  syncWholeSet();
  nudgePaintOwed = false;
  nudgeRun = null;
  // Off the plan, or with the Issue box up, the pages a quick edit owes are read: lay them out first.
  if (pagesLate && (state.printPrompt || selectedSheet()?.kind !== "plan")) settleLatePages();
  // A dropped riser closet's move is written before anything paints the job without it.
  flushClosetMove();
  leaveEmptyLocalProject();
  const app = document.querySelector("#app");
  if (!(app instanceof HTMLElement)) {
    return;
  }
  if (!state.document) keepLastPage(landingView.destination);
  // A panel scrolled down stays where he left it, whatever kind of paint follows (keep-scroll.ts).
  // What was open stays open without its pop-in playing again (hold-still.ts).
  const restoreScroll = keepScroll(app);
  const restoreStill = holdStill(app);
  // Home's rows fade between picked and not, as Survey's, though each paint makes them new (home-fade.ts).
  const fills = state.document ? null : homeFills();
  const focused = state.document ? null : focusKeyOf(document.activeElement);
  const restoreTyping = typingSpot();
  measureSettleAhead(app);
  const settleTabs = aroundTabPaint();
  painting = true;
  try {
    paintInto(app);
  } finally {
    painting = false;
    settleTabs();
    dropSettleAhead();
    restoreStill();
    restoreScroll();
    restoreTyping();
  }
  if (paintOwed) {
    paintOwed = false;
    render();
    return;
  }
  // A paint that kept the desk bound nothing again: the bar shows the pick's new color, line or fill here.
  if (document.querySelector("[data-selection-bar]")) paintSelectionBarSoon();
  if (wordsPicked().length > 0) paintWordPick();
  if (!state.document) {
    fadeHomeFills(fills);
    focusByKey(focused);
  }
  markNotesSettling();
  settleNotesNow();
  warmWhenIdle();
  queueKeepTagSpots();
}

/**
 * Each bubble on the open Sheet remembers where it is laid now, so the next
 * edit moves only the bubbles that have to move (Isaiah, 2026-11-03: nothing
 * moves that he didn't touch). The spots are a fact of what is already on
 * screen, not an edit: no undo step, and the current step is amended so an
 * undo comes back to this same layout. Only a state with its own step is
 * kept: mid drag the bubbles dodge a symbol that is still moving. The spots
 * go to disk with his next edit; the layout from the saved job is the one
 * on screen either way, so the issued PDF matches.
 */
let keepTagSpotsQueued = false;
function queueKeepTagSpots(): void {
  if (keepTagSpotsQueued) return;
  keepTagSpotsQueued = true;
  window.setTimeout(() => {
    keepTagSpotsQueued = false;
    keepTagSpotsNow();
  }, 0);
}

function keepTagSpotsNow(): void {
  const doc = state.document;
  const sheet = selectedSheet();
  // Not before the plan's words land or the notes find their corner: a bubble dodging notes
  // about to move would be kept far from its Device (Davion B01's BE-1-03, an inch out).
  if (!doc || !sheet || state.busy || planTextPending(sheet) || notesAwaitSettle(sheet)) return;
  const current = history.current();
  if (!current || current.devices !== doc.devices) return;
  const spots = tagSpotsToKeep(doc, sheet, planTextNow(sheet));
  if (spots.size === 0) return;
  const devices = doc.devices.map((device) => {
    const kept = spots.get(device.id);
    return kept ? { ...device, tagKept: kept } : device;
  });
  state.document = { ...doc, devices };
  // The step keeps its owed Pages owed, or the save lays them out on screen only (KAL-956).
  amendKeepingLate(history, lateDocs, { ...current, devices });
}

/**
 * Notes waiting for their first look on a Sheet with nothing left to draw (a
 * new blank Sheet, a schedule page) take their corner in this same frame:
 * through the timer they showed four or five frames after the Sheet did.
 */
let settlingNow = false;
function settleNotesNow(): void {
  const doc = state.document;
  const sheet = selectedSheet();
  if (settlingNow || !doc || !sheet || !notesAwaitSettle(sheet) || !notesSettleFocus() || gestureLive || fieldSession) return;
  const spot = settleNotesSpot(doc, sheet);
  if (spot === "wait") return;
  window.clearTimeout(notesSettleTimer);
  if (!spot) {
    markNotesSettling();
    return;
  }
  const next = settleNotesTo(doc, sheet.id, spot);
  if (next === doc) {
    markNotesSettling();
    return;
  }
  state.document = next;
  settlingNow = true;
  try {
    render();
  } finally {
    settlingNow = false;
  }
  void persistOpen("Saved");
}

// The plan just drew: notes waiting on it show with it, not a few frames later.
window.addEventListener("plot:underlay-painted", () => settleNotesNow());

/**
 * While he is not doing anything, draw the set's pages ahead, a few at a time,
 * for the words the Legend and the Abbreviations read (set-printed-words.ts).
 * The first visit to A02 drew them all in one go: half a second (2026-10-21).
 */
let idleWarm = 0;
let idleWarmWait = 0;
function warmWhenIdle(): void {
  // Safari has no requestIdleCallback: there only the spreadsheet engine comes ahead.
  const idle = (globalThis as { requestIdleCallback?: (run: (deadline: { timeRemaining(): number }) => void) => number }).requestIdleCallback;
  // Only after a pause: while he is working, each edit would draw them all again.
  window.clearTimeout(idleWarmWait);
  idleWarmWait = window.setTimeout(() => {
    // Here before he opens a schedule, and for a job he opens a schedule in with no connection.
    if (state.document) void loadGridEngine();
    if (idle) warmSoon(idle);
  }, 1200);
}
/**
 * A page can't be cut in two (20 to 200 ms), so one starts only once the pointer and keys
 * have been still a while: a click comes after the pointer moves, and the page in flight
 * ends before it lands. A page drawn under a hand at work held its click up to 270 ms.
 */
const WARM_STILL_MS = 800;
let lastInputAt = 0;
for (const type of ["pointermove", "pointerdown", "keydown", "wheel"] as const) {
  window.addEventListener(type, () => { lastInputAt = performance.now(); }, { capture: true, passive: true });
}
function warmSoon(idle: (run: (deadline: { timeRemaining(): number }) => void) => number): void {
  if (idleWarm) return;
  idleWarm = idle((deadline) => {
    idleWarm = 0;
    const doc = state.document;
    if (!doc || gestureLive) return;
    const still = performance.now() - lastInputAt;
    if (still < WARM_STILL_MS) {
      idleWarm = window.setTimeout(() => {
        idleWarm = 0;
        warmSoon(idle);
      }, WARM_STILL_MS - still);
      return;
    }
    // Then the schedules, one a turn: the first pick's card asks where its Devices show, which reads them all.
    if (warmNextSetSchedule(doc)) {
      warmSoon(idle);
      return;
    }
    // One page a turn, and only in a long idle spell: a page takes 20 to 60 ms
    // to draw, so starting one with 5 ms left held up the next click by that
    // much. Three pages in one turn held the first Sheet switch for 90 ms.
    let pages = 0;
    const more = (): boolean => pages++ === 0 && deadline.timeRemaining() >= 40;
    if (!warmSetPrintedWords(doc, more) || !warmMadeSheets(doc, more)) warmSoon(idle);
  });
}

/** One paint of `#app`: a patch when it can, else a full paint. */
function paintInto(app: HTMLElement): void {
  if (fieldSession && !closesOnPause(fieldSession.key) && state.focus !== "titleBlock") {
    // Leaving Title block mode ends the field's one undo step.
    closeFieldSession();
  }
  // The shared contracts, published once per paint. Nothing subscribes yet;
  // W1's tool bar, status strip and right rail will.
  activeTool.set(state.tool);
  deskFocus.set(state.focus);
  // A patch paint skips bindDesk, so a step that changes the scale without a new desk (the set's paper) names it here.
  const scaleSheet = selectedSheet();
  // In a floor plan's Viewport the scale reads the zoom he is at: that is the scale it will print at.
  const workingZoom = scaleSheet && state.focus === "viewport" && viewCommits(scaleSheet) && liveCamFor() === null ? viewportCamFor(scaleSheet.id).zoom : 1;
  if (scaleSheet) statusFacts.set({ ...statusFacts.get(), scaleLabel: workingZoom !== 1 ? liveViewScaleLabel(scaleSheet, state.document?.printPaper, workingZoom) : deskScaleLabel(scaleSheet, state.document?.printPaper, state.focus === "viewport") });
  selection.set(state.document?.selection ?? null);
  scheduleNotesSettle();

  // A Legend row moved on the Legend sheet slides there after the paint (paint-slots.ts).
  const slide = captureRowMoves(app.querySelector("[data-desk]"), () => app.querySelector("[data-desk]"));
  if (slide) queueMicrotask(slide);
  const paint = splitSlots(appHtml());
  const key = bindKey();
  // A row added to a list on Home or in a panel, or taken out: the rows under it glide (list-glide.ts).
  const glideRows = lastPaint ? captureListRows(app, listsThatGrew(new Map([...lastPaint.slots, ["", lastPaint.skeleton]]), new Map([...paint.slots, ["", paint.skeleton]]))) : null;
  if (glideRows) queueMicrotask(glideRows);
  // Any tool, not just Select: the desk's gestures read the Sheet live, so a
  // shape drawn with a tool armed swaps its slot instead of rebuilding the app
  // (a 230 to 330 ms stall after each rectangle, flash hunt 2026-10-21).
  if (lastPaint && lastPaint.key === key && lastPaint.skeleton === paint.skeleton && patchPaint(app, paint)) {
    lastPaint = { ...paint, key, focus: state.focus, sheetId: state.selectedSheetId };
    paintCounts.patch += 1;
    return;
  }
  modePaintMiss = "";
  if (lastPaint && lastPaint.key === key && lastPaint.skeleton !== paint.skeleton && catchUpPaint(app, paint, key)) {
    paintCounts.patch += 1;
    return;
  }
  if (lastPaint && (lastPaint.key !== key || lastPaint.skeleton !== paint.skeleton) && state.tool === "select" && modePaint(app, paint, key)) {
    paintCounts.patch += 1;
    return;
  }
  // Another Sheet, another tool or another pen: the chrome keeps its nodes and
  // only the desk is built and bound again. Arming a tool used to rebuild the
  // whole app, a 250 to 360 ms stall after each tool button.
  if (lastPaint && lastPaint.focus !== state.focus && modeDeskPaint(app, paint, key)) {
    paintCounts.patch += 1;
    return;
  }
  if (lastPaint && onlyScheduleDiffers(lastPaint.key, key) && schedulePaint(app, paint, key)) {
    paintCounts.patch += 1;
    return;
  }
  if (lastPaint && onlyMenuDiffers(lastPaint.key, key) && menuPaint(app, paint, key)) {
    paintCounts.patch += 1;
    return;
  }
  if (lastPaint && lastPaint.focus === state.focus && lastPaint.sheetId === state.selectedSheetId && onlyDeskInputsDiffer(lastPaint.key, key) && toolPaint(app, paint, key)) {
    paintCounts.patch += 1;
    return;
  }
  if (lastPaint && lastPaint.focus === state.focus && onlyDeskInputsDiffer(lastPaint.key, key) && sheetPaint(app, paint, key)) {
    paintCounts.patch += 1;
    return;
  }
  // The same Sheet drawn anew (Detach turned a generated page into Shapes): a
  // desk swap too. It rebuilt the whole app: a long Cable Schedule's Detach
  // froze 1.7 s (2026-10-21).
  if (lastPaint && lastPaint.focus === state.focus && lastPaint.key === key && lastPaint.sheetId === state.selectedSheetId && sheetPaint(app, paint, key)) {
    paintCounts.patch += 1;
    return;
  }
  paintCounts.full += 1;
  // Why this paint was full, for the flash hunts: read `__plotPaintWhy` in a browser walk.
  paintWhy.push(modePaintMiss ? (modePaintMiss.startsWith("sheet switch") ? modePaintMiss : `mode flip: ${modePaintMiss}`) : fullPaintReason(lastPaint, paint, key));
  if (paintWhy.length > 40) paintWhy.shift();
  const restorePanelFocus = keepPanelFocus();
  const restoreNoteFocus = keepNoteFocus();
  const restoreListFocus = keepListFocus();
  const restoreDeviceFocus = keepDeviceFocus();
  clearPortaledPopovers();
  stashUnderlayGraphic(app);
  stashScheduleGrid();
  const keepMenusStill = holdOpenMenus(app);
  // Done's way back to Select lands here: the dock and the panel's foot glide, as on the way in (dock-swap.ts).
  const swapGlide = aroundWholePaint(app);
  app.innerHTML = fillSlots(paint);
  keepMenusStill();
  adoptDeviceLayer(app);
  clearDirtySlots();
  lastPaint = { ...paint, key, focus: state.focus, sheetId: state.selectedSheetId };

  bind();
  bindAppFrame();
  placeFlyouts();
  reattachTextEditor();
  restorePanelFocus();
  restoreNoteFocus();
  restoreListFocus();
  restoreDeviceFocus();
  followDerivedRooms();
  syncSheetStrip();
  syncDeviceTabStop(app);
  syncKeyPlace();
  syncFramePick();
  swapGlide();
}

/**
 * Sheet, Viewport and Title block mode to one another, and words changed in
 * place (a Sheet's title typed in its strip, or undone): flip the mode on the
 * desk and the dock, write the changed words and attributes onto the chrome and
 * the title strip already on screen, then patch the slots as any small edit
 * does (src/shell/mode-paint.ts, src/shell/sheet-paint.ts). Isaiah, 2026-10-21:
 * a full paint plays the panels' fade-ins again and reads as a flash. False
 * sends the caller to a full paint.
 */
function modePaint(app: HTMLElement, paint: SplitPaint, key: string): boolean {
  const before = lastPaint!;
  const from = before.focus;
  const to = state.focus;
  // Only a mode flip that falls through says why: a words-only miss is an ordinary full paint.
  const miss = (why: string): false => {
    if (from !== to) modePaintMiss = why;
    return false;
  };
  if (before.sheetId !== state.selectedSheetId || !isPlainMode(from) || !isPlainMode(to) || bindKey(from) !== before.key) return miss("not a plain mode flip");
  const was = skeletonInMode(before.skeleton, from, to, { from: editBarHtml(from), to: editBarHtml(to) });
  const now = withoutTitleEdit(paint.skeleton);
  if (!was) return miss("a mode mark is missing");
  const words = was === now ? null : wordEdits(was, now);
  if (was !== now && !words) return miss(fullPaintReason({ key, skeleton: was }, { ...paint, skeleton: now }, key));
  if (from !== to) {
    if (!switchDeskMode(to)) return miss("the desk would not switch");
    if (!setDockMode(app, to, editBarHtml(to))) {
      lastPaint = null;
      return miss("the dock would not switch");
    }
  }
  lastPaint = { ...before, skeleton: paint.skeleton, key, focus: to };
  if ((words && !words(app)) || !patchPaint(app, paint)) {
    // Half switched: the full paint that follows rebuilds it all.
    lastPaint = null;
    if (from === to) modePaintMiss = "sheet switch: a words paint did not line up with the screen";
    return miss("the patch failed");
  }
  lastPaint = { ...paint, key, focus: to, sheetId: before.sheetId };
  return true;
}

/**
 * A mode flip whose desk changes more than its mode marks: an added view going
 * live (the plan moves onto the view's frame), Calibrate (its card and scale
 * line). The chrome switches in place as in `modePaint`, and only the desk is
 * built and bound again, as a Sheet switch does. A full paint here replayed the
 * panels and shifted the frame for a frame (Isaiah: no flash or jump, ever).
 */
function modeDeskPaint(app: HTMLElement, paint: SplitPaint, key: string): boolean {
  const before = lastPaint!;
  const from = before.focus;
  const to = state.focus;
  // A tool armed from the Sheet enters the Viewport in the same step (takeDeskTool), so the tool
  // may differ too: the desk is built again here anyway. That pair rebuilt the whole app (Nov 14).
  const fromKey = bindKey(from);
  if (before.sheetId !== state.selectedSheetId || !isPlainMode(from) || !isPlainMode(to) || (fromKey !== before.key && !onlyDeskInputsDiffer(before.key, fromKey))) return false;
  const bars = { from: stripSlot(editBarHtml(from)), to: stripSlot(editBarHtml(to)) };
  const dock = before.skeleton.match(/<div class="dock-slot" data-dock-slot [^>]*>/g);
  if (dock?.length !== 1 || before.skeleton.split(bars.from).length !== 2) return false;
  // The last skeleton as the screen shows it once the dock and strip are switched.
  const shown = before.skeleton
    .replace(bars.from, () => bars.to)
    .replace(dock[0]!, () => dock[0]!.replace(` data-edit-mode="${from}"`, ` data-edit-mode="${to}"`));
  if (!setDockMode(app, to, editBarHtml(to))) return false;
  if (sheetPaint(app, paint, key, shown)) return true;
  // Half switched: the full paint that follows rebuilds it all.
  lastPaint = null;
  return false;
}

/**
 * Two skeletons that differ only in the chrome's words and attributes and in the
 * title strip's: the writer that puts them on screen, or null. The chrome may
 * also differ where the screen shows it already: a pane the rail opened in
 * place left the last paint's skeleton behind, and the double-click into the
 * title block after it rebuilt the whole app (2026-10-21).
 */
function wordEdits(was: string, now: string): ((app: HTMLElement) => boolean) | null {
  const a = splitDesk(was);
  const b = splitDesk(now);
  const sa = a && splitStrip(a.desk);
  const sb = b && splitStrip(b.desk);
  if (!a || !b || !sa || !sb || sa.rest !== sb.rest) return null;
  const chrome = chromeEdits(a.chrome, b.chrome);
  const strip = chromeEdits(sa.strip, sb.strip);
  if (!chrome || !strip || !onlyWords(sa.strip, strip)) return null;
  const words = onlyWords(a.chrome, chrome);
  return (app) => {
    const live = app.querySelector(".desk .title-strip[data-title-block]:not(.tb-float-strip)");
    // Read once the desk and dock are in the new mode, when the screen's chrome lines up with `was`.
    const shown = words || caughtUp(app, a.chrome, chrome, CATCH_UP_ATTRS);
    return Boolean(live) && shown && applyChromeEdits(app, a.chrome, chrome) && applyStripEdits(live!, sa.strip, strip);
  };
}

/**
 * The old desk's custom properties (its zoom, overscroll and handle sizes),
 * put on the desk that replaces it before it is measured. Written after, each
 * restyled every node on the new Sheet a second time: 45 to 85 ms of a long
 * schedule's Detach (2026-10-21). The camera writes what differs.
 */
function carryDeskVars(region: HTMLElement): () => void {
  // The desk's and its space's (the overscroll margins, sizePaper in desk.ts).
  const carried = ["[data-desk]", "[data-desk] > .desk-space"].map((selector) => {
    const old = region.querySelector<HTMLElement>(selector);
    const vars: [string, string][] = [];
    if (old) for (let i = 0; i < old.style.length; i += 1) {
      const name = old.style.item(i);
      if (name.startsWith("--")) vars.push([name, old.style.getPropertyValue(name)]);
    }
    return { selector, vars };
  });
  return () => {
    for (const { selector, vars } of carried) {
      const fresh = region.querySelector<HTMLElement>(selector);
      if (fresh) for (const [name, value] of vars) if (!fresh.style.getPropertyValue(name)) fresh.style.setProperty(name, value);
    }
  };
}

/** The desk's half of `bind()`, kept so a Sheet switch can bind the desk alone. */
let rebindDesk: { readonly stack: HTMLElement; readonly run: () => void } | null = null;

/**
 * Another Sheet, nothing else changed: write the few chrome attributes and
 * words that differ onto the nodes on screen, build the desk new, patch the
 * chrome slots, and bind the desk alone (src/shell/sheet-paint.ts). False,
 * before anything is written when it can tell, sends the caller to a full paint.
 */
function sheetPaint(app: HTMLElement, paint: SplitPaint, key: string, shown?: string): boolean {
  const before = lastPaint!;
  const stack = app.querySelector<HTMLElement>(".desk-stack");
  const bindAgain = rebindDesk?.stack === stack ? rebindDesk.run : null;
  const region = app.querySelector<HTMLElement>('[data-region="desk"]');
  const was = splitDesk(shown ?? before.skeleton);
  const now = splitDesk(paint.skeleton);
  const filled = splitDesk(fillSlots(paint));
  if (!bindAgain || !state.document || !selectedSheet() || !stack || !region || !was || !now || !filled) {
    modePaintMiss = `sheet switch: ${!bindAgain ? "no desk bind" : !was || !now || !filled ? "no desk region" : "nothing to switch"}`;
    return false;
  }
  const edits = chromeEdits(was.chrome, now.chrome);
  if (!edits) {
    modePaintMiss = `sheet switch: the chrome changed shape: ${chromeShapeDiff(was.chrome, now.chrome)}`;
    return false;
  }
  const restorePanelFocus = keepPanelFocus();
  const restoreNoteFocus = keepNoteFocus();
  const restoreListFocus = keepListFocus();
  const restoreDeviceFocus = keepDeviceFocus();
  const restoreGridFocus = keepGridFocus();
  clearPortaledPopovers();
  if (!applyChromeEdits(app, was.chrome, edits)) return false;
  // The desk's own slots come with it; the chrome's changed slots are patched.
  const deskSlots = new Set(splitSlots(filled.desk).slots.keys());
  const names = changedSlots(before.slots, paint.slots).filter((name) => !deskSlots.has(name));
  lastPaint = null;
  // The chrome's slots first, while the old desk is still laid out: the right
  // panel's settle reads its height before and after, and after the new desk
  // went in each read laid the whole new desk out (10 to 30 ms a switch).
  // The desk binds the Layers list itself, so its slot binder is skipped here.
  if (!patchSlots(app, paint.slots, names, { skipDeskBinders: true })) return false;
  stashUnderlayGraphic(app);
  const keepMenusStill = holdOpenMenus(app);
  const deskVars = carryDeskVars(region);
  region.innerHTML = filled.desk;
  deskVars();
  keepMenusStill();
  adoptDeviceLayer(app);
  clearDirtySlots();
  lastPaint = { ...paint, key, focus: state.focus, sheetId: state.selectedSheetId };
  bindDeskScope(stack, bindAgain);
  bindAppFrame();
  if (state.document) refreshScheduleGrid(state.document);
  placeFlyouts();
  reattachTextEditor();
  restorePanelFocus();
  restoreNoteFocus();
  restoreListFocus();
  restoreDeviceFocus();
  restoreGridFocus();
  followDerivedRooms();
  // The tabs' own patch settled the strip already.
  if (!names.includes("sheet-tab-groups")) syncSheetStrip();
  syncDeviceTabStop(app);
  syncKeyPlace();
  syncFramePick();
  return true;
}

/**
 * The open Schedule's grid keeps the keys across a Sheet switch it caused (a
 * row picked on another Sheet): the new desk took them, so the next letter
 * opened the command line instead of typing into the cell. A full paint gives
 * them back through the grid's own mount.
 */
function keepGridFocus(): () => void {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !active.closest("[data-schedule-grid]")) return () => {};
  return () => {
    if (active.isConnected && document.activeElement !== active) active.focus({ preventScroll: true });
  };
}

/**
 * Another tool, construction or pen on the same Sheet: the desk's markup
 * differs only in its `data-tool`, so nothing is built again. The chrome's
 * attributes and words are written in place, the changed slots (the dock and
 * the command stack, the right panel) are swapped, and the desk is bound again
 * on the nodes it already has, since its gestures read the tool at bind time.
 * A sheetPaint rebuilt the whole desk here: 150 to 250 ms after each tool
 * button (2026-10-21). False, with nothing written, sends the caller on.
 */
function toolPaint(app: HTMLElement, paint: SplitPaint, key: string): boolean {
  const before = lastPaint!;
  const stack = app.querySelector<HTMLElement>(".desk-stack");
  const bindAgain = rebindDesk?.stack === stack ? rebindDesk.run : null;
  const desk = app.querySelector<HTMLElement>("[data-desk]");
  const was = splitDesk(before.skeleton);
  const now = splitDesk(paint.skeleton);
  if (!bindAgain || !stack || !desk || !state.document || !selectedSheet() || !was || !now || !onlyToolDiffers(was.desk, now.desk)) return false;
  const edits = chromeEdits(was.chrome, now.chrome);
  if (!edits) return false;
  const restorePanelFocus = keepPanelFocus();
  const restoreNoteFocus = keepNoteFocus();
  const restoreListFocus = keepListFocus();
  const restoreDeviceFocus = keepDeviceFocus();
  clearPortaledPopovers();
  if (!applyChromeEdits(app, was.chrome, edits)) return false;
  // The desk is kept, so a finished draw's preview would stay painted over the
  // Shape it made and take the click meant for it. A rebuild cleared it.
  // Whatever the tool being left drew there goes: a draw tool's preview, a
  // Dimension's draft, a Measure run. The new tool starts on a clean overlay.
  if (desk.dataset.tool !== state.tool) {
    desk.querySelector("[data-draw-overlay]")?.replaceChildren();
  }
  desk.dataset.tool = state.tool;
  const names = changedSlots(before.slots, paint.slots);
  const keepMenusStill = holdOpenMenus(app);
  lastPaint = null;
  if (!updateDeskLive(selectedSheet()!, state.document) || !patchSlots(app, paint.slots, names, { skipDeskBinders: true })) return false;
  keepMenusStill();
  lastPaint = { ...paint, key, focus: state.focus, sheetId: state.selectedSheetId };
  bindDeskScope(stack, bindAgain);
  bindAppFrame();
  placeFlyouts();
  reattachTextEditor();
  restorePanelFocus();
  restoreNoteFocus();
  restoreListFocus();
  restoreDeviceFocus();
  syncDeviceTabStop(app);
  syncKeyPlace();
  syncFramePick();
  return true;
}

/**
 * A dialog redrawn in its slot (Print's options) keeps the field he was on,
 * caret and all: found again by its tag, name and data hooks, and its place
 * among the matches.
 */
function keepDialogFocus(): () => void {
  const active = document.activeElement;
  const host = active instanceof HTMLElement ? active.closest<HTMLElement>("[data-dialog-host]") : null;
  if (!host || !(active instanceof HTMLElement)) return () => {};
  const hooks = [...active.attributes].filter((attr) => attr.name === "name" || attr.name === "type" || (attr.name.startsWith("data-") && attr.name !== "data-tip"));
  const selector = active.localName + hooks.map((attr) => `[${attr.name}="${CSS.escape(attr.value)}"]`).join("");
  const index = [...host.querySelectorAll(selector)].indexOf(active);
  const caret = (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) && typeof active.selectionStart === "number" ? [active.selectionStart, active.selectionEnd] as const : null;
  const hostName = host.dataset.dialogHost ?? "";
  return () => {
    const again = document.querySelector<HTMLElement>(`[data-dialog-host="${CSS.escape(hostName)}"]`)?.querySelectorAll<HTMLElement>(selector)[index];
    if (!again || again === document.activeElement) return;
    again.focus({ preventScroll: true });
    if (caret && (again instanceof HTMLInputElement || again instanceof HTMLTextAreaElement)) {
      try {
        again.setSelectionRange(caret[0], caret[1]);
      } catch {
        // A number field has no caret to set.
      }
    }
  };
}

/**
 * A field with an id (the File menu's Rename) keeps the focus and caret when
 * its slot is swapped: a wrong name redrew the menu to say why under the
 * field, and the focus fell to the plan, so the next letters went to the plan.
 */
function keepFieldFocus(): () => void {
  const active = document.activeElement;
  if (!(active instanceof HTMLInputElement) || !active.id) return () => {};
  const { id, selectionStart: from, selectionEnd: to } = active;
  return () => {
    const again = document.getElementById(id);
    if (!(again instanceof HTMLInputElement) || again === document.activeElement || again.getClientRects().length === 0) return;
    again.focus({ preventScroll: true });
    if (from !== null && to !== null) again.setSelectionRange(from, to);
  };
}

const DOCK_SHOWS = /<div class="dock-slot" data-dock-slot data-slot-shows="[^"]*"/g;

/**
 * Search opened or closed, or its tab switched: only the tool bar is drawn, and
 * the dock slot's own mark and markup change in place. Drawing the whole app
 * for it was 20 to 25 ms of each typed command's first key (2026-10-22). The
 * last paint is kept in step, so the next paint compares against what shows.
 * False sends the caller to a repaint.
 */
function dockPaint(): boolean {
  const app = document.querySelector<HTMLElement>("#app");
  const before = lastPaint;
  const sheet = selectedSheet();
  if (!app || !before || !state.document || !sheet || before.key !== bindKey() || before.sheetId !== state.selectedSheetId || before.focus !== state.focus) return false;
  const now = splitSlots(frameToolBarHtml({ sheet, tool: state.tool, circleConstruction: state.circleConstruction, arcConstruction: state.arcConstruction, focus: state.focus }));
  const shows = now.skeleton.match(DOCK_SHOWS);
  if (shows?.length !== 1 || before.skeleton.match(DOCK_SHOWS)?.length !== 1) return false;
  const skeleton = before.skeleton.replace(DOCK_SHOWS, shows[0]!);
  // The tool bar's frame must read as it does in the whole paint, or this is not the only change.
  if (!skeleton.includes(now.skeleton) || [...now.slots.keys()].some((name) => !before.slots.has(name))) return false;
  const holder = app.querySelector<HTMLElement>("[data-dock-slot]");
  if (!holder) return false;
  // Not changedSlots: it clears the dirty marks of every slot, and this paint draws only these.
  const names = [...now.slots].filter(([name, html]) => before.slots.get(name) !== html).map(([name]) => name);
  const slots = new Map(before.slots);
  for (const name of names) slots.set(name, now.slots.get(name)!);
  holder.dataset.slotShows = /data-slot-shows="([^"]*)"/.exec(shows[0]!)![1]!;
  lastPaint = null;
  if (!patchSlots(app, now.slots, names)) return false;
  lastPaint = { ...before, skeleton, slots };
  paintCounts.patch += 1;
  applyChromeState();
  // Closing it takes the focused field away: the desk takes the keys back, as a patch does.
  if (document.activeElement === document.body || !document.activeElement) focusDeskForKeys(app.querySelector<HTMLElement>("[data-desk]"));
  return true;
}

/** Swap only the slots that changed. False sends the caller to a full paint. */
function patchPaint(app: HTMLElement, paint: SplitPaint): boolean {
  const names = changedSlots(lastPaint!.slots, paint.slots);
  const sheet = selectedSheet();
  if (!state.document || !sheet || !updateDeskLive(sheet, state.document)) {
    return false;
  }
  const restorePanelFocus = names.includes("props") || names.includes("project-window") ? keepPanelFocus() : () => {};
  const restoreNoteFocus = keepNoteFocus();
  const restoreListFocus = keepListFocus();
  const restoreDeviceFocus = keepDeviceFocus();
  const restoreDialogFocus = names.some((name) => name.startsWith("dialog-")) ? keepDialogFocus() : () => {};
  const restoreFieldFocus = keepFieldFocus();
  // The Device layer is patched mark by mark, not swapped (sheet/device-layer.ts).
  const slotNames = names.includes("devices") && patchDeviceLayer(app) ? names.filter((name) => name !== "devices") : names;
  const keepMenusStill = holdOpenMenus(app);
  if (!patchSlots(app, paint.slots, slotNames)) {
    return false;
  }
  patchCam(app, paint.cam);
  keepMenusStill();
  // New marks carry no tag layout yet, and the plan's words landing late move
  // tags off them (print-devices.ts). Laid out on every patch: it is arithmetic
  // and writes only what changed. Left to the next full paint, the tags hopped
  // on some later click (title block, a pick) instead.
  const desk = app.querySelector<HTMLElement>("[data-desk]");
  if (desk) {
    layoutDeviceTags(desk, paperTagsFor(state.document, sheet, planTextNow(sheet)), planTextPending(sheet));
    layoutViewTags(desk, state.document, sheet);
  }
  if (names.includes("devices")) syncDeviceTabStop(app);
  refreshScheduleGrid(state.document);
  followDerivedRooms();
  syncKeyPlace();
  syncFramePick();
  applyChromeState();
  reattachTextEditor();
  restorePanelFocus();
  restoreNoteFocus();
  restoreListFocus();
  restoreDeviceFocus();
  restoreDialogFocus();
  restoreFieldFocus();
  // A patch can take the focused node with it (a picked Device's mark). The
  // desk takes the keys back, as a full paint's bind does, so Esc, Ctrl+0 and
  // the arrows keep working. A control he reached from the keyboard keeps the
  // focus: a patch nobody asked for (the plan's rooms read late, a save
  // answering) used to pull him off a Sheet tab or the rail mid Tab walk. The
  // schedule's Find box keeps its pressed button too: Replace All's edit paints,
  // and Esc then shut the whole schedule, not the box.
  const active = document.activeElement;
  if (!active || active === document.body || !(heldByKeys(active) || isTextEntryTarget(active) || active.closest(".dialog, .popover, .canvas-menu, .schedule-dock, .split-host, .command-line, [data-desk], [data-rev-section], [data-grid-find], [data-grid-filter-menu]"))) {
    focusDeskForKeys(app.querySelector<HTMLElement>("[data-desk]"));
  }
  return true;
}

/** The toast as the status stands. A toast with a step to take always shows, whatever its words. */
function toastHtmlNow(): string {
  return state.status && (toastAction !== null || toastWorthy(state.status, state.statusKind))
    ? `<p class="toast" data-kind="${state.statusKind}"${state.statusGoSheet ? ` data-go-sheet="${escapeHtml(state.statusGoSheet)}"` : ""}${toastAction ? ` data-action="${escapeHtml(toastAction.label)}"` : ""} role="status">${escapeHtml(state.status)}</p>`
    : "";
}

/** The Renumber or Leave a gap prompt for the Devices a Delete names; blank when none. */
function deleteDialogHtmlNow(): string {
  const deleteTargets = state.document
    ? state.document.devices.filter((device) => state.deletePromptIds.includes(device.id) || device.id === state.deletePromptId)
    : [];
  return deleteTargets.length > 0 && state.document
    ? renderDeleteDialogHtml({
        name: deleteTargets.length === 1 ? deleteTargets[0]!.name : `${deleteTargets.length} Blocks`,
        // The box leads with Leave a gap, the choice that changes no other tag, until he has chosen
        // (real-user audit, Nov 17: Enter renumbered); a set that went out also says why.
        mode: !deleteModeChosen() ? "gap" : state.document.deviceDeleteMode,
        ...(state.document.issues?.length ? { issued: state.document.issues.at(-1)!.number } : {}),
        landed: landedOnWords(devicesLandedOn(state.document, deleteTargets.map((device) => device.id)), deleteTargets.length > 1),
      })
    : "";
}

/** Cancel, Esc or a click off the Delete prompt: it shuts, and nothing else on screen changes. */
function closeDeletePrompt(): void {
  state.deletePromptId = null;
  state.deletePromptIds = [];
  if (!paintSlotOnly("dialog-delete", "")) render();
}

/**
 * Paints one slot and nothing else, for a change only that slot shows: a toast's words, the Delete
 * prompt. The whole paint builds the app's HTML to find out what changed: 19 ms for a "Copied"
 * toast and 29 ms to open the prompt on a plan of 79 Devices (paint audit, 2026-11-10). False
 * when it cannot (no paint to patch, a whole paint owed, a mode the patch does not cover).
 */
/** Shows a status word at once: the toast alone when the desk can patch it, else a whole paint. */
function sayNow(words: string, kind: "ok" | "error" = "ok", action: { label: string; run: () => void } | null = null): void {
  setStatus(words, kind, null, action);
  if (!paintSlotOnly("toast", renderToastHtml(noteFromToastHtml(toastHtmlNow())))) render();
}

function paintSlotOnly(name: string, html: string): boolean {
  const app = document.querySelector<HTMLElement>("#app");
  if (!app || !lastPaint || !state.document || nudgePaintOwed || (pagesLate && selectedSheet()?.kind !== "plan")) return false;
  if (lastPaint.key !== bindKey() || lastPaint.sheetId !== state.selectedSheetId || lastPaint.focus !== state.focus) return false;
  if (!lastPaint.slots.has(name)) return false;
  const slots = new Map(lastPaint.slots);
  slots.set(name, html);
  const restoreDialogFocus = name.startsWith("dialog-") ? keepDialogFocus() : () => {};
  if (!patchSlots(app, slots, [name])) return false;
  lastPaint = { ...lastPaint, slots };
  applyChromeState();
  restoreDialogFocus();
  // The prompt took the focus with it: the desk takes the keys back, as a patch does.
  if (document.activeElement === document.body || document.activeElement === null) focusDeskForKeys(app.querySelector<HTMLElement>("[data-desk]"));
  return true;
}

function fillSlots(paint: SplitPaint): string {
  return fillCam(paint.skeleton.replace(/<!--\[([\w-]+)--><!--\1\]-->/g, (all, name: string) => {
    const html = paint.slots.get(name);
    return html === undefined ? all : `<!--[${name}-->${html}<!--${name}]-->`;
  }), paint.cam);
}

function appHtml(): string {
  const sheet = selectedSheet();
  setPlacing(state.document ?? null, sheet ?? null, state.pendingBlockId);
  setPlacingMarker(state.pendingMarkerNoteId ? sheet?.notes?.notes.find((note) => note.id === state.pendingMarkerNoteId)?.number ?? "?" : null);
  const stencil = state.document
    ? renderStencilHtml({
        document: state.document,
        pendingBlockId: state.pendingBlockId,
        selectedDeviceId: state.selectedDeviceId,
      })
    : "";
  // A toast with a step to take always shows, whatever its words (bughunt 13: Move to Sheet's Renumber now).
  const toast = toastHtmlNow();
  const fileHtml = state.document
    ? renderFileMenuHtml({
        open: state.chrome.file,
        projectName: state.document.project.name,
        busy: state.busy,
      })
    : "";
  // The job on screen joins the tab strip, or its tab follows a rename (open-tabs.ts).
  if (state.document && state.openPath && state.openPath !== leavingTab) noteOpenJob({ path: state.openPath, name: state.document.project.name, id: state.document.project.id });
  const desk = state.document
    ? renderAppFrameHtml({
        document: state.document,
        stencilHtml: stencil,
        openFile: state.openPath ? fileNameFromRelativePath(state.openPath) : null,
        openPath: state.openPath,
        sheet: sheet ?? null,
        focus: state.focus,
        liveViewId: state.liveViewId,
        selectedDeviceId: state.selectedDeviceId,
        pendingMarkerNoteId: state.pendingMarkerNoteId,
        pendingMarkerPuff: state.pendingMarkerPuff,
        fitNotes: state.document.selection.kind === "note",
        tool: state.tool,
        circleConstruction: state.circleConstruction,
        arcConstruction: state.arcConstruction,
        stroke: state.stroke,
        chrome: state.chrome,
        newSheetFloor: state.newSheetFloor,
        busy: state.busy,
        fileHtml,
        toast,
      })
    : `${renderTopBarHtml({ active: null })}${renderLandingDeskHtml({ toast: undefined, loading: !state.plotsListed, ...landingView, ...landingScope(), canDelete: state.canDeletePlots, picked: landingView.destination === "templates" ? undefined : landingView.picked })}`;
  const createDialog =
    state.fileDialog === "create"
      ? renderCreateProjectDialogHtml({
          title: createTitle ?? (microsoftNewPlan ? "New document" : undefined),
          forTemplate: createTitle === NEW_TEMPLATE,
          jobFolder: state.jobFolder,
          projectName: state.projectName,
          jobFolders: state.jobFolders,
          hosted: hostedPlot(),
          site: createExtras.site,
          jobError: state.jobError,
          nameError: state.nameError,
          busy: state.busy,
          systemsDescription: createExtras.systemsDescription,
          jobNumber: createExtras.jobNumber,
          shareHtml: createShareHtml(),
          startHtml: jobTemplateStartHtml(hostedPlot(), createTitle === NEW_TEMPLATE),
        })
      : "";
  const openDialog =
    state.fileDialog === "open"
      ? renderOpenPlotsDialogHtml({
          plots: hostedPlot() ? homeDocuments().documents.filter((plot) => !plot.remote) : state.plots,
          loading: !state.plotsListed,
          openPath: state.openPath,
          busy: state.busy,
          sort: landingView.sort,
          canDelete: state.canDeletePlots,
        })
      : "";
  const deleteDialog = deleteDialogHtmlNow();
  const duplicateDialog = state.duplicatePrompt ? renderDuplicateDialogHtml(state.duplicatePrompt, state.busy) : "";
  const printDialog = state.printPrompt ? renderPrintDialogHtml(state.printPrompt, state.busy) : "";
  const scheduleDock =
    state.document?.scheduleView
      ? `<aside class="schedule-dock">${scheduleDockEdgeHtml()}${renderScheduleHtml({
          document: state.document,
          kind: state.document.scheduleView,
          selectedDeviceId: state.selectedDeviceId,
          jobExcelEdits,
          hosted: hostedPlot(),
        })}</aside>`
      : "";

  return `
    <div class="app is-desk ${state.document ? "has-project" : ""} ${sheet ? "has-sheet" : ""} ${state.document?.scheduleView ? "has-schedule" : ""} ${state.chrome.stencil ? "stencil-open" : ""} ${state.chrome.layers ? "layers-open" : ""}">
      ${desk}
      ${scheduleDock}
      ${createDialog}
      ${openDialog}
      ${suiteDialogNow()}
      ${dialogSlot("delete", deleteDialog)}
      ${dialogSlot("duplicate", duplicateDialog)}
      ${dialogSlot("print", printDialog)}
      ${dialogSlot("clash", state.clashPrompt ? renderScheduleClashDialogHtml(state.clashPrompt) : "")}
      ${dialogSlot("paste", state.pastePrompt ? renderSchedulePasteDialogHtml(state.pastePrompt.error) : "")}
    </div>
  `;
}

/** Print's dialog, in its own slot like every dialog below (see dialogSlot). */
function bindPrintSlot(root: ParentNode): void {
  if (state.printPrompt) {
    bindPrintDialog({
      root,
      onChange: (patch) => {
        if (!state.printPrompt) {
          return;
        }
        state.printPrompt = { ...state.printPrompt, ...patch, error: "" };
        const styleKeys = ["typePt", "rowHeightIn", "cellPaddingIn", "marginIn", "headerIn", "footerIn"] as const;
        if (state.document && styleKeys.some((key) => key in patch)) {
          try {
            state.document = applyTracked({
              document: state.document,
              action: { type: "setPatchingTableStyle", style: styleFromPrompt(state.printPrompt) },
            });
          } catch (error) {
            state.printPrompt = {
              ...state.printPrompt,
              error: error instanceof Error ? error.message : "Plot can't use that table style.",
            };
          }
        }
        render();
      },
      onConfirm: () => {
        void confirmPrint();
      },
      onCancel: () => {
        closePrintPrompt();
      },
    });
  }
  root.querySelector("[data-print-dialog]")?.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.printDialog !== undefined) {
      closePrintPrompt();
    }
  });
}
onSlotPatched("dialog-print", bindPrintSlot);

/** Duplicate Sheet's dialog. */
function bindDuplicateSlot(root: ParentNode): void {
  const duplicateFloor = root.querySelector("[data-duplicate-floor]");
  if (duplicateFloor instanceof HTMLInputElement) {
    duplicateFloor.addEventListener("input", () => {
      if (state.duplicatePrompt) {
        state.duplicatePrompt = { ...state.duplicatePrompt, buildingFloor: duplicateFloor.value, error: "" };
      }
    });
  }
  const duplicateBring = root.querySelector("[data-duplicate-bring]");
  if (duplicateBring instanceof HTMLInputElement) {
    duplicateBring.addEventListener("change", () => {
      if (state.duplicatePrompt) {
        state.duplicatePrompt = { ...state.duplicatePrompt, bringDevices: duplicateBring.checked, error: "" };
      }
    });
  }
  bindDuplicateExtras({
    root,
    get: () => state.duplicatePrompt,
    set: (next) => {
      state.duplicatePrompt = next;
    },
  });
  root.querySelector("#duplicate-sheet-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    void confirmDuplicate();
  });
  root.querySelector("#duplicate-sheet-form")?.addEventListener("keydown", (event) => {
    if (event instanceof KeyboardEvent && event.key === "Escape") {
      event.preventDefault();
      closeDuplicatePrompt();
    }
  });
  root.querySelector("[data-duplicate-cancel]")?.addEventListener("click", () => {
    closeDuplicatePrompt();
  });
  root.querySelector("[data-duplicate-dialog]")?.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.duplicateDialog !== undefined) {
      closeDuplicatePrompt();
    }
  });
}
onSlotPatched("dialog-duplicate", bindDuplicateSlot);

function bindClashSlot(root: ParentNode): void {
  if (state.clashPrompt) {
    bindScheduleClashDialog({
      root,
      onChoice: (tag, field, choice) => {
        chooseClash(tag, field, choice);
      },
      onApply: () => {
        void applyClashChoices();
      },
      onCancel: () => {
        closeClashPrompt();
      },
    });
  }
}
onSlotPatched("dialog-clash", bindClashSlot);

function bindPasteSlot(root: ParentNode): void {
  if (state.pastePrompt) {
    bindSchedulePasteDialog({
      root,
      onApply: (text) => {
        void applyPastedSchedule(text);
      },
      onCancel: () => {
        state.pastePrompt = null;
        render();
      },
    });
  }
}
onSlotPatched("dialog-paste", bindPasteSlot);

/**
 * A dialog the app paint draws, in its own slot inside a host that holds only
 * that slot: opening, closing or redrawing it swaps the slot and its binder
 * binds it again, instead of rebuilding the whole app (a 230 to 430 ms stall
 * on Delete, Duplicate and Print, 2026-10-21). The host takes no box.
 */
function dialogSlot(name: string, html: string): string {
  return `<div class="dialog-host" data-dialog-host="${name}">${slot(`dialog-${name}`, html)}</div>`;
}

/**
 * The dock's buttons are bound by the desk's bind (bindDesk binds the dock tools
 * and the command bar). A patch that swaps the dock's slot alone (Search opened
 * or closed, a Library card armed) binds the new dock's controls to the desk
 * already bound. Binding the whole desk again cost 60 ms of each Search open
 * and close (2026-10-21). A desk paint binds it anyway, so this binder is the
 * desk's and skipped there.
 */
onSlotPatched(
  "dock",
  (root) => {
    if (!rebindDesk?.stack.isConnected) return;
    if (!rebindDockControls(root)) bindDeskScope(rebindDesk.stack, rebindDesk.run);
  },
  { desk: true },
);

/**
 * A Sheet's tab and its row open it; a Section's + adds one. The tabs and the
 * Sheets list are paint slots changed in place, so a button kept across a patch
 * is bound once: each reads its Sheet when pressed, not when bound.
 */
const sheetButtonsBound = new WeakSet<Element>();
function bindSheetButtons(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-add-sheet]").forEach((button) => {
    if (sheetButtonsBound.has(button)) return;
    sheetButtonsBound.add(button);
    button.addEventListener("click", () => {
      const letter = button.dataset.addSheet;
      if (letter) {
        void addSheet(letter as SectionLetter);
      }
    });
  });
  root.querySelectorAll<HTMLButtonElement>("[data-open-sheet]").forEach((button) => {
    if (sheetButtonsBound.has(button)) return;
    sheetButtonsBound.add(button);
    button.addEventListener("click", () => {
      const id = button.dataset.openSheet;
      if (!id) return;
      const open = id === state.selectedSheetId;
      openSheet(id);
      if (open) showOpenPage();
    });
  });
}
onSlotPatched("sheets-list", bindSheetButtons);
onSlotPatched("sheet-tab-groups", (root) => {
  bindSheetButtons(root);
  syncSheetStrip();
});

/** Delete's confirm box. */
function bindDeleteDialog(root: ParentNode): void {
  root.querySelectorAll<HTMLButtonElement>("[data-delete-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = button.dataset.deleteMode;
      if (mode === "resequence" || mode === "gap") {
        void confirmDelete(mode);
      }
    });
  });
  root.querySelector("[data-delete-cancel]")?.addEventListener("click", () => {
    closeDeletePrompt();
  });
  root.querySelector("[data-delete-dialog]")?.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.deleteDialog !== undefined) {
      closeDeletePrompt();
    }
  });
}
onSlotPatched("dialog-delete", bindDeleteDialog);

function bind(): void {
  const jobFolder = document.querySelector("#job-folder");
  const projectName = document.querySelector("#project-name");
  if (jobFolder instanceof HTMLInputElement) {
    jobFolder.addEventListener("input", () => {
      state.jobFolder = jobFolder.value;
      state.jobError = "";
      // Asked once: the Project takes the job folder's name until he types his own.
      if (nameFollowsFolder && projectName instanceof HTMLInputElement) {
        projectName.value = jobFolder.value;
        state.projectName = jobFolder.value;
      }
    });
  }
  if (projectName instanceof HTMLInputElement) {
    let keepAutoSelection = false;
    projectName.addEventListener("focus", () => {
      if (nameFollowsFolder && projectName.value !== "") {
        projectName.select();
        keepAutoSelection = true;
      }
    });
    projectName.addEventListener("mouseup", (event) => {
      if (keepAutoSelection) {
        event.preventDefault();
        keepAutoSelection = false;
      }
    });
    projectName.addEventListener("blur", () => {
      keepAutoSelection = false;
    });
    projectName.addEventListener("input", () => {
      keepAutoSelection = false;
      state.projectName = projectName.value;
      state.nameError = "";
      nameFollowsFolder = projectName.value === "";
    });
  }
  document.querySelector<HTMLInputElement>("#project-site")?.addEventListener("input", (event) => {
    createExtras.site = (event.target as HTMLInputElement).value;
  });
  // Kept as he types: a paint while the window is up emptied both.
  document.querySelector<HTMLInputElement>("#systems-description")?.addEventListener("input", (event) => {
    createExtras.systemsDescription = (event.target as HTMLInputElement).value;
  });
  document.querySelector<HTMLInputElement>("#job-number")?.addEventListener("input", (event) => {
    createExtras.jobNumber = (event.target as HTMLInputElement).value;
  });

  document.querySelector("#create-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    void createAndSave();
  });
  document.querySelector("[data-empty-create]")?.addEventListener("click", () => {
    openHomeImport();
  });
  document.querySelector("[data-landing-start='create']")?.addEventListener("click", () => {
    openHomeImport();
  });
  document.querySelector("[data-landing-start='open']")?.addEventListener("click", () => {
    void openPlotsDialog();
  });
  document.querySelector("[data-open-another]")?.addEventListener("click", () => {
    void openPlotsDialog();
  });
  document.querySelectorAll("[data-create-cancel]").forEach((button) => button.addEventListener("click", () => closeFileDialog()));
  syncHomeSelects();
  document.querySelector("[data-open-cancel]")?.addEventListener("click", () => {
    closeFileDialog();
  });
  // An empty Open dialog is not a dead end: it offers New Project (KAL-798).
  document.querySelector("[data-open-create]")?.addEventListener("click", () => {
    closeFileDialog();
    openCreateDialog();
  });
  document.querySelector("[data-create-dialog]")?.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.createDialog !== undefined) {
      closeFileDialog();
    }
  });
  document.querySelector("[data-open-dialog]")?.addEventListener("click", (event) => {
    if (event.target instanceof HTMLElement && event.target.dataset.openDialog !== undefined) {
      closeFileDialog();
    }
  });
  document.querySelector("#save-plot")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    saveNow();
  });
  document.querySelector("[data-import-field-changes]")?.addEventListener("click", () => void importFieldChanges());
  document.querySelector("[data-import-walk]")?.addEventListener("click", () => void importWalk());
  bindPrintSlot(document);
  bindOpenRows(document);
  bindHomeRows(document);
  watchHomeMenus();
  bindLandingTools();
  bindHome();
  if (!state.document) bindHomeExtras();
  bindHomeLibrary(document);
  if (!state.document) fillHomePreviews(document);
  bindSuiteLanding(document);
  bindSheetButtons(document);
  document.querySelector("[data-rename-sheet]")?.addEventListener("click", () => {
    closeChromeMenus();
    renameSheetTab(state.selectedSheetId);
  });
  document.querySelector("[data-sheet-prev]")?.addEventListener("click", () => {
    if (!state.document) {
      return;
    }
    const { prev } = sheetNeighbors(state.document, state.selectedSheetId);
    if (prev) {
      openSheet(prev);
    }
  });
  document.querySelector("[data-sheet-next]")?.addEventListener("click", () => {
    if (!state.document) {
      return;
    }
    const { next } = sheetNeighbors(state.document, state.selectedSheetId);
    if (next) {
      openSheet(next);
    }
  });
  document.querySelectorAll<HTMLButtonElement>("[data-toggle-chrome]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const menu = button.dataset.toggleChrome;
      if (isChromeMenu(menu)) {
        state.chrome = toggleChrome(state.chrome, menu);
        render();
        // A press away hides it before the paint, so a quick second press would find it hidden still.
        document.querySelectorAll(".file-popover").forEach((pop) => pop.toggleAttribute("hidden", !state.chrome.file));
      }
    });
  });
  document.querySelector(".app")?.addEventListener("pointerdown", (event) => {
    if (!(event.target instanceof Element)) {
      return;
    }
    // A press on the chrome is not a press on the paper. Closing a menu here
    // repaints `#app`, and a press that straddles a repaint fires no `click` at
    // all, so the first tap on any control did nothing. W1's request 8.
    if (event.target.closest(`.tool-menu, .popover, .file-popover, [data-toggle-chrome], .stencil, .stencil-backdrop, [data-empty-desk], .dialog-backdrop, ${CHROME_SURFACES}`)) {
      return;
    }
    const open = state.chrome;
    if (open.file || open.sheets || open.layers || open.draw || open.notes || open.schedules || open.more) {
      state.chrome = { ...CHROME_CLOSED, stencil: open.stencil };
      render();
    }
  });

  const newFloor = document.querySelector("#new-sheet-floor");
  if (newFloor instanceof HTMLInputElement) {
    newFloor.addEventListener("input", () => {
      const value = Number(newFloor.value);
      if (Number.isInteger(value) && value >= 1) {
        state.newSheetFloor = value;
      }
    });
  }

  const stack = document.querySelector<HTMLElement>(".desk-stack");
  rebindDesk = null;
  if (!stack || !state.document) {
    releaseDeskScope();
    releaseDesk();
  }
  if (stack && state.document) {
    // The desk's half of the bind: a Sheet switch keeps the chrome and runs only this (sheetPaint).
    const deskBind = (): void => {
    const sheet = selectedSheet();
    if (!state.document) return;
    bindDesk({
      root: stack,
      sheet: sheet ?? null,
      focus: state.focus,
      pendingBlockId: state.pendingBlockId,
      onFocus: (focus) => {
        if (state.focus === "viewport" && focus !== "viewport") dropPlanPick();
        state.focus = focus;
        render();
      },
      onField: (field, value) => {
        void editField(field, value);
      },
      onRevision: (row, column, value) => {
        void editRevision(row, column, value);
      },
      onForRecord: (value) => {
        void editForRecord(value);
      },
      onPlaceUnderlay: (file, dropped) => {
        void placeUnderlay(file, dropped);
      },
      onNudgeUnderlay: (xIn, yIn) => {
        void nudgeUnderlay(xIn, yIn);
      },
      onCalibrate: (input) => {
        void calibrateDrawingScale(input);
      },
      onBuildingFloor: (buildingFloor) => {
        void setBuildingFloor(buildingFloor);
      },
      onSelectDevice: (deviceId) => {
        if (deviceId) {
          void selectItems([{ kind: "device", id: deviceId }]);
        } else {
          void selectItems([]);
        }
      },
      onDeleteSelected: () => {
        promptDeleteSelection();
      },
      document: state.document,
      tool: state.tool,
      circleConstruction: state.circleConstruction,
      arcConstruction: state.arcConstruction,
      stroke: state.stroke,
      onCircleConstruction: (value) => {
        state.circleConstruction = value;
        render();
      },
      onArcConstruction: (value) => {
        state.arcConstruction = value;
        render();
      },
      onStroke: (stroke) => {
        state.stroke = stroke;
        if (isPaintTool(state.tool)) {
          const tool = state.tool;
          setToolSettings(withToolPaint(toolSettings(), tool, { ...paintForTool(toolSettings(), tool), stroke }));
        }
        render();
      },
      onDraw: (commit) => {
        void drawCommit(commit);
      },
      onBendShape: (shapeId, mid, policy) => {
        void bendShape(shapeId, mid, policy);
      },
      onMoveShapes: (ids, dxIn, dyIn, policy, holdTips) => {
        const pathwayIds = pickedPathwayIds();
        editShapes({ type: "moveShapes", sheetId: state.selectedSheetId!, shapeIds: [...ids], dxIn, dyIn, ...(pathwayIds.length ? { pathwayIds } : {}), ...(holdTips ? { holdTips: true as const } : {}) }, policy);
      },
      onResizeShape: (id, box, policy, words) => {
        editShapes({ type: "resizeShape", sheetId: state.selectedSheetId!, shapeId: id, box, ...(words ? { words: true as const } : {}) }, policy);
      },
      onRotateShape: (id, deg, policy, center) => {
        // The turn goes about the pin (handle-kit.ts), which is the middle until he moves it.
        editShapes({ type: "rotateShape", sheetId: state.selectedSheetId!, shapeId: id, deg, ...(center ? { center } : {}) }, policy);
      },
      onSetShapeEnd: (id, end, point, policy) => {
        editShapes({ type: "setShapeEnd", sheetId: state.selectedSheetId!, shapeId: id, end, point }, policy);
      },
      onEditVertex: (id, op, policy) => {
        editShapes({ type: "editShapeVertex", sheetId: state.selectedSheetId!, shapeId: id, op }, policy);
      },
      onDeleteShapes: () => {
        void deleteCurrentSelection();
      },
      onNudge: (dxIn, dyIn) => {
        nudgeSelection(dxIn, dyIn);
      },
      onSetDevicePin: (deviceId, pin) => {
        setDevicePin(deviceId, pin);
      },
      onSetShapePin: (shapeId, pin) => {
        setShapePin(shapeId, pin);
      },
      onTransformPick: (edit, policy) => {
        transformPick(edit, policy);
      },
      onEditStart: () => {
        gestureStart = state.document;
        gestureLive = true;
        gestureOwesRender = false;
      },
      onEditCancel: () => {
        dropLightDrag();
        if (gestureStart) {
          pagesOwed = false;
          state.document = gestureStart;
          gestureStart = null;
          gestureOwesRender = true;
        }
      },
      onEditEnd: () => {
        gestureLive = false;
        // A drag that ended with no last write still owes the schedule pages their layout.
        if (pagesOwed && state.document && !state.printPrompt && selectedSheet()?.kind === "plan") {
          // On a plan the pages a drag's frames owe come with the save, as a quick edit's do. The
          // release's own write follows this call: laid out here, the pages were 97 ms of a Shape's
          // release on a job of 143 Devices (2026-11-10).
          pagesOwed = false;
          if (!pagesLate) lateFrom = gestureStart;
          pagesLate = true;
        } else if (pagesOwed && state.document) {
          pagesOwed = false;
          state.document = settleDragPages(state.document, (pagesLate ? lateFrom : gestureStart) ?? undefined);
          pagesLate = false;
          lateFrom = null;
          gestureOwesRender = true;
        }
        if (gestureOwesRender) {
          gestureOwesRender = false;
          renderSoon();
        }
        // A save that came due while the pointer was down left the late pages for now.
        if (pagesLate) saveSoon("Saved");
      },
      onReleaseTool: (end) => {
        if (state.tool === "select") return false;
        // One Esc, one step back, as in Survey: the mark just drawn is let go first and the tool stays on.
        if (!end && dropDrawnPick()) return true;
        state.tool = "select";
        resetDrawSession();
        setStatus("Select");
        render();
        return true;
      },
      onDropPick: dropDrawnPick,
      onTool: (tool) => {
        armDeskTool(tool);
      },
      onSelectItems: (items) => {
        void selectItems(items);
      },
      onSelectWindow: (x0, y0, x1, y1) => {
        void runSelect({ type: "selectWindow", sheetId: state.selectedSheetId!, x0, y0, x1, y1 });
      },
      onSelectCrossing: (x0, y0, x1, y1) => {
        void runSelect({ type: "selectCrossing", sheetId: state.selectedSheetId!, x0, y0, x1, y1 });
      },
      onSelectLasso: (points) => {
        void runSelect({ type: "selectLasso", sheetId: state.selectedSheetId!, points });
      },
      onEraseAt: (xIn, yIn) => {
        void eraseAt(xIn, yIn);
      },
      onPartialErase: (path) => {
        void partialErase(path);
      },
      onTrimAt: (xIn, yIn, zoom) => {
        void trimAt(xIn, yIn, zoom);
      },
      onEditShapeText: (shapeId, text) => {
        void editShapeText(shapeId, text);
      },
      onGroup: () => {
        void groupPick();
      },
      onUngroup: () => {
        void ungroupPick();
      },
      onResizeDevice: (deviceId, widthIn, heightIn, center) => {
        void resizeDevice(deviceId, widthIn, heightIn, center);
      },
      onCancelDeviceDrag: () => {
        const live = lightDrag;
        dropLightDrag();
        if (live) state.document = live.base;
        render();
      },
      onEditPathway: (pathwayId, patch) => {
        const sheet = selectedSheet();
        if (!state.document || !sheet) return;
        try {
          // A frame of the drag paints the route as the step would leave it and writes nothing;
          // the release writes the one undo step (commitPathwayDrag). Writing each frame worked
          // every schedule in the set out again: 33 ms a frame with 46 Devices, a drag at under
          // 30 frames a second (drag audit, 2026-11-09). A Device drag previews the same way.
          const action = { type: "editPathway" as const, sheetId: sheet.id, pathwayId, patch };
          const shown = editPathwayOn(sheet, state.document.devices, action);
          if (!pathwayLive) window.addEventListener("pointerup", commitPathwayDrag, { once: true });
          pathwayLive = { action };
          // Which runs are too long is read from the job as it stands, and settled again on release.
          repaintPathways({ document: state.document, sheet: shown, pxPerIn: PX_PER_IN, zoom: layerZoomFor(sheet.id), overFrom: { document: state.document, sheet } });
        } catch (error) {
          setStatus(error instanceof Error ? error.message : "Plot can't move that point", "error");
        }
      },
      onTurnCamera: (deviceId, headingDeg, what) => {
        if (!state.document) return;
        if (what === "beam") {
          try {
            dragPreview(`drag:radio-turn:${deviceId}`, { type: "setDeviceRange", deviceId, range: { headingDeg } }, "Turn radio");
            const sheet = state.selectedSheetId ? findSheet(state.document, state.selectedSheetId) : null;
            if (sheet) repaintRanges({ document: state.document, sheet, pxPerIn: PX_PER_IN, zoom: layerZoomFor(sheet.id) });
          } catch (error) {
            setStatus(error instanceof Error ? error.message : "Plot can't turn that radio", "error");
          }
          return;
        }
        try {
          // A frame of the turn paints the cone; the release is the one undo step.
          dragPreview(`drag:camera-turn:${deviceId}`, { type: "setDeviceView", deviceId, view: { headingDeg } }, "Turn camera");
          const sheet = state.selectedSheetId ? findSheet(state.document, state.selectedSheetId) : null;
          // The symbol turns with its view, as the Rotate handle turns both, so the release moves nothing.
          if (sheet && !paintFrameInPlace(lightDrag?.base ?? state.document, sheet.id)) repaintViewCones({ document: state.document, sheet, pxPerIn: PX_PER_IN, zoom: layerZoomFor(sheet.id) });
        } catch (error) {
          setStatus(error instanceof Error ? error.message : "Plot can't turn that camera", "error");
        }
      },
      onMoveDevices: (deviceIds, dxIn, dyIn) => {
        void moveDevices(deviceIds, dxIn, dyIn);
      },
      onMoveTag: (deviceId, dxIn, dyIn) => {
        moveTag(deviceId, dxIn, dyIn);
      },
      onTagDrop: (deviceId, dxIn, dyIn) => tagDropPreview(deviceId, dxIn, dyIn),
      onResizeBlock: (deviceId, widthIn, heightIn) => {
        void resizeBlock(deviceId, widthIn, heightIn);
      },
      onResizeRatio: (ratio) => {
        void resizeRatio(ratio);
      },
      onLayerHide: (layerId, hidden) => {
        void setLayer({ layerId, hidden });
      },
      onLayerLock: (layerId, locked) => {
        void setLayer({ layerId, locked });
      },
      onLayerRename: (layerId, name) => {
        if (!state.document) return;
        try {
          state.document = applyTracked({ document: state.document, action: { type: "renameLayer", layerId, name } });
          // A taken name's error goes once a rename lands (UI audit 35).
          if (state.statusKind === "error") setStatus("");
          saveSoon("Saved");
        } catch (error) {
          setStatus(error instanceof Error ? error.message : "Plot can't rename that Layer", "error");
        }
        render();
      },
      onDropDevice: (blockId, xIn, yIn) => {
        void dropDevice(blockId, xIn, yIn);
      },
      pendingMarkerNoteId: state.pendingMarkerNoteId,
      pendingMarkerPuff: state.pendingMarkerPuff,
      fitNotes: state.document.selection.kind === "note",
      onSelectNote: (noteId) => {
        void selectNote(noteId);
      },
      onEditNote: (noteId, patch) => {
        void editNote(noteId, patch);
      },
      onMoveNotes: (xIn, yIn) => {
        void moveNotes(xIn, yIn);
      },
      onMoveSheetTable: (xIn, yIn, size) => {
        void moveSheetTable(xIn, yIn, size);
      },
      onMoveSheetView: (viewId, xIn, yIn, size) => {
        void moveSheetView(viewId, xIn, yIn, size);
      },
      liveViewId: state.liveViewId,
      onEnterSheetView: (viewId) => {
        state.liveViewId = viewId;
        setStatus("View · pinch or Ctrl + wheel zooms the plan · click outside or Esc leaves");
        render();
      },
      onZoomSheetView: (viewId, zoom) => {
        void zoomSheetView(viewId, zoom);
      },
      onResizeNotes: (box) => {
        void resizeNotes(box);
      },
      onAddNotes: () => {
        void addNotes();
      },
      onAddNoteItem: () => {
        void addNoteItem();
      },
      onDeleteNote: () => {
        void deleteSelectedNote();
      },
      onPlaceMarker: () => {
        togglePlaceMarker();
      },
      onPendingPuff: (puff) => {
        void setPuff(puff);
      },
      onRetargetMarker: (noteId) => {
        void retargetSelectedMarker(noteId);
      },
      onDeleteMarker: () => {
        void deleteSelectedMarker();
      },
      onDropMarker: (noteId, xIn, yIn, puff) => {
        void dropMarker(noteId, xIn, yIn, puff);
      },
      onSelectMarker: (markerId) => {
        void selectMarker(markerId);
      },
    });
    // Dimension and Measure: their own presses, overlay and command bar (src/sheet/annotate-wire.ts).
    bindAnnotate({ root: stack, sheet: sheet ?? null, document: state.document, tool: state.tool });
    // The schedule's area filter: its outline on the plan, and a pick in progress (area-filter-menu.ts).
    bindAreaFilter();
    };
    rebindDesk = { stack, run: deskBind };
    bindDeskScope(stack, deskBind);
    bindStencil({
      root: document.querySelector(".app") ?? document.body,
      document: state.document,
      // Read live: a tile picked or let go no longer binds the app again (toolPaint).
      get pendingBlockId() {
        return state.pendingBlockId;
      },
      getZoom: () => (state.selectedSheetId ? cameraFor(state.selectedSheetId).zoom : 1),
      onPickBlock: (blockId, typicalId) => {
        quickInsertTypical = blockId && typicalId ? { blockId, typicalId } : null;
        keepStandingRun();
        state.pendingBlockId = blockId;
        state.tool = "select";
        state.pendingMarkerNoteId = null;
        resetDrawSession();
        if (blockId) {
          state.chrome = { ...state.chrome, stencil: false };
          // The paper takes the next press, so the phone drawer gets out of the
          // way, and so does the Stencil laid over the plan at 1024 (review 8:
          // it kept the plan's left third under it while placing).
          closePhoneDrawer();
          if (isPhone()) {
            dismissDeviceCard();
            dropPlanPick();
          }
          closeOverlaidLeftPanel();
        }
        setStatus(blockId ? "Click the plan to drop it. Each click drops the next tag. Esc stops." : "");
        render();
      },
      onDropDevice: (blockId, xIn, yIn) => {
        state.chrome = { ...state.chrome, stencil: false };
        void dropDevice(blockId, xIn, yIn);
      },
      onDropRejected: (message) => {
        setStatus(message, "error");
        render();
      },
      onStatus: (message) => {
        setStatus(message);
        render();
      },
      onCreateUnplaced: (blockId) => {
        void createUnplaced(blockId);
      },
      onSelectDevice: (deviceId) => {
        if (deviceId) {
          void selectItems([{ kind: "device", id: deviceId }]);
        }
      },
      onDeleteDevice: (deviceId) => {
        state.selectedDeviceId = deviceId;
        state.deletePromptId = deviceId;
        render();
      },
    });
    const scheduleViewInput = {
      root: document.querySelector(".app") ?? document.body,
      onOpen: (kind: OpenScheduleKind) => {
        void openSchedule(kind);
        if (kind === "patching") void refreshJobExcelEdits();
      },
      onClose: () => {
        void closeSchedule();
      },
      onPlaceOnSheet: () => {
        void placeOpenScheduleOnSheet();
      },
      onShowPatchingSheet: () => {
        void showPatchingSheet();
      },
      onPrintSet: (target: string, on: boolean) => {
        void setScheduleInSet(target, on);
      },
      onPrintView: (target: string, view: TableView | null) => {
        void setTableView(target, view);
      },
      onApplyJobExcel: () => {
        void applyJobPatchingExcel();
      },
      onExportXlsx: () => {
        void exportScheduleXlsx();
      },
      onExportAllXlsx: () => {
        void exportAllSchedulesXlsx();
      },
      onCopy: () => {
        void copySchedule();
      },
      onPaste: () => {
        void startPasteSchedule();
      },
      onImportXlsx: (file: File) => {
        void importScheduleXlsx(file);
      },
      onFillRooms: () => {
        void fillRoomsFromPlan();
      },
      onPutOnSheets: () => {
        void putScheduleOnSheets();
      },
      onSyncPick: (deviceId: string) => {
        showDevice(deviceId);
      },
      customDocument: () => state.document,
      onCustomEdit: (action: GridEditAction) => void commitTableActions([action]),
      onLaborEdit: (action: GridEditAction) => void commitTableActions([action]),
      onLaborSave: () => void saveLaborForLaterJobs(),
    };
    bindScheduleView(scheduleViewInput);
    bindScheduleDockNow = (dock) => bindScheduleView({ ...scheduleViewInput, root: dock });
    // The Schedules list is a paint slot; a patch that swaps it binds its cards again.
    onSlotPatched("schedules-list", (root) => {
      bindScheduleView({ ...scheduleViewInput, root });
    });
    onSlotPatched("schedule-sync", (root) => bindSyncLine(root, scheduleViewInput.onSyncPick));
  }
  mountScheduleGrid({
    slot: document.querySelector<HTMLElement>("[data-schedule-grid-slot]"),
    document: state.document,
    kind: state.document?.scheduleView ?? null,
    handlers: scheduleGridHandlers,
  });

  bindClashSlot(document);
  bindPasteSlot(document);

  bindDeleteDialog(document);

  document.querySelector("[data-duplicate-sheet]")?.addEventListener("click", () => {
    closeChromeMenus();
    openDuplicatePrompt();
  });
  bindDuplicateSlot(document);
}

function readField(id: string): string {
  const field = document.querySelector(`#${id}`);
  return field instanceof HTMLInputElement ? field.value : "";
}

/**
 * A save waits for the frame that shows the edit. Its writing (the job read
 * into JSON, and on the test site the in-page server's parse and store) ran in
 * the same task as the edit, 40 to 60 ms the eye waited on before a dropped
 * riser closet began to settle (2026-10-21). The Saved dot says "saving" from
 * the start, and a page being left writes at once.
 */
let leavingPage = false;
/** Saves waiting for their frame; a page being left has no next frame, so they go at once. */
const waitingForPaint = new Set<() => void>();
function afterPaint(frame = true, ms = 0): Promise<void> {
  return new Promise((resolve) => {
    if (leavingPage || typeof requestAnimationFrame !== "function" || document.hidden) {
      resolve();
      return;
    }
    const go = (): void => {
      waitingForPaint.delete(go);
      resolve();
    };
    waitingForPaint.add(go);
    if (frame) requestAnimationFrame(() => window.setTimeout(go, 0));
    else window.setTimeout(go, ms);
  });
}

async function persistOpen(okPrefix: string, waitForCommit = false): Promise<PlotResponse | null> {
  const release = holdSaving();
  const run = persistChain.then(() => afterPaint()).then(() => writeOpen(okPrefix, waitForCommit)).finally(release);
  persistChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/**
 * Save now (Ctrl+S or Menu > Save now): write the open job and stay in it (#579).
 * Flushes any queued field-save timer and closes an open File menu without leaving the job.
 */
function saveNow(): void {
  if (!state.document || !state.openPath || state.busy) {
    return;
  }
  if (fieldSaveTimer !== undefined) {
    window.clearTimeout(fieldSaveTimer);
    fieldSaveTimer = undefined;
  }
  if (state.chrome.file) {
    closeChromeMenus();
  }
  void persistOpen("Saved").finally(() => {
    render();
  });
}

/**
 * Writes an undo, redo or History jump. A step that changes the Project's name
 * takes the file with it, as the rename did (critique 6, leftover b), so the
 * job folder never keeps a name he backed out of. A file that never followed
 * the name (a copy, a hand-named file) is left where it is.
 */
async function persistStep(before: PlotDocument | null, okPrefix: string): Promise<void> {
  // Queued behind any save or rename in flight, so a quick redo after an undo
  // reads the file name the undo left, not the one it was moving away from.
  const release = holdSaving();
  const run = persistChain.then(() => afterPaint()).then(() => writeStep(before, okPrefix)).finally(release);
  persistChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** The job on the desk as the file holds it, from the last write. */
let wroteLast: PlotDocument | null = null;

/**
 * Holds a write until the hand rests, a few seconds at most. An undo's write reads the whole job, 130 ms on the
 * 24-page sample, and a second Ctrl+Z a moment later waited for it. A page being left does not wait.
 */
const STEP_REST_MS = 500;
async function handAtRest(): Promise<void> {
  const asked = performance.now();
  while (!leavingPage && !document.hidden && performance.now() - handAt < STEP_REST_MS && performance.now() - asked < SAVE_WAIT_MAX_MS) await afterPaint(false, 40);
}

async function writeStep(before: PlotDocument | null, okPrefix: string): Promise<void> {
  // What the paint put off, a turn at a time, so the next Ctrl+Z waits for one part and not for all of them.
  await handAtRest();
  // Presses that follow each other wait here together: the first write holds them all.
  if (before && state.document && state.document === wroteLast && before.project.name === state.document.project.name) return setStatus(okPrefix, "ok");
  const stepped = state.document;
  while (stepPaint && !leavingPage && !pagesLate && stepped && state.document === stepped && warmNextSetSchedule(stepped)) await afterPaint(false);
  stepPaint = false;
  if (settleLatePagesAndCard(true)) render();
  const now = state.document;
  const path = state.openPath;
  const followed = before && path ? fileNameFromRelativePath(path).toLowerCase() === `${before.project.name.trim()}.plt`.toLowerCase() : false;
  if (!now || !path || !before || !followed || before.project.name === now.project.name) {
    await writeOpen(okPrefix);
    return;
  }
  try {
    const saved = await guardedRename({ path, name: now.project.name, document: withLastOpenSheet(now) });
    if (!saved?.document) {
      return;
    }
    if (state.document === now) {
      state.document = saved.document;
    }
    state.openPath = saved.path;
    state.projectName = saved.document.project.name;
    // Done: the menu shuts, as a menu does after its command (the toast says the new name).
    closeChromeMenus();
    jobExcelEdits = saved.excelKept === true;
    writeSession();
    const renamed = `${/^(Undo|Undid)/.test(okPrefix) ? "Renamed the file back to" : "Renamed the file to"} ${fileNameFromRelativePath(saved.path)}`;
    // The job's Excel moved with the file; edits he has not applied stay and the notice offers Apply.
    setStatus(saved.notice ? `${renamed}. ${saved.notice}` : renamed, "ok", null, saved.notice ? { label: "Apply", run: () => void applyJobPatchingExcel() } : null);
    await refreshAllPlots({ quiet: true });
  } catch (error) {
    // The old name is taken by another job now: keep this file, save the step.
    setStatus(`${error instanceof Error ? error.message : "Plot can't rename the file"} The file keeps its name.`, "error");
    await writeOpen(okPrefix);
  }
}

/**
 * Stamps the Sheet on the desk into the document so a fresh session that opens
 * this PLT lands back on it instead of the empty desk.
 */
function withLastOpenSheet(document: PlotDocument): PlotDocument {
  const stamped = withActivity(applyAction({ document, action: { type: "setLastOpenSheet", sheetId: state.selectedSheetId } }));
  return withViewportViews(stamped);
}

/** Stamps each main Viewport's view into the document, as AutoCAD keeps a viewport's view in the drawing. */
function withViewportViews(document: PlotDocument): PlotDocument {
  return applyAction({ document, action: { type: "setViewportViews", views: mainViewportViews() } });
}

/** When the job on the desk was opened, on the clock `handAt` reads. */
let jobOpenedAt = 0;
/** Whether this page load has taken a job's saved Viewport views yet. */
let viewsSeeded = false;
let viewSaveTimer: number | undefined;

/**
 * A zoom or pan inside a Viewport is kept in the job a moment after it
 * settles, so a reload shows the same view (Oct 20 complaints walk,
 * 2026-10-21). Only when the view really differs from the one saved.
 */
/**
 * AutoCAD's viewport: he left a floor plan's unlocked Viewport with the plan zoomed or panned, so
 * that view is what prints now. One undo step; the scale button and title block read the new scale.
 */
onPlanViewLeft((sheetId, cam) => {
  if (!state.document || !findSheet(state.document, sheetId)) {
    render();
    return;
  }
  try {
    state.document = applyTracked({ document: state.document, action: { type: "setPlanView", sheetId, zoom: cam.zoom, xIn: cam.xIn, yIn: cam.yIn } });
    saveSoon("Saved");
    const sheet = findSheet(state.document, sheetId);
    const scale = sheet ? deskScaleLabel(sheet, state.document.printPaper, false) : "";
    const near = scale && scale !== "None" ? nearestStandardScale(scale) : null;
    if (near) {
      // An odd scale from a wheel roll: one press puts the nearest standard one back, round the same spot.
      setStatus(`The Viewport prints as you left it, at ${scale}`, "ok", null, {
        label: `Use ${near.label}`,
        run: () => {
          if (!state.document) return;
          try {
            // The view he left is already kept; this step scales it again round the Viewport's middle.
            const here = findSheet(state.document, sheetId);
            const box = here ? viewportBoxInches(here) : { w: 0, h: 0 };
            const k = near.factor;
            state.document = applyTracked({ document: state.document, action: { type: "setPlanView", sheetId, zoom: k, xIn: (box.w / 2) * (1 - k), yIn: (box.h / 2) * (1 - k) } });
            saveSoon("Saved");
            const now = findSheet(state.document, sheetId);
            setStatus(`The Viewport prints at ${now ? deskScaleLabel(now, state.document.printPaper, false) : near.label}`);
          } catch (error) {
            setStatus(error instanceof Error ? error.message : "Plot can't set that scale", "error");
          }
          render();
        },
      });
    } else setStatus(scale && scale !== "None" ? `The Viewport prints as you left it, at ${scale}` : "The Viewport prints as you left it");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't keep that view", "error");
  }
  render();
});

/** The view lock the Viewport strip offers: only on a floor plan's main view, which is what prints. An added view's zoom is for working, and its own card has its lock. */
provideViewLock(() => {
  const sheet = selectedSheet();
  if (!sheet || !viewCommits(sheet) || liveExtraViewport(sheet)) return null;
  return { sheetId: sheet.id, locked: sheet.viewLocked === true };
});

onViewportViewMoved(() => {
  window.clearTimeout(viewSaveTimer);
  viewSaveTimer = window.setTimeout(() => {
    viewSaveTimer = undefined;
    if (!state.document || !state.openPath) return;
    if (withViewportViews(state.document) === state.document) return;
    // The view a job opens to is Plot's own fit, not his: it is kept with his next edit, and opening
    // a job to look at it does not write the file (2026-11-12).
    if (pressAt < jobOpenedAt) return;
    saveSoon("Saved");
  }, 800);
});

async function writeOpen(okPrefix: string, waitForCommit = false): Promise<PlotResponse | null> {
  if (!state.document || !state.openPath) {
    return null;
  }
  // The file never holds pages a quick edit left unworked.
  if (settleLatePagesAndCard()) render();
  state.document = withLastOpenSheet(state.document);
  const documentAtSave = state.document;
  const pathAtSave = state.openPath;
  // Until this write is answered, nobody knows what the file holds.
  wroteLast = null;
  // Stale base, no server, read-only tab: the guard says so and keeps the changes.
  const saved = await guardedSave({
    jobFolder: state.jobFolder,
    fileName: fileNameFromRelativePath(pathAtSave),
    document: documentAtSave,
    ...(waitForCommit || hostedPlot() ? { waitForCommit: true } : {}),
  });
  if (!saved) {
    return null;
  }
  const reply: PlotResponse = { document: saved.document ?? documentAtSave, path: saved.path };
  if (state.document !== documentAtSave || state.openPath !== pathAtSave) {
    return reply;
  }
  state.document = reply.document;
  // Here only: an edit made while the write was on its way left above, and is not in the file.
  wroteLast = state.document;
  state.openPath = saved.path;
  jobExcelEdits = saved.excelKept === true;
  if (hostedPlot() && state.document.project.suite) void sendShared(true);
  writeSession();
  // An active visible toast (an action step or explanatory hint) stays through background save: "Saved" shows in the Saved dot already.
  if (!saved.notice && okPrefix === "Saved" && (toastAction || (state.status && toastWorthy(state.status, state.statusKind)))) return reply;
  // The job Excel's notice carries its Apply: the Patching Schedule keeps that step in its More menu.
  setStatus(saved.notice ?? okPrefix, "ok", null, saved.notice ? { label: "Apply", run: () => void applyJobPatchingExcel() } : null);
  return reply;
}

function openPrintPrompt(): void {
  settleLatePages();
  if (!state.document) {
    setStatus("Open or create a Project before you Issue", "error");
    render();
    return;
  }
  // The hint names the file Issue writes: the open PLT's name, else the Project's (bughunt 31).
  const fileStem = (!hostedPlot() && state.openPath ? fileNameFromRelativePath(state.openPath) : state.document.project.name).replace(/\.(plt|pdf)$/i, "").trim();
  state.printPrompt = { ...printPromptFrom(state.document), ...(fileStem ? { fileStem } : {}) };
  // On a phone the File drawer it came from would stay open behind it, its edge at the dialog's side (UI audit 39).
  closePhoneDrawer();
  render();
  // Read the plans while the box is read, so Issue does not start with ten seconds of "Reading the plans…".
  const document = state.document;
  setTimeout(() => {
    if (!state.printPrompt || state.document !== document) return;
    void roomsForBlankLocations(document)
      .catch(() => [])
      .then(() => warmIssueReads(document))
      .catch(() => undefined);
  }, 400);
}

function closePrintPrompt(): void {
  state.printPrompt = null;
  render();
}

async function confirmPrint(): Promise<void> {
  if (!state.document || !state.printPrompt) {
    return;
  }
  const prompt = state.printPrompt;
  try {
    state.busy = true;
    render();
    await sayIssueStep("Reading the plans…");
    state.document = await withNotesSettled(state.document);
    state.document = applyTracked({
      document: state.document,
      action: { type: "setPatchingTableStyle", style: styleFromPrompt(prompt) },
    });
    const scope: PrintScope = scopeFromPrompt({
      ...prompt,
      pageCount: state.document ? printPromptFrom(state.document).pageCount : prompt.pageCount,
    });
    state.document = applyTracked({
      document: state.document,
      action: { type: "issueSet", scope },
    });
    // Recording the issue gives the Drawing List its X column and every title
    // block its revision row before the pages are drawn (front-of-set decision 5).
    if (prompt.record && prompt.revNumber !== undefined) {
      const inScope = issuedSheetsInScope(state.document, scope).map((sheet) => sheet.id);
      state.document = applyTracked({
        document: state.document,
        action: { type: "recordIssue", issue: { ...issueRecordOf(prompt as RecordFields), sheetIds: inScope } },
      });
    }
    // The paper says what the Schedule shows: a blank Location prints the room
    // the plan names, not the Sheet number (round 7 review).
    await sayIssueStep("Reading the plans…");
    const rooms = await roomsForBlankLocations(state.document).catch(stopIfUnloaded);
    // A locked page's copy of the job fills its blank Locations the same way (slice 13).
    const printed = withLockedCopies(withRoomsFilled(state.document, rooms), (copy) => withRoomsFilled(copy, rooms));
    await Promise.all([vendorArtReady(), loadArt()]);
    const drawn = await renderIssuePdf(printed, scope, (done, total) => sayIssueStep(done < total ? `Page ${done + 1} of ${total}…` : "Putting the plans in…"));
    // The set goes out packed (pdf-pack.ts): the same pages, a fraction of the size to email.
    const bytes = await packPdf(drawn);
    const inspection = inspectIssuePdf(bytes);
    // The count names Sheets; the Drawing List's Attached PDFs ride at the end of a whole set (slice 19).
    const extra = scope.kind === "all" ? attachedPageCount(state.document.front?.attachments) : 0;
    const issuedWords = (pages: number): string => `${sheetCountOnPaper(pages - extra, prompt.paper)}${extra > 0 ? ` and ${extra} attached page${extra === 1 ? "" : "s"}` : ""}`;
    const revision = prompt.record ? (prompt.revNumber ?? "").trim() || null : null;
    const fileName = issuedPdfName(!hostedPlot() && state.openPath ? fileNameFromRelativePath(state.openPath) : state.document.project.name, revision);
    downloadBytes(bytes, fileName, "application/pdf");
    // "Lock the pages that went out" (slice 13): each keeps the drawing that just printed.
    if (prompt.lockOut) {
      const out = issuedSheetsInScope(state.document, scope).filter((sheet) => canLock(sheet) && !isLocked(sheet)).map((sheet) => sheet.id);
      if (out.length > 0) state.document = applyTracked({ document: state.document, action: { type: "lockPages", sheetIds: out, ...(revision ? { revision } : {}) } });
    }
    // The recorded issue is part of the job: save it with the PLT now, so a
    // refresh or a reopen still shows its Drawing List column.
    if (state.openPath && (prompt.record || prompt.lockOut)) {
      await persistOpen("Saved the issue");
    }
    if (state.openPath) {
      try {
        await sayIssueStep("Saving to the job folder…");
        const issued = await saveIssuedPdf(bytes, fileName, { document: printed, scope });
        // The copy in the job folder is the one that counts: Open PDF shows that
        // file, and the toast stays long enough to press it (critique 6, finding 9).
        setStatus(
          `Issued ${issuedWords(issued.pageCount)} · ${issued.path.split(/[\\/]/).pop() ?? issued.path}`,
          "ok",
          null,
          { label: "Open PDF", run: () => window.open(`/api/plots/pdf?path=${encodeURIComponent(issued.path)}`, "_blank", "noopener") },
        );
      } catch {
        setStatus(`Issued ${issuedWords(inspection.pageCount)} (download)`);
      }
    } else {
      setStatus(`Issued ${issuedWords(inspection.pageCount)} from the unsaved Project`);
    }
    state.printPrompt = null;
  } catch (error) {
    const message = error instanceof Error ? plainLoadWords(error.message) : "Plot can't Issue that PDF";
    // The open dialog says it in red above Issue PDF; a toast behind the dialog
    // would only peek out from under it (UI audit 28).
    if (state.printPrompt) {
      state.printPrompt = { ...state.printPrompt, error: message };
    } else {
      setStatus(message, "error");
    }
  } finally {
    state.busy = false;
    render();
  }
}

/** One Sheet as its draft PDF prints it, rooms filled as Issue fills them. Nothing is recorded. */
async function draftOf(job: PlotDocument, sheetId: string): Promise<{ printed: PlotDocument; bytes: Uint8Array }> {
  const doc = await withNotesSettled(job);
  const rooms = await roomsForBlankLocations(doc).catch(stopIfUnloaded);
  const printed = withLockedCopies(withRoomsFilled(doc, rooms), (copy) => withRoomsFilled(copy, rooms));
  await Promise.all([vendorArtReady(), loadArt()]);
  return { printed, bytes: await renderDraftPdf(printed, sheetId) };
}

/**
 * "Print this draft" (slice 19): one Sheet to its own PDF, marked "DRAFT —
 * NOT FOR CONSTRUCTION" in its title block. Nothing is recorded and no count
 * changes; the job folder keeps a copy, as Issue's does.
 */
async function printDraft(sheetId: string): Promise<void> {
  const doc = state.document;
  const sheet = doc ? findSheet(doc, sheetId) : undefined;
  if (!doc || !sheet || state.busy) return;
  const number = drawingNumber(sheetId);
  try {
    state.busy = true;
    setStatus(`Printing ${number} as a draft`);
    render();
    const { printed, bytes: drawn } = await draftOf(doc, sheetId);
    const bytes = await packPdf(drawn);
    const fileName = draftPdfName(state.openPath ? fileNameFromRelativePath(state.openPath) : doc.project.name, sheetId);
    downloadBytes(bytes, fileName, "application/pdf");
    if (!state.openPath) {
      setStatus(`Printed ${number} as a draft from the unsaved Project`);
      return;
    }
    try {
      const saved = await saveIssuedPdf(bytes, fileName, { document: printed, draftSheetId: sheetId });
      const name = saved.path.split(/[\/]/).pop() ?? saved.path;
      setStatus(`Printed ${number} as a draft · ${name}`, "ok", null, { label: "Open PDF", run: () => window.open(`/api/plots/pdf?path=${encodeURIComponent(saved.path)}`, "_blank", "noopener") });
    } catch {
      setStatus(`Printed ${number} as a draft (download)`);
    }
  } catch (error) {
    setStatus(error instanceof Error ? plainLoadWords(error.message) : "Plot can't print that draft", "error");
  } finally {
    state.busy = false;
    render();
  }
}

async function flushPendingFieldSave(): Promise<void> {
  if (fieldSaveTimer === undefined) {
    return;
  }
  window.clearTimeout(fieldSaveTimer);
  fieldSaveTimer = undefined;
  await persistOpen("Saved title block");
}

function isTextField(field: string): field is TitleBlockTextField {
  return (TITLE_BLOCK_TEXT_FIELDS as readonly string[]).includes(field);
}

async function editField(field: string, value: string): Promise<void> {
  if (field === "jobNumber" && state.document) {
    // The job number is the set's: typed in any Sheet's title block, it changes every Sheet and the cover.
    if (frontOf(state.document).jobNumber === value.trim()) return;
    try {
      typeIntoField("field:jobNumber", { type: "editFront", edit: { field: "jobNumber", value } }, "Change the job number");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "That job number could not be used", "error");
      return;
    }
    window.clearTimeout(fieldSaveTimer);
    fieldSaveTimer = window.setTimeout(() => {
      fieldSaveTimer = undefined;
      void persistOpen("Saved title block");
    }, 280);
    return;
  }
  if (!state.selectedSheetId || !isTextField(field)) {
    return;
  }
  const edit: TitleBlockEdit = { field, value } as Extract<TitleBlockEdit, { field: TitleBlockTextField }>;
  window.clearTimeout(fieldSaveTimer);
  typeIntoField(`field:${field}`, { type: "editTitleBlockField", sheetId: state.selectedSheetId, edit });
  fieldSaveTimer = window.setTimeout(() => {
    fieldSaveTimer = undefined;
    void persistOpen("Saved title block");
  }, 280);
}

async function editRevision(row: number, column: string, value: string): Promise<void> {
  if (!state.selectedSheetId || !state.document) {
    return;
  }
  if (column !== "number" && column !== "date" && column !== "description" && column !== "by") {
    return;
  }
  // The row is read from the set's issues (slice 14): typing in it edits the issue on every Sheet.
  try {
    typeIntoField(`revision:${row}:${column}`, { type: "editSheetRevision", sheetId: state.selectedSheetId, slot: row, column, value });
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "That revision change could not be made", "error");
    return;
  }
  window.clearTimeout(fieldSaveTimer);
  fieldSaveTimer = window.setTimeout(() => {
    fieldSaveTimer = undefined;
    void persistOpen("Saved title block");
  }, 280);
}

async function editForRecord(value: boolean): Promise<void> {
  if (!state.selectedSheetId || !state.document) {
    return;
  }
  state.document = applyTracked({
    document: state.document,
    action: { type: "editTitleBlockField", sheetId: state.selectedSheetId, edit: { field: "forRecord", value } },
  });
  render();
  await persistOpen("Saved title block");
  render();
}

document.addEventListener("change", (event) => {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || !field.dataset.customBlockFile) return;
  const file = field.files?.[0];
  field.value = "";
  const before = state.document;
  const pathAtStart = state.openPath;
  if (!file || !before || blocksEdits()) return;
  void (async () => {
    try {
      const actions = field.dataset.customBlockFile === "image"
        ? [await imageBlock(file, file.name.replace(/\.[^.]+$/, "") || "Image")]
        : await importBlockFile(file, [], undefined, before.stencil.blocks.map((block) => block.name));
      // The same job with the same Blocks: a save or a Tag settling in between is no reason to refuse.
      if (!state.document || state.openPath !== pathAtStart || state.document.stencil.blocks !== before.stencil.blocks || blocksEdits()) throw new Error("The job changed. Pick the file again.");
      if (runSheetEdit(actions, "Import Blocks", importedWords(actions))) showImported(actions);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not import blocks.", "error");
      render();
    }
  })();
});

let fileImportActive = false;
/** From this size a PDF takes long enough to read that the desk says so (about a second on a laptop). */
const BIG_PLAN_BYTES = 2 * 1024 * 1024;

async function placeUnderlay(file: File, dropped?: DropSpot): Promise<void> {
  if (!state.document || !state.selectedSheetId || fileImportActive || blocksEdits()) return;
  const sheetIdAtStart = state.selectedSheetId;
  const documentAtStart = state.document;
  const pathAtStart = state.openPath;
  // Still on the same Page of the same job. Plot writes to the job by itself too (where each Tag settled just after
  // the job opened, the view stamped by a save): a plan that took over a second to read was refused for that.
  // What is placed goes on the job as it stands then, so nothing done in between is lost.
  const checkTarget = () => {
    if (!state.document || state.openPath !== pathAtStart || state.selectedSheetId !== sheetIdAtStart || !findSheet(state.document, sheetIdAtStart) || blocksEdits()) {
      throw new Error("The job or sheet changed. Pick the file again.");
    }
  };
  // What a slow place is doing stays up until it ends: a 99 MB plan went quiet for 10 s after Keep. It steps
  // aside while a question is open.
  let busySays = "";
  const busy = (words: "Reading" | "Placing" | null) => {
    if (!words) {
      if (busySays && state.status === busySays) clearStatus();
      busySays = "";
      return;
    }
    setStatus(`${words} ${file.name}…`, "ok", null, null, 600_000);
    busySays = state.status;
    render();
  };
  // A Visio drawing goes on as a PDF: the page question still names the file he picked.
  const pickedName = file.name;
  fileImportActive = true;
  try {
    if (!file.size) throw new Error("That file is empty.");
    const route = await fileRoute(file);
    checkTarget();
    const onto = findSheet(documentAtStart, sheetIdAtStart);
    const madeByPlot = onto !== undefined && onto.kind !== "cover" && isGeneratedPage(documentAtStart, onto);
    if (dropped && madeByPlot && (route === "plan" || route === "visio-plan")) {
      throw new Error("Plot draws this Page from your job. Open a plan Page, or add one, and drop the floor plan there.");
    }
    if (route === "table") {
      const { sheets, pick } = await readTabularSheets(file.name, new Uint8Array(await file.arrayBuffer()));
      checkTarget();
      let title = file.name.replace(/\.[^.]+$/, "");
      const section = documentAtStart.sections.find((item) => item.letter === "G")
        ?? documentAtStart.sections.find((item) => item.sheets.some((sheet) => sheet.id === sheetIdAtStart));
      if (!section) throw new Error("Add a section before importing data.");
      // Worked out again on Import, from the job as it stands then.
      let steps = (_document: PlotDocument): ImportStep[] => [];
      await showTabularImport(file.name, sheets, pick, ({ sheet, ...options }) => {
        // A schedule takes its sheet's name when the workbook has several.
        if (sheets.length > 1) title = sheet;
        const planOf = (document: PlotDocument) => planTabularImport({ document, title, section: section.letter, ...options });
        steps = (document) => planOf(document).actions;
        return planOf(state.document ?? documentAtStart);
      }, async () => {
        checkTarget();
        closeFieldSession();
        const now = state.document ?? documentAtStart;
        const next = applyTabularSteps(now, steps(now));
        if (next !== now) {
          history.checkpoint({ document: next, label: `Import ${title}`, pickBefore: now.selection });
          state.document = next;
        }
        render();
        await persistOpen("Imported data");
      });
      render();
      return;
    }
    if (route === "visio-stencil") {
      const actions = await importBlockFile(file, [], undefined, documentAtStart.stencil.blocks.map((block) => block.name));
      checkTarget();
      if (runSheetEdit(actions, "Import Visio stencil", importedWords(actions))) showImported(actions);
      return;
    }
    if (route === "visio-plan") {
      const { readVisio } = await import("./document/visio-read.ts");
      const { visioPagesPdf } = await import("./document/visio-page-import.ts");
      busy("Reading");
      // Let the words show before the drawing takes the page for a second or two.
      await new Promise((done) => setTimeout(done, 30));
      const { pages, masters } = readVisio(new Uint8Array(await file.arrayBuffer()), file.name);
      if (!pages.length) throw new Error("The Visio drawing has no pages.");
      const pdf = await visioPagesPdf(pages, masters);
      busy(null);
      file = new File([new Uint8Array(pdf)], file.name.replace(/\.vsdx$/i, ".pdf"), { type: "application/pdf" });
    }
    const asPicked = file;
    if (route === "image") file = await normalizePlanImage(file);
    checkTarget();
    // Visio, AutoCAD: a picture let go over a drawing is a picture on it. Only an empty Page takes it as its floor plan;
    // it covered a riser or a schedule, and on a plan it asked about the scale of "the new page".
    if (dropped && route === "image" && file.type !== "image/svg+xml" && onto && onto.kind !== "cover" && (onto.viewport.underlay || madeByPlot)) {
      await placePicture(asPicked, dropped);
      return;
    }
    if (route === "image" && file.type === "image/svg+xml") {
      const said = await importSvg(file);
      if (said) setStatus(said.words, said.tone ?? "ok");
      render();
      return;
    }
    if (findSheet(documentAtStart, sheetIdAtStart)?.kind === "cover") {
      await putCoverPicture(file);
      return;
    }
    // A DXF or DWG goes on as a PDF of its lines (sheet/dxf-plan.ts); everything after treats it as a PDF plan.
    let dxfNote = "";
    const cad = isDxfFile(file) || isDwgFile(file);
    // A big PDF takes a few seconds to read: say so, or the desk looks as if the drop did nothing.
    const slow = cad || file.size > BIG_PLAN_BYTES;
    if (slow) busy("Reading");
    if (cad) ({ file, note: dxfNote } = await openDxfPlan(file));
    checkTarget();
    const before = findSheet(state.document, state.selectedSheetId);
    // A many-page PDF asks which page; a page of another size asks about the scale (audit 6).
    const paperSize = state.document?.printPaper === "ansiB" ? "half" : "arch-d";
    // An empty plan Page takes the whole PDF, or the pages he ticks: the first here, the rest on new Pages (KAL-1067).
    let several = false;
    const many = before?.kind === "plan" && !before.viewport.underlay ? async (whole: PlaceUnderlayInput, picks: readonly PagePick[]) => {
      several = true;
      await placePdfPages(whole, picks, before, paperSize, checkTarget);
    } : undefined;
    const source = await prepareUnderlay(file, before?.viewport.underlay ?? null, before ? viewportBoxInches(before) : undefined, paperSize, cad, slow ? busy : undefined, pickedName, many);
    if (several) return;
    if (!source || !state.document || !state.selectedSheetId) {
      setStatus(before?.viewport.underlay ? "Kept the floor plan as it was" : "No floor plan placed");
      render();
      return;
    }
    // The plan's own line tone, measured once here: a plan that is not black then fades to the gray a black one does (underlay-display.ts).
    const oldPlan = before?.viewport.underlay;
    const carriedClip = oldPlan?.clip && sameUnderlaySize(oldPlan.source, { width: source.sourceWidth, height: source.sourceHeight }) ? oldPlan.clip : null;
    // The same look tells a photo from a line drawing: an aerial goes in as Photo, not as one flat gray.
    const measured = source.levels === undefined ? await measureOfPlaceInput(source, carriedClip) : undefined;
    const levels = source.levels ?? measured?.levels;
    const photo = measured?.look === "photo";
    if (!state.document || !state.selectedSheetId) {
      return;
    }
    checkTarget();
    const target = findSheet(state.document, state.selectedSheetId);
    const paper = target ? { ...target.template.paper } : null;
    const titleBlock = target?.titleBlock;
    state.document = applyTracked({
      document: state.document,
      action: { type: "placeUnderlay", sheetId: state.selectedSheetId, ...source, ...(levels ? { levels } : {}), ...(photo ? { tone: "photo" as const } : {}) },
    });
    // Placed at a standard scale: lock the view as Set the scale does, so a
    // wheel tick to look closer never prints 1" = 22'-5 3/8" (KAL-798).
    const atScale = source.placeAt ? findSheet(state.document, state.selectedSheetId) : undefined;
    if (atScale && viewCommits(atScale) && atScale.viewport.drawingScale && atScale.viewLocked !== true) {
      state.document = applyTracked({ document: state.document, action: { type: "setViewLocked", sheetId: atScale.id, on: true }, policy: "skip" });
    }
    // A Page still on its default title takes the picked page's bookmark name ("Bell Oaks 2nd Fl"),
    // so he doesn't retype what the PDF already says (real-user audit, Nov 17). A typed title stays.
    const picked = lastPickedPageTitle();
    const named = findSheet(state.document, state.selectedSheetId);
    if (picked && named?.kind === "plan" && typeof named.buildingFloor === "number" && (named.titleBlock.drawingTitle || named.name) === floorPlanTitle(named.buildingFloor)) {
      state.document = applyTracked({ document: state.document, action: { type: "editTitleBlockField", sheetId: named.id, edit: { field: "drawingTitle", value: picked } }, policy: "skip" });
    }
    const after = findSheet(state.document, state.selectedSheetId);
    if (paper && after && (after.template.paper.widthIn !== paper.widthIn || after.template.paper.heightIn !== paper.heightIn)) {
      throw new Error("Placing an Underlay must not move the paper");
    }
    if (titleBlock && after && after.titleBlock !== titleBlock && JSON.stringify(after.titleBlock) !== JSON.stringify(titleBlock)) {
      throw new Error("Placing an Underlay must not move the title block");
    }
    state.focus = "viewport";
    render();
    await persistOpen("Placed Underlay");
    const page = (source.pageCount ?? 1) > 1 ? ` page ${source.page}` : "";
    // A kept scale is news; a plain place shows on the canvas (Rayon shows no toast).
    const placed = source.placeAt
      ? `Placed ${source.fileName}${page} at ${source.placeAt.label}`
      : before?.viewport.underlay && after?.viewport.drawingScale
        ? `Drawing Scale ${after.viewport.drawingScale} kept for ${source.fileName}${page}${source.turned ? ", rotated like the plan it replaced" : ""}`
        : `Placed ${source.fileName}${page} on ${state.selectedSheetId}`;
    // "Placed …" stays quiet (Rayon shows no toast); what Plot read from a DXF is news.
    setStatus(dxfNote || placed);
    // A re-issued background: mark where it differs from the plan it replaced (sheet/plan-changes.ts).
    const sheetId = state.selectedSheetId;
    const newPlan = after?.viewport.underlay;
    clearPlanChanges();
    if (oldPlan && newPlan && sheetId) {
      const compared = await comparePlans(oldPlan, newPlan);
      const now = state.document ? findSheet(state.document, sheetId) : undefined;
      if (compared && state.document && now?.viewport.underlay === newPlan) {
        // The re-plot moved the whole drawing on its page: offer to slide it back under the Blocks (sheet/plan-changes.ts).
        const lineUp = compared.kind !== "other" && compared.shift ? lineUpPlanAction(sheetId, newPlan, compared.shift) : null;
        if (compared.kind === "same") {
          setStatus(lineUp ? `${source.fileName}${page} draws the same plan, moved ${lineUp.moved} on its page` : `${source.fileName}${page} draws the same plan as the one it replaced`, "ok", null, lineUp?.action ?? null);
        } else if (compared.kind === "changed" && lineUp) {
          showPlanChanges(sheetId, newPlan, compared.boxes, compared.ink);
          const places = `${compared.boxes.length} ${compared.boxes.length === 1 ? "place" : "places"}`;
          setStatus(`The new plan's drawing moved ${lineUp.moved} on its page, and it differs in ${places}. Line it up so your Blocks sit on it again.`, "ok", null, lineUp.action);
        } else if (compared.kind === "changed") {
          showPlanChanges(sheetId, newPlan, compared.boxes, compared.ink);
          const at = devicesAtPlanChanges(state.document.devices.flatMap((device) => (device.placement.kind === "placed" && device.placement.sheetId === sheetId ? [{ id: device.id, placement: device.placement }] : [])), compared.boxes, newPlan.placement);
          const places = `${compared.boxes.length} ${compared.boxes.length === 1 ? "place" : "places"}`;
          const ids = at.map((device) => device.id);
          setStatus(
            ids.length > 0 ? `The new plan differs in ${places}: red is gone, blue is new. ${ids.length} ${ids.length === 1 ? "Block sits" : "Blocks sit"} where it changed.` : `The new plan differs in ${places}: red is gone, blue is new. No Block sits where it changed.`,
            "ok",
            null,
            ids.length > 0 ? { label: ids.length === 1 ? "Pick it" : "Pick them", run: () => { if (!state.document) return; if (sheetId !== state.selectedSheetId) openSheet(sheetId); state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId, items: ids.map((id) => ({ kind: "device" as const, id })) } }); syncSelectedDevice(); render(); } } : null,
          );
        }
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Plot can't place that Underlay";
    setStatus(message, "error");
  } finally {
    busy(null);
    fileImportActive = false;
  }
  render();
}

/** Several pages of one PDF, each on a Page of its own, as one undo step. */
async function placePdfPages(source: PlaceUnderlayInput, picks: readonly PagePick[], sheet: Sheet, paper: "half" | "arch-d", checkTarget: () => void): Promise<void> {
  const says = (done: number) => { setStatus(`Importing page ${done} of ${picks.length}…`, "ok", null, null, 600_000); render(); };
  const pages = await readPdfPages(source, picks, viewportBoxInches(sheet), paper, says);
  checkTarget();
  if (!state.document) return;
  closeFieldSession();
  const put = putPagesIn(state.document, sheet.id, pages);
  history.checkpoint({ document: put.document, label: `Import ${pages.length} pages` });
  state.document = put.document;
  state.focus = "sheet";
  render();
  await persistOpen("Imported pages");
  setStatus(`Imported ${pagesInWords(put.sheetIds)}`, "ok");
}

/**
 * "Line it up": the new plan's drawing sits `shift` (fractions of its page)
 * off the old one's, so slide the plan back by that much and every Block lands
 * on its wall again. One undo step, the same Move plan the drag makes.
 */
function lineUpPlanAction(sheetId: string, plan: Underlay, shift: { readonly x: number; readonly y: number }): { moved: string; action: { label: string; run: () => void } } {
  const xIn = -shift.x * plan.placement.widthIn;
  const yIn = -shift.y * plan.placement.heightIn;
  // "On its page" is the PDF's own page, not the plan at the size the Sheet shows it.
  const inches = plan.source.kind === "pdf" ? Math.hypot(shift.x * plan.source.width, shift.y * plan.source.height) / 72 : Math.hypot(xIn, yIn);
  const moved = inches >= 0.1 ? `${inches.toFixed(1)} in` : "a little";
  return {
    moved,
    action: {
      label: "Line it up",
      run: () => {
        if (!state.document) return;
        if (sheetId !== state.selectedSheetId) openSheet(sheetId);
        const at = findSheet(state.document, sheetId)?.viewport.underlay?.placement;
        if (!at) return;
        try {
          // nudgeUnderlay takes where the plan's corner goes, not how far it moves.
          state.document = applyTracked({ document: state.document, action: { type: "nudgeUnderlay", sheetId, xIn: at.xIn + xIn, yIn: at.yIn + yIn } });
          const now = findSheet(state.document, sheetId)?.viewport.underlay;
          if (now) followPlanChanges(sheetId, now);
          render();
          void persistOpen("Lined up the new plan");
          setStatus("Lined the new plan up with the old one. Ctrl+Z puts it back.", "ok");
        } catch (error) {
          setStatus(error instanceof Error ? error.message : "Plot can't move that plan", "error");
        }
      },
    },
  };
}

/** The plan-change arrows: step to the next or previous change and zoom to it. */
function stepPlanChangeOn(by: 1 | -1): void {
  const sheet = state.document && state.selectedSheetId ? findSheet(state.document, state.selectedSheetId) : undefined;
  if (!sheet) return;
  const at = stepPlanChange(sheet, by);
  if (at === null) return;
  // In the Viewport a zoom sets what prints (AutoCAD's viewport); looking at a change must not, so the Sheet zooms instead.
  if (state.focus === "viewport") state.focus = "sheet";
  render();
  const mark = document.querySelector<SVGGraphicsElement>(`[data-plan-change="${at}"]`);
  const api = cameraApi.peek();
  if (!mark || !api) return;
  // A little room round the change, so the walls beside it show what it is.
  const box = mark.getBoundingClientRect();
  const pad = 32;
  api.zoomToClientBox({ left: box.left - pad, top: box.top - pad, right: box.right + pad, bottom: box.bottom + pad });
}

async function nudgeUnderlay(xIn: number, yIn: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  const before = findSheet(state.document, state.selectedSheetId);
  try {
    // Every frame of the drag writes; the release is the one undo step.
    dragWrite("drag:underlay", { type: "nudgeUnderlay", sheetId: state.selectedSheetId, xIn, yIn }, "Move the Underlay");
    const after = findSheet(state.document, state.selectedSheetId);
    if (before && after) {
      if (JSON.stringify(before.titleBlock) !== JSON.stringify(after.titleBlock)) {
        throw new Error("Nudging the Underlay must not move the title block");
      }
      if (JSON.stringify(before.template) !== JSON.stringify(after.template)) {
        throw new Error("Nudging the Underlay must not move the paper");
      }
    }
    window.clearTimeout(fieldSaveTimer);
    fieldSaveTimer = window.setTimeout(() => {
      void persistOpen("Saved Underlay");
    }, 280);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't nudge the Underlay", "error");
    render();
  }
}

async function calibrateDrawingScale(input: CalibrateDrawingScaleInput): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  const before = findSheet(state.document, state.selectedSheetId);
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "calibrateDrawingScale", sheetId: state.selectedSheetId, ...input },
    });
    // AutoCAD's habit: set the scale, then lock the view. Without it one wheel
    // tick inside the Viewport turned 1" = 30'-0" into 1" = 22'-5 3/8" (KAL-798).
    // Rides in the same undo step; the Viewport strip's lock opens it again.
    const scaled = findSheet(state.document, state.selectedSheetId);
    if (scaled && viewCommits(scaled) && scaled.viewport.drawingScale && scaled.viewLocked !== true) {
      state.document = applyTracked({ document: state.document, action: { type: "setViewLocked", sheetId: scaled.id, on: true }, policy: "skip" });
    }
    const after = findSheet(state.document, state.selectedSheetId);
    if (before && after) {
      if (JSON.stringify(before.titleBlock) !== JSON.stringify(after.titleBlock)) {
        throw new Error("Drawing Scale must not change the title block");
      }
      if (JSON.stringify(before.template) !== JSON.stringify(after.template)) {
        throw new Error("Drawing Scale must not change the paper");
      }
      if (after.template.paper.widthIn !== 36 || after.template.paper.heightIn !== 24) {
        throw new Error("Drawing Scale must not change Arch D paper");
      }
    }
    render();
    await persistOpen("Saved Drawing Scale");
    const label = after ? after.viewport.drawingScale : null;
    const locked = after?.viewLocked === true && before?.viewLocked !== true;
    setStatus(label ? `Drawing Scale ${label} on ${drawingNumber(state.selectedSheetId ?? "")}${locked ? ". View locked, so zooming won't change it" : ""}` : "Drawing Scale set");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't set Drawing Scale", "error");
  }
  render();
}

/** A plan Sheet with no floor plan takes a standard scale from the scale menu (Camden gap 12). */
async function setPlainDrawingScale(label: string | null): Promise<void> {
  if (!state.document || !state.selectedSheetId) return;
  try {
    state.document = applyTracked({ document: state.document, action: { type: "setDrawingScale", sheetId: state.selectedSheetId, label } });
    render();
    await persistOpen("Saved Drawing Scale");
    const number = drawingNumber(state.selectedSheetId);
    setStatus(label ? `Drawing Scale ${label} on ${number}` : `${number} has no Drawing Scale now`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't set Drawing Scale", "error");
  }
  render();
}

function openDuplicatePrompt(): void {
  if (state.document && blocksEdits()) return;
  const sheet = selectedSheet();
  // A page Plot draws copies at once, with no floor to ask for (sheet-menu.ts).
  if (sheet?.generated && duplicateGeneratedPage(sheet.id)) return;
  if (!state.document || !sheet) {
    setStatus("Open a Page before you duplicate it", "error");
    render();
    return;
  }
  const base: DuplicatePrompt = {
    sheetId: sheet.id,
    sourceFloor: sheet.buildingFloor,
    buildingFloor: floorLabel(nextDuplicateFloor(sheet, (state.document.sections.find((section) => section.sheets.some((item) => item.id === sheet.id))?.sheets ?? []).filter((item) => (item.building ?? "") === (sheet.building ?? "")).map((item) => item.buildingFloor))),
    bringDevices: state.document.duplicateBringDevices,
    error: "",
    sourceTitle: sheet.titleBlock.drawingTitle,
  };
  state.duplicatePrompt = { ...base, title: suggestedDuplicateTitle(base, base.buildingFloor) };
  render();
  const floor = document.querySelector("[data-duplicate-floor]");
  if (floor instanceof HTMLInputElement) {
    floor.focus();
    floor.select();
  }
}

function closeDuplicatePrompt(): void {
  state.duplicatePrompt = null;
  render();
}

function readDuplicateFloor(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return parseFloor(trimmed);
}

async function confirmDuplicate(): Promise<void> {
  if (state.busy || !state.document || !state.duplicatePrompt) {
    return;
  }
  const prompt = state.duplicatePrompt;
  const buildingFloor = readDuplicateFloor(prompt.buildingFloor);
  if (buildingFloor === null) {
    state.duplicatePrompt = {
      ...prompt,
      error: FLOOR_HINT,
    };
    render();
    document.querySelector<HTMLInputElement>("[data-duplicate-floor]")?.focus();
    return;
  }
  state.busy = true;
  render();
  try {
    const next = applyTracked({
      document: state.document,
      action: {
        type: "duplicateSheet",
        sheetId: prompt.sheetId,
        buildingFloor,
        bringDevices: prompt.bringDevices,
        title: prompt.title,
        copyPatch: prompt.copyPatch === true,
        copyRevisions: prompt.copyRevisions === true,
      },
    });
    const sourceSection = state.document.sections.find((section) =>
      section.sheets.some((sheet) => sheet.id === prompt.sheetId),
    );
    const created = sourceSection
      ? next.sections.find((section) => section.letter === sourceSection.letter)?.sheets.at(-1)
      : undefined;
    state.document = next;
    state.selectedSheetId = created?.id ?? state.selectedSheetId;
    state.selectedDeviceId = null;
    state.pendingMarkerNoteId = null;
    state.duplicatePrompt = null;
    state.focus = "sheet";
    writeSession();
    render();
    await persistOpen("Saved");
    const copied = created
      ? next.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === created.id)
      : [];
    setStatus(
      created
        ? prompt.bringDevices
          ? `Duplicated ${prompt.sheetId} to ${created.id} · ${copied.map((device) => device.name).join(", ") || "no Devices"}`
          : `Duplicated ${prompt.sheetId} to ${created.id} without Blocks`
        : "Page duplicated",
    );
  } catch (error) {
    if (state.duplicatePrompt) {
      state.duplicatePrompt = {
        ...state.duplicatePrompt,
        error: error instanceof Error ? error.message : "Plot can't duplicate that Page",
      };
    } else {
      setStatus(error instanceof Error ? error.message : "Plot can't duplicate that Page", "error");
    }
  } finally {
    state.busy = false;
    render();
  }
}

async function addSheet(section: SectionLetter): Promise<void> {
  if (state.busy || !state.document || !state.openPath || blocksEdits()) {
    return;
  }
  state.busy = true;
  render();
  try {
    const next = applyTracked({
      document: state.document,
      action: { type: "createSheet", section, buildingFloor: nextFloor(state.document, section) },
    });
    const created = next.sections.find((item) => item.letter === section)?.sheets.at(-1);
    state.document = next;
    state.selectedSheetId = created?.id ?? null;
    state.selectedDeviceId = null;
    state.pendingMarkerNoteId = null;
    state.focus = "sheet";
    closeChromeMenus();
    // The new Sheet's empty-Sheet card (Place floor plan) is the next step; a phone drawer would cover it.
    setChromeState({ phoneStop: null });
    writeSession();
    render();
    await persistOpen("Saved");
    setStatus(created ? `Page ${drawingNumber(created.id)}` : "Page created");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't add a Page", "error");
  } finally {
    state.busy = false;
    render();
  }
}

async function dropDevice(blockId: string, xIn: number, yIn: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    setStatus("Add a Page before you drop a Block", "error");
    render();
    return;
  }
  try {
    const before = state.document.devices.length;
    const typicalId = state.pendingBlockId === blockId && quickInsertTypical?.blockId === blockId ? quickInsertTypical.typicalId : undefined;
    pagesNews = null;
    state.document = applyTracked({
      document: state.document,
      action: { type: "dropDevice", sheetId: state.selectedSheetId, blockId, xIn, yIn, ...(typicalId ? { typicalId } : {}) },
    });
    const created = state.document.devices[state.document.devices.length - 1];
    // Visio's stamp, Rayon's Loop: a clicked tile stays armed until Esc (audit 7).
    const keepPlacing = state.pendingBlockId === blockId && placeMode.repeat === "loop";
    if (!keepPlacing) state.pendingBlockId = null;
    // Placement on a phone keeps the sheet clear for the next tap.
    if (created && !isPhone()) {
      state.document = applyTracked({
        document: state.document,
        action: { type: "selectItems", sheetId: state.selectedSheetId, items: [{ kind: "device", id: created.id }] },
      });
      // The step keeps the Device picked, as the desk shows it: Redo of the drop left the pick on
      // the Device placed before it, so Delete after a Redo took the wrong one.
      amendKeepingLate(history, lateDocs, state.document);
      state.selectedDeviceId = created.id;
    }
    const sheet = selectedSheet();
    const hidden = created && sheet ? isLayerHidden(sheet.layerStates, created.layerId) : false;
    const said = created
      ? hidden
        ? `Dropped ${created.name} · that Layer is hidden on this Page`
        : `Dropped ${created.name}`
      : `Dropped Block (${before + 1})`;
    // Paint first, then write, as a move does: the Device shows under the
    // click at once. Waiting on the disk left a slow save (OneDrive, a busy
    // PC) with nothing on the plan, so the next click of the loop landed on a
    // Device he could not see yet.
    setStatus(said);
    render();
    const painted = paintedState();
    const saved = await persistOpen("Saved Block");
    // The save lays out the Pages a first Block brings and says so; that line stays.
    setStatus(pagesNews ?? said);
    pagesNews = null;
    // BUGHUNT-3, finding 8: the save changes nothing on screen when it lands
    // (same job, same file, same words), so the drop skips a second paint of
    // a 230-Device desk. A failed save, or an edit made meanwhile, still paints.
    if (saved && samePaintedState(painted)) return;
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't drop that Block", "error");
  }
  render();
}

type PaintedState = { readonly document: PlotDocument | null; readonly path: string | null; readonly status: string; readonly kind: string; readonly sheetId: string | null };

/** What the last paint showed that a save can change: the job, its file, the status words, the Sheet. */
function paintedState(): PaintedState {
  return { document: state.document, path: state.openPath, status: state.status, kind: state.statusKind, sheetId: state.selectedSheetId };
}

/** True when nothing a paint shows changed since `before` was taken. */
function samePaintedState(before: PaintedState): boolean {
  const now = paintedState();
  return now.document === before.document && now.path === before.path && now.status === before.status && now.kind === before.kind && now.sheetId === before.sheetId;
}

async function createUnplaced(blockId: string): Promise<void> {
  if (!state.document) {
    return;
  }
  const floor = selectedSheet()?.buildingFloor ?? state.newSheetFloor;
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "createUnplacedDevice", blockId, buildingFloor: floor },
    });
    const created = state.document.devices[state.document.devices.length - 1];
    state.pendingBlockId = null;
    state.selectedDeviceId = created?.id ?? null;
    render();
    await persistOpen("Saved Block");
    setStatus(created ? `Unplaced ${created.name}` : "Created Unplaced Block");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't create that Unplaced Block", "error");
  }
  render();
}

function currentScheduleKind(): OpenScheduleKind | null {
  return state.document?.scheduleView ?? null;
}

async function openSchedule(kind: OpenScheduleKind): Promise<void> {
  if (!state.document) {
    return;
  }
  // On a phone the card takes the screen; the drawer it was opened from steps down.
  closePhoneDrawer();
  closeOverlaidLeftPanel();
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "openSchedule", kind },
    });
    // Opening a schedule only shows the table. It never adds a Sheet or leaves
    // the Sheet he is on; the card title already says which schedule it is.
    state.chrome = { ...CHROME_CLOSED, stencil: state.chrome.stencil };
    setStatus("");
    saveSoon("Saved");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't open that Schedule", "error");
  }
  render();
  void loadGridEngine().then(() => landKeysOnGrid(kind));
  void readDerivedRooms();
}

/** The table that just opened takes the keys once its grid is up, unless he has put them somewhere since. */
function landKeysOnGrid(kind: OpenScheduleKind, tries = 20): void {
  requestAnimationFrame(() => {
    if (state.document?.scheduleView !== kind) return;
    const active = document.activeElement;
    const free = !active || active === document.body || !active.isConnected || active.matches("[data-desk], [data-open-schedule]");
    if (!free) return;
    if (!focusScheduleGrid() && tries > 0) landKeysOnGrid(kind, tries - 1);
  });
}

/**
 * Location is the room (workflow audit 13). A blank Location shows the nearest
 * room label on the Underlay PDF, read on the fly and never written: opening a
 * Schedule leaves the job as it was (critique 5, finding 8). He writes one by
 * typing it, and all of them with "Fill rooms from plan".
 */
let derivedFor: { devices: unknown; sections: unknown } | null = null;

/**
 * A Schedule shows the plan's rooms, and so do the phone's Device card
 * (critique 6) and a Patching Sheet on the desk (review 8: it printed the room
 * and showed "B01").
 */
/** A Page whose table has a Location column that takes the room off the plan. */
const printsRooms = (sheet: NonNullable<ReturnType<typeof findSheet>>): boolean => isPatchingSheet(sheet) || isSetScheduleSheet(sheet);

function wantsDerivedRooms(document: PlotDocument | null): boolean {
  const sheet = document && state.selectedSheetId ? findSheet(document, state.selectedSheetId) : undefined;
  return Boolean(document?.scheduleView) || Boolean(globalThis.document?.querySelector("[data-device-card]")) || Boolean(sheet && printsRooms(sheet));
}

async function readDerivedRooms(): Promise<void> {
  const document = state.document;
  if (!document || !wantsDerivedRooms(document)) return;
  derivedFor = { devices: document.devices, sections: document.sections };
  const found = await roomsForBlankLocations(document).catch(() => []);
  if (setDerivedRooms(new Map(found.map((item) => [item.deviceId, item.room]))) && state.document) {
    refreshScheduleGrid(state.document);
    const sheet = state.selectedSheetId ? findSheet(state.document, state.selectedSheetId) : undefined;
    if (sheet && printsRooms(sheet)) render();
  }
  // The card is already up: its blank Location takes the room as its hint.
  const card = globalThis.document?.querySelector<HTMLElement>("[data-device-card]");
  const room = card ? derivedRooms().get(card.dataset.deviceCard ?? "") : undefined;
  const field = card?.querySelector<HTMLInputElement>('[data-dc-field="location"]');
  if (field && room) field.placeholder = room;
}

/** After a paint: a moved or new Device may sit in another room, so read the plan again. */
function followDerivedRooms(): void {
  const document = state.document;
  if (!document || !wantsDerivedRooms(document) || (derivedFor?.devices === document.devices && derivedFor.sections === document.sections)) return;
  void readDerivedRooms();
}

/** "Fill rooms from plan": the one step that writes the plan's rooms into blank Locations. */
async function fillRoomsFromPlan(): Promise<void> {
  if (!state.document) return;
  const found = await roomsForBlankLocations(state.document);
  if (!state.document || found.length === 0) {
    setStatus("Plot found no room names near the blank Locations");
    render();
    return;
  }
  state.document = commitGridEdits({
    document: state.document,
    history,
    actions: found.map((item) => ({ type: "editScheduleField" as const, deviceId: item.deviceId, field: "location" as const, value: item.room })),
  });
  setStatus(`Filled ${found.length} Location${found.length === 1 ? "" : "s"} from room names on the plan. Ctrl+Z takes them back.`);
  render();
  void persistOpen("Saved Schedule");
}

function patchingSheetIds(): string[] {
  return (state.document?.sections ?? [])
    .flatMap((section) => section.sheets)
    .filter((sheet) => isPatchingSheet(sheet))
    .map((sheet) => sheet.id);
}

/**
 * Put on Sheets: the one explicit step that adds Patching Schedule Sheets to
 * the issued set. It says what it made and where, offers "Go to PS1", and
 * leaves him on the Sheet he was on.
 */
async function showPatchingSheet(): Promise<void> {
  if (!state.document) {
    return;
  }
  try {
    const before = patchingSheetIds();
    state.document = applyTracked({
      document: state.document,
      action: { type: "buildPatchingSchedule" },
    });
    const after = patchingSheetIds();
    const added = after.filter((id) => !before.includes(id));
    render();
    await persistOpen("Saved");
    const where = "in Section D, Schedules. They print with the set.";
    // Short, it prints on a Section G schedule Sheet and has no Sheet of its own (set-schedules/sheets.ts, `patchingRide`).
    const shared = after.length === 0 ? printedSheetIds(state.document, "patching") : [];
    const message =
      shared.length > 0
        ? `The Patching Schedule prints on ${shared.map(drawingNumber).join(", ")}, under the other short schedules.`
        : added.length === 0
        ? `Patching Page${after.length === 1 ? "" : "s"} ${after.map(drawingNumber).join(", ")} updated`
        : `Added Page${added.length === 1 ? "" : "s"} ${added.map(drawingNumber).join(", ")} ${added.length === 1 ? where.replace("They print", "It prints") : where}`;
    setStatus(message, "ok", after[0] ?? shared[0] ?? null);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't open that Patching Schedule Page", "error");
  }
  render();
}

/**
 * Put on Sheets for the set's printed schedules (camera N, access I, AV K,
 * cable and materials G): the one step that adds them to the set. After it
 * they update with every edit, so the button turns into Go to Sheets.
 */
/**
 * The Print control's Take off the set and Put in the set (slice 12): one
 * undo step; the reply names the Sheets that came or went.
 */
async function setScheduleInSet(target: string, on: boolean): Promise<void> {
  if (!state.document) return;
  try {
    const before = new Set(printedSheetIds(state.document, target));
    state.document = applyTracked({ document: state.document, action: { type: "setScheduleInSet", kind: target, on } });
    render();
    await persistOpen("Saved");
    const after = printedSheetIds(state.document, target);
    const title = printedTitle(target);
    const names = (ids: readonly string[]): string => ids.map(drawingNumber).join(", ");
    setStatus(
      on
        ? after.length > 0
          ? `The ${title} prints on ${names(after)}. Ctrl+Z takes it back.`
          : `The ${title} is in the set. It prints once it has a row.`
        : `The ${title} is off the set${before.size > 0 ? `: ${names([...before])} went` : ""}. To bring it back, use Print, then Put in the set.`,
      "ok",
      on ? (after[0] ?? null) : null,
    );
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't change that schedule", "error");
  }
  render();
}

/** The Print control's columns, order and sort, saved in the job (one undo step each). */
async function setTableView(target: string, view: TableView | null): Promise<void> {
  if (!state.document) return;
  try {
    state.document = applyTracked({ document: state.document, action: { type: "setTableView", kind: target, view } });
    render();
    await persistOpen("Saved");
    setStatus(view ? `The ${printedTitle(target)} prints your columns and order.` : `The ${printedTitle(target)} prints Plot's columns and order.`, "ok");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't change what that schedule prints", "error");
  }
  render();
}

async function putScheduleOnSheets(): Promise<void> {
  const kind = currentScheduleKind();
  if (state.document && isCustomTableKind(kind)) {
    // A custom table lives on its own Sheet: Go to opens it.
    const first = printedSheetIds(state.document, kind)[0];
    if (first) openSheet(first);
    render();
    return;
  }
  if (state.document && kind === "patching") {
    // Go to the Patching Schedule's first page (the Print control's Go to D01).
    const first = printedSheetIds(state.document, "patching")[0];
    if (first) openSheet(first);
    render();
    return;
  }
  const printed = kind ? printedKindOf(kind) : null;
  if (state.document && kind === "cableTypes") {
    // The Legend prints the Cable Types the set uses: the button only goes there.
    const legend = frontSheetOf(state.document.sections, "legend");
    if (legend) openSheet(legend.id);
    setStatus(legend ? `Cable Types: Page ${drawingNumber(legend.id)}` : "Add the front Pages first. The Legend prints the Cable Types.", legend ? "ok" : "error", legend?.id ?? null);
    render();
    return;
  }
  if (state.document && (kind === "enclosure" || kind === "board" || kind === "termination")) {
    // G01, H01 and each panel's H Sheet print these by themselves: the button only goes there.
    const spec = tableSpec(kind);
    const details = state.document.sections.find((section) => section.letter === spec.section)?.sheets.filter((one) => one.kind === "detail") ?? [];
    // H01 carries the Board Schedule; the first panel's Termination Schedule is on H02.
    const sheet = panelTableSheet(state.document, kind) ?? (kind === "termination" ? (details[1] ?? details[0]) : details[0]);
    if (sheet) openSheet(sheet.id);
    setStatus(sheet ? `${spec.title}: Page ${drawingNumber(sheet.id)}` : `Plot prints the ${spec.title} once a closet has an ACP.`, sheet ? "ok" : "error", sheet?.id ?? null);
    render();
    return;
  }
  if (!state.document || !kind || !printed) {
    return;
  }
  const idsOf = (): string[] => setScheduleSheetsOf(allSheets(state.document!), printed).map((sheet) => sheet.id);
  try {
    const before = idsOf();
    if (before.length === 0) {
      state.document = applyTracked({ document: state.document, action: { type: "putScheduleOnSheets", kind: printed } });
      render();
      await persistOpen("Saved");
    }
    const after = idsOf();
    const first = after[0] ?? null;
    if (first) openSheet(first);
    const list = after.map(drawingNumber).join(", ");
    // A short schedule may print on Section G's shared Sheet in place of its own Section's (set-schedules/sheets.ts).
    const section = first?.[0] ?? SET_SCHEDULE_INFO[printed].section;
    setStatus(
      before.length === 0
        ? after.length === 1
          ? `It prints on Page ${list} with the set and updates with every edit.`
          : `Added Pages ${list} in Section ${section}. They print with the set and update with every edit.`
        : `${SET_SCHEDULE_INFO[printed].title}: ${after.length === 1 ? "Page" : "Pages"} ${list}`,
      "ok",
      first,
    );
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't put that schedule on Pages", "error");
  }
  render();
}

async function closeSchedule(): Promise<void> {
  if (!state.document) {
    return;
  }
  resetScheduleFull();
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "closeSchedule" },
    });
    setStatus("");
    // The job keeps which table is open, so a closed one must be written too: a reload brought the table
    // back over the Sheet after he had closed it (second-path walk, 2026-11-10).
    saveSoon("Saved");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't close that Schedule", "error");
  }
  render();
  // The Close button goes with the table. The plan takes the keys (broken-feel audit, fault 38).
  requestAnimationFrame(() => {
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected) focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)"));
  });
}

/** Every markup in the job as one Excel file, named for the job so he finds it in Downloads. */
function exportMarkupsXlsx(job: PlotDocument): void {
  const safe = job.project.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
  const file = `${safe} Markups.xlsx`;
  const rows = markupsSummaryRows(job);
  downloadBytes(writeXlsxSheet({ sheetName: "Markups", rows, textColumns: [0, 2] }), file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  setStatus(`Exported ${file}`);
}

function downloadBytes(bytes: Uint8Array, fileName: string, type: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The job with each blank Location filled from the plan's own room names, as every printed page reads it. */
async function withPrintedRooms(job: PlotDocument): Promise<PlotDocument> {
  const current = await withNotesSettled(job);
  const rooms = await roomsForBlankLocations(current).catch(stopIfUnloaded);
  return withLockedCopies(withRoomsFilled(current, rooms), (copy) => withRoomsFilled(copy, rooms));
}

/** The whole set as a Visio drawing, page for page as the PDF prints it. */
async function visioExportBytes(current: PlotDocument): Promise<Uint8Array> {
  const filled = await withPrintedRooms(current);
  await Promise.all([vendorArtReady(), loadArt()]);
  return exportVisio(filled, { onProgress: (done, total) => sayIssueStep(done < total ? `Page ${done + 1} of ${total}…` : "Putting the plans in…") });
}

/** Use the issued set for both local and Microsoft PDF and PowerPoint exports. */
async function makePrintExport(current: PlotDocument, format: "pdf" | "pptx", choice: ExportChoice = { mode: "flattened", scope: { kind: "all" } }, say: (words: string) => Promise<void> = sayIssueStep): Promise<Uint8Array> {
  await say("Reading the plans…");
  const filled = await withPrintedRooms(current);
  const printed = choice.mode === "plain" ? withoutMarks(filled) : filled;
  await Promise.all([vendorArtReady(), loadArt()]);
  const { scope } = choice;
  const pdf = await renderIssuePdf(printed, scope, (done, total) => say(done < total ? `Page ${done + 1} of ${total}…` : "Putting the plans in…"));
  if (format === "pdf") return packPdf(pdf);
  const titles = issuedSheetsInScope(printed, scope).map((sheet) => ({
    number: drawingNumber(sheet.id),
    title: sheet.titleBlock.drawingTitle || sheet.name,
  }));
  return powerPointFromPdf(pdf, titles, (page, total) => say(`Slide ${page} of ${total}…`));
}

async function scheduleExportBytes(current: PlotDocument): Promise<Uint8Array> {
  const rooms = await planRoomsOf(current);
  return serializeAllSchedulesBook(withAutoLocations(current, autoRoomsFor(current, rooms)));
}

const exportInfo = (current: PlotDocument): ExportInfo =>
  ({ numPages: exportPageCount(current), currentPage: exportPageOf(current, state.selectedSheetId), marked: pagesWithMarks(current) });

/** What both save windows make and say (KAL-1073): the same files, wherever they go. */
function driveJob(): SaveJob | null {
  if (!state.document || state.busy) return null;
  const path = state.openPath;
  const sheet = state.selectedSheetId;
  closeChromeMenus();
  closePhoneDrawer();
  return {
    name: state.document.project.name,
    cad: Boolean(sheet && dxfOffered(sheet)),
    pages: exportInfo(state.document),
    make: async (format, say, choice) => {
      settleLatePages();
      const current = state.document;
      if (!current || path !== state.openPath) throw new Error("Another job is open now. Close this window and open Share again.");
      let bytes: Uint8Array;
      if (format === "dxf") {
        if (!sheet) throw new Error("Open a drawing to export CAD.");
        bytes = new TextEncoder().encode(pageDxf(current, sheet).text);
      } else if (format === "vsdx") bytes = await visioExportBytes(current);
      else if (format === "xlsx") bytes = await scheduleExportBytes(current);
      else bytes = await makePrintExport(current, format, choice, async (words) => { say(words); await new Promise((next) => setTimeout(next, 0)); });
      return new Blob([new Uint8Array(bytes)], { type: cloudFormats[format][1] });
    },
    saved: (words, open) => sayNow(words, "ok", open ? { label: open.label, run: () => window.open(open.url, "_blank", "noopener,noreferrer") } : null),
  };
}

function saveToMicrosoft(error?: string): void {
  const job = driveJob();
  if (job) openSaveToOneDrive({ ...job, plotPath: state.openPath }, error);
}

/** Save to Google Drive (KAL-916) hangs on the Kal Voe account, so signed out it asks for that first. */
function saveToGoogle(): void {
  const job = driveJob();
  if (!job) return;
  if (googleDriveAvailable()) return openSaveToGoogle(job);
  void homeConfirm({ title: "Save to Google Drive", message: "Sign in to Kal Voe to use Google Drive.", confirm: "Sign in" }).then((yes) => {
    if (yes) openSignIn();
  });
}

let microsoftNewPlan: File | null = null;
/** Runs once the job the Create dialog makes is open: Home's New template saves it as a job template (KAL-917). */
let afterCreate: (() => void) | null = null;

function importFromDrive(mode: "home" | "import", error?: string, start?: "google"): void {
  if (state.busy || (mode === "import" && (!state.document || !state.selectedSheetId || blocksEdits()))) return;
  const path = state.openPath;
  const sheet = state.selectedSheetId;
  closeChromeMenus();
  closePhoneDrawer();
  openFileWindow({
    mode, error, ...(start ? { start } : {}), plotPath: mode === "import" ? path : null,
    onImport: (file) => {
      if (mode === "home") {
        importHomeFile(file);
      } else if (path === state.openPath && sheet === state.selectedSheetId) {
        // Let the closed picker release focus before Plot opens an import dialog.
        setTimeout(() => void placeUnderlay(file), 0);
      } else sayNow("The open project or page changed. Pick the file again.", "error");
    },
  });
}

function openExcelSync(connectionError?: string): void {
  if (!state.document || !state.openPath || state.busy || blocksEdits() || document.querySelector(".home-dialog-scrim:not(.is-leaving) .excel-sync-modal")) return;
  closeChromeMenus();
  closePhoneDrawer();
  const path = state.openPath;
  const jobId = state.document.project.id;
  const drive = new MicrosoftDrive();
  const saveLink = (link: ExcelLink) => saveExcelLink(jobId, link);
  const pick = () => openFileWindow({
    mode: "excel-link", plotPath: path, error: connectionError,
    onLink: (id, item) => {
      if (path !== state.openPath) throw new Error("The open project changed. Choose a workbook again.");
      saveLink(excelLink(id, item));
      setTimeout(openExcelSync, 0);
    },
  });
  const link = readExcelLink(jobId);
  if (!link || connectionError) return pick();

  const dialog = openHomeDialog({
    title: "Sync Excel workbook",
    width: 460,
    className: "home-drive excel-sync-modal",
    bodyHtml: `
      <div class="excel-sync-book">${icon("excel", 20)}<div><a target="_blank" rel="noopener noreferrer"></a><p><button type="button" class="home-drive-crumb" data-excel-other>Choose another workbook</button><button type="button" class="home-drive-crumb" data-excel-unlink>Unlink</button></p></div></div>
      <p class="home-drive-status" role="status"></p>`,
    footerHtml: " ",
  });
  const modal = dialog.card;
  const workbook = modal.querySelector("a")!;
  const other = modal.querySelector<HTMLButtonElement>("[data-excel-other]")!;
  const unlink = modal.querySelector<HTMLButtonElement>("[data-excel-unlink]")!;
  workbook.href = link.webUrl;
  workbook.textContent = link.name;
  const status = modal.querySelector<HTMLElement>("[role=status]")!;
  const actions = modal.querySelector<HTMLElement>(".home-dialog-foot")!;
  const say = (words = "", wrong = false) => {
    status.textContent = words || "Get changes brings in what was changed in Excel. Send to Excel replaces the workbook with Plot’s schedules.";
    status.toggleAttribute("data-wrong", wrong);
  };
  say();
  let busy = false;
  let recovery = false;
  let confirmPush = false;
  let clashReview: ((choice: "keep-mine" | "take-excel") => Promise<void>) | undefined;
  let preview: { before: PlotDocument; after: PlotDocument; link: ExcelLink; /** Nothing was changed in Excel. */ quiet: boolean } | undefined;
  const active = () => {
    if (path !== state.openPath || !state.document || state.busy || blocksEdits()) throw new Error("Reopen Excel sync in the project you want to edit.");
    return state.document;
  };
  /** `doing` is what the window says while the button works. */
  const button = (label: string, run: () => unknown, doing = "", primary: boolean | "danger" = false) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = `home-dialog-btn${primary === "danger" ? " is-danger" : primary ? " is-primary" : ""}`;
    item.textContent = label;
    item.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      dialog.hold(true);
      // The pressed row stays as it is, only off, until the work ends.
      for (const each of [other, unlink, ...actions.querySelectorAll("button")]) each.disabled = true;
      if (doing) say(doing);
      try { await run(); }
      catch (error) {
        if (error instanceof DriveError && error.status === 401) {
          dialog.close();
          pick();
          return;
        }
        recovery = error instanceof DriveError && [412, 423].includes(error.status);
        say(error instanceof Error ? error.message : "Plot could not sync the workbook.", true);
      } finally {
        busy = false;
        dialog.hold(false);
        if (dialog.isOpen()) draw();
      }
    });
    actions.append(item);
  };
  const draw = () => {
    actions.replaceChildren();
    steps();
    other.disabled = unlink.disabled = Boolean(preview || clashReview || confirmPush);
    // The pressed button is gone: the step's first one, always the safe way back, takes the focus.
    if (!modal.contains(document.activeElement)) actions.querySelector("button")?.focus({ preventScroll: true });
  };
  const apply = async () => {
    const staged = preview!;
    if (active() !== staged.before) {
      preview = undefined;
      throw new Error("The project changed. Get the changes again.");
    }
    if ((await drive.driveItem(link.driveId, link.itemId)).eTag !== staged.link.eTag || active() !== staged.before) {
      preview = undefined;
      throw new Error("The workbook or project changed. Get the changes again.");
    }
    closeFieldSession();
    if (staged.after !== staged.before) {
      state.document = staged.after;
      history.checkpoint({ document: staged.after, label: "Get changes from Excel", pickBefore: staged.before.selection });
      const saved = persistOpen("Saved", true);
      render();
      if (!await saved) {
        preview = undefined;
        throw new Error("Plot applied the changes in this tab. Save the project before syncing again.");
      }
    }
    saveLink(staged.link);
    dialog.close();
    sayNow(staged.quiet ? "Up to date. Nothing was changed in Excel." : "Brought in the changes from Excel.", "ok");
  };
  const steps = () => {
    if (preview) {
      button("Cancel", () => { preview = undefined; say(); });
      button("Bring in the changes", apply, "Bringing in the changes…", true);
      return;
    }
    if (clashReview) {
      button("Cancel", () => { clashReview = undefined; say(); });
      button("Keep Plot’s", () => clashReview!("keep-mine"));
      button("Use Excel’s", () => clashReview!("take-excel"));
      return;
    }
    if (confirmPush) {
      button("Cancel", () => { confirmPush = false; say(); });
      button("Replace workbook", async () => {
        confirmPush = false;
        const current = active();
        const rooms = await planRoomsOf(current);
        const bytes = exportLinkedExcel(current, rooms);
        if (active() !== current) throw new Error("The project changed. Send it again.");
        saveLink({ ...await pushLinkedExcel(drive, link, bytes), bom: bomBase(current) });
        if (state.document === current && path === state.openPath && !blocksEdits()) {
          const baseline = (["camera", "door", "patching"] as const).reduce((document, kind) =>
            applyAction({ document, action: { type: "exportSchedule", kind, rooms } }), current);
          state.document = baseline;
          history.checkpoint({ document: baseline, label: "Send to Excel", policy: "skip" });
          render();
          await persistOpen("Saved", true);
        }
        dialog.close();
        sayNow("Sent to the Excel workbook.", "ok");
      }, "Saving the workbook…", "danger");
      return;
    }
    if (recovery) button("Save a copy", async () => {
      const current = active();
      const bytes = exportLinkedExcel(current, await planRoomsOf(current));
      if (active() !== current) throw new Error("The project changed. Try saving the copy again.");
      const copy = await copyLinkedExcel(drive, link, bytes);
      workbook.href = copy.webUrl;
      workbook.textContent = copy.name;
      say("Saved a copy. Plot still syncs with the first workbook.");
      recovery = false;
    }, "Saving a copy…");
    button("Send to Excel", () => {
      confirmPush = true;
      say("Replace the whole workbook with Plot’s schedules? Other tabs and formulas in it will be removed.");
    });
    button("Get changes", async () => {
      active();
      const pulled = await pullLinkedExcel(drive, link);
      settleLatePages();
      await persistChain;
      let before = active();
      let rooms = await planRoomsOf(before);
      const stage = async (choice?: "keep-mine" | "take-excel") => {
        let result = await previewLinkedExcel(before, pulled.bytes, rooms, choice, link.bom);
        if (!choice && active() !== before) {
          // A pending save can replace the in-memory document while Excel loads.
          before = active();
          rooms = await planRoomsOf(before);
          result = await previewLinkedExcel(before, pulled.bytes, rooms, undefined, link.bom);
        }
        if (active() !== before) throw new Error("The project changed. Get the changes again.");
        clashReview = undefined;
        const changed = changedDevices(before, result.after, rooms);
        const bomChanged = JSON.stringify(before.bomItems) !== JSON.stringify(result.after.bomItems);
        preview = { before, after: result.after, link: { ...pulled.link, bom: result.bom }, quiet: !changed.length && !bomChanged };
        if (preview.quiet) return apply();
        say([
          changed.length ? `Excel changes ${changed.length} Device${changed.length === 1 ? "" : "s"}: ${changed.join(", ")}.` : "",
          bomChanged ? "BOM Other Items will change." : "",
        ].filter(Boolean).join(" "));
      };
      try { await stage(); }
      catch (error) {
        if (!(error instanceof ScheduleClashError || error instanceof PatchingClashError)) throw error;
        clashReview = stage;
        const more = error.clashes.length - 5;
        say(`Changed in both Plot and Excel. Which should win? ${error.clashes.slice(0, 5).map(({ tag, field, mine, excel }) => `${tag} ${field}: Plot has ${mine || "nothing"}, Excel has ${excel || "nothing"}`).join(". ")}.${more > 0 ? ` And ${more} more.` : ""}`);
      }
    }, "Reading the workbook…", true);
  };
  other.addEventListener("click", () => { dialog.close(); pick(); });
  unlink.addEventListener("click", () => {
    dropExcelLink(jobId);
    dialog.close();
    sayNow(`Unlinked ${link.name}.`, "ok");
  });
  draw();
}

/** Export PDF…, Export PowerPoint and Print…: Survey's dialog asks for the marks and the pages first (KAL-1001 E51, E55). */
function openExportDialog(kind: ExportKind): void {
  closeChromeMenus();
  closePhoneDrawer();
  settleLatePages();
  render();
  const current = state.document;
  if (!current) return;
  if (exportPageCount(current) === 0) return sayNow("This job has no page in the set yet. Add a page, or put a draft in the set.", "error");
  const stem = current.project.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
  openExportPdfDialog({
    kind,
    fileName: current.project.name,
    info: exportInfo(current),
    run: async (choice, say) => {
      const extension = kind === "pptx" ? "pptx" : "pdf";
      const file = exportFileName(stem, extension, choice.scope);
      state.busy = true;
      render();
      try {
        const bytes = await makePrintExport(current, extension, choice, say);
        if (kind === "print") return await printPdf(bytes, stem, say);
        downloadBytes(bytes, file, cloudFormats[extension][1]);
        setStatus(`Exported ${file}`);
      } finally {
        state.busy = false;
        render();
      }
    },
  });
}

async function exportProject(format: ExportFormat): Promise<void> {
  if (!state.document || state.busy) return;
  if (format === "microsoft") return saveToMicrosoft();
  if (format === "google") return saveToGoogle();
  if (format === "excel-sync") return openExcelSync();
  if (format === "pdf" || format === "pptx" || format === "print") return openExportDialog(format);
  closeChromeMenus();
  closePhoneDrawer();
  settleLatePages();
  const current = state.document;
  if (format === "survey" || format === "walkthru") return sendToSuite(current, format);
  if (format === "xlsx") return exportAllSchedulesXlsx();
  if (format === "dxf") {
    render();
    if (state.selectedSheetId) void exportPageDxf(state.selectedSheetId);
    return;
  }
  const stem = current.project.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
  const file = `${stem}.${format === "backup" ? "plt" : format}`;
  state.busy = true;
  render();
  try {
    if (format === "backup") {
      downloadBytes(new TextEncoder().encode(serializePlot(current)), file, "application/json");
      setStatus(`Saved ${file}. Open it from New / Import on Home.`);
      return;
    }
    downloadBytes(await visioExportBytes(current), file, cloudFormats[format][1]);
    setStatus(`Exported ${file}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot couldn’t export the project.", "error");
  } finally {
    state.busy = false;
    render();
  }
}

async function packKvjob(job: PlotDocument) {
  const base = (!hostedPlot() && state.openPath ? fileNameFromRelativePath(state.openPath) : job.project.name)
    .replace(/\.plt$/i, "").replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
  await sayIssueStep("Reading the plans…");
  const document = await withNotesSettled(job);
  const rooms = await roomsForBlankLocations(document).catch(stopIfUnloaded);
  const printed = withLockedCopies(withRoomsFilled(document, rooms), (copy) => withRoomsFilled(copy, rooms));
  await Promise.all([vendorArtReady(), loadArt()]);
  const pdf = await renderIssuePdf(withoutSentMarks(printed), { kind: "all" }, (done, total) => sayIssueStep(done < total ? `Page ${done + 1} of ${total}…` : "Packing the job file…"));
  const { bytes, package: pkg } = await kvjobZip(printed, pdf);
  const file = `${base}.kvjob`;
  return { bytes, file, items: pkg.items.length, pages: pkg.pages.length, annotations: pkg.annotations.length };
}

async function exportKvjob(document = state.document, reportError = false) {
  if (!document || state.busy) {
    if (reportError) throw new Error("Plot is busy or has no open project.");
    return;
  }
  try {
    state.busy = true;
    render();
    const { bytes, file, items, pages, annotations } = await packKvjob(document);
    downloadBytes(bytes, file, "application/zip");
    setStatus(`Saved ${file}: ${items} Device${items === 1 ? "" : "s"} on ${pages} page${pages === 1 ? "" : "s"}. Open it in Survey or Walkthru.`);
    return { file, items, pages, annotations };
  } catch (error) {
    setStatus(failureWords("Couldn't export the job", error), "error");
    if (reportError) throw error;
  } finally {
    state.busy = false;
    render();
  }
}

/** The job's Project, when it is in this person's Archive (KAL-1055). */
async function awayProject(id: string | undefined): Promise<{ id: string; name: string } | null> {
  if (!id || suiteState().projects.some((project) => project.id === id)) return null;
  await loadArchivedProjects();
  return archivedProjects(suiteState().userId).find((project) => project.id === id) ?? null;
}

async function sendToSuite(job: PlotDocument, target: TransferTarget): Promise<void> {
  const name = target === "survey" ? "Survey" : "Walkthru";
  // The Send window says "Sending…" itself, and shows what went wrong. A save behind it may replace the
  // document, so it sends the one that is open then, as long as it is still this job.
  const path = state.openPath;
  let tab: TransferTab | null = null;
  openSendDialog({
    app: name,
    file: job.project.name,
    ...(suiteState().email ? {} : { signIn: openSignIn }),
    saveFile: async () => {
      try {
        await exportKvjob(state.document, true);
        return null;
      } catch (error) {
        return failureWords("Couldn't save the file", error);
      }
    },
    projects: suiteState().projects.filter(canEditSuiteProject),
    projectId: job.project.suite?.projectId,
    away: awayProject(job.project.suite?.projectId),
    restore: async (id) => {
      const { failed } = await moveArchivedProjects([id], false);
      const project = suiteState().projects.find((each) => each.id === id);
      return project && !failed ? { project } : { problem: failed || "Couldn't restore the project. Try again." };
    },
    create: createSuiteProject,
    onSend: () => {
      tab = openTransferTab(name);
    },
    onProblem: () => tab?.cancel(),
    send: async (projectId) => {
      try {
        const current = state.document;
        if (!current || state.openPath !== path) throw new Error("This job is no longer open. Open it and send it again.");
        if (state.busy) throw new Error("Plot is still busy. Try again in a moment.");
        const url = await sendJobTo(current, target, projectId);
        if (tab?.open(url)) sayNow(`Sent to ${name}. It opened in ${inDesktopApp() ? "your browser" : "a new tab"}.`);
        else sayNow(`Sent to ${name}. The new tab didn't open.`, "ok", { label: `Open ${name}`, run: () => window.open(url, "_blank", "noopener,noreferrer") });
        return null;
      } catch (error) {
        return sendProblem(error, name);
      }
    },
  });
}

/** Pack the job and put it in the Project's transfer (or its own, with no Project). Gives the other app's address for it. */
async function sendJobTo(job: PlotDocument, target: TransferTarget, projectId: string | null): Promise<string> {
  state.busy = true;
  render();
  try {
    const { bytes, file } = await packKvjob(job);
    await flushPendingFieldSave();
    await persistChain;
    if (saveState.get() === "failed" || saveState.get() === "conflict") throw new Error("Save this document before sending it.");
    const transfer = await uploadSuiteTransfer(projectId, target, file, Uint8Array.from(bytes), job.project.suite?.jobId ?? job.project.id);
    return transferUrl(target, transfer).href;
  } finally {
    state.busy = false;
    render();
  }
}

/** Pick the job file Survey sent back. */
function pickJobFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".kvjob,application/zip";
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => resolve(null), { once: true });
    input.click();
  });
}

/**
 * Import field changes (KAL-619): the job file Survey sends back, read into suggestions the designer ticks and
 * accepts in one undo step. Read against the job as it exports, with its plans' room names, so a Location Plot
 * sent is no change.
 */
async function importFieldChanges(): Promise<void> {
  if (!state.document || blocksEdits()) return;
  const file = await pickJobFile();
  if (!file || !state.document) return;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    await reviewFieldPackage(fieldChangesIn(bytes), file.name);
  } catch (error) {
    setStatus(failureWords("Couldn't open that file", error), "error");
  }
}

async function reviewFieldPackage(bytes: Uint8Array, fileName: string, transfer?: {
  beforeSave: () => Promise<void>; onSaved: () => void;
}): Promise<void> {
  const pkg = readFieldPackage(bytes);
  const path = state.openPath;
  const source = pkg.sourceApp === "survey" ? "Survey" : pkg.sourceApp === "walkthru" ? "Walkthru" : pkg.sourceApp === "plot" ? "Plot" : fileName;
  const picks: Record<string, string> = {};
  /** The job as it is now, read for the changes. Null once another job is open. */
  const read = async () => {
    const current = state.document;
    if (!current || state.openPath !== path) return null;
    const named = await withOwnPages(current, pkg);
    const [turns, rooms] = await Promise.all([walkPageTurns(bytes, allSheets(current), named.pages), roomsForBlankLocations(current).catch(() => [])]);
    // Still the same job. Plot writes to it by itself too (Tags settling just after it opens, a save): asking for the
    // very same document here closed the review, or let Accept do nothing, without a word.
    if (!state.document || state.openPath !== path) return null;
    const base = withRoomsFilled(current, rooms);
    return { document: current, list: () => fieldSuggestions(base, named, turns, picks) };
  };
  let now = await read();
  if (!now) return;
  const show = (): void => {
    const { suggestions, notes, choices } = now!.list();
    openFieldReview({
      suggestions,
      notes,
      choices,
      source,
      otherJob: otherJobWords(now!.document, pkg),
      age: fieldFileAge(now!.document, pkg, suggestions),
      onAccept: async (picked) => {
        try {
          await transfer?.beforeSave();
          await takeOverToEdit();
          let taking = picked;
          if (now!.document !== state.document) {
            // The other tab, or Plot itself, wrote to the job since the box came up: take each change as it reads now.
            now = await read();
            if (!now) throw new Error("Another document is open now. Import the changes again.");
            const same = sameSuggestions(picked, now.list().suggestions);
            if (!same) {
              show();
              sayNow("This job changed while the box was open. Check the list, then accept again.", "error");
              return;
            }
            taking = same;
          }
          if (await acceptFieldChanges(taking, pkg, Boolean(transfer))) transfer?.onSaved();
        } catch (error) {
          sayNow(failureWords("Couldn't save the field changes", error), "error");
        }
      },
      onPick: (pickKey, deviceId) => {
        if (deviceId) picks[pickKey] = deviceId;
        else delete picks[pickKey];
        show();
      },
    });
  };
  if (transfer && now.list().suggestions.length === 0) {
    transfer.onSaved();
    sayNow("This Plot document already has the Survey changes.");
    return;
  }
  show();
}

async function acceptFieldChanges(picked: readonly FieldSuggestion[], pkg: FieldPackage, waitForCommit = false): Promise<boolean | undefined> {
  if (!state.document || blocksEdits()) return;
  try {
    const label = `Accept ${picked.length} field ${picked.length === 1 ? "change" : "changes"}`;
    state.document = applyBatchWithHistory({ history, document: state.document, actions: [...fieldFileAge(state.document, pkg, picked).actions, ...acceptActions(state.document, picked)], label });
    // Show what changed: the first Sheet a taken change lands on.
    const sheetOf = (s: FieldSuggestion): string | undefined => {
      if ("sheetId" in s) return s.sheetId;
      if ("deviceId" in s) {
        const at = state.document?.devices.find((d) => d.id === s.deviceId)?.placement;
        return at?.kind === "placed" ? at.sheetId : undefined;
      }
      return undefined;
    };
    const firstSheet = picked.map(sheetOf).find(Boolean);
    if (firstSheet && firstSheet !== state.selectedSheetId) turnToSheet(firstSheet);
    render();
    await persistOpen("Saved field changes", waitForCommit);
    setStatus(`${label.replace("Accept", "Accepted")}. Ctrl+Z takes them back.`, "ok");
  } catch (error) {
    setStatus(failureWords("Couldn't save the field changes", error), "error");
    render();
    return false;
  }
  render();
  return saveState.get() === "saved";
}

/**
 * Import a walk (KAL-616): the job file Walkthru writes, read into plan Sheets and Devices. The review lists what it
 * adds, what Plot can't match and what is already here; Import lands it all in one undo step.
 */
async function importWalk(): Promise<void> {
  if (!state.document || state.busy || blocksEdits()) return;
  const file = await pickJobFile();
  if (!file || !state.document || state.busy || blocksEdits()) return;
  try {
    closeFieldSession();
    settleLatePages();
    const before = state.document;
    const path = state.openPath;
    const walk = readWalkFile(new Uint8Array(await file.arrayBuffer()));
    await reviewWalk(before, walk, () => path === state.openPath,
      async (plan, source, replan) => void await landWalk(plan, source, before, path, replan));
  } catch (error) {
    sayNow(failureWords("Couldn't open that walk", error), "error");
  }
}

async function reviewWalk(
  before: PlotDocument, walk: WalkFile, isCurrent: () => boolean,
  accept: (plan: WalkPlan, source: string, replan: (document: PlotDocument) => Promise<WalkPlan>) => Promise<void>,
  transferOptions: { warnings?: readonly string[]; away?: string; newDocumentIn?: string; onNoChanges?: () => void } = {},
): Promise<void> {
  const survey = walk.pkg.sourceApp === "survey";
  const source = walk.pkg.job?.name?.trim() || (survey ? "Survey" : walk.pkg.sourceApp === "plot" ? "Plot" : "Walkthru");
  // The Blocks picked for each Category on this computer before, and what is picked in this review ("" leaves one out).
  // The company's picks stand before this computer's own, so everyone starts on the same Blocks and Typicals.
  const own = { blocks: readWalkPicks(WALK_PICKS_KEY), typicals: readWalkPicks(WALK_TYPICALS_KEY) };
  const kept = withCompanyPicks(own, await readCompanyPicks());
  if (!isCurrent()) return;
  const remembered: Record<string, string> = { ...kept.blocks };
  const rememberedTypicals: Record<string, string> = { ...kept.typicals };
  const picks: Record<string, string> = {};
  const typicals: Record<string, string> = {};
  const touched = new Set<string>();
  await loadLibrary();
  const ticks: Record<string, boolean> = {};
  // Each pick plans the import again, so a page's words are read once.
  const scales = new Map<string, Promise<readonly number[]>>();
  const scaleNotes = (pdf: Uint8Array, pageId: string): Promise<readonly number[]> => {
    const read = scales.get(pageId) ?? pageScaleNotes(pdf);
    scales.set(pageId, read);
    return read;
  };
  const planFor = (document: PlotDocument) => planWalkImport(document, walk, picks, { remembered, ticks, typicals, rememberedTypicals, library: currentLibrary(), scaleNotes });
  let canceled = false;
  const show = async (): Promise<void> => {
    const plan = await planFor(before);
    if (canceled || !isCurrent()) return;
    const warnings = transferOptions.warnings ?? [];
    openWalkReview({
      plan: warnings.length ? { ...plan, notes: [...warnings, ...plan.notes] } : plan,
      source,
      survey,
      plot: walk.pkg.sourceApp === "plot",
      newDocumentIn: transferOptions.newDocumentIn,
      away: transferOptions.away,
      onImport: async () => {
        await accept(plan, source, planFor);
        const rows = plan.typicals ?? [];
        void saveCompanyPicks(rowsToKeep(touched, {
          blocks: Object.fromEntries([...plan.notInJob, ...rows].flatMap((one) => (one.blockId ? [[one.category, one.blockId]] : []))),
          typicals: Object.fromEntries(rows.flatMap((one) => (one.typicalId ? [[one.category, one.typicalId]] : []))),
        }));
      },
      onClose: () => {
        canceled = true;
        // Changes left unticked are still waiting: only a walk with nothing in it for this job is done with.
        if (!plan.actions.length && !plan.changes?.length && !plan.deletedHere?.length) transferOptions.onNoChanges?.();
      },
      onPick: async (category, blockId) => {
        picks[category] = blockId;
        if (blockId) remembered[category] = blockId;
        else delete remembered[category];
        // Another Block brings its own Typical: a door type picked for the last one goes.
        delete typicals[category];
        delete rememberedTypicals[category];
        touched.add(category);
        saveWalkPicks(WALK_PICKS_KEY, remembered);
        saveWalkPicks(WALK_TYPICALS_KEY, rememberedTypicals);
        await show();
      },
      onTypical: async (category, typicalId) => {
        typicals[category] = typicalId;
        if (typicalId) rememberedTypicals[category] = typicalId;
        else delete rememberedTypicals[category];
        touched.add(category);
        saveWalkPicks(WALK_TYPICALS_KEY, rememberedTypicals);
        await show();
      },
      onTick: async (id, on) => {
        ticks[id] = on;
        await show();
      },
      onError: (error) => sayNow(failureWords("Couldn't show the walk", error), "error"),
    });
  };
  await show();
}

function finishWalkTransfer(): void {
  const direct = pendingTransfer;
  pendingWalk = null;
  pendingTransfer = null;
  const url = new URL(window.location.href);
  url.searchParams.delete("walk");
  url.searchParams.delete("transfer");
  if (direct && url.searchParams.get("project") === direct.projectId) url.searchParams.delete("project");
  window.history.replaceState(window.history.state, "", url);
}

/** A file sent on its own, with no Project (KAL-1001): it opens as a new document. */
async function reviewOwnTransfer(own: NonNullable<typeof pendingTransfer>): Promise<void> {
  if (loadingWalk || state.busy || state.document) return;
  loadingWalk = true;
  render();
  try {
    const session = await suiteSession();
    if (!session) throw new Error("Sign in to Plot again to open this file.");
    const { bytes, sourceApp } = await downloadSuiteTransfer(own);
    if (pendingTransfer !== own || state.document) return;
    await importHomePackage(new File([Uint8Array.from(bytes)], "Sent.kvjob"), { transfer: own, userId: session.user.id, app: sourceApp });
  } catch (error) {
    sayNow(failureWords("Couldn't open the file you sent", error), "error");
  } finally {
    loadingWalk = false;
    render();
  }
}

async function reviewWalkTransfer(): Promise<void> {
  const direct = pendingTransfer;
  if (direct?.projectId === null) return reviewOwnTransfer(direct);
  const transfer = direct ? { projectId: direct.projectId, walkId: direct.transferId } : pendingWalk;
  const staysPending = () => direct ? pendingTransfer === direct : pendingWalk === transfer;
  if (!transfer || loadingWalk || state.busy || state.document) return;
  const project = suiteState().projects.find((entry) => entry.id === transfer.projectId);
  if (!project || (!direct && !canEditSuiteProject(project))) return;
  loadingWalk = true;
  render();
  try {
    const session = await suiteSession();
    if (!session) throw new Error("Sign in to Plot again to open this walkthrough.");
    const downloaded = direct ? await downloadSuiteTransfer(direct) : null;
    if (direct && downloaded && !canEditSuiteProject(project)) {
      if (downloaded.sourceApp !== "survey") throw new Error("Ask a project editor to import this package.");
      if (!staysPending() || state.document) return;
      await importHomePackage(new File([Uint8Array.from(downloaded.bytes)], "Survey.kvjob"), { transfer: direct, userId: session.user.id, app: "survey" });
      return;
    }
    const fieldPackage = downloaded?.sourceApp === "survey" ? readFieldPackage(downloaded.bytes) : null;
    if (fieldPackage && fieldPackage.sourceApp !== "survey") throw new Error("The transfer does not contain a Survey package.");
    const returnJobId = plotReturnJobId(fieldPackage);
    const sourceId = downloaded?.sourceId ?? (fieldPackage?.job?.source?.app === "survey" ? fieldPackage.job.suiteJobId : undefined);
    const source = sourceId ? { ...transfer, walkId: sourceId } : transfer;
    let jobId = returnJobId || await walkTransferJobId(source);
    let { match, remote, shelved } = await findWalkTransferJob(transfer, jobId, Boolean(returnJobId));
    let got: { bytes: Uint8Array; warnings: string[] } | undefined = downloaded ? { bytes: downloaded.bytes, warnings: [] } : undefined;
    if (!returnJobId && !match && !remote && !shelved) {
      got ??= await fetchWalkTransfer(transfer, session.access_token);
      if (!staysPending() || state.document) return;
      const made = await documentOfWalk(readWalkFile(got.bytes, downloaded?.sourceApp), project);
      if (made === null || !staysPending() || state.document) return;
      if (made) {
        jobId = made;
        ({ match, remote, shelved } = await findWalkTransferJob(transfer, jobId));
      }
    }
    if (match || remote || shelved) refuseIfLocked(match, remote ?? shelved ?? (match && sharedOf(match)));
    if (shelved || (match && isShelved(match))) {
      if (!staysPending() || state.document) return;
      await outOfArchive(match, shelved);
      ({ match, remote, shelved } = await findWalkTransferJob(transfer, jobId, Boolean(returnJobId)));
    }
    if (!match && remote) {
      // Its Plot document was made on another computer: fetch it, as a double-click on its row does, then go on.
      if (!staysPending() || state.document || !(await copyHere(remote.id))) return;
      ({ match, remote } = await findWalkTransferJob(transfer, jobId, Boolean(returnJobId)));
      if (!match) throw new Error("Plot copied this document here but couldn't open it. Reload the page to try again.");
    }
    if (returnJobId) {
      if (!match || !downloaded) throw new Error("Copy the original Plot document to this device before importing the Survey changes.");
      if (!staysPending() || state.document) return;
      await checkSuiteProjectEditor(transfer.projectId, session.user.id);
      await openExisting(match.path);
      if (state.openPath === match.path) {
        await reviewFieldPackage(downloaded.bytes, "Survey", {
          beforeSave: () => checkSuiteProjectEditor(transfer.projectId, session.user.id),
          onSaved: finishWalkTransfer,
        });
      }
      return;
    }
    const { bytes, warnings } = got ?? await fetchWalkTransfer(transfer, session.access_token);
    const walk = readWalkFile(bytes, downloaded?.sourceApp);
    if (!staysPending() || state.document) return;
    // A drawing of a Plot job sent into another Project: what the field changed belongs on the job this device has.
    if (!match && downloaded?.sourceApp === "survey"
      && await openPlotReturn(walk, bytes, () => staysPending() && !state.document, finishWalkTransfer)) return;
    if (match) {
      await openExisting(match.path);
      const before = state.document as PlotDocument | null;
      if (!before || state.openPath !== match.path) return;
      if (before.project.suite?.jobId !== jobId || before.project.suite.projectId !== transfer.projectId) {
        throw new Error("This document moved to a different project. Open the project again.");
      }
      const isCurrent = () => state.document !== null && state.openPath === match.path;
      await reviewWalk(before, walk, isCurrent, async (plan, source, replan) => {
        await checkSuiteProjectEditor(transfer.projectId, session.user.id);
        if (await landWalk(plan, source, before, match.path, replan)) finishWalkTransfer();
      }, { warnings, onNoChanges: finishWalkTransfer });
      return;
    }

    const away = awayJobWords(readFieldPackage(fieldChangesIn(bytes)));
    const { title, folder } = walkTransferNames(walk.pkg.job?.name, jobId);
    const made = newProjectDocument({ name: title, company: deskCompany(), firstPlan: false });
    // One id for both: Survey sends a job back by its own id, and a computer with no copy finds the shared one by it (KAL-1055).
    const before = { ...made, project: { ...made.project, id: jobId, suite: { jobId, projectId: project.id, projectName: project.name } } };
    const isCurrent = () => staysPending() && !state.document;
    await reviewWalk(before, walk, isCurrent, async (plan) => {
      state.busy = true;
      try {
        const document = openOnFirstPlan(await settleWalkImport(before, plan, measureOfUnderlay), plan);
        await checkSuiteProjectEditor(transfer.projectId, session.user.id);
        const existing = await findWalkTransferJob(transfer, jobId);
        if (existing.match || existing.remote || existing.shelved) {
          await refreshAllPlots({ quiet: true });
          throw new Error("A Plot document for this walk was saved while the review was open. Review the walkthrough again.");
        }
        if (!isCurrent()) throw new Error("The project changed. Review the walkthrough again.");
        const saved = await api<PlotResponse>("/api/plots/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: jsonBody({ jobFolder: folder, document, create: true, waitForCommit: true }),
        });
        finishWalkTransfer();
        state.busy = false;
        await openExisting(saved.path);
        await refreshAllPlots({ quiet: true });
        sayNow(`Imported ${title} into ${project.name}.${addedSentence(plan)}`);
      } finally {
        state.busy = false;
        render();
      }
    }, { warnings, away, newDocumentIn: project.name });
  } catch (error) {
    sayNow(failureWords("Couldn't import that walk", error), "error");
  } finally {
    loadingWalk = false;
    render();
  }
}

async function findWalkTransferJob(transfer: WalkTransfer, jobId: string, matchPlotId = false) {
  const [listed] = await Promise.all([api<PlotsResponse>("/api/plots"), refreshSuite()]);
  if (!suiteState().online) throw new Error("Plot couldn't check for an existing document. Try again when you're back online.");
  const matches = inUseFirst(listed.plots.filter((plot) => plot.share?.suite?.jobId === jobId ||
    (matchPlotId && plot.share?.projectId === jobId)), isShelved);
  if (matches.length > 1) throw new Error("More than one local document matches this package.");
  const match = matches[0];
  const { remote, shelved } = sharedJob(jobId, suiteState());
  const online = remote ?? shelved;
  if ((match?.share?.suite && match.share.suite.projectId !== transfer.projectId) ||
      (online && online.projectId !== transfer.projectId)) {
    throw new Error("The Plot document for this walk was moved to a different project. Open it there.");
  }
  return { match, remote, shelved };
}

async function checkSuiteProjectEditor(projectId: string, userId: string): Promise<void> {
  const session = await suiteSession();
  if (session?.user.id !== userId) throw new Error("Sign in to the same Plot account, then try again.");
  const access = await suiteRpc("user_can_access_project", { proj_id: projectId, required_role: "editor" }) as { data?: unknown };
  if (access.data !== true) throw new Error("Plot couldn't confirm that you can edit this project. Try again.");
}

const WALK_PICKS_KEY = "plot.walkPicks.v1";
const WALK_TYPICALS_KEY = "plot.walkTypicals.v1";

function readWalkPicks(key: string): Record<string, string> {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}") as unknown;
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  } catch {
    return {};
  }
}

function saveWalkPicks(key: string, picks: Record<string, string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(picks));
  } catch {
    // Storage blocked: the picks last for this import only.
  }
}

/** Put a reviewed walk in the job. True once it is in and saved; when it isn't, the toast or the banner says why. */
async function landWalk(
  reviewed: WalkPlan, source: string, beforeReview: PlotDocument, path: string | null,
  replan: (document: PlotDocument) => Promise<WalkPlan>,
): Promise<boolean> {
  const it = reviewed.survey ? "the Survey package" : "the walk";
  await takeOverToEdit();
  if (state.busy) {
    sayNow(`Plot is still busy with something else, so it didn't import ${it}. Try again in a moment.`, "error");
    return false;
  }
  const latest = (): PlotDocument => {
    if (!state.document || state.openPath !== path || blocksEdits()) {
      throw new Error(`The Project changed while ${it} was open. Review it again to import it.`);
    }
    return state.document;
  };
  state.busy = true;
  plotBusy.set(true);
  try {
    // Let the review paint its spinner before measuring the imported PDFs.
    await afterPaint();
    const { before, plan, after } = await settleWalkOnLatest({
      before: beforeReview, plan: reviewed, latest, replan,
      measure: async (underlay) => {
        await afterPaint();
        return measureOfUnderlay(underlay);
      },
    });
    state.document = after;
    history.checkpoint({ document: after, label: `Import ${reviewed.survey ? "Survey package" : "walk"} ${source}`, pickBefore: before.selection });
    const newSheet = plan.pages.find((page) => page.isNew)?.sheet;
    const first = allSheets(after).find((sheet) => drawingNumber(sheet.id) === newSheet);
    if (first && first.id !== state.selectedSheetId) turnToSheet(first.id);
    render();
    if (!await persistOpen(`Saved ${it}`)) return false;
    // A walk of plans alone brings no devices.
    const sheets = plan.pages.filter((page) => page.isNew).length;
    const extra = plan.addedSheets?.length ?? 0;
    const parts = [
      sheets ? `${sheets} plan ${sheets === 1 ? "Page" : "Pages"}` : "",
      extra ? `${extra} other ${extra === 1 ? "Page" : "Pages"}` : "",
      plan.closets?.length ? closetsWords(plan.closets.length) : "",
      plan.devices.length ? `${plan.devices.length} ${plan.devices.length === 1 ? "device" : "devices"}` : "",
    ].filter(Boolean);
    const changed = changedSentence(plan);
    const all = parts.length > 2 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts.join(" and ");
    setStatus(`Imported ${all || (changed ? it : "nothing new")} from ${source}.${changed}${leftOutSentence(plan)} Ctrl+Z takes it back.`, "ok");
    return true;
  } catch (error) {
    setStatus(failureWords(`Couldn't import ${reviewed.survey ? it : "that walk"}`, error), "error");
    return false;
  } finally {
    state.busy = false;
    render();
  }
}

/** Every schedule the set prints, one tab each, in one Excel file (KAL-856): "550 Madison Schedules.xlsx". Nothing is kept in the job. */
async function exportAllSchedulesXlsx(): Promise<void> {
  if (!state.document) return;
  try {
    const current = state.document;
    const safe = current.project.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
    const file = `${safe} Schedules.xlsx`;
    downloadBytes(await scheduleExportBytes(current), file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    setStatus(`Exported ${file}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't export the schedules", "error");
  }
  render();
}

async function exportScheduleXlsx(): Promise<void> {
  const kind = currentScheduleKind();
  if (!state.document || !kind) {
    return;
  }
  try {
    // The file shows what the card shows: each blank Location is its room
    // (owner's decision 2026-09-29), and the copy remembers it was automatic.
    const rooms = await planRoomsOf(state.document);
    const shown = withAutoLocations(state.document, autoRoomsFor(state.document, rooms));
    if (kind === "labor") {
      // Plot Nightly: the labor book (Labor, By Device, Rates), as plot labor export writes it. Nothing is kept in the job.
      const file = laborFileName(state.document.project.name);
      downloadBytes(laborXlsx(jobEstimate(state.document), jobLaborTable(companyLabor(), state.document.labor).table), file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      setStatus(`Exported ${file}`);
      render();
      return;
    }
    if (isReadOnlyScheduleKind(kind)) {
      // Read off the model: the file goes out, and its white cells stay as the base the next import compares against.
      const file = tableFileName(state.document.project.name, kind);
      downloadBytes(serializeModelTableXlsx(shown, kind), file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      const copied = applyTracked({ document: state.document, action: { type: "exportSchedule", kind, rooms } });
      if (copied.scheduleCopies !== state.document.scheduleCopies) {
        state.document = copied;
        render();
        await persistOpen("Saved Schedule copy");
      }
      // The file's own name, so he knows what to look for in Downloads (UI audit 32).
      setStatus(`Exported ${file}`);
      render();
      return;
    }
    const bytes = kind === "patching" ? serializePatchingXlsx(shown) : serializeScheduleXlsx(shown, kind);
    state.document = applyTracked({
      document: state.document,
      action: { type: "exportSchedule", kind, rooms },
    });
    const safe = state.document.project.name.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
    const file = `${safe} ${kind === "camera" ? "Camera" : kind === "door" ? "Door" : "Patching"} Schedule.xlsx`;
    downloadBytes(bytes, file, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    render();
    await persistOpen("Saved Schedule copy");
    setStatus(`Exported ${file}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't export that Schedule", "error");
  }
  render();
}

async function copySchedule(): Promise<void> {
  const kind = currentScheduleKind();
  if (!state.document || !kind) {
    return;
  }
  try {
    const rooms = await planRoomsOf(state.document);
    const shown = withAutoLocations(state.document, autoRoomsFor(state.document, rooms));
    if (isReadOnlyScheduleKind(kind)) {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(serializeModelTableTsv(shown, kind));
      setStatus("Copied Schedule");
      render();
      return;
    }
    const tsv = kind === "patching" ? serializePatchingTsv(shown) : serializeScheduleTsv(shown, kind);
    state.document = applyTracked({
      document: state.document,
      action: { type: "exportSchedule", kind, rooms },
    });
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(tsv);
    }
    render();
    await persistOpen("Saved Schedule copy");
    setStatus("Copied Schedule");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't copy that Schedule", "error");
  }
  render();
}

async function startPasteSchedule(): Promise<void> {
  if (!state.document?.scheduleView) {
    return;
  }
  if (navigator.clipboard?.readText) {
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      // Fall through to the paste box when the clipboard is locked.
    }
    if (text.trim().length > 0) {
      let parsed: { patching: PatchingExcelRow[] } | { rows: ScheduleExcelRow[] };
      try {
        parsed = state.document.scheduleView === "patching" ? { patching: parsePatchingTsv(text) } : { rows: parseScheduleTsv(text) };
      } catch (error) {
        // Rows with no Tag column said nothing at all: the apply below never ran to say it.
        setStatus(error instanceof Error ? error.message : "Plot can't paste that Schedule", "error");
        render();
        return;
      }
      try {
        if ("patching" in parsed) await applyPatchingRows(parsed.patching);
        else await applyScheduleRows(parsed.rows);
      } catch {
        // applyScheduleRows already set clashPrompt or status.
      }
      render();
      return;
    }
  }
  state.pastePrompt = { error: "" };
  render();
  document.querySelector<HTMLTextAreaElement>("[data-schedule-paste-text]")?.focus();
}

async function applyPastedSchedule(text: string): Promise<void> {
  try {
    if (state.document?.scheduleView === "patching") {
      await applyPatchingRows(parsePatchingTsv(text));
    } else {
      await applyScheduleRows(parseScheduleTsv(text));
    }
    state.pastePrompt = null;
  } catch (error) {
    if (error instanceof ScheduleClashError || error instanceof PatchingClashError) {
      state.pastePrompt = null;
      render();
      return;
    }
    // The paste box says why under the rows; a toast on top said it twice (critique 6's rule).
    state.pastePrompt = {
      error: error instanceof Error ? error.message : "Plot can't paste that Schedule",
    };
  }
  render();
}

/** Where the rows being imported came from: the file's own name, so a CSV is not called Excel. */
let importFrom = "Excel";
const importedFrom = (message: string): string => message.replace(/^Imported from Excel\./, `Imported from ${importFrom}.`);

async function importScheduleXlsx(file: File): Promise<void> {
  importFrom = file.name || "the file";
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (isReadOnlyScheduleKind(state.document?.scheduleView)) {
      await applyTableRows(await tableFileRows(file.name, bytes));
    } else if (state.document?.scheduleView === "patching") {
      await applyPatchingRows(await parsePatchingXlsx(bytes));
    } else {
      const rows = await parseScheduleXlsx(bytes);
      if (!(await previewScheduleRows(rows, importFrom))) await applyScheduleRows(rows);
    }
  } catch (error) {
    if (!(error instanceof ScheduleClashError) && !(error instanceof PatchingClashError)) {
      setStatus(error instanceof Error ? error.message : "Plot can't import that Excel file", "error");
    }
  } finally {
    importFrom = "Excel";
  }
  render();
}

/**
 * A Camera or Door Schedule file shows what it changes before it changes anything (UI audit KAL-798, C#16):
 * import-preview.ts. True when the preview took the rows (shown, or nothing to change). A file whose cells
 * clash with Plot's goes on to the clash prompt, which is its own review.
 */
async function previewScheduleRows(rows: readonly ScheduleExcelRow[], source: string): Promise<boolean> {
  const kind = currentScheduleKind();
  if (!state.document || !kind || !isScheduleKind(kind) || blocksEdits()) return false;
  const document = state.document;
  const rooms = await planRoomsOf(document);
  let after: PlotDocument;
  let report: ImportReport;
  try {
    report = applyScheduleExcelOn({ document, kind, rows, rooms: autoRoomsFor(document, rooms) }).report;
    after = applyAction({ document, action: { type: "applyScheduleExcel", kind, rows, rooms } });
  } catch {
    return false;
  }
  const preview = importPreviewOf(document, after, kind, rows, report, autoRoomsFor(document, rooms));
  if (!hasPreviewChanges(preview)) {
    if (report.skipped.length > 0) return false;
    setStatus(`Nothing in ${source} changes the ${scheduleTitle(kind)}.${preview.ignored ? ` ${skippedColumnsLine(preview.ignored)}` : ""}`);
    return true;
  }
  openImportPreview({
    preview,
    source,
    onApply: (renames) =>
      void (async () => {
        if (!state.document) return;
        for (const rename of renames) {
          state.document = applyTracked({ document: state.document, action: { type: "editScheduleField", deviceId: rename.deviceId, field: "tag", value: rename.tag } });
        }
        importFrom = source;
        try {
          await applyScheduleRows(rows, undefined, undefined, kind);
        } catch {
          // A clash opened its prompt; any other failure said so on the status line.
        } finally {
          importFrom = "Excel";
        }
        render();
      })(),
  });
  return true;
}

/**
 * Rows pasted in a table pane apply as the strip's do, but the Excel apply opens
 * its table in the strip: a pane's paste leaves the strip as it was.
 */
function keepStripAsItWas(table: OpenScheduleKind | undefined, wasView: OpenScheduleKind | null): void {
  if (!table || !state.document || wasView === table || state.document.scheduleView === wasView) return;
  state.document = { ...state.document, scheduleView: wasView };
}

/** A table read off the model's rows from Excel, waiting on the clash dialog. */
let pendingTableRows: readonly (readonly string[])[] | null = null;

/** Import into the Cable, Access or another table read off the model: by key, Survey's rules, one undo step. */
async function applyTableRows(rows: readonly (readonly string[])[], resolutions?: readonly TableClashResolution[], table?: OpenScheduleKind): Promise<void> {
  // A table pane names its own table; the strip and a file import use the open one.
  const kind = table ?? currentScheduleKind();
  if (!state.document || !isReadOnlyScheduleKind(kind) || blocksEdits()) return;
  const planRooms = await planRoomsOf(state.document);
  const outcome = importTableRows({ document: state.document, id: kind, rows, planRooms, history, ...(resolutions ? { resolutions } : {}) });
  if (outcome.kind === "clash") {
    pendingTableRows = rows;
    state.clashPrompt = { kind, clashes: outcome.clashes, choices: {}, others: outcome.others };
    setStatus(`Plot and Excel disagree on ${outcome.clashes.length} cell${outcome.clashes.length === 1 ? "" : "s"}. Pick which to keep.`);
    return;
  }
  pendingTableRows = null;
  state.clashPrompt = null;
  const wasView = state.document.scheduleView;
  state.document = outcome.document;
  keepStripAsItWas(table, wasView);
  render();
  await persistOpen("Saved Schedule");
  setStatus(importedFrom(outcome.message), outcome.missed ? "error" : "ok");
}

/**
 * Does the job's Excel hold edits the job lacks (bughunt 8, left item 2)? Asked when the job opens, when
 * the Patching Schedule opens and when he comes back to the window (from Excel); every save answers too.
 */
async function refreshJobExcelEdits(): Promise<void> {
  const path = state.openPath;
  if (!path) return;
  try {
    const reply = await api<{ edits: boolean }>(`/api/plots/patching-xlsx-edits?path=${encodeURIComponent(path)}`);
    if (state.openPath !== path || reply.edits === jobExcelEdits) return;
    jobExcelEdits = reply.edits;
    render();
  } catch {
    // The test site keeps no job Excel.
  }
}
window.addEventListener("focus", () => {
  if (state.document?.scheduleView === "patching") void refreshJobExcelEdits();
});

/** The job's Excel being applied: its rows (the same list goes through the clash prompt) and its stamp. */
let jobExcelApplying: { rows: readonly PatchingExcelRow[]; stamp: string; path: string; baseline?: readonly PatchingCopyRow[] } | null = null;

async function applyJobPatchingExcel(): Promise<void> {
  if (!state.document || !state.openPath) {
    setStatus("Save the Project before you apply the job Excel", "error");
    render();
    return;
  }
  try {
    const payload = await api<{ path: string; bytesBase64: string; stamp?: string; ids?: Record<string, string>; copies?: PatchingCopyRow[] }>(
      `/api/plots/patching-xlsx?path=${encodeURIComponent(state.openPath)}`,
    );
    const binary = atob(payload.bytesBase64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    // Each row follows the Device Plot wrote it for, through a renumber since (bughunt 30).
    const rows = withWroteFor(await parsePatchingXlsx(bytes), payload.ids);
    jobExcelApplying = payload.stamp ? { rows, stamp: payload.stamp, path: state.openPath, ...(payload.copies ? { baseline: payload.copies } : {}) } : null;
    await applyPatchingRows(rows);
  } catch (error) {
    if (!(error instanceof PatchingClashError)) {
      setStatus(error instanceof Error ? error.message : "Plot can't apply that job Excel", "error");
    }
  }
  render();
}

async function applyScheduleRows(
  rows: readonly ScheduleExcelRow[],
  resolutions?: readonly ScheduleClashResolution[],
  blocks?: Readonly<Record<string, string>>,
  table?: OpenScheduleKind,
): Promise<void> {
  // A table pane names its own table; the strip and a file import use the open one.
  const kind = table ?? currentScheduleKind();
  if (!state.document || !kind || !isScheduleKind(kind)) {
    return;
  }
  const wasView = state.document.scheduleView;
  const before = state.document.devices.map((device) => ({
    id: device.id,
    placement: device.placement,
  }));
  try {
    const rooms = await planRoomsOf(state.document);
    const report = applyScheduleExcelOn({ document: state.document, kind, rows, resolutions, blocks, rooms: autoRoomsFor(state.document, rooms) }).report;
    state.document = applyTracked({
      document: state.document,
      action: { type: "applyScheduleExcel", kind, rows, resolutions, blocks, rooms },
    });
    keepStripAsItWas(table, wasView);
    state.clashPrompt = null;
    state.pendingScheduleRows = null;
    state.pendingPatchingRows = null;
    const moved = before.some((item) => {
      const next = state.document?.devices.find((device) => device.id === item.id);
      return next ? JSON.stringify(next.placement) !== JSON.stringify(item.placement) : false;
    });
    if (moved) {
      throw new Error("Excel must not place or move a Block on the plan");
    }
    render();
    await persistOpen("Saved Schedule");
    reviewImport(kind, report, (picked) => void applyScheduleRows(rows.filter((row) => picked[row.tag.trim()]), undefined, picked, kind).then(render, render), skippedScheduleColumns(state.document, kind, rows));
  } catch (error) {
    if (error instanceof ScheduleClashError) {
      state.pendingScheduleRows = rows;
      const others = countOtherChanges({ type: "applyScheduleExcel", kind, rows, resolutions: error.clashes.map((clash) => ({ tag: clash.tag, field: clash.field, choice: "keep-mine" as const })) });
      state.clashPrompt = { kind, clashes: error.clashes, choices: {}, others };
      setStatus(`Plot and Excel disagree on ${error.clashes.length} cell${error.clashes.length === 1 ? "" : "s"}. Pick which to keep.`);
      throw error;
    }
    setStatus(error instanceof Error ? error.message : "Plot can't apply Excel", "error");
    throw error;
  }
}

async function applyPatchingRows(
  rows: readonly PatchingExcelRow[],
  resolutions?: readonly PatchingClashResolution[],
  blocks?: Readonly<Record<string, string>>,
): Promise<void> {
  if (!state.document) {
    return;
  }
  const before = state.document.devices.map((device) => ({
    id: device.id,
    placement: device.placement,
  }));
  try {
    const rooms = await planRoomsOf(state.document);
    // The job's Excel is weighed against the cells Plot wrote into it, not the last export (bughunt nov17).
    const baseline = jobExcelApplying?.rows === rows ? jobExcelApplying.baseline : undefined;
    const report = applyPatchingExcelOn({ document: state.document, rows, resolutions, blocks, rooms: autoRoomsFor(state.document, rooms), baseline }).report;
    state.document = applyTracked({
      document: state.document,
      action: { type: "applyPatchingExcel", rows, resolutions, blocks, rooms, ...(baseline ? { baseline } : {}) },
    });
    state.clashPrompt = null;
    state.pendingScheduleRows = null;
    state.pendingPatchingRows = null;
    const moved = before.some((item) => {
      const next = state.document?.devices.find((device) => device.id === item.id);
      return next ? JSON.stringify(next.placement) !== JSON.stringify(item.placement) : false;
    });
    if (moved) {
      throw new Error("Excel must not place or move a Block on the plan");
    }
    render();
    // The job's Excel, applied (clashes settled too): it counts as seen, so this save writes it from the
    // job and a row he did not take no longer holds it (bughunt 9). The old workbook goes to the backups.
    const applying = jobExcelApplying;
    if (applying && applying.rows === rows) {
      jobExcelApplying = null;
      await api(`/api/plots/patching-xlsx-applied`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ path: applying.path, stamp: applying.stamp }) }).catch(() => undefined);
    }
    await persistOpen("Saved Patching Schedule");
    reviewImport("patching", report, (picked) => void applyPatchingRows(rows.filter((row) => picked[row.tag.trim()]), undefined, picked).then(render, render));
  } catch (error) {
    if (error instanceof PatchingClashError) {
      state.pendingPatchingRows = rows;
      const others = countOtherChanges({ type: "applyPatchingExcel", rows, resolutions: error.clashes.map((clash) => ({ tag: clash.tag, field: clash.field, choice: "keep-mine" as const })) });
      state.clashPrompt = { kind: "patching", clashes: error.clashes, choices: {}, others };
      setStatus(`Plot and Excel disagree on ${error.clashes.length} cell${error.clashes.length === 1 ? "" : "s"}. Pick which to keep.`);
      throw error;
    }
    setStatus(error instanceof Error ? error.message : "Plot can't apply Excel", "error");
    throw error;
  }
}

/**
 * How many Devices an import changes besides the clashing cells: a dry run with
 * every clash kept as it is in Plot, compared Device by Device.
 */
function countOtherChanges(action: PlotAction): number {
  if (!state.document) {
    return 0;
  }
  try {
    const trial = applyAction({ document: state.document, action });
    const before = new Map(state.document.devices.map((device) => [device.id, JSON.stringify(device)]));
    return trial.devices.filter((device) => before.get(device.id) !== JSON.stringify(device)).length;
  } catch {
    return 0;
  }
}

/**
 * One summary line for every import; the review list only when a row was
 * held back, so a clean import is one toast (workflow audit 4).
 */
function reviewImport(kind: OpenScheduleKind, report: ImportReport, onAdd: (blocks: Record<string, string>) => void, ignored: readonly string[] = []): void {
  setStatus(importedFrom(`Imported from Excel. ${importSummary(report)}.${ignored.length ? ` ${skippedColumnsLine(ignored)}` : ""}`));
  if (report.skipped.length > 0 && state.document) {
    openImportReview({ report, options: reviewBlockOptions(state.document, kind), source: "Excel", onAdd });
  }
}

/**
 * A Schedule row, a Find hit and the phone card all land on a Device the same
 * way (workflow audit 3 and 9): its Sheet opens, it is picked, and the plan
 * scrolls it clear of the Schedule card. `zoom` is the row menu's Show on plan.
 */
function showDevice(deviceId: string, zoom = false): void {
  const device = state.document?.devices.find((item) => item.id === deviceId);
  if (!state.document || !device) return;
  if (device.placement.kind !== "placed") {
    setStatus(`${device.name} is Unplaced. Drag it from the Unplaced well onto a Page.`);
    render();
    linkScheduleRow(deviceId);
    return;
  }
  const sheetId = device.placement.sheetId;
  const moved = sheetId !== state.selectedSheetId;
  // One paint for the Sheet and the pick: painted twice, a row of a Device on another Sheet cost two builds
  // of the app's frame on a big job (Watchung Hills, Nov 10).
  if (moved) turnToSheet(sheetId);
  state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId, items: [{ kind: "device", id: deviceId }] } });
  syncSelectedDevice();
  // Picked on a Layer hidden on its Sheet: the plan shows nothing, so say why.
  const hidden = hiddenDeviceWords(state.document, deviceId);
  if (hidden) setStatus(hidden);
  render();
  // On the phone the plan sits at Fit with 10 px tags: a found Device is
  // zoomed to, then nudged clear of the card that rises for it.
  const close = zoom || isPhone();
  window.setTimeout(() => {
    if (close) zoomToSelection();
    window.setTimeout(() => revealDevice(deviceId), close ? 60 : 0);
  }, moved ? 260 : 0);
}

/** A closet found by Search: its tag on the plan, picked and zoomed to; with no tag, the Closets panel. */
function showCloset(closetId: string): void {
  const closet = state.document ? closetsOf(state.document).find((item) => item.id === closetId) : undefined;
  if (!state.document || !closet) return;
  const spot = closet.spot;
  if (!spot || !allSheets(state.document).some((sheet) => sheet.id === spot.sheetId)) {
    openLeftPanel("closets");
    setStatus(`${closet.name} has no tag on a plan yet. Place it from the Closets panel.`);
    render();
    return;
  }
  const moved = spot.sheetId !== state.selectedSheetId;
  if (moved) openSheet(spot.sheetId);
  state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId: spot.sheetId, items: [{ kind: "shape", id: spot.shapeId }] } });
  render();
  window.setTimeout(() => zoomToSelection(), moved ? 260 : 0);
}

/**
 * Several table rows picked at once (slice 16): their Devices are picked on
 * the plan Sheet of the first placed one, as one row's pick is, so the
 * selection bar's verbs act on them all. A split view pane that shows that
 * Sheet takes the pick and the desk stays put.
 */
function pickTableRows(deviceIds: readonly string[]): void {
  if (!state.document) return;
  const placed = deviceIds.flatMap((id) => {
    const device = state.document?.devices.find((item) => item.id === id);
    return device && device.placement.kind === "placed" ? [{ id, sheetId: device.placement.sheetId }] : [];
  });
  const first = placed[0];
  if (!first) {
    setStatus("Those rows are Unplaced. Drag them from the Unplaced well onto a Page.");
    render();
    return;
  }
  const on = placed.filter((item) => item.sheetId === first.sheetId).map((item) => item.id);
  const left = deviceIds.length - on.length;
  if (left > 0) setStatus(`Picked ${on.length} on ${drawingNumber(first.sheetId)}. The other ${left} are on another Page or Unplaced.`);
  if (routeDevicePick(on)) return;
  if (first.sheetId !== state.selectedSheetId) openSheet(first.sheetId);
  state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId: first.sheetId, items: on.map((id) => ({ kind: "device" as const, id })) } });
  syncSelectedDevice();
  render();
}

function goToFindHit(hit: FindHit): void {
  if (hit.kind === "device") {
    showDevice(hit.deviceId);
    return;
  }
  if (hit.kind === "annotation" || hit.kind === "plan" || hit.kind === "page") {
    goToFoundWords(hit);
    return;
  }
  if (hit.sheetId !== state.selectedSheetId) openSheet(hit.sheetId);
  if (!state.document) return;
  state.document = applyTracked({ document: state.document, action: { type: "selectNote", sheetId: hit.sheetId, noteId: hit.noteId } });
  render();
  showNoteCard(hit.sheetId, hit.noteId);
}

/** Words found by Find on a Page: an Annotation is picked, words on the plan get a ring; either way the view zooms to them. */
function goToFoundWords(hit: Extract<FindHit, { kind: "annotation" | "plan" | "page" }>, padOf: (side: number) => number = (side) => Math.max(120, side * 2)): void {
  if (!state.document) return;
  const moved = hit.sheetId !== state.selectedSheetId;
  if (moved) turnToSheet(hit.sheetId);
  // In the Viewport a zoom sets what prints; looking at found words must not, so the Sheet zooms instead.
  if (state.focus === "viewport") state.focus = "sheet";
  if (hit.kind === "annotation") {
    state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId: hit.sheetId, items: [{ kind: "shape", id: hit.shapeId }] } });
  } else {
    markFoundWords(hit.sheetId, hit.box, hit.kind === "page");
  }
  render();
  window.setTimeout(() => {
    if (hit.kind === "annotation") {
      zoomToSelection();
      return;
    }
    const ring = document.querySelector<SVGGraphicsElement>("[data-find-mark]");
    const api = cameraApi.peek();
    if (!ring || !api) return;
    // Room round the words, so the walls and doors beside them say where on the floor they are.
    const box = ring.getBoundingClientRect();
    const pad = padOf(Math.max(box.width, box.height));
    api.zoomToClientBox({ left: box.left - pad, top: box.top - pad, right: box.right + pad, bottom: box.bottom + pad });
  }, moved ? 260 : 0);
}

/** The words printed on every plan PDF in the job, by Sheet id, for Find. A picture plan has no words to read. */
async function planWordsOf(document: PlotDocument): Promise<ReadonlyMap<string, readonly PlanTextBox[]>> {
  const sheets = allSheets(document).filter((sheet) => sheet.viewport.underlay?.source.kind === "pdf");
  const words = await Promise.all(sheets.map((sheet) => loadPlanText(sheet).catch(() => [])));
  return new Map(sheets.map((sheet, index) => [sheet.id, words[index]!]));
}

function chooseClash(tag: string, field: string, choice: ScheduleClashChoice): void {
  if (!state.clashPrompt) {
    return;
  }
  state.clashPrompt = {
    ...state.clashPrompt,
    choices: { ...state.clashPrompt.choices, [clashKey(tag, field)]: choice },
  };
  render();
}

function closeClashPrompt(): void {
  state.clashPrompt = null;
  state.pendingScheduleRows = null;
  state.pendingPatchingRows = null;
  pendingTableRows = null;
  render();
}

async function applyClashChoices(): Promise<void> {
  if (!state.clashPrompt) {
    return;
  }
  const resolutions = state.clashPrompt.clashes.flatMap((clash) => {
    const choice = state.clashPrompt?.choices[clashKey(clash.tag, clash.field)];
    return choice ? [{ tag: clash.tag, field: clash.field, choice }] : [];
  });
  if (resolutions.length !== state.clashPrompt.clashes.length) {
    setStatus("Pick Plot or Excel for each cell", "error");
    render();
    return;
  }
  // The table the clash came from, which may sit in a pane rather than the strip.
  const table = state.clashPrompt.kind;
  try {
    if (isReadOnlyScheduleKind(state.clashPrompt.kind) && pendingTableRows) {
      await applyTableRows(pendingTableRows, resolutions, table);
    } else if (state.clashPrompt.kind === "patching" && state.pendingPatchingRows) {
      await applyPatchingRows(
        state.pendingPatchingRows,
        resolutions.map((item) => ({
          tag: item.tag,
          field: item.field as PatchingField,
          choice: item.choice,
        })),
      );
    } else if (state.pendingScheduleRows) {
      await applyScheduleRows(
        state.pendingScheduleRows,
        resolutions as ScheduleClashResolution[],
        undefined,
        table,
      );
    }
  } catch {
    render();
    return;
  }
  render();
}

/**
 * The Schedule grid's way into the model. A typed cell, a clear or a fill is
 * one gesture and one undo step; a paste goes through the Excel apply, so it
 * matches by Tag, asks about clashes and never places a Device on the plan.
 */
/** Cell edits from a grid, one undo step: the strip's grid or a split view pane's. */
/**
 * A Type or Typical picked in a schedule says what it changed, since both read
 * as if they changed the whole job (Isaiah, 2026-10-21). A row's Type swaps
 * that one Device's model; a row's Typical sets that one Device's Typical. A
 * model's own Typical, which every Device of it follows, lives in the
 * Typicals pane (Revit's rule: a row's pick is the element's, not the type's).
 */
function scopeOfGridEdit(document: PlotDocument, edits: readonly GridEdit[]): string | null {
  if (edits.length !== 1) return null;
  const edit = edits[0]!;
  if (edit.key !== "typical" && edit.key !== "type") return null;
  const device = document.devices.find((item) => item.id === edit.deviceId);
  if (!device) return null;
  const tag = device.name;
  const code = typicalOfDevice(document, device);
  const now = code ? typicalCode(code) : "none";
  if (edit.key === "type") {
    return `Only ${tag} changed Type. Its Typical is now ${now}${device.typical?.override ? ", the one you set" : ", its Type's"}.`;
  }
  if (!device.typical?.override) return `${tag} follows its Type's Typical again: ${now}.`;
  return `Only ${tag} uses ${now}. Other Blocks of its Type keep theirs. To change them all, set the Type's Typical in the Typicals pane.`;
}

function commitGridCells(kind: OpenScheduleKind, edits: readonly GridEdit[]): void {
    if (!state.document) {
      return;
    }
    try {
      const actions = actionsForEdits(gridViewOf(state.document, kind), edits);
      if (actions.length > 0) {
        state.document = commitGridEdits({ document: state.document, actions, history });
        const said = scopeOfGridEdit(state.document, edits);
        if (said) setStatus(said, "ok");
        window.clearTimeout(fieldSaveTimer);
        fieldSaveTimer = window.setTimeout(() => {
          void persistOpen(kind === "patching" ? "Saved Patching Schedule" : "Saved Schedule");
        }, 280);
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Plot can't edit that Schedule cell", "error");
    }
    render();
}

/** A custom table's own step (Columns control, row menu): one undo step, said in the status line (slice 17). */
/** Plot Nightly: the Labor card's Save for later jobs. */
async function saveLaborForLaterJobs(): Promise<void> {
  if (!state.document) return;
  const reply = await saveCompanyLabor(state.document.labor);
  setStatus(reply.message, reply.ok ? "ok" : "error");
  render();
}

async function commitTableActions(actions: readonly GridEditAction[]): Promise<void> {
  if (!state.document || actions.length === 0) return;
  try {
    state.document = commitGridEdits({ document: state.document, actions, history });
    render();
    await persistOpen("Saved table");
    const what = actions[0]?.type === "editCustomTable" ? actions[0].what : undefined;
    if (what) setStatus(`${what}. Ctrl+Z takes it back.`, "ok");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't change that table", "error");
  }
  render();
}

/**
 * A row reached with a key whose Device is on another plan Sheet: that Sheet opens once the keys
 * rest. Opening it costs a full paint (0.25 s on Watchung), and paid on each arrow key it left the
 * cell pick a key behind the hand; Excel's arrows never wait. A click, or a row on the Sheet
 * already open, shows at once (hand walk 2026-11-10).
 */
let rowPickTimer = 0;
let gridMoveKeyAt = -Infinity;
const ROW_PICK_REST_MS = 260;
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (event) => {
    if (/^(Arrow|Page)|^(Enter|Tab|Home|End)$/.test(event.key)) gridMoveKeyAt = performance.now();
  }, true);
}

function followRowPick(deviceId: string): void {
  window.clearTimeout(rowPickTimer);
  if (routeDevicePick(deviceId)) return;
  const placement = state.document?.devices.find((item) => item.id === deviceId)?.placement;
  const elsewhere = placement?.kind === "placed" && placement.sheetId !== state.selectedSheetId;
  if (!elsewhere || performance.now() - gridMoveKeyAt > ROW_PICK_REST_MS) {
    showDevice(deviceId);
    return;
  }
  const picked = state.document?.selection;
  const go = (): void => {
    // He picked something else, or shut the schedule, while the keys rested: that stands.
    if (!state.document?.scheduleView || state.document.selection !== picked) return;
    // Typing began first: the paint would shut the cell after one letter. The plan follows when the cell is done.
    if (document.querySelector("[data-schedule-grid] td.editor")) {
      rowPickTimer = window.setTimeout(go, ROW_PICK_REST_MS);
      return;
    }
    showDevice(deviceId);
  };
  rowPickTimer = window.setTimeout(go, ROW_PICK_REST_MS);
}

/** Where the job's history stands, for the column width steps that sit beside it (column-width-steps.ts). */
function stepMark(): { here: string; next: string } {
  const steps = history.timeline();
  const name = (offset: number): string => {
    const step = steps.find((one) => one.offset === offset);
    return step ? `${step.at}|${step.label}` : "none";
  };
  return { here: `${history.depth().past}|${name(0)}`, next: name(1) };
}
const widthSteps = createWidthSteps(stepMark);

/** Undo or Redo of a column width, when that is the step in turn. True when it took the key. */
function widthStep(back: boolean): boolean {
  const kind = state.document?.scheduleView ?? null;
  const step = back ? widthSteps.takeUndo(kind) : widthSteps.takeRedo(kind);
  if (!step || !kind) return false;
  setScheduleColumnWidths(kind, step.columns, back ? step.from : step.to);
  setStatus(`${back ? "Undid" : "Redid"} Column Width`);
  render();
  return true;
}

editTableCells.provide((kind, edits) => commitGridCells(kind, edits));

const scheduleGridHandlers: GridHandlers = {
  onTableActions: (_kind, actions) => void commitTableActions(actions),
  onEdits: (kind, edits) => {
    if (state.document?.scheduleView === kind) commitGridCells(kind, edits);
  },
  onPaste: (kind, plan) => {
    void applyGridPaste(kind, plan);
  },
  onError: (message) => {
    setStatus(message, "error");
    render();
  },
  onUndo: () => {
    void undoStep();
  },
  onRedo: () => {
    void redoStep();
  },
  onColumnWidths: (kind, columns, to, from) => widthSteps.note(kind, columns, to, from),
  onGridMade: () => widthSteps.clear(),
  onRowPick: (_kind, deviceId) => followRowPick(deviceId),
  onRowsPick: (_kind, deviceIds) => {
    window.clearTimeout(rowPickTimer);
    pickTableRows(deviceIds);
  },
  onShowOnPlan: (deviceId, all) => {
    if (!all || all.length < 2) return showDevice(deviceId, true);
    const before = state.selectedSheetId;
    pickTableRows(all);
    window.setTimeout(() => zoomToSelection(), state.selectedSheetId === before ? 0 : 260);
  },
  // A row is a Device: deleting it asks the same renumber-or-gap question the plan does.
  onDeleteDevice: (deviceId) => {
    state.selectedDeviceId = deviceId;
    state.deletePromptId = deviceId;
    state.deletePromptIds = [deviceId];
    render();
  },
};

/** A split view table pane's grid: any table, whether or not the strip shows it. */
const paneGridHandlers: GridHandlers = {
  ...scheduleGridHandlers,
  onEdits: (kind, edits) => commitGridCells(kind, edits),
  // A table pane pastes as the strip does: new rows past the last Device included (views polish).
  onPaste: (kind, plan) => void applyGridPaste(kind, plan),
};

async function applyGridPaste(kind: OpenScheduleKind, plan: GridPastePlan): Promise<void> {
  if (!state.document) {
    return;
  }
  try {
    // Renamed Tags and the cells beside them land together: one paste, one Ctrl+Z.
    const actions = pasteGridActions(gridViewOf(state.document, kind), plan);
    if (actions.length > 0) {
      state.document = commitGridEdits({ document: state.document, actions, history });
      // A custom table's paste says what it did once saved, so the save's own word does not cover it.
      const saving = persistOpen(kind === "patching" ? "Saved Patching Schedule" : "Saved Schedule");
      if (plan.said) await saving;
    }
    if (plan.tableRows) {
      await applyTableRows(plan.tableRows, undefined, kind);
    } else if (kind === "patching" && plan.patchingRows.length > 0) {
      await applyPatchingRows(plan.patchingRows);
    } else if (kind !== "patching" && plan.scheduleRows.length > 0) {
      await applyScheduleRows(plan.scheduleRows, undefined, undefined, kind);
    }
    // A custom table says what the paste did: "Pasted 300 rows. The first row named the 5 columns."
    if (plan.said) setStatus(plan.said, plan.actions?.length ? "ok" : "error");
    const words = pastedWords(plan);
    // Like the left-out rows below, a toast: a paste that did not all land is worth a look.
    if (words) setStatus(words, "error");
    if (plan.skipped > 0) {
      const rows = `${plan.skipped} row${plan.skipped === 1 ? "" : "s"}`;
      setStatus(`Pasted. Plot left out ${rows} past the last Block because they had no Tag.`, "error");
    }
  } catch (error) {
    if (!(error instanceof ScheduleClashError) && !(error instanceof PatchingClashError)) {
      setStatus(error instanceof Error ? error.message : "Plot can't paste those cells", "error");
    }
  }
  render();
}

async function setBuildingFloor(buildingFloor: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "setSheetBuildingFloor", sheetId: state.selectedSheetId, buildingFloor },
    });
    state.newSheetFloor = buildingFloor;
    render();
    await persistOpen("Saved floor");
    setStatus(`Floor ${floorLabel(buildingFloor)} on ${state.selectedSheetId}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't set floor", "error");
  }
  render();
}

async function placeOpenScheduleOnSheet(): Promise<void> {
  const kind = state.document?.scheduleView;
  if (!state.document || !state.selectedSheetId || !kind) {
    setStatus("Open a schedule, then put it on the page", "error");
    render();
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "placeSheetTable", sheetId: state.selectedSheetId, kind },
    });
    render();
    await persistOpen("Saved schedule on the page");
    setStatus("Schedule is on the page. Drag its title to move it.");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't put the schedule on the page", "error");
  }
  render();
}

async function moveSheetTable(xIn: number, yIn: number, size?: { widthIn: number; heightIn: number }): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "moveSheetTable", sheetId: state.selectedSheetId, xIn, yIn, ...(size ?? {}) },
    });
    // The drag moved the table's own box; this paint makes the page agree with the job, so Undo
    // lights up and a later Undo has a paint to put the table back with (drag audit, 2026-11-09).
    render();
    await persistOpen(size ? "Resized schedule" : "Moved schedule");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't move the schedule", "error");
    render();
  }
}

async function zoomSheetView(viewId: string, zoom: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    dragWrite(`wheel:view:${viewId}`, { type: "setSheetViewZoom", sheetId: state.selectedSheetId, viewId, zoom }, "Zoom View", "pause");
    // Drawn before the save: a paint leaves the wheel's undo step open, so one burst of notches is one step (UI audit 25).
    render();
    await persistOpen("Zoomed View");
    render();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't zoom that View", "error");
    render();
  }
}

async function moveSheetView(viewId: string, xIn: number, yIn: number, size?: { widthIn: number; heightIn: number }): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "moveSheetView", sheetId: state.selectedSheetId, viewId, xIn, yIn, ...(size ?? {}) },
    });
    // As a placed schedule's move: the paint lights Undo and gives a later Undo something to put back.
    render();
    await persistOpen(size ? "Resized View" : "Moved View");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't move that View", "error");
    render();
  }
}

async function addNotes(): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    setStatus("Add a Page before you add Keynotes", "error");
    render();
    return;
  }
  try {
    // In empty paper, clear of the plan and the title block (critique 6).
    const onDesk = findSheet(state.document, state.selectedSheetId);
    const goTo = notesGoTo(onDesk);
    if (onDesk && goTo) {
      if (goTo.noteId) state.document = applyTracked({ document: state.document, action: { type: "selectNote", sheetId: onDesk.id, noteId: goTo.noteId } });
      state.selectedDeviceId = null;
      state.chrome = { ...CHROME_CLOSED, stencil: state.chrome.stencil };
      openLeftPanel("notes");
      setStatus(goTo.status);
      render();
      if (goTo.noteId) focusNoteRow(goTo.noteId);
      return;
    }
    const at = onDesk && !onDesk.notes ? pickNotesCorner(state.document, onDesk, { widthIn: GENERAL_NOTES_WIDTH_IN, heightIn: NOTES_ROOM_IN })?.box : undefined;
    state.document = applyTracked({
      document: state.document,
      action: { type: "addNotes", sheetId: state.selectedSheetId, ...(at ? { at } : {}) },
    });
    const first = findSheet(state.document, state.selectedSheetId)?.notes?.notes[0];
    if (first) {
      state.document = applyTracked({
        document: state.document,
        action: { type: "selectNote", sheetId: state.selectedSheetId, noteId: first.id },
      });
    }
    state.selectedDeviceId = null;
    // The Notes list is where he types (workflow audit 2), so it opens with the
    // caret in note 1. The dock's Notes menu stays shut: its close-on-press
    // repainted the desk under his first click and dropped the caret.
    state.chrome = { ...CHROME_CLOSED, stencil: state.chrome.stencil };
    openLeftPanel("notes");
    setStatus("Keynotes on the Page · type keynote 1, Enter for the next");
    render();
    if (first) {
      focusNoteRow(first.id);
    }
    await persistOpen("Saved Notes");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't add Notes", "error");
    render();
  }
}

async function addNoteItem(): Promise<string | null> {
  if (!state.document || !state.selectedSheetId) {
    return null;
  }
  let createdId: string | null = null;
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "addNoteItem", sheetId: state.selectedSheetId },
    });
    const last = findSheet(state.document, state.selectedSheetId)?.notes?.notes.at(-1);
    if (last) {
      state.document = applyTracked({
        document: state.document,
        action: { type: "selectNote", sheetId: state.selectedSheetId, noteId: last.id },
      });
    }
    createdId = last?.id ?? null;
    setStatus(last ? `Note ${last.number}` : "Note added");
    render();
    // Not awaited: the new note takes the caret now, so a fast typist's keys
    // after Enter land in it rather than in the note he just left.
    void persistOpen("Saved Note");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't add a Note", "error");
    render();
  }
  return createdId;
}

async function editNote(noteId: string, patch: { number?: number; text?: string }): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    const action: PlotAction = { type: "editNote", sheetId: state.selectedSheetId, noteId, ...patch };
    if (patch.number === undefined) {
      // Typing a note is one undo step per note, like a title block field.
      typeIntoField(`note:${noteId}`, action, historyLabel(action) ?? "Edit a Note");
    } else {
      state.document = applyTracked({ document: state.document, action });
    }
    const sheet = findSheet(state.document, state.selectedSheetId);
    if (sheet) {
      syncMarkerNumbers(document.querySelector(".desk-stack") ?? document.body, sheet);
    }
    window.clearTimeout(fieldSaveTimer);
    fieldSaveTimer = window.setTimeout(() => {
      void persistOpen("Saved Notes");
    }, 280);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't edit that Note", "error");
    render();
  }
}

async function moveNotes(xIn: number, yIn: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    dragWrite("drag:notes", { type: "moveNotes", sheetId: state.selectedSheetId, xIn, yIn }, "Move Keynotes frame");
    window.clearTimeout(fieldSaveTimer);
    fieldSaveTimer = window.setTimeout(() => {
      void persistOpen("Saved Notes");
    }, 280);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't move Notes", "error");
    render();
  }
}

async function resizeNotes(box: { xIn: number; yIn: number; widthIn: number; heightIn: number }): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    dragWrite("drag:notes-size", { type: "resizeNotes", sheetId: state.selectedSheetId, ...box }, "Resize Keynotes frame");
    window.clearTimeout(fieldSaveTimer);
    fieldSaveTimer = window.setTimeout(() => {
      void persistOpen("Saved Notes");
    }, 280);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't resize Notes", "error");
    render();
  }
}

function clearNoteOrMarkerSelection(): void {
  if (!state.document || state.document.selection.kind === "none") {
    return;
  }
  state.document = applyTracked({
    document: state.document,
    action: { type: "selectNote", sheetId: state.document.selection.sheetId, noteId: null },
  });
}

/** The note he last picked or typed in: Place marker points at it once the pick has gone (review 8). */
let lastNoteId: string | null = null;

async function selectNote(noteId: string | null): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  if (noteId) lastNoteId = noteId;
  if (state.document.selection.kind === "note" && state.document.selection.noteId === noteId) {
    return;
  }
  // Picking another note while Place marker is armed points the next Marker at it.
  if (state.pendingMarkerNoteId && noteId) {
    state.pendingMarkerNoteId = noteId;
  }
  const active = document.activeElement;
  const restore =
    noteId &&
    active instanceof HTMLElement &&
    (active.closest(`[data-note-id="${noteId}"]`) instanceof HTMLElement)
      ? active.dataset.noteText !== undefined
        ? "text"
        : active.dataset.noteNumber !== undefined
          ? "number"
          : null
      : null;
  state.selectedDeviceId = null;
  state.document = applyTracked({
    document: state.document,
    action: { type: "selectNote", sheetId: state.selectedSheetId, noteId },
  });
  render();
  if (restore && noteId) {
    const row = document.querySelector(`[data-note-id="${CSS.escape(noteId)}"]`);
    row?.querySelector<HTMLElement>(restore === "text" ? "[data-note-text]" : "[data-note-number]")?.focus();
  }
}

async function selectMarker(markerId: string | null): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  if (state.document.selection.kind === "marker" && state.document.selection.markerId === markerId) {
    return;
  }
  // Every press on empty plan clears the Marker pick. With nothing picked that repainted the desk
  // under the press, and the first window drag after going into the plan was lost (KAL-972).
  if (markerId === null && state.document.selection.kind === "none") {
    return;
  }
  state.selectedDeviceId = null;
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "selectMarker", sheetId: state.selectedSheetId, markerId },
    });
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't select that Keynote", "error");
  }
  render();
}

function togglePlaceMarker(): void {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  if (state.pendingMarkerNoteId) {
    state.pendingMarkerNoteId = null;
    setStatus("Done placing keynotes");
    render();
    return;
  }
  const sheet = findSheet(state.document, state.selectedSheetId);
  const last = sheet?.notes?.notes.find((item) => item.id === lastNoteId);
  const picked = sheet ? selectedNoteOf(sheet, state.document.selection) ?? last ?? sheet.notes?.notes[0] : undefined;
  // Enter after a note leaves the caret in a new blank one. A blank note prints nothing and takes no number,
  // so the Marker is for the note typed last, not the blank under it.
  const all = sheet?.notes?.notes ?? [];
  const written = picked && !picked.text.trim() ? all.slice(0, all.indexOf(picked)).reverse().find((item) => item.text.trim()) : undefined;
  const note = written ?? picked;
  if (!note) {
    setStatus("Add Keynotes before you drop a Keynote symbol", "error");
    render();
    return;
  }
  state.pendingMarkerNoteId = note.id;
  state.pendingBlockId = null;
  closePhoneDrawer();
  setStatus(`Click the Viewport to mark Note ${note.number}`);
  render();
}

async function setPuff(puff: boolean): Promise<void> {
  state.pendingMarkerPuff = puff;
  if (!state.document || !state.selectedSheetId || state.document.selection.kind !== "marker") {
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: {
        type: "setMarkerPuff",
        sheetId: state.selectedSheetId,
        markerId: state.document.selection.markerId,
        puff,
      },
    });
    render();
    await persistOpen("Saved Keynote");
    setStatus(puff ? "Puff on that Keynote" : "Puff off that Keynote");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't set puff", "error");
  }
  render();
}

async function dropMarker(noteId: string, xIn: number, yIn: number, puff: boolean): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    setStatus("Add a Page before you drop a Keynote symbol", "error");
    render();
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "addMarker", sheetId: state.selectedSheetId, noteId, xIn, yIn, puff },
    });
    const created = findSheet(state.document, state.selectedSheetId)?.markers.at(-1);
    if (created) {
      state.document = applyTracked({
        document: state.document,
        action: { type: "selectMarker", sheetId: state.selectedSheetId, markerId: created.id },
      });
    }
    // Place marker stays armed, as Rayon's Loop does: click, click, Esc stops.
    state.selectedDeviceId = null;
    const number = findSheet(state.document, state.selectedSheetId)?.notes?.notes.find((note) => note.id === noteId)?.number;
    const said = `Keynote ${number ?? "?"} dropped · click for another · Esc stops`;
    // Paint first, then write, as dropDevice does: the Marker shows at once.
    setStatus(said);
    render();
    await persistOpen("Saved Keynote");
    setStatus(said);
  } catch (error) {
    state.pendingMarkerNoteId = null;
    setStatus(error instanceof Error ? error.message : "Plot can't drop that Keynote", "error");
  }
  render();
}

async function retargetSelectedMarker(noteId: string): Promise<void> {
  if (!state.document || !state.selectedSheetId || state.document.selection.kind !== "marker") {
    return;
  }
  const sheet = findSheet(state.document, state.selectedSheetId);
  const before = sheet?.notes?.notes.map((note) => ({ id: note.id, number: note.number, text: note.text }));
  try {
    state.document = applyTracked({
      document: state.document,
      action: {
        type: "retargetMarker",
        sheetId: state.selectedSheetId,
        markerId: state.document.selection.markerId,
        noteId,
      },
    });
    const after = findSheet(state.document, state.selectedSheetId)?.notes?.notes.map((note) => ({
      id: note.id,
      number: note.number,
      text: note.text,
    }));
    if (JSON.stringify(before) !== JSON.stringify(after)) {
      throw new Error("Retargeting a Keynote must not rename the list");
    }
    render();
    await persistOpen("Saved Keynote");
    setStatus("The Keynote symbol now points at another Keynote");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't retarget that Keynote", "error");
  }
  render();
}

async function deleteSelectedNote(noteId?: string): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  const sheet = findSheet(state.document, state.selectedSheetId);
  const note = sheet
    ? noteId
      ? sheet.notes?.notes.find((item) => item.id === noteId)
      : selectedNoteOf(sheet, state.document.selection)
    : undefined;
  if (!note) {
    return;
  }
  const markerCount = sheet?.markers.filter((marker) => marker.noteId === note.id).length ?? 0;
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "deleteNote", sheetId: state.selectedSheetId, noteId: note.id },
    });
    state.pendingMarkerNoteId = null;
    render();
    await persistOpen("Saved Notes");
    setStatus(
      markerCount > 0
        ? `Deleted Keynote ${note.number} and ${markerCount} Keynote symbol${markerCount === 1 ? "" : "s"}`
        : `Deleted Keynote ${note.number}`,
    );
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't delete that Note", "error");
  }
  render();
}

async function deleteSelectedMarker(): Promise<void> {
  if (!state.document || !state.selectedSheetId || state.document.selection.kind !== "marker") {
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "deleteMarker", sheetId: state.selectedSheetId, markerId: state.document.selection.markerId },
    });
    render();
    await persistOpen("Saved Keynote");
    setStatus("Deleted Keynote");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't delete that Keynote", "error");
  }
  render();
}

/**
 * Undo can take back the Sheet he was looking at — Add Sheet is an action like any
 * other. The open Sheet then names something the Project no longer has, and every
 * paint after it throws. So the open Sheet follows the document back: the first
 * one still there, or the empty desk if he undid them all.
 */
function syncSelectedSheet(): void {
  if (!state.document) {
    return;
  }
  if (state.selectedSheetId && findSheet(state.document, state.selectedSheetId)) {
    return;
  }
  const sheets = state.document.sections.flatMap((section) => section.sheets);
  if (!state.selectedSheetId && sheets.length === 0) {
    return;
  }
  // Redo puts a Sheet back, and he should be looking at it rather than at the
  // empty desk his last undo left him on.
  state.selectedSheetId = sheets[sheets.length - 1]?.id ?? null;
  state.focus = "sheet";
  clearNoteOrMarkerSelection();
  state.pendingMarkerNoteId = null;
  writeSession();
}

function syncSelectedDevice(): void {
  if (!state.document) {
    state.selectedDeviceId = null;
    return;
  }
  const ids = selectedDeviceIds(state.document.selection);
  state.selectedDeviceId = ids[0] ?? null;
}

/**
 * A key acts on what he sees picked (broken-feel audit, 2026-11-10). A pick
 * lives on one Sheet and stays while he opens another, so a schedule or a riser
 * can outline it. On a page that shows none of it, Delete still asked to delete
 * a Device he could not see, and once he had chosen Renumber it went with no
 * question. Shown here means: on its own Sheet, in a split pane, or drawn on
 * this page (a schedule row, a riser group, a wall box). A Typical's detail
 * that the pick only uses does not count: Delete there would take the Device.
 */
type AwayPick = { home: string; deviceIds: string[]; items: PickItem[]; count: number; shown: boolean };

/** A pick that lives on another Sheet than the open one, and whether this page shows it. Null in a split view, and when the pick is on the open Sheet. */
function awayPick(): AwayPick | null {
  const doc = state.document;
  if (!doc || currentLayout().mode !== "single") return null;
  let home: string;
  let deviceIds: string[];
  let items: PickItem[];
  if (doc.selection.kind !== "none") {
    home = doc.selection.sheetId;
    deviceIds = selectedDeviceIds(doc.selection);
    items = selectionItems(doc.selection);
  } else {
    // The Device last picked, kept for the card and the lists after the pick itself is let go.
    const device = state.selectedDeviceId ? doc.devices.find((item) => item.id === state.selectedDeviceId) : undefined;
    if (!device || device.placement.kind !== "placed") return null;
    home = device.placement.sheetId;
    deviceIds = [device.id];
    items = [{ kind: "device", id: device.id }];
  }
  if (home === state.selectedSheetId) return null;
  const found = outlineSelectors(doc, deviceIds).filter((selector) => !selector.startsWith("[data-open-typical"));
  // Rows he picked himself on a schedule or the Patching Schedule wear their own outline (show-on.ts).
  const rows = pickedRowSelector(deviceIds);
  const shown = (found.length > 0 && document.querySelector(`[data-desk] :is(${found.join(", ")})`) !== null) || (rows !== "" && document.querySelector(`[data-desk] :is(${rows})`) !== null);
  return { home, deviceIds, items, count: Math.max(1, items.length), shown };
}

/** The pick, when nothing on this page shows it. */
function hiddenPick(): AwayPick | null {
  const away = awayPick();
  return away && !away.shown ? away : null;
}

/** What a toast calls the pick: the Device's name, or how many things. */
function pickWords(pick: AwayPick): { what: string; many: boolean } {
  const only = pick.deviceIds.length === 1 && pick.count === 1 ? state.document?.devices.find((device) => device.id === pick.deviceIds[0]) : undefined;
  const many = pick.count > 1;
  return { what: only ? only.name : many ? `${pick.count} things` : "The pick", many };
}

/**
 * Copy, Cut and Duplicate on a pick whose Sheet is not open (a row picked on a
 * schedule page, a Device left picked on a plan). Copy takes it, so a paste on
 * a plan gives a copy. Cut and Duplicate would change a plan he cannot see, so
 * they say where it is. They used to do nothing and say nothing (broken-feel audit, 2026-11-10).
 */
function clipKeyOnAwayPick(event: KeyboardEvent): boolean {
  const verb = matchesShortcut(event, "copy") ? "copy" : matchesShortcut(event, "cut") ? "cut" : matchesShortcut(event, "duplicate") ? "duplicate" : null;
  return verb !== null && clipOnAwayPick(verb);
}

function clipOnAwayPick(verb: "copy" | "cut" | "duplicate"): boolean {
  if (!state.document) return false;
  if (sayFramePick(verb)) return true;
  const away = awayPick();
  if (!away) return false;
  const sheet = findSheet(state.document, away.home);
  if (!sheet) return false;
  const number = drawingNumber(away.home);
  const { what, many } = pickWords(away);
  if (verb === "copy") {
    const count = copyPickOn(sheet, state.document.devices, away.items);
    if (count === 0) return false;
    setStatus(`Copied ${what}. Paste ${many ? "them" : "it"} on a plan.`);
  } else {
    setStatus(`${what} ${many ? "are" : "is"} on ${number}. Open ${number} to ${verb} ${many ? "them" : "it"}.`, "ok", null, { label: `Open ${number}`, run: () => openSheet(away.home) });
  }
  render();
  return true;
}

/** What Delete does with the pick, from the key or a menu (a schedule row's right-click). True when it acted. */
function deleteOnPick(): boolean {
  if (state.deletePromptId) return false;
  if (sayHiddenPick("delete") || sayFramePick("delete")) return true;
  if (state.document?.selection.kind === "marker") {
    void deleteSelectedMarker();
    return true;
  }
  if (state.document?.selection.kind === "note") {
    void deleteSelectedNote();
    return true;
  }
  if (state.document && selectionItems(state.document.selection).length > 0) {
    promptDeleteSelection();
    return true;
  }
  if (state.selectedDeviceId) {
    state.deletePromptId = state.selectedDeviceId;
    state.deletePromptIds = [state.selectedDeviceId];
    render();
    return true;
  }
  return sayOpenTypical();
}

/**
 * The Viewport frame picked in Sheet mode (frame-pick.ts) is part of the Sheet:
 * Delete, Cut, Copy and Duplicate did nothing to it and said nothing. True when it said why.
 */
function sayFramePick(verb: string): boolean {
  const doc = state.document;
  if (!doc || !state.selectedSheetId || !framePickedOn(state.selectedSheetId) || doc.selection.kind !== "none") return false;
  setStatus(`You can't ${verb} the Viewport. Double-click it to work on what is in it.`);
  render();
  return true;
}

/** Say where the pick is, with a button that opens that Sheet. True when the pick is not on this page. */
function sayHiddenPick(verb: string): boolean {
  const hidden = hiddenPick();
  if (!hidden || !state.document) return false;
  const number = drawingNumber(hidden.home);
  const { what, many } = pickWords(hidden);
  setStatus(`${what} ${many ? "are" : "is"} picked on ${number}. Open ${number} to ${verb} ${many ? "them" : "it"}.`, "ok", null, { label: `Open ${number}`, run: () => openSheet(hidden.home) });
  render();
  return true;
}

/**
 * The picked things on a locked Layer of the open Sheet: Delete used to ask its
 * question first and refuse after the answer. True when it said so instead.
 */
function sayLockedPick(verb: string): boolean {
  const doc = state.document;
  const sheet = selectedSheet();
  if (!doc || !sheet) return false;
  const items: PickItem[] = doc.selection.kind !== "none" && doc.selection.sheetId === sheet.id ? selectionItems(doc.selection) : [];
  const layerIds = items.flatMap((item) => {
    const device = item.kind === "device" ? doc.devices.find((entry) => entry.id === item.id) : undefined;
    const layerId = device ? lockLayerOf(sheet.layerStates, device) : item.kind === "shape" ? sheet.shapes.find((shape) => shape.id === item.id)?.layerId : item.kind === "pathway" ? sheet.pathways?.find((route) => route.id === item.id)?.layerId : undefined;
    return layerId && isLayerLocked(sheet.layerStates, layerId) ? [layerId] : [];
  });
  if (layerIds.length === 0) return false;
  const names = doc.layers.filter((layer) => layerIds.includes(layer.id)).map((layer) => layer.name);
  setStatus(names.length === 1 ? `The ${names[0]} Layer is locked on this Page. Unlock it in Layers to ${verb} this.` : `These Layers are locked on this Page. Unlock them in Layers to ${verb} this.`, "error");
  render();
  return true;
}

function promptDeleteSelection(): void {
  if (!state.document) {
    return;
  }
  if (sayHiddenPick("delete") || sayLockedPick("delete")) {
    return;
  }
  closeChromeMenus();
  const items = selectionItems(state.document.selection);
  const deviceIds = selectedDeviceIds(state.document.selection);
  if (items.length === 0 && state.selectedDeviceId) {
    state.deletePromptId = state.selectedDeviceId;
    state.deletePromptIds = [state.selectedDeviceId];
    render();
    return;
  }
  if (deviceIds.length > 0) {
    if (deleteModeChosen()) {
      void deleteWithRememberedMode(items);
      return;
    }
    state.deletePromptId = deviceIds[0] ?? null;
    state.deletePromptIds = deviceIds;
    if (!paintSlotOnly("dialog-delete", deleteDialogHtmlNow())) render();
    return;
  }
  if (items.length > 0) {
    void deleteCurrentSelection();
  }
}

/**
 * Nothing is picked, but the Typical open in the panel is outlined on its detail Sheet and looks
 * picked. Delete did nothing and said nothing (mouse walk of Typicals, fault 46).
 */
function sayOpenTypical(): boolean {
  const id = typicalsPaneState.openId;
  const typical = id ? state.document?.typicals.find((each) => each.id === id) : undefined;
  if (!typical || !id || !document.querySelector(`[data-app-frame][data-open-pane="typicals"] [data-desk] .detail-sheet .ds-hit[data-open-typical="${CSS.escape(id)}"]`)) return false;
  setStatus(`${typicalCode(typical)} is a Typical. To delete it, use Delete at the foot of the Typicals panel.`);
  render();
  return true;
}

/**
 * "Plot remembers your choice": once he has chosen Renumber or Leave a gap on
 * this Project, a delete goes straight through with that choice, as one undo
 * step, and the toast offers the other one (feel audit 19).
 */
function deleteModeKey(): string {
  // Asked once more after each issue: a Renumber chosen while the job was being drawn went straight through on a
  // set that had gone out, and changed tags the installer already had (second-path walk, 2026-11-10).
  const issues = state.document?.issues?.length ?? 0;
  return `plot.deleteModeChosen:${state.document?.project.id ?? ""}${issues ? `:${issues}` : ""}`;
}

function deleteModeChosen(): boolean {
  try {
    return localStorage.getItem(deleteModeKey()) === "1";
  } catch {
    return false;
  }
}

function rememberDeleteMode(): void {
  try {
    localStorage.setItem(deleteModeKey(), "1");
  } catch {
    // A private window keeps asking; nothing is lost.
  }
}

async function deleteWithRememberedMode(items: readonly PickItem[]): Promise<void> {
  if (!state.document) {
    return;
  }
  const mode = state.document.deviceDeleteMode;
  const other: DeviceDeleteMode = mode === "gap" ? "resequence" : "gap";
  const count = items.length;
  const before = state.document.devices;
  await deleteCurrentSelection(mode);
  setStatus(deleteToast(before, state.document?.devices ?? [], items), "ok", null, {
    label: other === "gap" ? "Leave a gap instead" : "Renumber instead",
    run: () => {
      void (async () => {
        await undoStep();
        if (!state.document || !state.selectedSheetId) return;
        state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId: state.selectedSheetId, items } });
        await deleteCurrentSelection(other);
      })();
    },
  });
  render();
}

async function deleteCurrentSelection(mode?: DeviceDeleteMode): Promise<void> {
  if (!state.document) {
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "deleteSelection", mode },
    });
    state.deletePromptId = null;
    state.deletePromptIds = [];
    state.selectedDeviceId = null;
    render();
    await persistOpen("Saved");
    setStatus("Deleted the pick");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't delete that pick", "error");
  }
  render();
}

function selectAllOnSheet(): void {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  const sheet = findSheet(state.document, state.selectedSheetId);
  if (!sheet) {
    return;
  }
  // Not hidden, not locked, as AutoCAD's Ctrl+A and Plot's own typed ALL: with one Layer locked, Ctrl+A
  // then Delete or Move was refused whole (KAL-972).
  const free = (layerId: string): boolean => !isLayerHidden(sheet.layerStates, layerId) && !isLayerLocked(sheet.layerStates, layerId);
  const items: PickItem[] = [];
  for (const device of state.document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) {
      continue;
    }
    if (isDeviceHidden(sheet.layerStates, device) || isDeviceLocked(sheet.layerStates, device)) {
      continue;
    }
    items.push({ kind: "device", id: device.id });
  }
  for (const shape of sheet.shapes) {
    if (free(shape.layerId)) {
      items.push({ kind: "shape", id: shape.id });
    }
  }
  for (const pathway of sheet.pathways ?? []) {
    if (free(pathway.layerId)) {
      items.push({ kind: "pathway", id: pathway.id });
    }
  }
  // Note markers too, as a box drawn round everything takes them: left out, Ctrl+A then Move left them behind.
  for (const marker of sheet.markers) {
    if (free(marker.layerId)) {
      items.push({ kind: "marker", id: marker.id });
    }
  }
  // Things hidden by Show only these (object-view.ts) stay out of the pick.
  void selectItems(items.filter((item) => !isHiddenOnDesk(sheet.id, item)));
}

/** The routes in the pick on the open Sheet, unlocked: they ride a drag or a nudge. */
function pickedPathwayIds(): string[] {
  const sheet = selectedSheet();
  if (!state.document || !sheet?.pathways?.length) return [];
  const ids = new Set(selectionItems(state.document.selection).filter((item) => item.kind === "pathway").map((item) => item.id));
  return sheet.pathways.filter((pathway) => ids.has(pathway.id) && !isLayerLocked(sheet.layerStates, pathway.layerId)).map((pathway) => pathway.id);
}

/** A drag on placed Devices: one write, one undo step, and they stay picked. */
async function moveDevices(deviceIds: readonly string[], dxIn: number, dyIn: number): Promise<void> {
  if (!state.document || !state.selectedSheetId || deviceIds.length === 0) {
    return;
  }
  const before = state.document;
  const status = state.status;
  try {
    // A Device dragged out of a stack lands where its glyph showed, not
    // where its point was (device-fan.ts): one off the spot keeps no shift.
    if (deviceIds.length === 1) {
      const shift = fanShifts(state.document.devices, state.selectedSheetId).get(deviceIds[0]!);
      const device = state.document.devices.find((item) => item.id === deviceIds[0]);
      if (shift && device?.placement.kind === "placed" && Math.hypot(dxIn, dyIn) > device.placement.widthIn) {
        dxIn += shift.dxIn;
        dyIn += shift.dyIn;
      }
    }
    // Routes picked with the Devices ride the drag; they stay picked too.
    const pathwayIds = pickedPathwayIds();
    state.document = applyTracked({
      document: state.document,
      action: { type: "moveDevices", sheetId: state.selectedSheetId, deviceIds, dxIn, dyIn, ...(pathwayIds.length ? { pathwayIds } : {}) },
    });
    state.document = applyTracked({
      document: state.document,
      action: { type: "selectItems", sheetId: state.selectedSheetId, items: [...deviceIds.map((id) => ({ kind: "device" as const, id })), ...pathwayIds.map((id) => ({ kind: "pathway" as const, id }))] },
    });
    syncSelectedDevice();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't move that", "error");
  }
  // Paint first, then write: the drop shows at once, not after the save.
  if (!paintReleaseInPlace(before, state.selectedSheetId, status)) render();
  saveSoon("Saved");
}

/**
 * Pin a Device's tag where he dropped it: its laid-out center plus the drag.
 * The tag stays within 6 in of its Device, so a slip never loses it.
 */
/** A tag drag's frame: where the release would leave it, as a move from where it is, and its leader. */
function tagDropPreview(deviceId: string, dxIn: number, dyIn: number): ReturnType<TagDropPreview> {
  if (!state.document || !state.selectedSheetId) return null;
  const sheet = findSheet(state.document, state.selectedSheetId);
  const box = sheet ? paperTagsFor(state.document, sheet, planTextNow(sheet)).get(deviceId)?.box : undefined;
  if (!sheet || !box) return null;
  const cx = (box.left + box.right) / 2;
  const cy = (box.top + box.bottom) / 2;
  const drop = tagDropFor(state.document, sheet, deviceId, { dxIn: cx + dxIn, dyIn: cy + dyIn });
  return drop ? { dxIn: drop.at.dxIn - cx, dyIn: drop.at.dyIn - cy, leader: drop.leader ?? null } : null;
}

function moveTag(deviceId: string, dxIn: number, dyIn: number): void {
  if (!state.document || !state.selectedSheetId) return;
  const sheet = findSheet(state.document, state.selectedSheetId);
  const box = sheet ? paperTagsFor(state.document, sheet, planTextNow(sheet)).get(deviceId)?.box : undefined;
  if (!box) return;
  const hold = (value: number): number => Math.round(Math.min(TAG_AT_MAX_IN, Math.max(-TAG_AT_MAX_IN, value)) * 1000) / 1000;
  const free = { dxIn: hold((box.left + box.right) / 2 + dxIn), dyIn: hold((box.top + box.bottom) / 2 + dyIn) };
  // Let go close to its symbol, it sits back against it with no leader (tagDropFor).
  const at = sheet ? tagDropFor(state.document, sheet, deviceId, free)?.at ?? free : free;
  let moved = false;
  try {
    state.document = applyTracked({ document: state.document, action: { type: "setDeviceTag", deviceIds: [deviceId], at } });
    state.document = applyTracked({
      document: state.document,
      action: { type: "selectItems", sheetId: state.selectedSheetId, items: [{ kind: "device" as const, id: deviceId }] },
    });
    syncSelectedDevice();
    moved = true;
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't move that tag", "error");
  }
  if (moved) {
    setStatus(TAG_ONLY_MOVE_HINT, "ok", null, null, TAG_ONLY_MOVE_HINT_MS);
  }
  render();
  saveSoon("Saved");
}

/** Save where a Shape turns about (Visio's pin), in one undo step. Null puts it back in the middle. */
function setShapePin(shapeId: string, pin: { fx: number; fy: number } | null): void {
  if (!state.document || !state.selectedSheetId) return;
  try {
    state.document = applyTracked({ document: state.document, action: { type: "setShapePin", sheetId: state.selectedSheetId, shapeId, pin } });
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't move that pin", "error");
  }
  render();
  saveSoon("Saved");
}

/** Save where a Device turns about (Visio's pin), in one undo step. Null puts it back to its Block's. */
function setDevicePin(deviceId: string, pin: DevicePin | null): void {
  if (!state.document || !state.selectedSheetId) return;
  try {
    state.document = applyTracked({ document: state.document, action: { type: "setDevicePin", deviceIds: [deviceId], pin } });
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't move that pin", "error");
  }
  render();
  saveSoon("Saved");
}

/**
 * Leaving the plan lets go of what was picked inside it, by every door (Done,
 * Esc, a click outside, a double-click into the title block): a click on the
 * margin already did, and Done left the Device picked with its panel up over
 * the Sheet. AutoCAD's paper space cannot hold a pick of model objects.
 */
function dropPlanPick(): void {
  if (!state.document || state.document.selection.kind === "none") return;
  try {
    state.document = applyTracked({ document: state.document, action: { type: "clearSelection" } });
    syncSelectedDevice();
  } catch {
    // Nothing picked to let go of.
  }
}

async function selectItems(items: readonly PickItem[]): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  const before = state.document;
  const status = state.status;
  const placing = state.pendingBlockId;
  if (placing && isPhone() && items.some((item) => item.kind === "device")) return;
  state.pendingBlockId = null;
  // One Device or Shape keeps the "2 of 3 here" note a stack click just wrote (stack-pick.ts).
  if (!(items.length === 1 && (items[0]!.kind === "device" || items[0]!.kind === "shape"))) {
    noteStack(null);
  }
  // A press on empty plan with nothing picked changes nothing, so it paints nothing (KAL-972, as `selectMarker`).
  if (items.length === 0 && !placing && before.selection.kind === "none" && !state.selectedDeviceId) return;
  try {
    state.document = applyTracked({
      document: state.document,
      action: items.length === 0 ? { type: "clearSelection" } : { type: "selectItems", sheetId: state.selectedSheetId, items },
    });
    syncSelectedDevice();
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't select", "error");
  }
  const held = gestureLive ? findSheet(state.document, state.selectedSheetId) : null;
  if (held) {
    repaintShapeLayers(held, state.document.selection);
    gestureOwesRender = true;
    return;
  }
  if (placing || !paintPickInPlace(before, state.selectedSheetId, status)) render();
}

async function runSelect(
  action: Extract<PlotAction, { type: "selectWindow" | "selectCrossing" | "selectLasso" }>,
): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    state.document = applyTracked({ document: state.document, action });
    syncSelectedDevice();
    const count = selectionItems(state.document.selection).length;
    setStatus(count === 0 ? "Nothing in that pick" : `Picked ${count}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't pick", "error");
  }
  render();
}

/** A click with the eraser, as in Survey: Full takes the Block or mark under it, Partial only cuts Pen ink. */
async function eraseAt(xIn: number, yIn: number): Promise<void> {
  const sheet = selectedSheet();
  if (!state.document || !sheet) return;
  if (!chromeState().eraseWhole) {
    await partialErase([{ xIn, yIn }]);
    return;
  }
  const hit = hitAt({ sheet, devices: state.document.devices, xIn, yIn, kinds: ["shape", "device"] });
  const shape = hit?.item.kind === "shape" ? sheet.shapes.find((one) => one.id === hit.item.id) : undefined;
  if (!hit || shape?.geom.kind === "pen") {
    await erase({ type: "partialErase", sheetId: sheet.id, path: [{ xIn, yIn }], whole: chromeState().eraseWhole, radiusIn: eraseRadiusIn() });
    return;
  }
  await erase({ type: "eraseAt", sheetId: sheet.id, xIn, yIn });
}

async function partialErase(path: readonly { xIn: number; yIn: number }[]): Promise<void> {
  if (state.selectedSheetId) await erase({ type: "partialErase", sheetId: state.selectedSheetId, path, whole: chromeState().eraseWhole, radiusIn: eraseRadiusIn() });
}

async function erase(action: Extract<PlotAction, { type: "eraseAt" | "partialErase" }>): Promise<void> {
  if (!state.document) return;
  const before = findSheet(state.document, action.sheetId)?.shapes;
  try {
    const next = applyAction({ document: state.document, action });
    // Nothing under the eraser: no step to undo and nothing to say, as in Survey.
    if (action.type === "partialErase" && findSheet(next, action.sheetId)?.shapes === before) return;
    state.document = applyTracked({ document: state.document, action });
    render();
    await persistOpen("Saved");
    setStatus("Erased");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't erase", "error");
  }
  render();
}

async function trimAt(xIn: number, yIn: number, zoom = 1): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "trimAt", sheetId: state.selectedSheetId, xIn, yIn, zoom },
    });
    render();
    await persistOpen("Saved");
    setStatus("Trimmed");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't trim", "error");
  }
  render();
}

async function editShapeText(shapeId: string, text: string): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    if (text === "") {
      // Every word erased: the box goes, in one Undo step.
      const word = findSheet(state.document, state.selectedSheetId)?.shapes.find((shape) => shape.id === shapeId)?.geom.kind === "callout" ? "Callout" : "Text box";
      state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId: state.selectedSheetId, items: [{ kind: "shape", id: shapeId }] } });
      state.document = applyTracked({ document: state.document, action: { type: "deleteSelection" } });
      render();
      await persistOpen("Saved");
      setStatus(`Deleted the empty ${word}`);
      render();
      return;
    }
    state.document = applyTracked({
      document: state.document,
      action: { type: "editShapeText", sheetId: state.selectedSheetId, shapeId, text },
    });
    render();
    await persistOpen("Saved");
    setStatus("Updated text");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't edit that text", "error");
  }
  render();
}

/** §4.2 — one place arms a tool, so the tool bar and the desk cannot disagree. */
function armDeskTool(tool: DeskTool): void {
  takeDeskTool(tool);
  render();
}

/** Select, by box, lasso or the plan's words (select-mode.ts). */
function takeSelectMode(mode: SelectMode): void {
  setPickMode(mode);
  // Asked now, so the plan's words are read by the time you drag.
  const sheet = selectedSheet();
  if (mode === "text" && sheet) planTextNow(sheet);
  armDeskTool("select");
}

/** A mark on the words Text Select took: one Pen line for each piece of them, all one step to undo. */
function markWords(mark: WordMark, pieces: readonly WordPiece[]): void {
  const sheetId = state.selectedSheetId;
  if (!state.document || !sheetId || blocksEdits()) return;
  const { color, opacity } = WORD_MARK_PAINT[mark];
  const label = { highlight: "Highlight text", underline: "Underline text", squiggly: "Squiggle text", strikeout: "Strike through text" }[mark];
  try {
    const actions = pieces.map((piece): PlotAction => {
      const { points, weightIn } = wordMarkLine(mark, piece, MAX_WEIGHT_IN);
      const stroke = { weightIn, dash: [], color, ...(opacity < 1 ? { opacity } : {}), ...(mark === "highlight" ? { blend: "multiply" as const } : {}) };
      return { type: "drawPen", sheetId, points, stroke };
    });
    marksHidden.set(false);
    state.document = applyBatchWithHistory({ history, document: state.document, actions, label });
    saveSoon("Saved Annotation");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't mark that text", "error");
  }
  render();
}

/** Arms a tool without painting, for a caller that paints next anyway. */
/**
 * A Polyline, Wall, Pathway, Spline or Polygon that already stands goes into the
 * job when its command is ended by another tool, another Sheet, a Block to place, Home,
 * another job or a closed page, as it does on Esc. Typing "rectangle" in the middle of a Polyline used to throw the run away.
 */
function keepStandingRun(): void {
  const sheetId = state.selectedSheetId;
  if (!state.document || !sheetId || !isDrawTool(state.tool)) return;
  const commit = finishStandingRun();
  if (!commit || commit.type === "matchPoints" || commit.type === "drawView") return;
  try {
    const pathwayId = commit.type === "drawPathway" ? crypto.randomUUID() : null;
    const action = commit.type === "drawPathway" ? pathwayDrawAction(commit.points, sheetId, pathwayId!) : drawAction(commit, sheetId);
    state.document = applyTracked({ document: state.document, action });
    saveSoon(pathwayId ? "Saved pathway" : "Saved Annotation");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't draw that Annotation", "error");
  }
}

/** With a drawing tool on, the pick is the mark it made last. True when there was one to let go. */
function dropDrawnPick(): boolean {
  if (!isDrawTool(state.tool) || !state.document || state.document.selection.kind === "none") return false;
  void selectItems([]);
  return true;
}

function takeDeskTool(tool: DeskTool): void {
  if (tool !== state.tool) {
    keepStandingRun();
    resetDrawSession();
  }
  // Survey: taking a drawing tool lets go of the pick, so the settings on show are the tool's own.
  if (tool !== state.tool && (isDrawTool(tool) || tool === "erase") && state.document && state.document.selection.kind !== "none") void selectItems([]);
  // What he draws next must show.
  if (isDrawTool(tool)) marksHidden.set(false);
  state.tool = tool;
  // Each drawing tool draws with the paint it used last (Survey's tools do).
  if (isPaintTool(tool)) {
    state.stroke = paintForTool(toolSettings(), tool).stroke;
  }
  state.pendingBlockId = null;
  state.pendingMarkerNoteId = tool === "select" ? state.pendingMarkerNoteId : null;
  state.chrome = { ...state.chrome, draw: false };
  if (!isDrawTool(tool)) {
    resetDrawSession();
  }
  // Arming a tool changes the pointer and nothing else, as in Survey (KAL-1001). It used to go
  // into the Viewport: a blue bar, a blue frame, and a wheel that then changed what prints.
  setStatus(commandPrompt(tool, 0) || (tool === "pan" ? "Pan · drag to move the view · Esc for Select" : "Select"));
}

function toolLabel(tool: DeskTool): string {
  if (tool === "matchline") {
    return "Match line · click two points where this plan stops";
  }
  if (tool === "line") {
    return "Line · click two points · Shift for Ortho";
  }
  if (tool === "wall") {
    return "Wall · click each corner · Done or Enter finishes";
  }
  if (tool === "offset") {
    return "Offset · click a Line, then click the side";
  }
  if (tool === "arrow") {
    return "Arrow · click two points · Shift for Ortho";
  }
  if (tool === "polyline") {
    return "Polyline · click points · Enter finishes";
  }
  if (tool === "polygon") {
    return "Polygon · click points · Enter closes";
  }
  if (tool === "rectangle") {
    return "Rectangle · click two corners";
  }
  if (tool === "circle") {
    return state.circleConstruction === "box" ? "Ellipse · drag its box · Shift for a true circle" : `Ellipse · ${state.circleConstruction}`;
  }
  if (tool === "arc") {
    return `Arc · ${state.arcConstruction === "cse" ? "center / start / end" : "3-point"}`;
  }
  if (tool === "pen") {
    return "Pen · press and drag to ink";
  }
  if (tool === "freehand") {
    return "Pen · press and drag to ink";
  }
  if (tool === "cloud") {
    return "Cloud · click two corners for a revision cloud";
  }
  if (tool === "text") {
    return "Text · click two corners, then type · not a Note";
  }
  if (tool === "callout") {
    return "Callout · drag from the tip to the box · not a Note";
  }
  if (tool === "view") {
    return "View · drag a window on the Page";
  }
  if (tool === "trim") {
    return "Trim · click the part to throw away";
  }
  return "Select";
}

async function drawCommit(commit: DrawCommit): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  if (commit.type === "matchPoints") {
    await lineUpCommit(commit);
    return;
  }
  const viewOn = selectedSheet();
  if (commit.type === "drawView" && viewOn?.kind === "plan") {
    // On a floor plan the View tool makes the same framed, scaled view as
    // "Add a view" (AutoCAD's MVIEW). The draw tool's points are plan inches.
    state.tool = "select";
    resetDrawSession();
    addPlanView(viewOn, commit.a, commit.b);
    return;
  }

  try {
    // A Pathway is not a Shape: it carries its own id, and is picked by it.
    const pathwayId = commit.type === "drawPathway" ? crypto.randomUUID() : null;
    const action = commit.type === "drawPathway" ? pathwayDrawAction(commit.points, state.selectedSheetId, pathwayId!) : drawAction(commit, state.selectedSheetId);
    state.document = applyTracked({ document: state.document, action });
    // Rayon leaves what it just drew selected, so the panel shows the new
    // Shape and a Device picked before the draw stops painting blue.
    const created = pathwayId ? undefined : findSheet(state.document, state.selectedSheetId)?.shapes.at(-1);
    if (pathwayId) {
      state.document = applyTracked({
        document: state.document,
        action: { type: "selectItems", sheetId: state.selectedSheetId, items: [{ kind: "pathway", id: pathwayId }] },
      });
    }
    if (created) {
      state.document = applyTracked({
        document: state.document,
        action: { type: "selectItems", sheetId: state.selectedSheetId, items: [{ kind: "shape", id: created.id }] },
      });
    }
    // A divider that split a Zone leaves the new piece picked, its name ready to type.
    const splitZone = commit.type === "drawZoneDivider" && created?.geom.kind === "zone" ? created : null;
    // Survey: ink is not left picked while its tool stays on.
    if (created && chromeState().drawRepeat === "loop" && !leavesPicked(state.tool)) {
      state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId: state.selectedSheetId, items: [] } });
    }
    state.selectedDeviceId = null;
    // Rayon's Once: one Shape, then back to Select with it picked. Loop keeps
    // the command armed for the next one.
    const once = chromeState().drawRepeat === "once";
    if (once) {
      state.tool = "select";
      resetDrawSession();
    }
    // The new piece's name is ready to type as soon as the split shows (the
    // next frame, after this paint), not once the save comes back: a slow save
    // would leave him typing at nothing.
    if (splitZone) focusZoneName();
    // The draft goes in the same frame as the paint that brings the mark.
    queueMicrotask(() => draftPaint.now?.());
    setStatus(
      pathwayId
        ? pathwayDrawnStatus(state.document, state.selectedSheetId, pathwayId)
        : splitZone && splitZone.geom.kind === "zone"
          ? `Split the Location. Type a name for ${splitZone.geom.name}`
          : savedShapeStatus(commit as ShapeCommit),
    );
    render();
    // With the next strokes in one write, once the hand rests: written on each lift, the save's 130 ms on the
    // 24-page sample landed under the stroke that followed.
    saveSoon("Saved");
    return;
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't draw that Annotation", "error");
  }
  render();
}

/** The picked Zone's name field in the right panel, focused with its text selected. */
function focusZoneName(): void {
  requestAnimationFrame(() => {
    const field = document.querySelector<HTMLInputElement>('[data-wall-edit="zone-name"]');
    if (!field) return;
    field.focus({ preventScroll: true });
    field.select();
  });
}

/** Every draw commit that makes a Shape: all but a Pathway. */
type ShapeCommit = Exclude<DrawCommit, { readonly type: "drawPathway" } | { readonly type: "matchPoints" }>;

/** Line up (two-point match): the pick moves, turns and grows as one step, then stays picked. */
async function lineUpCommit(commit: Extract<DrawCommit, { readonly type: "matchPoints" }>): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  const sheetId = state.selectedSheetId;
  try {
    state.document = applyTracked({ document: state.document, action: { type: "editVerb", sheetId, edit: { verb: "match", items: commit.items, from: commit.from, to: commit.to } } });
    state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId, items: [...commit.items] } });
    state.tool = "select";
    resetDrawSession();
    render();
    await persistOpen("Saved Annotation");
    // The desk opened a fresh Polyline run after the commit; Line up is done.
    resetDrawSession();
    setStatus("Lined up. Check a third corner against the photo.");
  } catch (error) {
    state.tool = "select";
    resetDrawSession();
    setStatus(error instanceof Error ? error.message : "Plot can't line that up", "error");
  }
  render();
}

function drawAction(commit: ShapeCommit, sheetId: string): PlotAction {
  if (commit.type === "drawWalls") {
    return wallDrawAction(commit, sheetId, selectedSheet());
  }
  if (commit.type === "drawLine") {
    return { type: "drawLine", sheetId, a: commit.a, b: commit.b, stroke: commit.stroke };
  }
  if (commit.type === "drawWall") {
    return { type: "drawWall", sheetId, a: commit.a, b: commit.b, stroke: commit.stroke };
  }
  if (commit.type === "drawZoneDivider") {
    return { type: "drawZoneDivider", sheetId, a: commit.a, b: commit.b };
  }
  if (commit.type === "drawMatchLine") {
    // It points at the Sheet picked in the panel, else the next floor plan Sheet.
    const targetSheetId = state.document ? nextMatchTarget(state.document, sheetId) : null;
    return { type: "drawMatchLine", sheetId, a: commit.a, b: commit.b, targetSheetId };
  }
  if (commit.type === "drawArrow") {
    return { type: "drawArrow", sheetId, a: commit.a, b: commit.b, stroke: commit.stroke, heads: commit.heads };
  }
  if (commit.type === "drawPolyline") {
    return { type: "drawPolyline", sheetId, points: commit.points, stroke: commit.stroke, ...(commit.bulges ? { bulges: commit.bulges } : {}) };
  }
  if (commit.type === "drawPolygon") {
    return { type: "drawPolygon", sheetId, points: commit.points, stroke: commit.stroke, ...(commit.traceAxisDeg !== undefined ? { traceAxisDeg: commit.traceAxisDeg } : commit.sketched ? {} : nextFill(toolSettings(), "polygon")) };
  }
  if (commit.type === "drawRectangle") {
    return { type: "drawRectangle", sheetId, a: commit.a, b: commit.b, stroke: commit.stroke, ...(commit.turnDeg ? { turnDeg: commit.turnDeg } : {}), ...(commit.sketched ? {} : nextFill(toolSettings(), "rectangle")) };
  }
  if (commit.type === "drawCircle") {
    return { type: "drawCircle", sheetId, construction: commit.construction, points: commit.points, stroke: commit.stroke, ...(commit.turnDeg ? { turnDeg: commit.turnDeg } : {}), ...(commit.sketched ? {} : nextFill(toolSettings(), "circle")) };
  }
  if (commit.type === "drawPen") {
    return { type: "drawPen", sheetId, points: commit.points, stroke: commit.stroke, ...(commit.pen && commit.widths ? { pen: commit.pen, widths: commit.widths } : {}) };
  }
  if (commit.type === "drawFreehand") {
    return { type: "drawFreehand", sheetId, points: commit.points, stroke: commit.stroke };
  }
  if (commit.type === "drawCloud") {
    return { type: "drawCloud", sheetId, a: commit.a, b: commit.b, stroke: commit.stroke, ...nextFill(toolSettings(), "cloud") };
  }
  if (commit.type === "drawText") {
    const xIn = Math.min(commit.a.xIn, commit.b.xIn);
    const yIn = Math.min(commit.a.yIn, commit.b.yIn);
    const widthIn = Math.abs(commit.b.xIn - commit.a.xIn);
    return {
      type: "drawText",
      sheetId,
      origin: { xIn, yIn },
      widthIn,
      // The box he drew sets the width; its height follows the words, as in Survey.
      heightIn: shapeTextHeightIn(commit.text ?? "", widthIn, nextTextSize("text", sheetId), paintForTool(toolSettings(), "text").bold !== true),
      text: commit.text ?? "",
      stroke: commit.stroke,
      ...nextBackground("text"),
      ...nextCloud("text"),
      ...nextLook("text"),
      sizePt: nextTextSize("text", sheetId),
    };
  }
  if (commit.type === "drawCallout") {
    const xIn = Math.min(commit.a.xIn, commit.b.xIn);
    const yIn = Math.min(commit.a.yIn, commit.b.yIn);
    return {
      type: "drawCallout",
      sheetId,
      tip: commit.tip,
      ...calloutKneeAt(commit.tip, { xIn, yIn }),
      origin: { xIn, yIn },
      widthIn: Math.abs(commit.b.xIn - commit.a.xIn),
      heightIn: Math.abs(commit.b.yIn - commit.a.yIn),
      text: commit.text ?? "",
      stroke: commit.stroke,
      ...nextBackground("callout"),
      ...nextCloud("callout"),
      ...nextLook("callout"),
      ...(commit.head ? { head: commit.head } : {}),
      sizePt: nextTextSize("callout", sheetId),
    };
  }
  if (commit.type === "drawView") {
    // A View is a window on the paper, as AutoCAD's MVIEW is drawn in paper
    // space. The draw tool reads points on the plan inside the Viewport, so
    // turn them back into paper inches: the new View landed half an inch up
    // and left of the box he dragged (full job walk, 2026-10-21).
    const sheet = state.document ? findSheet(state.document, sheetId) : undefined;
    const toPaper = (point: { xIn: number; yIn: number }) => {
      if (!sheet) return point;
      const box = viewportBoxInches(sheet);
      const local = viewportWorldToLocal(viewportCamFor(sheetId), point);
      return { xIn: local.xIn + box.x, yIn: local.yIn + box.y };
    };
    return { type: "drawView", sheetId, a: toPaper(commit.a), b: toPaper(commit.b) };
  }
  if (commit.type === "drawSpline") {
    return { type: "drawSpline", sheetId, points: commit.points, method: commit.method, knots: commit.knots, closed: commit.closed, stroke: commit.stroke };
  }
  return { type: "drawArc", sheetId, construction: commit.construction, points: commit.points, stroke: commit.stroke };
}

/** The size a new Text box or Callout gets: the one that tool last used, 6.29 pt on 11x17 at first (text-size.ts). */
function nextTextSize(tool: "text" | "callout", sheetId?: string): number {
  const sheet = sheetId && state.document ? allSheets(state.document).find((item) => item.id === sheetId) : null;
  return paintForTool(toolSettings(), tool).sizePt ?? firstTextSizePt(sheet);
}

/** Bold, the marks and color on the words, and where they sit in their box, when that tool was set to something other than the start. */
function nextLook(tool: "text" | "callout"): { look?: TextLook } {
  const paint = paintForTool(toolSettings(), tool);
  const { bold, align } = paint;
  const valign = newTextRow(tool, paint);
  const look = { ...(bold ? { weight: "bold" as const } : {}), ...(align ? { align } : {}), ...(valign ? { valign } : {}), ...parseWordMarks(paint) };
  return Object.keys(look).length > 0 ? { look } : {};
}

/** The cloud border a new Text box or Callout gets, when that tool has one and a border to draw it with. */
function nextCloud(tool: "text" | "callout"): { border?: "cloud" } {
  const { border, background } = paintForTool(toolSettings(), tool);
  return border === "cloud" && hasBorder(background) ? { border } : {};
}

/** The background a new Text box or Callout gets: the one that tool last used, when not the default. */
function nextBackground(tool: "text" | "callout"): { background?: TextBackground } {
  const background = paintForTool(toolSettings(), tool).background;
  return background && background !== "border" ? { background } : {};
}

function savedShapeStatus(commit: ShapeCommit): string {
  if (commit.type === "drawWalls") {
    return wallDrawStatus(commit);
  }
  if (commit.type === "drawLine") {
    return "Drew a Line";
  }
  if (commit.type === "drawWall") {
    return "Drew a Wall";
  }
  if (commit.type === "drawZoneDivider") {
    return "Drew a Location divider";
  }
  if (commit.type === "drawMatchLine") {
    return "Drew a match line";
  }
  if (commit.type === "drawArrow") {
    return "Drew an Arrow";
  }
  if (commit.type === "drawPolyline") {
    return "Drew a Polyline";
  }
  if (commit.type === "drawPolygon") {
    return commit.traceAxisDeg !== undefined ? "Traced the outline. Plot squares your next lines to this building." : isTraceMode() ? "Traced the outline" : "Drew a Polygon";
  }
  if (commit.type === "drawRectangle") {
    return commit.turnDeg && !commit.sketched ? `Drew a Rectangle square to the building, at ${commit.turnDeg} degrees` : "Drew a Rectangle";
  }
  if (commit.type === "drawCircle") {
    return commit.construction === "box" || commit.sketched ? "Drew an Ellipse" : `Drew an Ellipse by ${commit.construction}`;
  }
  if (commit.type === "drawPen") {
    return "Drew Pen ink";
  }
  if (commit.type === "drawFreehand") {
    return "Drew a freehand curve";
  }
  if (commit.type === "drawCloud") {
    return "Drew a Cloud";
  }
  if (commit.type === "drawText") {
    return "Placed a text box";
  }
  if (commit.type === "drawCallout") {
    return "Placed a Callout";
  }
  if (commit.type === "drawView") {
    return "Drew a View";
  }
  if (commit.type === "drawSpline") {
    return commit.closed ? "Drew a closed Spline" : "Drew a Spline";
  }
  return commit.construction === "cse" ? "Drew a center/start/end Arc" : "Drew a 3-point Arc";
}

async function bendShape(
  shapeId: string,
  mid: { xIn: number; yIn: number } | null,
  policy: CheckpointPolicy = "normal",
): Promise<void> {
  if (!state.selectedSheetId) {
    return;
  }
  editShapes(
    {
      type: "bendShape",
      sheetId: state.selectedSheetId,
      shapeId,
      mid,
      zoom: cameraFor(state.selectedSheetId).zoom,
    },
    policy,
  );
}

/**
 * One handle drag is one Ctrl+Z. Every live frame writes the document with
 * `skip` and repaints only the Shape layers, so the gesture keeps the DOM it is
 * holding; the release writes with `normal`, which is the one checkpoint, and
 * repaints the app. §8, item 30.
 */
function editShapes(action: PlotAction, policy: CheckpointPolicy = "normal"): void {
  if (!state.document) {
    return;
  }
  if (policy !== "skip") {
    gestureStart = null;
  }
  const sheetId = state.selectedSheetId;
  try {
    const before = state.document;
    state.document = applyTracked({ document: before, action, policy });
    const sheet = sheetId ? findSheet(state.document, sheetId) : null;
    if (policy === "skip" && sheet) {
      repaintShapeLayers(sheet, state.document.selection);
      // Runs that ride along (a picked route, a home run ending on a dragged closet tag) move in the same frame.
      const was = findSheet(before, sheet.id);
      if (was && was.pathways !== sheet.pathways) {
        const from = gestureStart ?? before;
        repaintPathways({ document: state.document, sheet, pxPerIn: PX_PER_IN, zoom: layerZoomFor(sheet.id), overFrom: { document: from, sheet: findSheet(from, sheet.id) ?? was } });
      }
    } else if (!(policy !== "skip" && sheetId && paintPlanFirst(before, sheetId))) {
      // A handle's release shows on the plan now and the whole app in the next task; its pages come
      // with the save. Worked in full it was 206 to 269 ms on a job of 143 Devices (2026-11-10).
      render();
    }
    saveSoon("Saved Annotation");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't change that Annotation", "error");
    render();
  }
}

async function groupPick(): Promise<void> {
  if (!state.document) {
    return;
  }
  const names = state.document.devices.map((device) => device.name);
  try {
    state.document = applyTracked({ document: state.document, action: { type: "groupSelection" } });
    render();
    await persistOpen("Saved Group");
    const after = state.document.devices.map((device) => device.name);
    setStatus(JSON.stringify(names) === JSON.stringify(after) ? "Grouped · tags unchanged" : "Grouped");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't Group", "error");
  }
  render();
}

async function ungroupPick(): Promise<void> {
  if (!state.document) {
    return;
  }
  try {
    state.document = applyTracked({ document: state.document, action: { type: "ungroupSelection" } });
    render();
    await persistOpen("Saved");
    setStatus("Ungrouped");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't ungroup", "error");
  }
  render();
}

async function resizeDevice(deviceId: string, widthIn: number, heightIn: number, center?: { xIn: number; yIn: number }): Promise<void> {
  if (!state.document) {
    return;
  }
  try {
    // A frame of the corner drag paints the symbol; the release is the one undo step.
    dragPreview(`drag:device-size:${deviceId}`, { type: "resizeDevice", deviceId, widthIn, heightIn, ...(center ? center : {}) }, "Resize Block");
    // The frame, its grips and the tag ride the symbol as it grows (Survey).
    const sheet = selectedSheet();
    // Only its own tag moves under the drag; the others settle on the release.
    if (sheet && state.document) repaintPickFrame(sheet, state.document, new Set([deviceId]));
    // Its middle moves as a corner is pulled, and its view and its cable go from the middle.
    const base = lightDrag?.base ?? state.document;
    const was = base?.devices.find((item) => item.id === deviceId)?.placement;
    if (base && state.document && sheet && was?.kind === "placed" && center) {
      previewDeviceDrag({ document: base, sheet: findSheet(base, sheet.id) ?? sheet, ids: [deviceId], dxIn: center.xIn - was.xIn, dyIn: center.yIn - was.yIn, moved: state.document, pxPerIn: PX_PER_IN, zoom: layerZoomFor(sheet.id) });
    }
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't resize that Block", "error");
    render();
  }
}

async function resizeBlock(deviceId: string, widthIn: number, heightIn: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  const device = state.document.devices.find((item) => item.id === deviceId);
  if (!device) {
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: {
        type: "resizeBlockOnSheet",
        sheetId: state.selectedSheetId,
        blockId: device.blockId,
        widthIn,
        heightIn,
      },
    });
    render();
    await persistOpen("Saved size");
    setStatus(`Resized ${device.name.replace(/-\d+-\d+$/, "") || "Block"} on this Page`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't resize that Block", "error");
  }
  render();
}

async function resizeRatio(ratio: number): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "resizeSheetByRatio", sheetId: state.selectedSheetId, ratio },
    });
    render();
    await persistOpen("Saved size");
    setStatus(`Resized this Page by ${ratio}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't resize this Page", "error");
  }
  render();
}

async function setLayer(patch: { layerId: string; hidden?: boolean; locked?: boolean }): Promise<void> {
  if (!state.document || !state.selectedSheetId) {
    return;
  }
  try {
    if (patch.hidden !== undefined) {
      state.document = applyTracked({
        document: state.document,
        action: { type: "setSheetLayerHidden", sheetId: state.selectedSheetId, layerId: patch.layerId, hidden: patch.hidden },
      });
    }
    if (patch.locked !== undefined) {
      state.document = applyTracked({
        document: state.document,
        action: { type: "setSheetLayerLocked", sheetId: state.selectedSheetId, layerId: patch.layerId, locked: patch.locked },
      });
    }
    // A hidden Layer lets go of its part of the pick (model.ts): the card and the keys follow.
    syncSelectedDevice();
    const name = state.document.layers.find((layer) => layer.id === patch.layerId)?.name ?? "Layer";
    // The eye and lock act on this Sheet only, so the toast names it (UI audit 35).
    const where = drawingNumber(state.selectedSheetId);
    // The eye and lock answer at once, then the file saves (UI audit 23): drawn only after the save, a slow save
    // left the Layer showing and its button unpressed, so a second press asked for the same state again.
    render();
    await persistOpen("Saved Layers");
    // All four say their step the same way, and all four stay quiet: the row's eye or lock
    // already shows it, as in Rayon (UI audit 36). The words stay for the status line.
    const step =
      patch.hidden !== undefined ? (patch.hidden ? "Hid" : "Showed") : patch.locked ? "Locked" : "Unlocked";
    setStatus(`${step} ${name} on ${where}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't change that Layer", "error");
  }
  render();
}

async function confirmDelete(mode: DeviceDeleteMode): Promise<void> {
  if (!state.document || (state.deletePromptIds.length === 0 && !state.deletePromptId)) {
    return;
  }
  rememberDeleteMode();
  if (selectionItems(state.document.selection).length > 0) {
    await deleteCurrentSelection(mode);
    return;
  }
  const id = state.deletePromptId;
  if (!id) {
    return;
  }
  const name = state.document.devices.find((device) => device.id === id)?.name ?? "Block";
  try {
    state.document = applyTracked({
      document: state.document,
      action: { type: "deleteDevice", deviceId: id, mode },
    });
    state.deletePromptId = null;
    state.deletePromptIds = [];
    state.selectedDeviceId = null;
    render();
    await persistOpen("Saved");
    setStatus(`Deleted ${name}`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't delete that Block", "error");
  }
  render();
}

/** A step that shows only on another Sheet opens that Sheet, so the key never looks dead (step-sheet.ts). */
function showStepSheet(before: PlotDocument, after: PlotDocument): void {
  const show = sheetToShowStep(before, after, state.selectedSheetId);
  if (!show) return;
  // A split view pane already shows that Sheet: the change is in sight, so the desk stays where he works.
  const layout = currentLayout();
  if (layout.mode !== "single" && layout.panes.some((pane, index) => index !== layout.active && pane.kind === "sheet" && pane.sheetId === show)) return;
  state.selectedSheetId = show;
  state.focus = "sheet";
  state.liveViewId = null;
  closeChromeMenus();
}

/** What the open page and the side panels draw right now, to tell whether a step changed any of it. */
function pageMarkup(): string {
  // The open left panel is a sign too when it shows the step (a Layer's lock in Layers, the list in History).
  // Of the right panel only the picked thing's card counts: its Next card and Undo buttons change with every step.
  const panels = [...document.querySelectorAll<HTMLElement>(".left-panel")].filter((panel) => panel.getClientRects().length > 0).map((panel) => panel.innerHTML).join("\n");
  // The picked thing's card on the right shows its fields: a field put back there is in sight (it said "This page does not show it").
  const card = document.querySelector<HTMLElement>(".props-panel [data-selection-section]");
  const picked = card && card.getClientRects().length > 0 ? card.innerHTML : "";
  return `${deskMarkup()}${panels}\n${picked}`;
}

function deskMarkup(): string {
  const desk = document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)");
  // `is-settling` only eases tags and the frame for a moment after a paint (device-tags.ts); it is no change to the page.
  return `${desk?.dataset.sheetId ?? ""}\n${(desk?.innerHTML ?? "").replace(/ is-settling/g, "")}\n`;
}

/**
 * Undo or Redo of a step that this page does not draw (a Device deleted on a
 * plan, undone from a schedule that never listed it; a Sheet's name, undone
 * from another page): the job changed and the screen stayed as it was, with no
 * word. Say what the key did (broken-feel audit, 2026-11-10).
 */
function sayUnseenStep(did: "Undid" | "Redid", label: string, shownBefore: string): string | null {
  // The page first: it shows most steps, and which panels stand open is a read that lays the page out.
  if (!shownBefore.startsWith(deskMarkup()) || pageMarkup() !== shownBefore) return null;
  const words = `${did} ${label}. This page does not show it.`;
  setStatus(words);
  render();
  return words;
}

async function undoStep(): Promise<void> {
  if (blocksEdits()) return;
  closeFieldSession();
  if (widthStep(true)) return;
  const shown = pageMarkup();
  const step = history.undo();
  if (!step || !state.document) {
    return;
  }
  const before = state.document;
  // Undo of a step that made the open Sheet (Duplicate, Detach's copy) goes back to the Sheet he made it from,
  // not to whatever tab now sits in its place (broken-feel audit round four: Undo of Duplicate G02 opened H01).
  const madeFrom = step.sheetBefore && !findSheet(step.document, state.selectedSheetId ?? "") && findSheet(step.document, step.sheetBefore) ? step.sheetBefore : null;
  state.selectedSheetId = madeFrom ?? followSheet(state.document, step.document, state.selectedSheetId);
  const from = state.selectedSheetId;
  showStepSheet(before, step.document);
  const shownSheet = state.selectedSheetId && state.selectedSheetId !== from ? state.selectedSheetId : undefined;
  // The delete choice is a preference, not part of the drawing (critique 4, finding 5).
  state.document = carrySelection(state.document, keepScheduleOpen(keepDeleteChoice(landStep(step.document), state.document), state.document), step.pickBefore, false, shownSheet);
  resetDrawSession();
  syncSelectedSheet();
  syncSelectedDevice();
  stepPaint = true;
  render();
  // A card standing open over the page (a closet's) shows the step too, as Visio's Shape Data window does.
  window.dispatchEvent(new CustomEvent("plot:stepped"));
  // The save's own status would take the words away a moment later: it keeps them.
  showSavedInFieldAtRest();
  const said = sayUnseenStep("Undid", step.label, shown);
  await persistStep(before, said ?? `Undo ${step.label}`);
  render();
}

async function redoStep(): Promise<void> {
  if (blocksEdits()) return;
  closeFieldSession();
  if (widthStep(false)) return;
  const shown = pageMarkup();
  const step = history.redo();
  if (!step || !state.document) {
    return;
  }
  const before = state.document;
  state.selectedSheetId = followSheet(state.document, step.document, state.selectedSheetId);
  const from = state.selectedSheetId;
  showStepSheet(before, step.document);
  const shownSheet = state.selectedSheetId && state.selectedSheetId !== from ? state.selectedSheetId : undefined;
  // The delete choice is a preference, not part of the drawing (critique 4, finding 5).
  state.document = carrySelection(state.document, keepScheduleOpen(keepDeleteChoice(landStep(step.document), state.document), state.document), undefined, true, shownSheet);
  resetDrawSession();
  syncSelectedSheet();
  syncSelectedDevice();
  stepPaint = true;
  render();
  // A card standing open over the page (a closet's) shows the step too, as Visio's Shape Data window does.
  window.dispatchEvent(new CustomEvent("plot:stepped"));
  showSavedInFieldAtRest();
  const said = sayUnseenStep("Redid", step.label, shown);
  await persistStep(before, said ?? `Redo ${step.label}`);
  render();
}

/**
 * Survey's letters take their tool at once (tool-labels.ts TOOL_LETTERS). Typing a command still
 * works: a second letter soon after the first, or Enter or Space, was meant for the command line, so
 * the first letter's tool is put back with whatever was picked (RO on a picked Rectangle turns it).
 */
let letter: { key: string; at: number; tool: DeskTool; pick: ReturnType<typeof selectionItems> } | null = null;
const LETTER_MS = 700;

function freshLetter(event: KeyboardEvent): typeof letter {
  return letter && event.timeStamp - letter.at < LETTER_MS ? letter : null;
}

function takeLetterBack(from: NonNullable<typeof letter>): void {
  letter = null;
  takeDeskTool(from.tool);
  if (from.pick.length > 0) void selectItems(from.pick);
}

/** Enter or Space right after a letter: the typed command of that name ("M" is Move, "C" Circle). */
function finishLetter(event: KeyboardEvent): boolean {
  const from = event.key === "Enter" || event.key === " " ? freshLetter(event) : null;
  if (!from) return false;
  const command = exactShortName(from.key);
  const same = command?.id === `tool:${state.tool}`;
  if (same || !command) letter = null;
  else {
    takeLetterBack(from);
    runCommand(command);
    render();
  }
  return true;
}

/**
 * Rayon's type-anywhere. Survey's letters arm their tool; any other letter opens the command line
 * with that letter in it. While a command waits for a number, a digit goes straight into its pill.
 */
function typeAnywhere(event: KeyboardEvent): boolean {
  if (matchesShortcut(event, "select-lasso") && state.document && !isDrafting() && !modalShown()) {
    event.preventDefault();
    takeSelectMode("lasso");
    return true;
  }
  if (event.ctrlKey || event.metaKey || event.altKey || event.key.length !== 1 || !state.document) {
    return false;
  }
  // With a window open the page behind it keeps still: a letter there picked a tool or opened the command line.
  if (state.fileDialog || state.printPrompt || state.duplicatePrompt || state.clashPrompt || state.pastePrompt || modalShown()) {
    return false;
  }
  const pill = document.querySelector<HTMLInputElement>("[data-command-fields]:not([hidden]) input");
  if (pill && /^[0-9.\-@#]$/.test(event.key)) {
    event.preventDefault();
    pill.focus();
    pill.value += event.key;
    return true;
  }
  // A point filter (.x, .y) at a point prompt with no value field showing: the command line takes it.
  if (event.key === "." && pointPromptActive()) {
    event.preventDefault();
    openCommandLine(event.key);
    return true;
  }
  if (matchesShortcut(event, "select-text") && !isDrafting()) {
    event.preventDefault();
    takeSelectMode("text");
    return true;
  }
  if (matchesShortcut(event, "erase-partial") && !isDrafting()) {
    event.preventDefault();
    setEraseWhole(false);
    armDeskTool("erase");
    return true;
  }
  if (matchesShortcut(event, "hyperlink") && !isDrafting()) {
    event.preventDefault();
    armDeskTool("hyperlink");
    return true;
  }
  const key = event.key.toLowerCase();
  if (!/^[a-z]$/.test(key) || event.shiftKey) {
    return false;
  }
  event.preventDefault();
  // A Polyline under way: A draws arcs from here on, L lines again (AutoCAD's PLINE options).
  if (state.tool === "polyline" && (key === "a" || key === "l") && (currentDrawSession()?.points.length ?? 0) > 0) {
    setPolylineArc(key === "a");
    repaintApp.peek()?.();
    return true;
  }
  const first = freshLetter(event);
  if (first) {
    takeLetterBack(first);
    openCommandLine(first.key + event.key);
    return true;
  }
  const means = letterMeans(event);
  const tool = means === null ? undefined : TOOL_LETTERS[means];
  // A mark half drawn stays as it is until he runs something else or presses Esc.
  if (tool && !isDrafting()) {
    letter = { key, at: event.timeStamp, tool: state.tool, pick: selectionItems(state.document.selection) };
    // V is the box, as in Survey, whatever Select did last.
    if (tool === "select") setPickMode("box");
    armDeskTool(tool);
    return true;
  }
  // AutoCAD's names: more letters build the name (CO, DIM), and Space or Enter runs the top match.
  openCommandLine(event.key);
  return true;
}

/** Survey's keys for full screen, the tab beside this one and Measure. True when the press was one of them. */
function suiteKey(event: KeyboardEvent): boolean {
  const step = matchesShortcut(event, "next-tab") ? 1 : matchesShortcut(event, "prev-tab") ? -1 : 0;
  if (step !== 0) {
    if (modalShown()) return false;
    const next = steppedTab(openTabs(), state.document ? state.openPath : null, step);
    if (next) void showJobTab(next.path);
    return true;
  }
  const measure = matchesShortcut(event, "measure-length") ? "distance" : matchesShortcut(event, "measure-perimeter") ? "perimeter" : matchesShortcut(event, "measure-area") ? "area" : null;
  if (!measure || !state.document || modalShown()) return false;
  startMeasure(measure);
  return true;
}

/** The keys that change the job: none of them reaches the desk under a dialog. */
function isEditKey(event: KeyboardEvent): boolean {
  if (isUndoKeyEvent(event) || isRedoKeyEvent(event)) return true;
  const edits = ["copy", "cut", "paste", "paste-in-place", "duplicate", "delete", "select-all", "group", "ungroup"] as const;
  return edits.some((id) => matchesShortcut(event, id));
}

/**
 * Enter or F2 on one selected Text box or Callout types into it, as in draw.io. F2 on one Block types
 * into its Tag; Enter there still repeats the last command, as AutoCAD's does.
 */
function editSelectedText(key = "Enter"): boolean {
  const items = state.document ? selectionItems(state.document.selection) : [];
  const only = items.length === 1 ? items[0]! : null;
  if (only?.kind === "device") return key === "F2" && editDeviceTag(only.id);
  return only?.kind === "shape" ? editShapeTextInPlace(only.id) : false;
}

function flipDrawRepeat(to?: DrawRepeat): void {
  if (to && to === chromeState().drawRepeat) {
    return;
  }
  const next = to ? (setChromeState({ drawRepeat: to }), to) : toggleDrawRepeat();
  document.querySelectorAll<HTMLButtonElement>("[data-draw-repeat]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.drawRepeat === next));
  });
}

/** A toast's one step, "Go to PS1": open that Sheet only because he asked. */
function bindToastGoSheet(): void {
  // The toast's x takes the toast off the page (bind-chrome.ts); the words go too, so the same
  // words said again (a second press on a gray schedule cell) paint a fresh toast, not nothing.
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-toast-close]")) {
      state.status = "";
      state.statusGoSheet = null;
      toastAction = null;
      if (statusClearTimer !== undefined) {
        window.clearTimeout(statusClearTimer);
        statusClearTimer = undefined;
      }
      // The last paint still holds the toast; the next one swaps the slot whatever its words.
      markSlotDirty("toast");
    }
  });
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-hide-plan-changes]") && clearPlanChanges()) {
      render();
    }
    const step = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-plan-change-step]") : null;
    if (step) stepPlanChangeOn(step.dataset.planChangeStep === "-1" ? -1 : 1);
  });
  // Find's ring round plan words goes at the next press anywhere but Find itself.
  document.addEventListener("pointerdown", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-find]")) return;
    if (!clearFoundWords()) return;
    // The ring goes at once, but the paint waits for the press to end: painting here took the pressed
    // button off the page, and the click did nothing.
    document.querySelectorAll("[data-find-mark]").forEach((ring) => ring.remove());
    window.addEventListener("pointerup", () => window.setTimeout(render, 0), { once: true, capture: true });
  }, true);
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-toast-action]") && toastAction) {
      const run = toastAction.run;
      toastAction = null;
      run();
    }
  });
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-toast-go-sheet]") : null;
    const id = button?.dataset.toastGoSheet;
    if (!id || !state.document || !findSheet(state.document, id)) {
      return;
    }
    openSheet(id);
  });
}

/** Survey's two erasers: Full or Partial. Its size is a card (shell/line-card.ts). */
function setEraseWhole(whole: boolean): void {
  setChromeState({ eraseWhole: whole });
  document.querySelectorAll<HTMLButtonElement>("[data-erase-kind]").forEach((button) => {
    button.setAttribute("aria-pressed", String((button.dataset.eraseKind === "full") === whole));
  });
}

function bindEraserSettings(): void {
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-erase-kind]") : null;
    if (button) setEraseWhole(button.dataset.eraseKind === "full");
  });
}

function bindDrawRepeat(): void {
  bindToastGoSheet();
  bindEraserSettings();
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-draw-repeat]") : null;
    const value = button?.dataset.drawRepeat;
    if (value === "once" || value === "loop") {
      flipDrawRepeat(value);
    }
  });
}

let spaceDownAt = 0;
let spacePanned = false;

/**
 * Space, tapped: Done while a command runs, otherwise the last command again.
 * Held with a drag, it is still the desk's pan, so a tap is a short press with
 * no pointer down in between.
 */
/** Space presses a focused button, box or menu item, as in every desktop app; it is the command key only on the paper. */
const PRESSABLE = "button, a[href], summary, select, input, [role='button'], [role^='menuitem'], [role='checkbox'], [role='switch'], [role='radio'], [role='tab'], [role='option']";

function bindSpaceTap(): void {
  window.addEventListener("keydown", (event) => {
    if (!finishLetter(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  window.addEventListener("pointerdown", () => {
    letter = null;
  }, true);
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Space" || event.ctrlKey || event.metaKey || event.altKey || isTextEntryTarget(event.target) || (event.target instanceof Element && event.target.closest(PRESSABLE))) {
      return;
    }
    event.preventDefault();
    if (!event.repeat) {
      spaceDownAt = performance.now();
      spacePanned = false;
    }
  });
  window.addEventListener("pointerdown", () => {
    if (spaceDownAt) {
      spacePanned = true;
    }
  }, true);
  window.addEventListener("keyup", (event) => {
    if (event.code !== "Space" || !spaceDownAt) {
      return;
    }
    const tap = performance.now() - spaceDownAt < 400 && !spacePanned;
    spaceDownAt = 0;
    if (isTextEntryTarget(event.target)) {
      return;
    }
    event.preventDefault();
    if (!tap || !state.document || state.printPrompt || state.fileDialog || state.duplicatePrompt) {
      return;
    }
    if (state.tool !== "select") {
      document.querySelector<HTMLButtonElement>("[data-command-done]")?.click();
      return;
    }
    const last = chromeState().lastCommand;
    const command = last ? commandById(last) : undefined;
    if (command) {
      runCommand(command);
    }
  });
}

/** The Notes panel list, typed in place (src/sheet/notes-list-bind.ts). */
function bindNotesList(): void {
  installNotesList();
  notesListActions.current = {
    select: (noteId) => selectNote(noteId),
    edit: (noteId, text) => void editNote(noteId, { text }),
    add: () => addNoteItem(),
    remove: async (noteId) => {
      const sheet = state.selectedSheetId && state.document ? findSheet(state.document, state.selectedSheetId) : undefined;
      if (sheet?.markers.some((marker) => marker.noteId === noteId)) {
        setStatus("This Keynote has Keynote symbols. Delete them first, or use Delete Keynote.");
        render();
        return false;
      }
      await deleteSelectedNote(noteId);
      return true;
    },
  };
}

function bindGlobalKeys(): void {
  paintAnnotationStyles.provide(repaintShapeLayers);
  installFillStyleListeners();
  installChoiceKeys();
  bindNotesList();
  // Leaving a title block field ends its one undo step.
  document.addEventListener("focusout", (event) => {
    if (fieldSession && event.target instanceof Element && event.target.closest("[data-field], .tb-commit, [data-note-text], [data-nl-text]")) {
      closeFieldSession();
    }
  });
  bindSpaceTap();
  bindMenuDismiss();
  bindDrawRepeat();
  window.addEventListener("resize", () => {
    syncDocumentSearchHint();
    applyChromeState();
    placeFlyouts();
  });
  window.addEventListener("keydown", (event) => {
    // The check at sign-in is a native dialog with its own Escape: what is under it stays (KAL-1086).
    if (event.target instanceof Element && event.target.closest("dialog")) return;
    const menus = state.chrome;
    if (event.key === "Escape" && (menus.file || menus.sheets || menus.layers || menus.draw || menus.notes || menus.schedules || menus.more)) {
      event.preventDefault();
      // The focus goes back to Menu (WAI-ARIA menu button pattern), not to the page.
      const inMenu = event.target instanceof Element && event.target.closest(".file-popover") !== null;
      closeChromeMenus();
      render();
      if (inMenu) document.querySelector<HTMLElement>("[data-rail-file]")?.focus({ preventScroll: true });
      return;
    }
    if (event.key === "Escape" && (state.deletePromptId || state.deletePromptIds.length > 0)) {
      event.preventDefault();
      closeDeletePrompt();
      return;
    }
    if (event.key === "Escape" && state.duplicatePrompt) {
      event.preventDefault();
      closeDuplicatePrompt();
      return;
    }
    if (event.key === "Escape" && state.fileDialog) {
      event.preventDefault();
      closeFileDialog();
      return;
    }
    if (event.key === "Escape" && state.printPrompt) {
      event.preventDefault();
      closePrintPrompt();
      return;
    }
    if (event.key === "Escape" && state.clashPrompt) {
      event.preventDefault();
      closeClashPrompt();
      return;
    }
    if (event.key === "Escape" && state.pastePrompt) {
      event.preventDefault();
      state.pastePrompt = null;
      render();
      return;
    }
    // One Esc, one step back (round 7 review): placing or a tool stops first and
    // the Viewport keeps its zoom; the next Esc leaves the Viewport.
    if (event.key === "Escape" && event.code !== LEAVE_MODE_CODE && calibrate.session) {
      event.preventDefault();
      clearCalibrate();
      render();
      return;
    }
    if (event.key === "Escape" && event.code !== LEAVE_MODE_CODE && state.pendingBlockId) {
      event.preventDefault();
      state.pendingBlockId = null;
      setStatus("Stopped placing");
      render();
      return;
    }
    if (event.key === "Escape" && event.code !== LEAVE_MODE_CODE && state.tool !== "select") {
      event.preventDefault();
      if (dropDrawnPick()) return;
      keepStandingRun();
      resetDrawSession();
      state.tool = "select";
      setStatus("Select");
      render();
      return;
    }
    // Esc puts the Schedule dock away, as it closes every other card, once a
    // placing or a tool has stopped: one Esc, one step back (AutoCAD's Esc
    // cancels the command first). It used to close the dock under an armed tool.
    if (event.key === "Escape" && event.code !== LEAVE_MODE_CODE && state.document?.scheduleView && !isTextEntryTarget(event.target)) {
      event.preventDefault();
      void closeSchedule();
      return;
    }
    // A pick is let go before the mode is: Esc in the Viewport with a Device
    // picked keeps the zoom, as Rayon and AutoCAD clear the pick first.
    if (event.key === "Escape" && event.code !== LEAVE_MODE_CODE && state.document && state.document.selection.kind !== "none" && state.focus === "viewport") {
      event.preventDefault();
      void selectItems([]);
      return;
    }
    // Leave viewport / title block even when the HUD stole keyboard focus from the desk
    // (phone-width clicks on Draw / More / sheet tools). Desk-local Escape alone is not enough.
    if (event.key === "Escape" && state.liveViewId) {
      event.preventDefault();
      state.liveViewId = null;
      setStatus("Page");
      render();
      return;
    }
    if (event.key === "Escape" && (state.focus === "viewport" || state.focus === "titleBlock")) {
      event.preventDefault();
      if (state.focus === "viewport") dropPlanPick();
      resetDrawSession();
      clearCalibrate();
      state.pendingBlockId = null;
      state.focus = "sheet";
      state.chrome = { ...CHROME_CLOSED, stencil: state.chrome.stencil };
      setStatus("Page");
      render();
      return;
    }
    // In a split view the pane he left still draws its Device as picked after the pick itself is let go, and
    // Delete asks about it: Esc lets go of that too, or nothing in the working pane could.
    const keptInPane = state.selectedDeviceId !== null && currentLayout().mode !== "single";
    if (event.key === "Escape" && state.document && (state.document.selection.kind !== "none" || keptInPane)) {
      event.preventDefault();
      void selectItems([]);
      return;
    }
    // A dialog is up: the edit keys wait until it closes. Ctrl+Z on "Delete 5
    // Devices?" used to undo a paste on another Sheet behind it (BUGHUNT-3).
    // A rail window (Abbreviations, Cable Types) edits the job live, so Ctrl+Z
    // and Ctrl+Y still walk the timeline from inside one: taking a row off says
    // Ctrl+Z brings it back.
    const inRailWindow = (isUndoKeyEvent(event) || isRedoKeyEvent(event)) && Boolean(openWindowKey()) && !document.querySelector('.dialog[aria-modal="true"], [role="alertdialog"]');
    if (modalShown() && !inRailWindow && !isTextEntryTarget(event.target) && isEditKey(event)) {
      event.preventDefault();
      return;
    }
    // Inside a field, Ctrl+Z is the browser's text undo until he leaves it. §8.
    // A field with nothing typed in it has no text to undo (field-rest.ts).
    if (!isTextEntryTarget(event.target) || fieldAtRest(event.target)) {
      if (isUndoKeyEvent(event)) {
        event.preventDefault();
        void undoStep();
        return;
      }
      if (isRedoKeyEvent(event)) {
        event.preventDefault();
        void redoStep();
        return;
      }
    }
    if (matchesShortcut(event, "save")) {
      event.preventDefault();
      event.stopPropagation();
      saveNow();
      return;
    }
    // Ctrl+P prints wherever the keys are, a field too: let through, the browser prints the window itself (KAL-1001 E55).
    if (matchesShortcut(event, "print")) {
      event.preventDefault();
      if (modalShown()) return;
      if (!state.document || state.busy) return;
      // The field keeps what he typed, as it does on a click.
      if (isTextEntryTarget(document.activeElement)) (document.activeElement as HTMLElement).blur();
      void exportProject("print");
      return;
    }
    // The view keys work wherever the keys are, as in Survey: after a press on the tool bar, a tab or the
    // panel, Ctrl+0 used to fall through to the browser's own page zoom and the plan never moved (Isaiah,
    // Dec 7). The desk runs them itself while it holds the keys and stops them there.
    // A field with the cursor in it counts too: a panel's field, slider or tick box took the press and
    // nothing moved until he clicked the plan (KAL-1007). None of these keys types anything.
    const view = viewKey(event);
    const camera = view ? cameraApi.peek() : null;
    if (view && camera && state.document) {
      event.preventDefault();
      if (view === "in" || view === "out") camera.step(view === "in" ? 1 : -1);
      else camera.apply(view);
      return;
    }
    // In Home, the same shortcut targets the list instead of the drawing's command line.
    if (!state.document && !event.defaultPrevented && matchesShortcut(event, "command-line")) {
      if (modalShown() || document.querySelector("dialog[open]")) return;
      const search = document.querySelector<HTMLInputElement>(".home-head .home-search input:enabled");
      if (search?.offsetParent && !search.closest("[inert]")) {
        event.preventDefault();
        search.focus();
        search.select();
        return;
      }
    }
    // Search and Full screen work from a field too: let through, Ctrl+K is the browser's own search (KAL-1016).
    if (matchesShortcut(event, "command-line") && !event.defaultPrevented) {
      event.preventDefault();
      if (!modalShown() && !chromeState().commandLine.open) openCommandLine();
      return;
    }
    if (matchesShortcut(event, "full-screen")) {
      event.preventDefault();
      void toggleFullScreen();
      return;
    }
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) {
      return;
    }
    if (isTextEntryTarget(event.target)) {
      return;
    }
    if (suiteKey(event)) {
      event.preventDefault();
      return;
    }
    if (matchesShortcut(event, "select-all")) {
      event.preventDefault();
      window.getSelection()?.removeAllRanges();
      void selectAllOnSheet();
      return;
    }
    if (matchesShortcut(event, "group") || matchesShortcut(event, "ungroup")) {
      event.preventDefault();
      if (event.shiftKey) {
        void ungroupPick();
      } else {
        void groupPick();
      }
      return;
    }
    const onControl = event.target instanceof Element && event.target.closest("button, a, [role=button], [role=menuitem], [role=option], summary") !== null;
    if (matchesShortcut(event, "edit-text") && !onControl && state.tool === "select" && !event.shiftKey && editSelectedText(event.key)) {
      event.preventDefault();
      return;
    }
    // F2 with no text box picked renames the open Sheet, as the tab's menu says.
    // A click on a tab hands focus to the desk, so F2 there did nothing (BUGHUNT-3).
    if (matchesShortcut(event, "rename-sheet") && !onControl && state.tool === "select" && state.document) {
      event.preventDefault();
      renameSheetTab(state.selectedSheetId);
      return;
    }
    // AutoCAD and LibreCAD: Enter with nothing typed repeats the last command, as Space does.
    if (event.key === "Enter" && !onControl && state.tool === "select" && !event.ctrlKey && !event.metaKey && !event.altKey && state.document && !state.liveViewId) {
      const last = chromeState().lastCommand;
      const command = last ? commandById(last) : undefined;
      if (command) {
        event.preventDefault();
        runCommand(command);
        return;
      }
    }
    const itsButton = pressesButton(event);
    if (event.key === "Enter" && !itsButton && isDrawTool(state.tool) && enterTracking()) {
      // Enter ends TRACKING, never the draw.
      event.preventDefault();
      return;
    }
    if (event.key === "Enter" && !itsButton && isDrawTool(state.tool)) {
      event.preventDefault();
      const commit = finishDraw();
      if (commit) {
        void drawCommit(commit);
      }
      return;
    }
    if (typeAnywhere(event)) {
      return;
    }
    if (clipKeyOnAwayPick(event)) {
      event.preventDefault();
      return;
    }
    // Delete on a card control reached by keys is the card's, not the pick's (inCard, fault 98).
    if (matchesShortcut(event, "delete") && !state.deletePromptId && !inCard(event)) {
      if (deleteOnPick()) event.preventDefault();
    }
  });
}

async function createAndSave(): Promise<void> {
  if (state.busy) {
    return;
  }
  const hosted = hostedPlot();
  if (!hosted) state.jobFolder = withoutPltExtension(readField("job-folder"));
  createExtras.site = readField("project-site");
  state.projectName = withoutPltExtension(readField("project-name"));
  createExtras.systemsDescription = readField("systems-description");
  createExtras.jobNumber = readField("job-number");
  state.jobError = "";
  state.nameError = "";
  // A name alone is enough: the job folder takes the Project's name (first-job walk, 2026-11-09).
  if (!hosted && state.jobFolder.trim() === "" && state.projectName.trim() !== "") {
    state.jobFolder = state.projectName.trim();
  }
  // An empty field says what to type, not that something "is required".
  if (!hosted && state.jobFolder.trim() === "") {
    state.jobError = "Type the job folder's name, for example Main Street Library.";
    render();
    document.querySelector<HTMLInputElement>("#job-folder")?.focus();
    return;
  }
  // A blank Project name follows the job folder.
  const followsFolder = nameFollowsFolder || state.projectName.trim() === "";
  if (!hosted && state.projectName.trim() === "") {
    state.projectName = state.jobFolder;
  }
  if (state.projectName.trim() === "") {
    state.nameError = "Type a name for this project.";
    render();
    document.querySelector<HTMLInputElement>("#project-name")?.focus();
    return;
  }
  // Both fields are checked before Plot says anything, so one try shows every fix (UI audit 15).
  try {
    if (!hosted) validateJobFolderName(state.jobFolder);
  } catch (error) {
    state.jobError = error instanceof Error ? error.message : "Plot can't use that job folder name";
  }
  // A name that only follows a bad folder is the same mistake: said once, under the folder (UI audit 24).
  // It was said three times: under both fields and on the page behind.
  if (!(followsFolder && state.jobError)) {
    try {
      validatePlotName(state.projectName, "Document name");
    } catch (error) {
      state.nameError = error instanceof Error ? error.message : "Plot can't use that Document name";
    }
  }
  if (state.jobError || state.nameError) {
    // Said under the field, beside where he types; the page behind no longer repeats it.
    render();
    document.querySelector<HTMLInputElement>(state.jobError ? "#job-folder" : "#project-name")?.focus();
    return;
  }

  keepStandingRun();
  state.busy = true;
  render();
  try {
    await flushPendingFieldSave();
    // A new Project opens on its first Sheet with "Place floor plan" showing,
    // not on an empty desk that needs one more click (workflow audit 14).
    // It also starts with the front of the set (A01 Cover, A02 Legend, A03
    // Drawing List) and EDC's default Typicals: new-project.ts, as `plot job new`.
    // A picked job template gives the job its Pages, Template and Layers (src/shell/job-templates.ts).
    const fromTemplate = pickedJobTemplate();
    const draft = fromTemplate
      ? await jobFromPickedTemplate(fromTemplate, { name: state.projectName, systemsDescription: createExtras.systemsDescription, jobNumber: createExtras.jobNumber })
      : newProjectDocument({ name: state.projectName, systemsDescription: createExtras.systemsDescription, jobNumber: createExtras.jobNumber, company: deskCompany() });
    // Picked in "Share in": the job is in that Survey Project from its first save (KAL-580).
    const made = withProjectSite(draft, createExtras.site);
    const suite = createShareLink(made.project);
    const document = suite ? { ...made, project: { ...made.project, suite } } : made;
    const saved = await api<PlotResponse>("/api/plots/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: jsonBody({
        jobFolder: (!state.document ? localGroupFolder(createIn) : null) ?? (hosted ? made.project.id : state.jobFolder),
        document,
        ...(hosted ? { fileName: `${made.project.id}.plt`, create: true, waitForCommit: true } : {}),
      }),
    });
    state.document = saved.document;
    if (hosted) state.jobFolder = saved.path.split("/")[0] ?? "";
    startActivity();
    history.reset(saved.document);
    forgetJobViews();
    state.openPath = saved.path;
    guardOpened(saved.path, saved.revision ?? null, saved.document);
    rememberOpened(saved.document, saved.path);
    // Open on the first floor plan, where the work starts, not on the cover.
    state.selectedSheetId = allSheets(saved.document).find((sheet) => sheet.kind === "plan")?.id ?? allSheets(saved.document)[0]?.id ?? null;
    state.selectedDeviceId = null;
    state.pendingBlockId = null;
    state.pendingMarkerNoteId = null;
    state.deletePromptId = null;
    state.focus = "sheet";
    state.projectName = saved.document.project.name;
    writeSession();
    closeChromeMenus();
    createStash = null;
    createExtras.systemsDescription = "";
    createExtras.jobNumber = "";
    createExtras.site = "";
    state.fileDialog = null;
    setStatus(hosted ? (suite ? "Syncing" : "Saved on this device") : state.selectedSheetId ? `Created ${saved.document.project.name} · place the floor plan on ${drawingNumber(state.selectedSheetId)}` : "Saved");
    // The job is made and on screen: it is his now. The job lists below are
    // only bookkeeping; held busy through them, Add Sheet and Rename did
    // nothing for a second or more, and the busy flag's end repainted the
    // whole desk under his next click.
    state.busy = false;
    render();
    landKeysOnJob(true);
    const then = afterCreate;
    afterCreate = null;
    then?.();
    const plan = microsoftNewPlan;
    microsoftNewPlan = null;
    if (plan) await placeUnderlay(plan);
    await refreshJobs();
    await refreshAllPlots({ quiet: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Plot can't create that Project";
    // A taken name is said under the field that caused it, and only there (UI audit 34):
    // the page behind repeated it, and kept it after the next try said something else.
    if (/already exists/.test(message)) state.nameError = message;
    else setStatus(message, "error");
  } finally {
    state.busy = false;
    render();
    if (state.nameError) document.querySelector<HTMLInputElement>("#project-name")?.focus();
  }
}

async function renameAndSave(typed: string): Promise<void> {
  if (state.busy || !state.document || !state.openPath) {
    return;
  }
  const name = withoutPltExtension(typed);
  try {
    if (name.trim() === "") throw new Error("A Project needs a name");
    validatePlotName(name, "Project name");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't use that Project name", "error");
    render();
    return;
  }

  state.busy = true;
  render();
  try {
    const next = withLastOpenSheet(
      applyTracked({
        document: state.document,
        action: { type: "renameProject", name },
      }),
    );
    // The file takes the Project's name, with its Excel sidecar and backups.
    const stable = hostedPlot() && fileNameFromRelativePath(state.openPath) === `${next.project.id}.plt`;
    const saved = stable
      ? await guardedSave({ jobFolder: state.jobFolder, fileName: fileNameFromRelativePath(state.openPath), document: next, waitForCommit: true })
      : await guardedRename({ path: state.openPath, name, document: next });
    if (!saved?.document) {
      return;
    }
    state.document = saved.document;
    state.openPath = saved.path;
    state.projectName = saved.document.project.name;
    jobExcelEdits = saved.excelKept === true;
    writeSession();
    const renamed = `Renamed to ${saved.document.project.name}`;
    setStatus(saved.notice ? `${renamed}. ${saved.notice}` : renamed, "ok", null, saved.notice ? { label: "Apply", run: () => void applyJobPatchingExcel() } : null);
    await refreshAllPlots({ quiet: true });
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't rename the Project", "error");
  } finally {
    state.busy = false;
    render();
  }
}

/** The job just opened has never had its typed page numbers looked at. */
let liveDue = false;

async function openExisting(relativePath: string): Promise<void> {
  const online = remoteId(relativePath);
  if (online) {
    // Only online: it comes down, then opens. Its computer may not have sent the file yet.
    if (homePlot(relativePath)?.remote?.available === false) showHomeToast({ text: `${FILE_PENDING}.` });
    else await copyHere(online, true);
    return;
  }
  try {
    await openJob(relativePath);
  } finally {
    if (liveDue && state.document && !state.busy) {
      liveDue = false;
      makeLiveOnOpen(state.document, {
        // Nothing in the notes changed: the mark that they were looked at rides his next save, so
        // opening a job to look at it does not write the file (2026-11-12).
        save: () => undefined,
        say: (message) => {
          setStatus(message);
          render();
        },
      });
    }
    liveDue = false;
  }
}

/** The job with its unmeasured plans settled (document/underlay-settle.ts), or null when every plan is already marked. */
async function settlePlansOnOpen(document: PlotDocument): Promise<PlotDocument | null> {
  try {
    const steps = await unmeasuredPlanSteps(document, measureOfUnderlay);
    if (!steps.length) return null;
    return steps.reduce((current, action) => applyAction({ document: current, action }), document);
  } catch {
    return null;
  }
}

/** Home's Last opened, this person's, keyed by the job's own id: on this device, and in the Kal Voe account when signed in, on the server's clock (KAL-907). */
function rememberOpened(document: PlotDocument, path: string): void {
  const jobId = String(document.project.id ?? "").toLowerCase();
  const key = isJobKey(jobId) ? jobId : path;
  markOpened(markOwner(suiteState()), key);
  void sendOpened(suiteState().userId, key);
}

async function openJob(relativePath: string): Promise<void> {
  if (state.busy) {
    return;
  }
  state.jobError = "";
  state.nameError = "";
  keepStandingRun();
  state.busy = true;
  render();
  if (!state.document) showJobOpening(relativePath);
  try {
    await flushPendingFieldSave();
    const opened = await api<PlotResponse>("/api/plots/open", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: relativePath }),
    });
    rememberOpened(opened.document, relativePath);
    // A job opens with nothing picked, so the right panel starts on the Sheet.
    state.document = withoutPhoneSchedule(applyAction({ document: opened.document, action: { type: "clearSelection" } }));
    // Once per job: typed page numbers in notes are looked at after it is on screen (notes-live-pane.ts).
    // The mark goes in before the history starts, so Undo of that step never brings the look back.
    clearNotesLiveReport();
    liveDue = !state.document.notesLive;
    if (liveDue) state.document = { ...state.document, notesLive: true };
    // A job from before Contrast: its plans are measured here, once, while the job is still opening, so the
    // desk's first paint is already the settled tone (no pale plan that darkens a moment later). The marks go
    // in before the history starts, as the notes mark does, and are written with his next edit.
    const plansSettled = await settlePlansOnOpen(state.document);
    if (plansSettled) state.document = plansSettled;
    startActivity();
    history.reset(state.document);
    // Another job, opened over this one: it starts on its own first plan. The Sheet in view was kept by its id,
    // so a second job opened from A03 landed on its own A03 (second-path walk, 2026-11-10).
    const otherJob = state.openPath !== null && opened.path !== state.openPath;
    // A reload opens the same path again with no views in memory: seed then too.
    if (opened.path !== state.openPath || !viewsSeeded) {
      viewsSeeded = true;
      forgetJobViews();
      seedViewportViews(opened.document.viewportViews);
    }
    state.openPath = opened.path;
    jobOpenedAt = performance.now();
    guardOpened(opened.path, opened.revision ?? null, opened.document);
    jobExcelEdits = false;
    void refreshJobExcelEdits();
    state.jobFolder = jobFolderFromRelativePath(opened.path);
    state.projectName = opened.document.project.name;
    const restored = state.selectedSheetId && !otherJob ? findSheet(opened.document, state.selectedSheetId) : undefined;
    const left = lastJobPage(opened.path);
    state.selectedSheetId = restored?.id ?? (left && findSheet(opened.document, left) ? left : sheetToOpen(opened.document));
    const view = lastJobView(opened.path);
    const seed = view && view.sheetId === state.selectedSheetId ? view : null;
    seedWholeSetView(seed?.board && wholeSetOnFor(opened.path) ? seed : null);
    if (seed && !seed.board) seedSheetView(seed.sheetId, seed);
    state.selectedDeviceId = null;
    state.pendingBlockId = null;
    state.pendingMarkerNoteId = null;
    state.deletePromptId = null;
    state.focus = "sheet";
    writeSession();
    closeChromeMenus();
    state.fileDialog = null;
    // No "Opened" toast: the Sheet on screen already says so.
    setStatus("");
    if (otherJob) {
      landKeysOnJob(false);
      // The job this one took the place of sends its last save now (KAL-996).
      sendLastEdits();
    }
    // The marks a first open leaves (plans measured, notes looked at) ride the next save of his own:
    // opening a job to look at it does not write the file (2026-11-12).
  } catch (error) {
    // A damaged file names itself and offers its newest backup (critique 5, finding 4).
    // The banner says it once, with the backup; a toast on top said it twice (critique 6).
    if (!reportOpenError(error, relativePath)) {
      setStatus(error instanceof Error ? error.message : "Plot can't open that file", "error");
    }
  } finally {
    state.busy = false;
    render();
    endJobOpening(Boolean(state.document));
  }
}

/**
 * A job made or opened from the Menu: the window that asked for it hands the keys back to the Menu
 * button, so Enter opened the Menu again over the new job. The keys go to the job instead: to Place
 * floor plan on a new job's empty plan (Enter picks the file), else to the desk.
 */
function landKeysOnJob(isNew: boolean): void {
  // Two frames: the window's focus trap gives the keys back on a timer after the paint that shuts it.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (modalShown() || isTextEntryTarget(document.activeElement)) return;
    const first = isNew ? document.querySelector<HTMLElement>("[data-desk] [data-viewport-empty] input[type=file]") : null;
    if (first && first.getClientRects().length > 0) first.focus({ preventScroll: true });
    else focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]"));
  }));
}

/**
 * What the desk remembers per Sheet (zoom, Viewport view, where the notes were
 * measured) is kept by Sheet id, and every job has the same ids: forget it when
 * another job opens. A half-done draw or crop goes with it: its first point
 * was on the other job's Page.
 */
/** Where he is on the open Sheet, kept on this device: the job opens there next time, after a reload too. */
function keepOpenView(): void {
  const id = state.selectedSheetId;
  if (!state.openPath || !id) return;
  const board = wholeSetViewToKeep();
  if (board !== undefined) {
    keepJobView(state.openPath, board && { ...board, board: true });
    return;
  }
  const view = sheetViewToKeep(id);
  keepJobView(state.openPath, view ? { sheetId: id, ...view } : null);
}

function forgetJobViews(): void {
  keepOpenView();
  forgetDeskViews();
  resetDrawSession();
  state.tool = "select";
  forgetNotesSettle();
  setNotesFor = null;
}

let jobsAsked = 0;

/** The job folders; like the PLT list, only the newest ask's answer is kept. */
async function refreshJobs(): Promise<void> {
  const ask = ++jobsAsked;
  const jobs = await api<JobsResponse>("/api/jobs");
  if (ask === jobsAsked) state.jobFolders = jobs.jobFolders;
}

/** The Create dialog's Systems and Job number, kept across a repaint (an error under a field). */
const createExtras = { systemsDescription: "", jobNumber: "", site: "" };

function hostedPlot(): boolean {
  return "plotHosted" in document.documentElement.dataset;
}

/** True until he types a Project name of his own in the Create dialog. */
let nameFollowsFolder = true;
/** The open job's folder and name while the Create dialog is up. */
let createStash: { jobFolder: string; projectName: string } | null = null;

function openCreateDialog(template?: string, title?: string, plan: File | null = null, inProject: string | null = null, heading: string | null = null): void {
  createTitle = heading;
  microsoftNewPlan = plan;
  afterCreate = null;
  createIn = state.document ? null : inProject;
  // A new Project starts a new job folder. Filling in the open job's folder and
  // name made the first Create fail with "already exists" (bughunt 4).
  // The open job's folder and name are put back on Cancel: saves go to state.jobFolder.
  if (state.document) {
    createStash = { jobFolder: state.jobFolder, projectName: state.projectName };
  }
  // It opens empty each time: a name he cancelled came back the next time (#940).
  state.jobFolder = "";
  state.projectName = "";
  if (title) {
    state.projectName = title.slice(0, PLOT_NAME_MAX);
    if (!hostedPlot()) state.jobFolder = state.projectName;
  }
  nameFollowsFolder = state.projectName.trim() === "" || state.projectName === state.jobFolder;
  resetCreateShare(createIn);
  createExtras.site = "";
  createExtras.systemsDescription = "";
  createExtras.jobNumber = "";
  resetJobTemplateStart(template);
  bindJobTemplates();
  void refreshJobTemplates();
  closeChromeMenus();
  closePhoneDrawer();
  state.fileDialog = "create";
  state.jobError = "";
  state.nameError = "";
  render();
  document.querySelector<HTMLInputElement>(hostedPlot() ? "#project-name" : "#job-folder")?.focus();
}

async function openPlotsDialog(): Promise<void> {
  closeChromeMenus();
  closePhoneDrawer();
  state.fileDialog = "open";
  await refreshAllPlots({ quiet: true });
}

function closeFileDialog(): void {
  microsoftNewPlan = null;
  if (!state.fileDialog) {
    return;
  }
  if (state.fileDialog === "create" && createStash) {
    state.jobFolder = createStash.jobFolder;
    state.projectName = createStash.projectName;
  }
  createStash = null;
  state.fileDialog = null;
  render();
}

/**
 * Each listing asked for, numbered. Two can be out at once (the one a create
 * starts, then Open another's own), and the older answer can come back last:
 * it used to overwrite the newer list, so a file written between the two asks
 * never showed in the Open dialog. Only the newest ask's answer is kept.
 */
let plotsAsked = 0;

async function refreshAllPlots(input?: { quiet?: boolean }): Promise<void> {
  const ask = ++plotsAsked;
  try {
    const listed = await api<PlotsResponse>("/api/plots");
    if (ask !== plotsAsked) return;
    state.plots = listed.plots;
    state.plotsListed = true;
    state.plotsFailed = false;
    state.canDeletePlots = Boolean(listed.canDelete);
    // Shared jobs saved since Survey's list last heard of them go now (KAL-580).
    void sendShared();
    if (!input?.quiet) {
      setStatus(
        listed.plots.length === 0
          ? "No documents yet"
          : `${listed.plots.length} document${listed.plots.length === 1 ? "" : "s"}`,
      );
    }
  } catch (error) {
    if (ask !== plotsAsked) return;
    // The list already on screen stays (Survey's): one failed read never takes the files off the page.
    state.plotsListed = true;
    state.plotsFailed = true;
    if (!input?.quiet) {
      setStatus(error instanceof Error ? error.message : "Plot can't list the job files", "error");
    }
  }
  render();
}

/** Another tab saved, renamed, or archived something: Home's list follows, and a job open here that went to Archive says so. */
function followOtherTabs(): void {
  let due = 0;
  const readList = (): void => {
    window.clearTimeout(due);
    due = window.setTimeout(() => { if (!state.document) void refreshAllPlots({ quiet: true }); }, 200);
  };
  window.addEventListener(JOBS_CHANGED, readList);
  window.addEventListener("storage", (event) => {
    if (event.key !== archiveKey) return;
    readList();
    const has = (raw: string | null): boolean => (JSON.parse(raw ?? "[]") as string[]).includes(state.openPath ?? "");
    if (!state.document || !has(event.newValue) || has(event.oldValue)) return;
    setStatus("You moved this document to Archive in another tab. Your changes here still save.");
    render();
  });
}

function fileNameFromRelativePath(relativePath: string): string {
  const parts = relativePath.split(/[/\\]/);
  return parts[parts.length - 1] ?? relativePath;
}

function jobFolderFromRelativePath(relativePath: string): string {
  const parts = relativePath.split(/[/\\]/);
  return parts.length > 1 ? (parts[0] ?? "") : "";
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value);
}

/**
 * Boot, then mark the page booted: the jobs, the PLT list and any reopened
 * job are in. The browser walks wait on this mark, not on a quiet network.
 */
async function boot(): Promise<void> {
  giveEarlyPress();
  try {
    const microsoft = await finishMicrosoftSignIn();
    if (microsoft?.mode === "popup") return;
    startTeamsTab();
    const microsoftPlot = microsoft && new URLSearchParams(window.location.search).get("plot");
    if (microsoft) {
      landingView.projectId = homeProjectId(window.location.search);
      if (landingView.projectId) landingView.destination = "projects";
      pendingWalk = readWalkTransfer(window.location.search);
      pendingTransfer = readSuiteTransfer(window.location.search);
    }
    await bootSteps();
    readHomePageLists();
    openSettingsAsked();
    if (microsoft?.mode === "account") openConnectedAccounts(microsoft.error);
    else if (microsoft?.mode === "home") importFromDrive("home", microsoft.error);
    else if (microsoft?.mode === "import" && microsoftPlot === state.openPath && state.document) importFromDrive("import", microsoft.error);
    else if (microsoft?.mode === "save" && microsoftPlot === state.openPath && state.document) saveToMicrosoft(microsoft.error);
    else if (microsoft?.mode === "excel-link" && microsoftPlot === state.openPath && state.document) openExcelSync(microsoft.error);
    else if (microsoft) sayNow(microsoft.error ?? "Microsoft is connected. Open your project to continue.", microsoft.error ? "error" : "ok");
  } finally {
    document.documentElement.dataset.booted = "true";
  }
}

/** A link to one part of Settings (?settings=security), as in Survey and Walkthru: open there, and leave the address clean. */
function openSettingsAsked(): void {
  const url = new URL(window.location.href);
  const asked = url.searchParams.get("settings");
  if (asked === null) return;
  url.searchParams.delete("settings");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  openSettings(asked);
}

/**
 * The header's Share and account menus and the Settings window (docs/suite/SUITE-RULES.md
 * "Where things sit", "Settings"): the same sign-in, Share dialog and export the Projects page
 * and the File menu already have.
 */
function installHeaderAccount(): void {
  setHostedSaveWord(() => {
    if (!hostedPlot() || !state.document) return undefined;
    const link = state.document.project.suite;
    if (!link || projectAccess(suiteState(), link.projectId)?.state === "gone") return SAVED_HERE;
    const revision = openedRevision();
    const synced = revision !== null && suiteState().jobs.some((job) => job.id === link.jobId && job.revision === revision && job.fileKey === plotFileKey(link.jobId, revision));
    if (suiteState().ready && !suiteState().email) return SAVED_HERE;
    if (!synced && notOnlineWhy(link.jobId)) return SAVED_HERE;
    return sharedSaveWord(synced, navigator.onLine && !suiteState().problem);
  }, () => {
    const link = state.document?.project.suite;
    if (!link || !suiteState().email) return null;
    return projectAccess(suiteState(), link.projectId)?.state === "gone" ? PROJECT_GONE : notOnlineWhy(link.jobId);
  });
  setAccountSource(() => ({ viewOnly: openViewOnly(), available: suiteAvailable(), email: suiteState().email, firstName: suiteState().firstName ?? "", lastName: suiteState().lastName ?? "", userId: suiteState().userId, name: suiteState().name, twoStep: suiteState().twoStep }));
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-phone-export-pdf]")) void exportProject("pdf");
    if (target?.closest("[data-phone-settings]")) {
      closePhoneDrawer();
      openSettings();
    }
    const kind = target?.closest<HTMLElement>("[data-phone-schedule]")?.dataset.phoneSchedule;
    if (kind === "camera" || kind === "patching") {
      void openSchedule(kind);
      if (kind === "patching") void refreshJobExcelEdits();
    }
  });
  installHeadMenus({
    share: () => {
      if (!state.document || !state.openPath) return;
      void openShareFor({ path: state.openPath, name: state.document.project.name });
    },
    issue: () => {
      closeChromeMenus();
      openPrintPrompt();
    },
    export: (format) => void exportProject(format),
    canExportCad: () => Boolean(state.selectedSheetId && dxfOffered(state.selectedSheetId)),
  });
  // Your picture at the foot of an open job's rail opens Home's own menu (rail-foot.ts, KAL-999).
  bindAccountMenu(document, "[data-app-frame] ");
  document.addEventListener("click", (event) => {
    const row = event.target instanceof Element ? event.target.closest("[data-app-frame] .home-profile-menu [role=menuitem]") : null;
    if (!row || row.matches("[data-home-signout]")) return;
    closeAccountMenu(false);
    if (row.matches("[data-home-settings]")) openSettings();
    else if (row.matches("[data-home-storage]")) openSettings("connected-services");
    else if (row.matches("[data-home-desktop-app]")) window.open("/desktop-app.html", "_blank", "noopener");
  });
  markPlotBuild();
  installSettingsWindow({
    signIn: () => openSignIn(),
    signOut: () => signOutNow(),
    shortcuts: () => document.querySelector<HTMLElement>("[data-open-shortcuts]")?.click(),
    toolSets: () => setChromeState({ flyout: "g-sets" }),
    jobOpen: () => state.document !== null,
    connected: {
      ...connectedActions,
      books: () => excelLinks().map((book) => {
        const plot = state.plots.find((each) => each.share?.projectId === book.jobId);
        return { ...book, job: plot ? jobName(plot) : null };
      }),
      dropBook: (jobId) => dropExcelLink(jobId),
    },
    readEmailOff: () => readEmailOff(),
    saveEmailOff: (off) => saveEmailOff(off),
    readPlan: () => readPlan(),
    addLogin: (provider) => addLogin(provider),
    removeLogin: (identities) => removeLogin(identities),
    saveName: (first, last) => saveProfileName(first, last),
    signInServer: () => signInServer(),
    savePassword: (input) => savePassword(input),
    resetLink: (email, captchaToken) => sendResetLink(email, captchaToken),
    deleteAccount: () => deleteAccountAndLeave(),
    downloadMyData: (onProgress) => downloadAccountData(onProgress),
    sync: { facts: syncFacts, send: () => sendWaiting(), remove: removeHere },
  });
}

/** Take a shared job's copy off this device. It stays online. */
async function removeHere(path: string): Promise<void> {
  await api("/api/plots/delete", { method: "POST", body: JSON.stringify({ path }) });
  forgetTab(path);
  await refreshAllPlots({ quiet: true });
}

const jobName = (plot: LandingPlot): string => plot.projectName || plot.name.replace(/\.plt$/i, "");

/** Settings > Sync and storage: this device's jobs, newest first (KAL-1088). */
function syncFacts(): SyncFacts {
  const suite = suiteState();
  const waiting = jobsWaiting(state.plots);
  const inTabs = new Set(openTabs().map((tab) => tab.path));
  return {
    // While the account is still being read there is no problem yet: that is not "Offline" (KAL-999).
    online: navigator.onLine !== false && (suite.online || suite.problem === ""),
    jobs: state.plotsListed ? [...state.plots].sort((a, b) => (b.modifiedAt ?? "").localeCompare(a.modifiedAt ?? "")).map((plot) => ({
      path: plot.path,
      name: jobName(plot),
      ...(plot.bytes !== undefined ? { bytes: plot.bytes } : {}),
      project: plot.share?.suite ? suite.projects.find((project) => project.id === plot.share!.suite!.projectId)?.name ?? plot.share.suite.projectName : "",
      waiting: waiting.has(plot.path) && { why: waiting.get(plot.path) ?? null },
      removable: !inTabs.has(plot.path) && safeToRemoveCopy(plot, suite.jobs),
    })) : null,
  };
}

async function bootSteps(): Promise<void> {
  watchDragCursor();
  void loadVendorArt(() => render());
  installCrashLog();
  if (!(globalThis as { plotSuiteOff?: boolean }).plotSuiteOff) installClientErrorReporter(suiteRpc);
  const passkey = await takePasskeyAnswer();
  const callback = new URL(window.location.href);
  const oauthError = new URLSearchParams(callback.hash.slice(1)).has("error") || callback.searchParams.has("error");
  // KAL-907: labels and Last opened live in the Kal Voe account; bring them into step on sign-in and
  // whenever the account's lists come back, and repaint Home with the account's copy.
  onAccountMarks(() => {
    labelCache = null;
    if (!state.document) render();
  });
  // Read again each time the account's lists are read (sign-in, return to the tab, the minute's refresh),
  // so a label added on another device shows here too.
  let marksReadFor: unknown = null;
  let companyReadFor: string | null = null;
  let appsAskedFor: string | null = null;
  installHomeOnline({
    plot: homePlot,
    render: () => { if (!state.document) render(); },
    removeHere,
  });
  onSuiteChange(followOnlineLists);
  // His role in the open job's Project can change while it is open.
  onSuiteChange(followLock);
  // Settings stands beside the app's own paint, so it is told when the account or its lists change.
  onSuiteChange(() => refreshSettings());
  onSuiteChange((next) => {
    // Read once per account, so Settings > Company is there before Settings opens.
    if ((next.online || !next.userId) && companyReadFor !== next.userId) {
      companyReadFor = next.userId;
      void loadCompany(next.userId).then((read) => {
        if (!read) companyReadFor = null;
      });
    }
    // Which apps New / Import offers, asked in a quiet moment, so its rows are there from its first frame.
    if (next.online && next.userId && appsAskedFor !== next.userId) {
      const userId = appsAskedFor = next.userId;
      window.setTimeout(() => void askApps(userId), 4000);
    }
    if (!next.userId) {
      marksReadFor = null;
      void syncAccountMarks(null);
    } else if (next.online && marksReadFor !== next.jobs) {
      const again = marksReadFor !== null;
      marksReadFor = next.jobs;
      void syncAccountMarks(next.userId, { force: again });
    }
  });
  const suiteReady = startSuiteLanding({
    paint: () => render(),
    plots: () => state.plots,
    refreshPlots: () => refreshAllPlots({ quiet: true }),
    open: (path) => openExisting(path),
    // Paint the words now (#690): on the Projects page nothing else repaints, so a failed
    // Copy to this computer said nothing and Sign out left the old error up.
    status: (words, kind, action) => sayNow(words, kind, action),
    jobOpen: () => state.document !== null,
    openPath: () => state.openPath,
    follow: (path, revision) => followTheirs(path, revision),
  });
  const signInBack = callback.hash.includes("access_token=") || oauthError || callback.searchParams.has("code");
  if (signInBack || passkey) await suiteReady;
  if (passkey) await finishPasskey(passkey);
  // Back from the Kal Voe sign-in page, signed in or not: the job he had open comes back.
  const awaySignIn = (() => { try { return hasOAuthIntent(window.sessionStorage); } catch { return false; } })();
  if (suiteState().email || oauthError || awaySignIn) {
    try {
      const url = new URL(window.location.href);
      if (takeOAuthIntent(window.sessionStorage, url)) {
        if (oauthError) {
          for (const key of ["error", "error_code", "error_description"]) url.searchParams.delete(key);
          url.hash = "";
          showOAuthReturnError();
        }
        window.history.replaceState(window.history.state, "", url);
        landingView.projectId = homeProjectId(url.search);
        if (landingView.projectId) landingView.destination = "projects";
        pendingWalk = readWalkTransfer(url.search);
        pendingTransfer = readSuiteTransfer(url.search);
      } else if (oauthError) {
        // An emailed link that is too old, or used already.
        for (const key of ["error", "error_code", "error_description"]) url.searchParams.delete(key);
        url.hash = "";
        window.history.replaceState(window.history.state, "", url);
        showExpiredLink();
      }
    } catch { /* The tab may restrict browser storage. */ }
  }
  if (signInBack && !oauthError) askForWaitingCode();
  installHeaderAccount();
  // The test site fetches the drawing art after its first screen (typical-gen/art.ts): paint again when it lands.
  if (!artReady()) void loadArt().then(() => render(), () => undefined);
  const saved = readSession();
  if (saved.jobFolder) {
    state.jobFolder = saved.jobFolder;
  }
  if (saved.selectedSheetId) {
    state.selectedSheetId = saved.selectedSheetId;
  }
  try {
    const root = await api<JobsRootResponse>("/api/jobs-root");
    state.jobsRoot = root.jobsRoot;
    await refreshJobs();
    await refreshAllPlots({ quiet: true });
    const requested = new URLSearchParams(window.location.search).get("plot");
    if (requested) {
      const url = new URL(window.location.href);
      url.searchParams.delete("plot");
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    }
    const resumeProjectDocument = saved.openPath && window.history.state?.projectDocument === saved.openPath;
    // A fresh start, with nothing asked for and nothing this tab had open: Settings says where it opens.
    const last = requested || saved.openPath || landingView.projectId ? null : lastJobToOpen(state.plots.map((plot) => plot.path));
    const target = last ?? plotPathForBoot({
      dev: import.meta.env.DEV && !hostedPlot(),
      requested,
      savedPath: saved.openPath,
      plots: state.plots.map((plot) => plot.path),
    });
    // A link to a PLT that was renamed or moved says so, not just lands on the list (bughunt 16).
    const gone = missingPlotWords(requested, state.plots.map((plot) => plot.path));
    const goneWords = gone && hostedPlot() ? placeWords("This drawing is no longer in this browser. Choose a drawing from Home.") : gone;
    if (!pendingTransfer && !pendingWalk && target && (requested === target || !landingView.projectId || (resumeProjectDocument && target === saved.openPath))) {
      await openExisting(target);
      if (goneWords) setStatus(goneWords, "error");
      return;
    }
    if (goneWords) setStatus(goneWords, "error");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't reach its local server", "error");
  }
  render();
}

/**
 * The slots the chrome calls and nobody else could fill: `main.ts` is where the
 * tool, the selection and the snap flag actually live. W1's controls go live the
 * moment these are provided, and stay disabled with a reason when they are not.
 */
function provideSlots(): void {
  provideShapeTextEditing({
    find: (shapeId) => {
      const shape = selectedSheet()?.shapes.find((item) => item.id === shapeId);
      if (!shape || (shape.geom.kind !== "text" && shape.geom.kind !== "callout")) {
        return null;
      }
      const g = shape.geom;
      return { box: { xIn: g.origin.xIn, yIn: g.origin.yIn, widthIn: g.widthIn, heightIn: g.heightIn, ...(g.sizePt ? { sizePt: g.sizePt } : {}), ...(g.weight === "regular" ? { regular: true } : {}), side: textSideOf(g), row: textRowOf(g), ...parseWordMarks(g), color: wordsInk({ geom: g, stroke: shape.stroke }) }, text: g.text };
    },
    commit: (shapeId, text) => {
      void editShapeText(shapeId, text);
    },
    grew: (shapeId, heightIn) => {
      const shape = selectedSheet()?.shapes.find((item) => item.id === shapeId);
      if (shape) paintTypedCallout(shape, heightIn);
    },
  });
  bindTextEditBar();
  repaintApp.provide(() => {
    render();
  });
  repaintDock.provide(() => {
    if (!dockPaint()) render();
  });
  paintsSoFar.provide(() => paintSerial);
  fillSlot.provide((name, html) => {
    const app = document.querySelector<HTMLElement>("#app");
    if (!app || !lastPaint?.slots.has(name) || !patchSlots(app, new Map([[name, html]]), [name])) return false;
    lastPaint = { ...lastPaint, slots: new Map(lastPaint.slots).set(name, html) };
    return true;
  });
  currentDocument.provide(() => state.document);
  installWordSelect({
    on: () => state.tool === "select" && selectMode() === "text" && state.document !== null && !state.pendingBlockId && !state.pendingMarkerNoteId,
    mark: markWords,
    say: (text) => setStatus(text),
  });
  document.addEventListener("click", (event) => {
    const mode = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-select-mode]")?.dataset.selectMode : undefined;
    if (mode) takeSelectMode(mode as SelectMode);
  });
  installViewLooks();
  installViewCard();
  installWholeSet({
    document: () => state.document,
    jobPath: () => state.openPath,
    openSheetId: () => state.selectedSheetId,
    selectedDeviceId: () => state.selectedDeviceId,
    openSheet: (sheetId) => openSheet(sheetId),
    showDevice: (deviceId) => showDevice(deviceId),
    armed: () => state.tool !== "select" || Boolean(state.pendingBlockId) || Boolean(state.pendingMarkerNoteId),
    onShown: settleShownSetNotes,
  });
  // The pick's outline is worn by risers, detail pages and schedules: on a lone plan it can wait (show-on.ts).
  setOutlinePagesShown(() => selectedSheet()?.kind !== "plan" || currentLayout().mode !== "single" || wholeSetShown());
  installSplitView({
    document: () => state.document,
    jobPath: () => state.openPath,
    openSheetId: () => state.selectedSheetId,
    selectedDeviceId: () => state.selectedDeviceId,
    openSheet: (sheetId) => openSheet(sheetId),
    showDevice: (deviceId) => showDevice(deviceId),
    armed: () => state.tool !== "select" || Boolean(state.pendingBlockId) || Boolean(state.pendingMarkerNoteId),
    onShown: settleShownSetNotes,
    pickOnSheet: (sheetId, items) => {
      if (!state.document) return;
      try {
        state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId, items } });
        syncSelectedDevice();
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Plot can't select", "error");
      }
      render();
    },
    gridHandlers: paneGridHandlers,
    closeStrip: () => void closeSchedule(),
  });
  showStatus.provide((message, kind = "ok") => {
    setStatus(message, kind);
    render();
  });
  historyStep.provide((direction) => void (direction === "undo" ? undoStep() : redoStep()));
  pickVerb.provide((verb) => (verb === "copy" ? clipOnAwayPick("copy") : deleteOnPick()));
  setPlainScale.provide((label) => void setPlainDrawingScale(label));
  // Enlarged closet plans (G14): the command, and each change as one undo step.
  installEnlargedPlanCommand();
  installFloorAreaCommand();
  installFloorAreaDesk();
  installMenuCommands({
    picked: () => currentItems(),
    rowsFor: (deviceId, pick) => rowsFor(null, deviceId, pick, null),
    openMenu: (rows) => {
      const box = document.querySelector<HTMLElement>("[data-viewport], .desk-canvas")?.getBoundingClientRect();
      openMenuAt(box ? box.left + box.width / 2 - 90 : 400, box ? box.top + 60 : 120, rowsAllowed(rows), false);
    },
  });
  enlargedPlanApply.provide((op, done) => {
    if (!state.document || !state.selectedSheetId) return;
    try {
      state.document = applyTracked({ document: state.document, action: { type: "enlargedPlan", sheetId: state.selectedSheetId, ...op } });
      // Said before the paint, as every panel step is: the save's own words come after it, and waited for the next one.
      setStatus(done);
      render();
      void persistOpen(done);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Plot can't change that view", "error");
      render();
    }
  });
  // Search finds a Device by its tag and a closet by its name (bughunt 21 follow-up).
  registerFinder((query) => (state.document ? findItemCommands(state.document, query, { showDevice: (id) => showDevice(id, true), showCloset }) : []));
  registerCommand({
    id: "select-all",
    label: "Select all on this Page",
    icon: "select",
    get key() { return keyText("select-all"); },
    run: () => selectAllOnSheet(),
    enabled: () => Boolean(selectedSheet()),
  });
  registerCommand({
    id: "export-kvjob",
    label: "Save a file for Survey or Walkthru (.kvjob)",
    icon: "file",
    words: "survey walkthru kvjob suite field job file export download offline",
    run: () => void exportKvjob(),
    enabled: () => Boolean(state.document && !state.busy),
  });
  for (const [target, name] of [["survey", "Survey"], ["walkthru", "Walkthru"]] as const) {
    registerCommand({
      id: `send-to-${target}`,
      label: `Send to ${name}`,
      icon: target === "survey" ? "surveyApp" : "walkthruApp",
      run: () => void exportProject(target),
      enabled: () => Boolean(state.document && !state.busy),
    });
  }
  registerCommand({
    id: "import-field-changes",
    label: "Import field changes from Survey (.kvjob)",
    icon: "surveyApp",
    words: "survey kvjob field changes red lines redlines as-built as built markup suggestions import back",
    run: () => void importFieldChanges(),
    enabled: () => Boolean(state.document && !state.busy),
  });
  registerCommand({
    id: "import-walk",
    label: "Import a walk from Walkthru (.kvjob)",
    icon: "walkthruApp",
    words: "walkthru walk kvjob suite import nodes devices pages sales survey site walk",
    run: () => void importWalk(),
    enabled: () => Boolean(state.document && !state.busy),
  });
  registerCommand({
    id: "title-block",
    label: "Edit the title block",
    icon: "text",
    words: "title block revision stamp record",
    run: () => {
      state.focus = "titleBlock";
      render();
    },
    enabled: () => Boolean(selectedSheet()),
  });
  registerCommand({
    id: "move-to-sheet",
    label: "Move to Page…",
    icon: "sheet",
    words: "floor plan another sheet send device keep tag ip",
    run: () => {
      // The same list as the right-click menu's, under the command bar.
      const box = document.querySelector<HTMLElement>("[data-viewport], .desk-canvas")?.getBoundingClientRect();
      openMenuAt(box ? box.left + box.width / 2 - 90 : 400, box ? box.top + 60 : 120, rowsAllowed(moveToSheetRows()), false);
    },
    enabled: () => canMoveToSheet(),
  });
  // Every table opens from search, not only the three the Schedules panel shows
  // first; it used to click a card that exists only while that panel is open.
  for (const spec of TABLE_SPECS) {
    registerCommand({
      id: `schedule:${spec.id}`,
      label: spec.title,
      icon: "table",
      words: `schedule table excel xlsx ${spec.short ?? ""}`,
      run: () => {
        void openSchedule(spec.id);
        if (spec.id === "patching") void refreshJobExcelEdits();
      },
      enabled: () => Boolean(state.document && tableSpecsOf(state.document).some((item) => item.id === spec.id)),
    });
  }
  registerCommand({
    id: "rename",
    label: "Rename this Project",
    icon: "file",
    words: "name project",
    run: () => {
      goToSetting('[data-pp-edit="project-name"]');
    },
    enabled: () => Boolean(state.document),
  });
  armTool.provide((tool) => {
    armDeskTool(tool);
  });
  // His paint per tool and Tool sets cross jobs: a user file, not the .plt.
  onToolSettingsChange(() => {
    setPolarLock(toolSettings().polarLock === true);
    showSnapping(toolSettings().snapOff !== true);
    setSnapKindsOff(toolSettings().snapKindsOff ?? DEFAULT_SNAP_KINDS_OFF);
    setTracking(trackingSettings(toolSettings()));
    setShiftStepDeg(toolSettings().shiftStepDeg);
    calibrateUnits.units = toolSettings().units ?? "imperial";
    if (isPaintTool(state.tool)) {
      state.stroke = paintForTool(toolSettings(), state.tool).stroke;
    }
    syncSnapMenu();
    render();
  });
  void loadToolSettings();
  if (isNightly()) void loadCompanyLabor().then(() => render());
  showPatchingRow.provide((deviceId) => {
    void openSchedule("patching").then(() => window.requestAnimationFrame(() => linkScheduleRow(deviceId)));
  });
  showLinkedDevice.provide((deviceId) => showDevice(deviceId, true));
  showTbdDevice.provide((deviceId) => {
    const device = state.document?.devices.find((item) => item.id === deviceId);
    if (!device) return;
    if (device.placement.kind !== "placed") {
      setStatus(`${device.name} is Unplaced. Set its Typical and Cable in a Schedule.`);
      return;
    }
    // Zoom to it as the Links pane's Show does: a Device off screen was picked but never seen.
    showDevice(deviceId, true);
  });
  renumberTypicalsNow.provide(() => {
    const doc = state.document;
    if (!doc) return;
    const actions = renumberTypicalActions(doc.typicals);
    if (actions.length === 0) return;
    // One undo step for every family (ruling 2026-10-03).
    if (!runSheetEdit(actions as PlotAction[], "Renumber Typicals", "Each family now numbers from 1")) return;
    if (state.printPrompt && state.document) state.printPrompt = { ...state.printPrompt, typicalGaps: typicalGaps(state.document.typicals) };
    render();
  });
  setPastCloudsNow.provide((revision) => {
    const doc = state.document;
    if (!doc) return;
    const actions = pastCloudActions(doc, revision);
    if (actions.length === 0) return;
    // One undo step, however many clouds.
    const many = actions.length > 1;
    if (!runSheetEdit(actions as PlotAction[], `Set ${many ? "clouds" : "a cloud"} to revision ${revision.trim()}`, `${actions.length} ${many ? "clouds now say" : "cloud now says"} revision ${revision.trim()}`)) return;
    if (state.printPrompt && state.document) state.printPrompt = { ...state.printPrompt, pastClouds: cloudsFromPastIssues(state.document) };
    render();
  });
  goToMarks.provide((sheetId, shapeIds) => {
    if (!state.document) return;
    marksHidden.set(false);
    const moved = sheetId !== state.selectedSheetId;
    if (moved) turnToSheet(sheetId);
    state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId, items: shapeIds.map((id) => ({ kind: "shape" as const, id })) } });
    render();
    if (shapeIds.length > 0) window.setTimeout(zoomToSelection, moved ? 260 : 32);
  });
  goToPlace.provide((sheetId, area) => {
    if (area) goToFoundWords({ kind: "plan", sheetId, box: { x0: area.xIn, y0: area.yIn, x1: area.xIn + area.widthIn, y1: area.yIn + area.heightIn } } as Extract<FindHit, { kind: "plan" }>, (side) => side * 0.05); // The area fills the desk, as Survey's.
    else if (sheetId !== state.selectedSheetId) openSheet(sheetId);
  });
  pickDevicesNow.provide((sheetId, deviceIds, row) => {
    if (!state.document || deviceIds.length === 0) return;
    if (sheetId !== state.selectedSheetId) openSheet(sheetId);
    state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId, items: deviceIds.map((id) => ({ kind: "device" as const, id })) } });
    syncSelectedDevice();
    setStatus(`${deviceIds.length} ${deviceIds.length === 1 ? "Block" : "Blocks"} picked. ${row === "zone" ? "Type the zone in the Zone row" : row === "tap" ? "Type the watts in the Tap row" : "Choose in the Typical row"}.`);
    render();
  });
  checkPrintedNow.provide(() => {
    const doc = state.document;
    if (!doc || !state.printPrompt || state.printPrompt.printed?.state === "running") return;
    state.printPrompt = { ...state.printPrompt, printed: { state: "running" } };
    render();
    const settle = (printed: PrintedCheck): void => {
      // He may have shut the box or changed the job while the pages were drawn.
      if (!state.printPrompt || state.document !== doc) return;
      state.printPrompt = { ...state.printPrompt, printed };
      render();
    };
    void (async () => {
      // One frame, so "Checking the printed set…" shows before the pages are drawn.
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      const rooms = await roomsForBlankLocations(doc).catch(() => []);
      const printed = withLockedCopies(withRoomsFilled(doc, rooms), (copy) => withRoomsFilled(copy, rooms));
      await Promise.all([vendorArtReady(), loadArt()]);
      const { checkIssuedSet } = await import("./document/set-check.ts");
      const found = await checkIssuedSet(await renderIssuePdf(printed, { kind: "all" }), doc);
      const sheets = issuedSheetsInScope(doc, { kind: "all" });
      const byPage = new Map<number, { count: number; pt: number; sample: string }>();
      // Smallest first, so each page keeps its worst run as the sample.
      for (const item of found.smallText) {
        const at = byPage.get(item.pageIndex);
        if (at) at.count += 1;
        else byPage.set(item.pageIndex, { count: 1, pt: item.pt, sample: item.text.slice(0, 24) });
      }
      const small = [...byPage]
        .flatMap(([index, item]) => (sheets[index] ? [{ sheetId: sheets[index]!.id, number: drawingNumber(sheets[index]!.id), ...item }] : []))
        .sort((a, b) => b.count - a.count);
      const lone = found.tags.onNoOtherPage;
      const first = lone.length ? doc.devices.find((device) => device.name === lone[0]) : undefined;
      settle({ state: "done", small, noSchedule: first ? { tags: lone, deviceId: first.id } : null });
    })().catch(() => settle({ state: "failed" }));
  });
  landAllNow.provide((closetId) => {
    const doc = state.document;
    const plan = doc ? landAllPlans(doc).find((item) => item.closet.id === closetId) : undefined;
    if (!doc || !plan) return;
    const what = `${plan.count} cable${plan.count === 1 ? "" : "s"}`;
    if (!runSheetEdit([plan.action as PlotAction], `Land ${what} on ${plan.switchName}`, `${what} landed on ${plan.switchName}`)) return;
    if (state.printPrompt && state.document) state.printPrompt = { ...state.printPrompt, links: modelProblems(state.document), landOffers: landOffersOf(state.document), sets: setWarnings(state.document) };
    render();
  });
  placeAmpsNow.provide(() => {
    const doc = state.document;
    if (!doc) return;
    const places = pagingPlaces(doc);
    const had = new Set(doc.devices.map((device) => device.id));
    if (!runSheetEdit([{ type: "placeAmps" }], "Set up paging", "Speakers set up") || !state.document) return;
    const made = state.document.devices.filter((device) => !had.has(device.id));
    const speakers = places.zones.reduce((sum, zone) => sum + zone.deviceIds.length, 0);
    const zoned = speakers > 0 ? `${speakers} ${speakers === 1 ? "speaker" : "speakers"} in ${places.zones.length} ${places.zones.length === 1 ? "zone" : "zones"}` : "";
    const tags = made.length > 4 ? `${made.length} Blocks` : made.length < 2 ? made.map((device) => device.name).join("") : `${made.slice(0, -1).map((device) => device.name).join(", ")} and ${made.at(-1)!.name}`;
    const off = made.filter((device) => device.placement.kind !== "placed").length;
    const words = [zoned, made.length > 0 ? `${tags} placed` : "", off > 0 ? `${off === made.length ? (off === 1 ? "It waits" : "They wait") : `${off} wait${off === 1 ? "s" : ""}`} in Unplaced: ${off === 1 ? "its closet is" : "their closets are"} on no plan` : ""].filter(Boolean);
    setStatus(words.join(". ") || "The zones are on your amplifiers");
    render();
  });
  placePanelsNow.provide(() => {
    const had = new Set((state.document?.devices ?? []).map((device) => device.id));
    if (!state.document || !runSheetEdit([{ type: "placePanels" }], "Place panels", "Panels placed")) return;
    const made = state.document.devices.filter((device) => !had.has(device.id));
    if (made.length === 0) return;
    const off = made.filter((device) => device.placement.kind !== "placed").length;
    const tags = made.length > 4 ? `${made.length} panels` : made.length === 1 ? made[0]!.name : `${made.slice(0, -1).map((device) => device.name).join(", ")} and ${made.at(-1)!.name}`;
    setStatus(`${tags} placed${off > 0 ? `. ${off === made.length ? (off === 1 ? "It waits" : "They wait") : `${off} wait${off === 1 ? "s" : ""}`} in Unplaced: ${off === 1 ? "its closet is" : "their closets are"} on no plan` : ""}`);
    render();
  });
  cloudNewDevicesNow.provide((revision) => {
    const doc = state.document;
    const fresh = doc ? newCloudsOf(doc) : undefined;
    if (!doc || !fresh) return;
    const actions = newDeviceCloudActions(fresh.list, revision);
    if (actions.length === 0) return;
    const count = fresh.list.reduce((sum, item) => sum + item.count, 0);
    // A moved, swapped or deleted Device is not a new one (second-path walk, 2026-11-10: "1 new Device" for one that moved).
    const kind = fresh.list.some((item) => item.kinds) ? "changed" : "new";
    // One undo step, however many clouds and Sheets.
    if (!runSheetEdit(actions as PlotAction[], `Cloud ${count === 1 ? `a ${kind} Block` : `${kind} Blocks`}`, `${actions.length} ${actions.length === 1 ? "cloud" : "clouds"} drawn around ${count} ${kind} ${count === 1 ? "Block" : "Blocks"}, marked revision ${revision.trim()}`)) return;
    if (state.printPrompt && state.document) state.printPrompt = { ...state.printPrompt, newClouds: newCloudsOf(state.document), pastClouds: cloudsFromPastIssues(state.document) };
    render();
  });
  removePastCloudsNow.provide(() => {
    const doc = state.document;
    if (!doc) return;
    const actions = pastCloudRemovals(doc);
    const count = cloudsFromPastIssues(doc).reduce((sum, item) => sum + item.count, 0);
    if (actions.length === 0) return;
    // One undo step, however many clouds and Sheets.
    if (!runSheetEdit(actions as PlotAction[], `Take off ${count === 1 ? "an old cloud" : "old clouds"}`, `${count} old ${count === 1 ? "cloud is" : "clouds are"} off`)) return;
    if (state.printPrompt && state.document) state.printPrompt = { ...state.printPrompt, pastClouds: cloudsFromPastIssues(state.document) };
    render();
  });
  putInRevisionNow.provide((revision, numbers) => {
    const doc = state.document;
    if (!doc) return;
    const actions = allSheets(doc).filter((sheet) => numbers.includes(drawingNumber(sheet.id))).map((sheet): PlotAction => ({ type: "setIssueSheet", number: revision, sheetId: sheet.id, on: true }));
    if (actions.length === 0) return;
    // One undo step, however many Sheets.
    if (!runSheetEdit(actions, `Put ${numbers.length === 1 ? "a Page" : "Pages"} in revision ${revision}`, `${numbers.join(", ")} ${numbers.length === 1 ? "is" : "are"} now in revision ${revision}`)) return;
    if (state.printPrompt && state.document) state.printPrompt = { ...state.printPrompt, sets: setWarnings(state.document) };
    render();
  });
  showIssueSheet.provide((sheetId, pick, hint) => {
    openSheet(sheetId);
    // A home run's or a closet tag's warning picks it, so its fields are in the panel (bughunt 36).
    if (pick && state.selectedSheetId === sheetId) void selectItems([pick]);
    // A scale warning left him on the plan with no word of what to press.
    if (hint === "scale" && state.selectedSheetId === sheetId) {
      dropPlanPick();
      setStatus(`The ruler beside Scale sets ${drawingNumber(sheetId)}'s Drawing Scale from two points on the plan`);
      render();
    }
  });
  printDraftNow.provide((sheetId) => {
    void printDraft(sheetId);
  });
  // Home's Preview pane (KAL-907): the job's (or job template's) first floor plan as it prints, small.
  homePagePicture.provide(async (source) => {
    const doc = source.kind === "plot"
      ? await openStored(source.path)
      : await jobTemplateDocument(source.name);
    const sheets = allSheets(doc);
    const sheet = sheets.find((each) => each.id.startsWith("B")) ?? sheets[0];
    if (!sheet) throw new Error("This job has no Pages");
    await Promise.all([vendorArtReady(), loadArt()]);
    const drawn = await pagePictureOff(doc, sheet.id, 1100);
    if (drawn) return drawn;
    const pdf = await openPicturePdf(await renderPreviewPdf(doc, sheet.id));
    try {
      return (await pdfPagePicture(await pdf.getPage(1), undefined, 1100)).blob;
    } finally {
      await pdf.destroy();
    }
  });
  pagePdfForPicture.provide(async (sheetId) => {
    if (!state.document) throw new Error("No job is open");
    return (await draftOf(state.document, sheetId)).bytes;
  });
  copyPictureNow.provide(() => {
    const sheetId = state.selectedSheetId;
    if (!state.document || !sheetId) return;
    copyViewPicture({ sheetId, number: drawingNumber(sheetId), say: (words, tone) => setStatus(words, tone) });
  });
  showTitleField.provide((sheetId, field) => {
    openSheet(sheetId);
    // What was picked is let go, so the panel shows the title block's own rows and not the picked thing's.
    dropPlanPick();
    state.focus = "titleBlock";
    render();
    window.requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`.title-strip [data-field="${CSS.escape(field)}"]`);
      // With the whole Sheet in view the field on the paper is a sliver a few pixels wide: the words go
      // in the panel's own row for it, where they can be read (first-use walk on the test site, 2026-11-10).
      const box = el?.getBoundingClientRect();
      const row = box && Math.min(box.width, box.height) < 14 ? document.querySelector<HTMLInputElement>(`[data-tbp-field="${CSS.escape(field)}"]`) : null;
      if (row && !row.disabled && !row.readOnly) {
        row.focus({ preventScroll: true });
        row.select();
        return;
      }
      el?.focus({ preventScroll: true });
      if (el?.isContentEditable) window.getSelection()?.selectAllChildren(el);
    });
  });
  setDeskFocus.provide((focus) => {
    state.focus = focus;
    render();
  });
  // The edit commands (src/sheet/edit-*.ts): one action, one undo step, the result left picked.
  editHost.provide({
    run: (action, word, step, then) => {
      if (!state.document) return false;
      const before = state.document;
      try {
        state.document = applyTracked({ document: state.document, action });
        if (editRefused) return false;
        if (then?.pick && state.selectedSheetId) {
          state.document = applyTracked({ document: state.document, action: { type: "selectItems", sheetId: state.selectedSheetId, items: then.pick } });
        }
        syncSelectedDevice();
        // With the save that follows any edit, not in the task after this one: on a plan the save
        // lays the schedule pages out (settleLatePages), 100 ms under the hand right after a paste.
        saveSoon("Saved");
        setStatus(word, "ok", null, step ?? null);
        if (then?.tool) takeDeskTool(then.tool);
        // A paste, a copy, a turn: the plan shows it in this frame, the card and the toast in the next.
        if (then?.tool || !state.selectedSheetId || !paintPlanFirst(before, state.selectedSheetId)) render();
        return true;
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Plot can't do that", "error");
        render();
        return false;
      }
    },
    say: (text, tone) => sayNow(text, tone === "error" ? "error" : "ok"),
  });
  bindEditKeys();
  bindCanvasMenu();
  bindMinimap();
  bindSelectionBar();
  bindPickClearOfBars();
  selectItemsSlot.provide((items) => {
    void selectItems(items);
  });
  setSnap.provide((on) => {
    showSnapping(on);
    const { snapOff: _was, ...rest } = toolSettings();
    setToolSettings(on ? rest : { ...rest, snapOff: true });
  });
  setArrowheads.provide((shapeId, start, end) => {
    if (state.selectedSheetId) {
      editShapes({
        type: "setShapeStroke",
        sheetId: state.selectedSheetId,
        shapeId,
        heads: {
          start: start !== "none",
          end: end !== "none",
          startStyle: start === "none" ? undefined : start,
          endStyle: end === "none" ? undefined : end,
        },
      });
    }
  });
  // The right panel's fields write through here: one action, one undo step.
  burstAction.provide((key, action, label, done) => {
    if (!state.document) return;
    try {
      dragWrite(key, action, label, "pause");
      setStatus(done);
      saveSoon("Saved");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Plot can't make that change", "error");
    }
    render();
  });
  // An arrow on wall layout boxes: the page has drawn the move, so the write alone, and one Undo step a burst.
  burstQuiet.provide((key, actions, label, done) => {
    if (!state.document || state.busy || actions.length === 0) return false;
    const before = state.document;
    try {
      for (const action of actions) dragWrite(key, action, label, "pause");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Plot can't make that change", "error");
      render();
      return false;
    }
    if (state.document === before) return false;
    setStatus(done);
    saveSoon("Saved");
    return true;
  });
  panelAction.provide((action, done, inline) => {
    if (!state.document) {
      return;
    }
    if (action.type === "renameProject") {
      // A rename writes the job file under its new name, as the Menu's does.
      void renameAndSave(action.name);
      return;
    }
    try {
      const before = state.document;
      state.document = applyTracked({ document: state.document, action });
      if (state.selectedSheetId && !findSheet(state.document, state.selectedSheetId)) {
        state.selectedSheetId = neighborSheet(before, state.document, state.selectedSheetId);
        syncSelectedSheet();
      }
      // A panel step can move the pick (a closet tag set down comes picked): the Device picked before it
      // stayed drawn as picked beside the tag, though no key reached it.
      syncSelectedDevice();
      const note = toastWithAddedSheets(action, before, state.document, done);
      void persistOpen(note);
      // A moved closet tag says which Devices it took: they run to the nearest closet.
      const rehomed = action.type === "placeClosetSpot" ? rehomedWords(before, state.document) : "";
      setStatus(rehomed ? `${rehomed}. Each runs to its nearest closet.` : note);
    } catch (error) {
      const why = error instanceof Error ? error.message : "Plot can't make that change";
      // A number field says why in place and keeps what he typed; others toast.
      if (inline) {
        return why;
      }
      setStatus(why, "error");
    }
    render();
    return undefined;
  });
}

/** Double-click a Sheet tab, or Rename in its menu: type the new name over the tab. */
function renameSheetTab(sheetId: string | null): void {
  const sheet = sheetId && state.document ? findSheet(state.document, sheetId) : undefined;
  const tab = sheetId ? document.querySelector<HTMLElement>(`[data-sheet-tab="${CSS.escape(sheetId)}"]`) : null;
  if (!sheet || !tab || isReadOnlyTab()) return;
  startSheetRename(tab, sheet.titleBlock.drawingTitle || sheet.name, (name) => {
    panelAction.peek()?.({ type: "editTitleBlockField", sheetId: sheet.id, edit: { field: "drawingTitle", value: name } }, "Page renamed");
  });
}

// Delegated, so a repaint between the two clicks of a double-click cannot lose it.
document.addEventListener("dblclick", (event) => {
  const tab = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-sheet-tab]") : null;
  if (tab) {
    event.preventDefault();
    renameSheetTab(tab.dataset.sheetTab ?? null);
  }
});

/** The Sheet he was on, found again after a step that renumbered it. */
function followSheet(before: PlotDocument, after: PlotDocument, id: string | null): string | null {
  if (!id) return id;
  const kept = sheetIdAfter(before, after, id);
  if (kept) return kept;
  return findSheet(after, id) ? id : neighborSheet(before, after, id) ?? id;
}

/**
 * The Sheet that took a gone Sheet's place in the set, or the last one when it was
 * last: a step that removes the open page (deleting the second closet takes C01 with
 * it, or an undo of adding it) opens its neighbor, as Excel opens the next sheet tab
 * when the active one is deleted. It used to leave "This Project has no Sheets yet"
 * on the desk, or jump to the set's last Sheet (riser walk, 2026-10-21).
 */
function neighborSheet(before: PlotDocument, after: PlotDocument, id: string): string | null {
  const at = allSheets(before).findIndex((sheet) => sheet.id === id);
  const left = allSheets(after);
  return at < 0 ? null : left[Math.min(at, left.length - 1)]?.id ?? null;
}

/**
 * The Sheet edits (add, delete, move, rename, floor) from the Sheets panel,
 * the tabs and their menu: all the actions as one undo step, the desk kept on
 * the Sheet it was on (or `open`) through any renumbering, or on its
 * neighbor when that Sheet is gone.
 */
/**
 * Put the PDF the desk just drew in the job folder, as drawn. A server that does not know that
 * route yet (the test site, an older install) draws it itself from the document, as before.
 */
async function saveIssuedPdf(bytes: Uint8Array, fileName: string, redraw: Record<string, unknown>): Promise<{ path: string; pageCount: number }> {
  try {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const query = new URLSearchParams({ jobFolder: state.jobFolder, fileName });
    return await api<{ path: string; pageCount: number }>(`/api/plots/issue-pdf?${query}`, { method: "POST", headers: { "Content-Type": "application/pdf" }, body: new Blob([copy], { type: "application/pdf" }) });
  } catch {
    return api<{ path: string; pageCount: number }>("/api/plots/issue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobFolder: state.jobFolder, fileName, ...redraw }),
    });
  }
}

/**
 * The Issue button says the step a long Issue is on. A 45-Sheet set showed only "Issuing…" for
 * 40 seconds (Nov 9 walk). The words go straight on the button, then one frame lets them show.
 */
async function sayIssueStep(words: string): Promise<void> {
  const button = document.querySelector<HTMLElement>("[data-print-confirm]");
  if (!button) return;
  if (button.textContent !== words) button.textContent = words;
  await new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

function runSheetEdit(actions: readonly PlotAction[], label: string, done: string, open?: string | null): boolean {
  if (!state.document || state.busy) return false;
  closeFieldSession();
  const before = state.document;
  let follow = open ?? state.selectedSheetId;
  let next = before;
  try {
    for (const action of actions) {
      const after = withMarkStamps(next, applyAction({ document: next, action }), action);
      // A Sheet this step made (not in `next` yet) is found by its id; any other is followed.
      if (follow) follow = findSheet(next, follow) ? sheetIdAfter(next, after, follow) : findSheet(after, follow) ? follow : null;
      next = after;
    }
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Plot can't change the Pages", "error");
    render();
    return false;
  }
  if (next === before) return true;
  history.checkpoint({ document: next, label });
  if (!follow && state.selectedSheetId) {
    const at = allSheets(before).findIndex((sheet) => sheet.id === state.selectedSheetId);
    const left = allSheets(next);
    follow = left[Math.min(Math.max(at, 0), left.length - 1)]?.id ?? null;
  }
  // A pick on another Sheet does not follow him to a Sheet this edit opens. While he stays on the page it is
  // the pick he sees (a wall box, a schedule row picks its Device on the plan), and an edit here keeps it:
  // an arrow on a picked wall box took the selection bar and the row outlines away (broken-feel audit, 2026-11-10).
  const picked = selectionSheetId(next.selection);
  state.document = picked && picked !== follow && follow !== state.selectedSheetId ? applyAction({ document: next, action: { type: "clearSelection" } }) : next;
  // An edit on the open Sheet (a wall box moved in Viewport mode) keeps the mode he is in; another Sheet opens in Sheet mode.
  if (follow !== state.selectedSheetId || open) state.focus = "sheet";
  state.selectedSheetId = follow;
  // A new Sheet opens on its empty-Sheet card; a phone drawer would cover it.
  if (open) setChromeState({ phoneStop: null });
  syncSelectedSheet();
  syncSelectedDevice();
  writeSession();
  void persistOpen("Saved");
  setStatus(done);
  render();
  return true;
}

/** The History panel's click: go several steps back or forward, saved once. */
async function jumpHistory(offset: number): Promise<void> {
  closeFieldSession();
  if (!state.document || offset === 0) return;
  let step: ReturnType<typeof history.undo> = null;
  for (let n = 0; n < Math.abs(offset); n += 1) {
    const next = offset < 0 ? history.undo() : history.redo();
    if (!next) break;
    step = next;
  }
  if (!step || !state.document) return;
  const before = state.document;
  state.selectedSheetId = followSheet(state.document, step.document, state.selectedSheetId);
  state.document = carrySelection(state.document, keepScheduleOpen(landStep(step.document), state.document));
  resetDrawSession();
  syncSelectedSheet();
  syncSelectedDevice();
  stepPaint = true;
  render();
  await persistStep(before, offset < 0 ? `Undo ${Math.abs(offset)} step${offset === -1 ? "" : "s"}` : `Redo ${offset} step${offset === 1 ? "" : "s"}`);
  render();
}

sheetHost.provide({
  document: () => state.document,
  current: () => state.selectedSheetId,
  run: runSheetEdit,
  open: (id) => openSheet(id),
  duplicate: () => {
    closeChromeMenus();
    openDuplicatePrompt();
  },
  say: (text, tone) => {
    setStatus(text, tone === "error" ? "error" : "ok");
    render();
  },
  offer: (text, label, run) => {
    setStatus(text, "ok", null, { label, run });
    render();
  },
});
historyJump.provide((offset) => void jumpHistory(offset));
installSheetManage();
installSheetStrip();
installDeviceKeys();
installKeyPlace();
provideKeyPlace({
  pending: () => {
    const block = state.pendingBlockId && state.document ? state.document.stencil.blocks.find((item) => item.id === state.pendingBlockId) : undefined;
    return block && state.document ? { blockId: block.id, art: blockArtSvg(state.document, block), name: tileWords(state.document, block).name } : symbolForKeys();
  },
  sheet: () => selectedSheet() ?? null,
  zoom: () => (state.selectedSheetId ? cameraFor(state.selectedSheetId).zoom : 1),
  drop: (blockId, xIn, yIn) => (blockId.startsWith(SYMBOL) ? placeSymbolByKey(xIn, yIn) : void dropDevice(blockId, xIn, yIn)),
});
bindHistoryPanel();
bindMarkupsPanel();
bindPagePictures(render);
document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element) || !event.target.closest("[data-export-markups]") || !state.document) return;
  exportMarkupsXlsx(state.document);
});
bindLinksPanel();

provideSlots();
// The job saved after all, so the note that kept him in it goes with the banner it names.
saveState.onChange(() => {
  if (saveState.get() === "saved" && state.statusKind === "error" && state.status.startsWith("Resolve the save notice")) clearStatus();
});

configureSaveGuard({
  retry: () => void persistOpen("Saved"),
  flush: () => persistChain,
  viewOnly: (document) => viewsOnly(suiteState(), document.project.suite?.projectId),
  projectAccess: (document) => projectAccess(suiteState(), document.project.suite?.projectId),
  signIn: openSignIn,
  freePlan: () => suiteState().tier?.toLowerCase() === "free" && !suiteState().walkthruPlan,
  seePlans: () => void window.open(plansAddress(), "_blank", "noopener"),
  // Take over reads the file again: a table he was looking at stays open.
  reopen: async (path) => {
    const table = state.document?.scheduleView;
    await openExisting(path);
    if (table && state.document && state.openPath === path && !state.document.scheduleView) await openSchedule(table);
  },
  refreshPlots: () => refreshAllPlots({ quiet: true }),
  adopt: (path) => {
    state.openPath = path;
    writeSession();
    void refreshAllPlots({ quiet: true });
  },
  moved: (from, to, name) => {
    renameTab(from, { path: to, name });
    if (state.openPath !== from) return;
    state.openPath = to;
    state.projectName = name;
    writeSession();
    render();
  },
  current: () => (state.document && state.openPath ? { document: state.document, path: state.openPath, jobFolder: state.jobFolder } : null),
  toast: (message, kind) => {
    setStatus(message, kind);
    render();
  },
  follow: (document, label) => {
    if (!state.document) return;
    state.document = document;
    history.checkpoint({ document, label });
    if (state.selectedSheetId && !findSheet(document, state.selectedSheetId)) state.selectedSheetId = sheetToOpen(document);
    render();
  },
  rebase: (merged, label) => {
    // Pages Plot draws are laid out again from the job with both edits in it.
    const next = settleDragPages(merged);
    state.document = next;
    history.checkpoint({ document: next, label });
    if (state.selectedSheetId && !findSheet(next, state.selectedSheetId)) state.selectedSheetId = sheetToOpen(next);
    render();
    return next;
  },
});
followOtherTabs();
installCleanPaste();
bindGlobalKeys();
watchStrayDrops();
bindTopBar();
installFind({
  document: () => state.document,
  job: () => state.openPath,
  onGo: goToFindHit,
  rooms: async (document) => new Map((await roomsForBlankLocations(document).catch(() => [])).map((item) => [item.deviceId, item.room])),
  planWords: planWordsOf,
  pageWords: async (document) => (await import("./document/page-words.ts")).pageWordsOf(document as never),
  say: (words, tone) => {
    setStatus(words, tone);
    render();
  },
  send: (action, done) => panelAction.peek()?.(action, done, true),
  history: (direction) => (direction === "undo" ? undoStep() : redoStep()),
});
installPatchingJump(() => void openSchedule("patching"));
installDeviceCard({ document: () => state.document, send: (action, done) => void panelAction.peek()?.(action, done) });
installDockFit();
bindScrollAreas();
// The plan's words for Zone tags (plan-text-read.ts): read with the app's own
// pdf.js, and paint again once a plan's words are in, so a tag steps off the label.
usePdfjs(async () => (await import("./sheet/pdfjs.ts")).pdfjs as unknown as PdfjsLike);
// Snap to the floor plan's own lines (underlay-vectors.ts): a PDF plan's vectors, read once per page.
installPlanLineSnap();
// A scanned plan has no text layer: its words are found as ink in its pixels (plan-ink-words.ts), read off the main paint.
usePicturePixels(async (mimeType, bytes) => (await import("./sheet/picture-pixels-browser.ts")).browserPicturePixels(mimeType, bytes));
onPlanTextRead(() => {
  if (state.document && state.selectedSheetId) render();
});
bindModalTraps();
bindDialogFade();
bindDialogGrow();
bindLeaveFade();
bindDockSwap();
bindPaneSlide();
bindTypicalsPanel();
installNotesLibraryPane();
installNotesLivePane();
installNoteRefPicker();
bindClosetsPanel();
bindRiserTrace();
bindSystemDiagramOpen();
installReadOnlyFields();
installTabStart();
installFirstPress();
installFieldRest();
installRevisionList();
installManage();
bindOwnMenu();
bindSafariFirstFrames();
const removeWebMcp = installWebMcp(browserToolExecutor({
  pickJobFile,
  document: () => state.document,
  library: async () => { await loadLibrary(); return currentLibrary(); },
  commands: () => allCommands().map(({ id, label, key, alias, aliases, enabled }) => ({
    id, label, key, alias, aliases, args: [], enabled: enabled?.() ?? true,
  })),
  actions: async () => (await import("virtual:plot-actions")).default,
  ...(import.meta.env.DEV && !(globalThis as { plotSuiteOff?: boolean }).plotSuiteOff ? {
    cliCommands: async () => (await api<{ commands: unknown[] }>("/api/agent/commands?all=1")).commands,
    runCli: async (argv: readonly string[]) => {
      const reply = await api<{ result: unknown }>("/api/agent/run", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ argv }),
      });
      return reply.result;
    },
  } : {}),
  run: (id) => {
    const command = commandById(id);
    if (!command) throw new Error(`Plot has no desk command "${id}".`);
    if (!runCommand(command)) throw new Error(`${command.label} is unavailable right now.`);
    return { command: id, started: true };
  },
  commit: async (before, after, label) => {
    if (!state.openPath || state.document !== before || state.busy || gestureLive || blocksEdits()) {
      throw new Error("The project changed, is busy, or cannot be edited. Read the project and try again.");
    }
    closeFieldSession();
    state.document = after;
    const sheetId = state.selectedSheetId ? sheetIdAfter(before, after, state.selectedSheetId) : null;
    state.selectedSheetId = sheetId ?? sheetToOpen(after);
    syncSelectedSheet();
    syncSelectedDevice();
    history.checkpoint({ document: after, label, pickBefore: before.selection });
    const saved = persistOpen("Saved", true);
    render();
    if (!await saved) throw new Error("Plot applied the edit in the tab, but could not save it.");
  },
  withRooms: async (document) => withRoomsFilled(document, await roomsForBlankLocations(document).catch(() => [])),
  exportJob: (document) => exportKvjob(document, true),
  measureWalk: (document) => unmeasuredPlanSteps(document, measureOfUnderlay).catch(() => []),
  scaleNotes: pageScaleNotes,
  nightly: isNightly,
}));
import.meta.hot?.dispose(removeWebMcp);

// Before any other listener: each hears the move a lift stands for.
installLiftMove();

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const entry = target?.closest<HTMLElement>("[data-microsoft-import]");
  if (entry) importFromDrive(entry.dataset.microsoftImport === "home" ? "home" : "import");
  else if (target?.closest("[data-microsoft-save]")) saveToMicrosoft();
});

void boot();
