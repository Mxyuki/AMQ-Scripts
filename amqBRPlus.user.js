// ==UserScript==
// @name         AMQ BR Plus
// @namespace    https://github.com/Mxyuki/AMQ-Scripts
// @version      2.3.0
// @description  Battle Royale QoL: show names on the map, anime type and song counts from the AMQ master list, list status colors, minimap, picked list with a song tracker, team sharing and teammate positions. Alt + O opens the window.
// @author       Mxyuki
// @match        https://animemusicquiz.com/*
// @grant        none
// @downloadURL  https://github.com/Mxyuki/AMQ-Scripts/raw/main/amqBRPlus.user.js
// @updateURL    https://github.com/Mxyuki/AMQ-Scripts/raw/main/amqBRPlus.user.js
// ==/UserScript==

"use strict";

(() => {
    if (typeof Listener === "undefined") return;

    const CONFIG = {
        debug: false,
        logPrefix: "[AMQ BR Plus]",
        storageKey: "amqBRPlus.settings",
        hotkeyCode: "KeyO",
        shareCodePrefix: "BRP1:",
        shareCodePattern: /BRP1:([0-9a-z]+(?:\.[0-9a-z]+)*)/gi,
        // readable by teammates without the script: column letter, row number
        positionPrefix: "[BR+]",
        positionPattern: /\[BR\+\] ([A-Z])(\d{1,2})\b/,
        chatMaxLength: 150,
        chatSendInterval: 1200,
        highlightDuration: 2500,
        flashDuration: 1500,
        saveDelay: 300,
        timerWarningSeconds: 10,
        relayoutDelay: 200,
        labelOffset: 16,
        labelGap: 2,
        labelMergePasses: 4,
        // four native 115px tabs must fit on one line, or the floated tabs squeeze the panel
        windowMinSize: { width: 500, height: 300 },
        columnWidths: { type: 95, actions: 106, songLabel: 46, songPadding: 16 },
        annUrl: "https://www.animenewsnetwork.com/encyclopedia/anime.php?id=",
        // same palette as the quiz avatar list status bars (.qpAvatarStatusBar): AMQ has no class usable on map entries
        statusColors: { 1: "#2db039", 2: "#26448f", 3: "#f1c83e", 4: "#a12f31", 5: "#c3c3c3" },
        statusNames: { 1: "Watching", 2: "Completed", 3: "On Hold", 4: "Dropped", 5: "Planning" },
        // the native look for map text (.brContainerContent, a dropdown at 65% opacity) washes out always-on labels:
        // they get their own opaque look, built from the AMQ palette (#1b1b1b panels, #d9d9d9 text)
        mapLabelColors: {
            background: "rgba(22, 22, 22, 0.9)",
            text: "#ededed",
            divider: "rgba(255, 255, 255, 0.08)",
            tag: "rgba(255, 255, 255, 0.14)",
            hover: "rgba(255, 255, 255, 0.55)",
            shadow: "rgba(0, 0, 0, 0.5)",
            tintBase: "#161616",
            chip: "#d9d9d9",
            chipText: "#1b1b1b",
            // the native in-range glow (.brMapObject.active), kept next to the status ring
            activeGlow: "rgba(68, 151, 234, 0.8)",
        },
        // share of the status color mixed into the dark label background: deep enough for white text on yellow
        labelTintMix: 0.38,
        // AMQ accent at low alpha: marks rows a teammate shared, AMQ has no row class for that
        importedRowTint: "#4497ea26",
        // Bootstrap warning at low alpha: marks shows other players picked, apart from the blue teammate rows
        otherRowTint: "#f0ad4e26",
        // AMQ accent: teammate markers, exits and tiles a teammate visited; AMQ has no class for team map info
        teamColor: "#4497ea",
        // same color as #brMap: the minimap lives outside the map, where no AMQ class carries that background
        minimapBackground: "#6d6d6d",
        songTypes: [
            { key: "OP", label: "OP", setting: "openings", categories: "openingCategories" },
            { key: "ED", label: "ED", setting: "endings", categories: "endingCategories" },
            { key: "INS", label: "IN", setting: "inserts", categories: "insertCategories" },
        ],
        songCategories: { 1: "instrumental", 2: "chanting", 3: "character", 4: "standard" },
        // keyed like the client's anime_types locale keys
        categoryShortNames: {
            season: "S",
            tv_special: "TV SP",
            special: "SP",
            music_video: "MV",
            game_cutscene_compilation: "Game",
        },
        gateOffsets: { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] },
        tabs: [
            { id: "tile", title: "Tile" },
            { id: "picked", title: "Picked" },
            { id: "share", title: "Share" },
            { id: "options", title: "Options" },
        ],
        optionGroups: [
            {
                title: "Map",
                options: [
                    { key: "showLabels", label: "Show names on the map" },
                    { key: "showType", label: "Show anime type (TV, OVA, Movie…)" },
                    { key: "showSongCounts", label: "Show song counts for the room settings" },
                    { key: "colorByStatus", label: "Color shows by list status" },
                    { key: "markVisitedExits", label: "Mark exits to visited tiles in red" },
                    { key: "showTileCounts", label: "Show players per tile when the game sends it" },
                ],
            },
            {
                title: "Picked List",
                options: [
                    { key: "hideFinishedShows", label: "Hide shows with no songs left to play" },
                    { key: "trackOtherShows", label: "Add shows other players picked while they can still play (duplicate shows on)" },
                ],
            },
            {
                title: "Team",
                hint: "For team games where your teammates also use BR Plus.",
                options: [
                    { key: "shareTeamPosition", label: "Share your tile in team chat and show where teammates are" },
                    { key: "autoShareCode", label: "Send your shows to the team when looting ends" },
                    { key: "autoImportCodes", label: "Import shows sent by teammates automatically" },
                ],
            },
            {
                title: "Window",
                options: [
                    { key: "showMinimap", label: "Show the minimap next to the map" },
                    { key: "autoOpen", label: "Open BR Plus when a Battle Royale starts" },
                ],
            },
        ],
        resizeEdges: ["n", "e", "w", "s", "ne", "nw", "sw"],
        teamOptionNotes: {
            shareTeamPosition: "your tile is sent in team chat",
            autoShareCode: "your shows are sent when looting ends",
            autoImportCodes: "shows from teammates are imported",
        },
        defaultSettings: {
            showLabels: true,
            showType: true,
            showSongCounts: false,
            colorByStatus: true,
            markVisitedExits: true,
            showTileCounts: true,
            hideFinishedShows: false,
            trackOtherShows: false,
            shareTeamPosition: false,
            autoShareCode: false,
            autoImportCodes: false,
            showMinimap: true,
            autoOpen: false,
            window: {},
        },
    };

    const state = {
        settings: null,
        window: null,
        activeTab: "tile",
        pickedSearch: "",
        pickedSort: "name",
        songsAnnId: null,
        showHidden: false,
        renderQueued: false,
        saveTimeout: null,
        highlightTimeout: null,
        relayoutTimeout: null,
        nextTeamMessageAt: 0,
        game: createGameState(false),
    };

    function init() {
        state.settings = loadSettings();
        injectStyle();
        buildWindow();
        buildMenuEntry();
        buildQuizButton();
        buildSidePanel();
        bindListeners();
        bindDocumentEvents();
        observeLootTimer();
        log("loaded");
    }

    function bindListeners() {
        const handlers = {
            "Game Starting": onGameStarting,
            "Join Game": onRoomJoined,
            "Spectate Game": onRoomJoined,
            "battle royal ready": onBattleRoyalReady,
            "battle royal spawn": onBattleRoyalSpawn,
            "battle royal return map": onBattleRoyalReturnMap,
            "battle royal tile count": onBattleRoyalTileCount,
            "battle royal object spawn": onBattleRoyalObjectSpawn,
            "battle royal object despawn": onBattleRoyalObjectDespawn,
            "battle royal data store content": onBattleRoyalDataStoreContent,
            "container entry despawn": onContainerEntryDespawn,
            "new collected name entry": onNewCollectedNameEntry,
            "drop name entry": onDropNameEntry,
            "battle royal phase over": onBattleRoyalPhaseOver,
            "answer results": onAnswerResults,
            "quiz over": onQuizOver,
            "Game Chat Message": onGameChatMessage,
            "game chat update": onGameChatUpdate,
        };
        Object.entries(handlers).forEach(([command, handler]) => {
            new Listener(command, guard(handler)).bindListener();
        });
    }

    function bindDocumentEvents() {
        document.addEventListener("keydown", guard(onHotkey));
        $(document).on("click", ".amqbrp-chat-import", guard(onChatImportClicked));
        $(document).on("mouseenter mouseleave", "#amqbrp-map-labels li", guard(onLabelHover));
        $(document).on("click", "#amqbrp-map-labels li", guard(onLabelClicked));
        $(document).on("mouseenter mouseleave", "#brMapContent .brShowEntry[data-amqbrp-key]", guard(onShowEntryHover));
        $(window).on("resize", onWindowResized);
    }

    function onGameStarting(payload) {
        if (payload.showSelection !== quiz.SHOW_SELECTION_IDS.LOOTING) {
            endBattleRoyal();
            return;
        }
        startBattleRoyal(lobby.settings, "looting");
        announceTeamOptions();
        if (state.settings.autoOpen) showWindow();
    }

    function onRoomJoined(payload) {
        if (payload.error || payload.inLobby || !payload.quizState) return;
        if (payload.settings?.showSelection !== quiz.SHOW_SELECTION_IDS.LOOTING) {
            endBattleRoyal();
            return;
        }
        const looting = payload.quizState.state === quiz.QUIZ_STATES.BATTLE_ROYAL;
        startBattleRoyal(payload.settings, looting ? "looting" : "quiz");
    }

    function onBattleRoyalReady() {
        ensureBattleRoyal();
        state.game.phase = "looting";
        state.game.tileId = null;
        afterNativeRender(decorateOverview);
        scheduleRender();
    }

    function onBattleRoyalSpawn(tileState) {
        ensureBattleRoyal();
        const { x, y } = tileState.tileId;
        state.game.tileId = { x, y };
        state.game.visited.add(tileKey(x, y));
        state.game.tileObjects = new Map();
        tileState.objects.forEach(addTileObject);
        sharePosition();
        afterNativeRender(decorateTile);
        scheduleRender();
    }

    function onBattleRoyalReturnMap(payload) {
        state.game.tileId = null;
        state.game.tileObjects = new Map();
        if (payload.tilePlayerCounts) storeTileCounts(payload.tilePlayerCounts);
        afterNativeRender(decorateOverview);
        scheduleRender();
    }

    function onBattleRoyalTileCount({ x, y, count }) {
        state.game.tileCounts[tileKey(x, y)] = count;
        state.game.tileCountsReceived = true;
        afterNativeRender(decorateOverview);
        scheduleRender();
    }

    function onBattleRoyalObjectSpawn(object) {
        addTileObject(object);
        afterNativeRender(decorateTile);
        scheduleRender();
    }

    function onBattleRoyalObjectDespawn({ x, y }) {
        state.game.tileObjects.delete(tileKey(x, y));
        afterNativeRender(decorateTile);
        scheduleRender();
    }

    function onBattleRoyalDataStoreContent({ x, y, entries }) {
        const store = state.game.tileObjects.get(tileKey(x, y));
        if (!store) return;
        store.contents = entries.map((entry) => ({ annId: entry.id, names: { eng: entry.eng, jap: entry.jap } }));
        afterNativeRender(() => decorateDataStore(store));
        scheduleRender();
    }

    function onContainerEntryDespawn({ x, y, id }) {
        const store = state.game.tileObjects.get(tileKey(x, y));
        if (!store?.contents) return;
        store.contents = store.contents.filter((content) => content.annId !== id);
        scheduleRender();
    }

    function onNewCollectedNameEntry(entry) {
        ensureBattleRoyal();
        if (!isPicked(entry.id)) {
            state.game.picked.push({ annId: entry.id, names: { eng: entry.eng, jap: entry.jap } });
        }
        afterNativeRender(decorateCollectedList);
        scheduleRender();
    }

    function onDropNameEntry({ id }) {
        state.game.picked = state.game.picked.filter((pick) => pick.annId !== id);
        scheduleRender();
    }

    function onBattleRoyalPhaseOver() {
        syncPickedFromCollection();
        state.game.phase = "quiz";
        state.game.tileId = null;
        if (state.activeTab === "tile") selectTab("picked");
        if (state.settings.autoShareCode) shareCodesAutomatically();
        renderTimer();
        scheduleRender();
    }

    function onAnswerResults(result) {
        if (!state.game.active) return;
        const annId = result.songInfo?.annId ?? result.songInfo?.siteIds?.annId;
        if (!annId) return;
        if (!state.game.playedSongs[annId]) state.game.playedSongs[annId] = new Set();
        state.game.playedSongs[annId].add(result.songInfo.annSongId);
        trackOtherShow(annId, result);
        scheduleRender();
    }

    function onQuizOver() {
        if (state.game.active) state.game.phase = "over";
        scheduleRender();
    }

    function onGameChatMessage(message) {
        handleChatMessage(message);
    }

    function onGameChatUpdate(payload) {
        payload.messages?.forEach(handleChatMessage);
    }

    function handleChatMessage({ sender, message, teamMessage }) {
        if (!sender || sender === selfName) return;
        if (teamMessage) readTeammatePosition(sender, message);
        if (!parseShareCodes(message).length) return;
        // the chat draws the teammate's message after our listener; announce below it
        afterNativeRender(() => receiveSharedCode(sender, message, teamMessage));
    }

    function onHotkey(event) {
        if (!event.altKey || event.code !== CONFIG.hotkeyCode) return;
        event.preventDefault();
        toggleWindow();
    }

    function onChatImportClicked(event) {
        const $button = $(event.currentTarget);
        const { added } = importCodes($button.attr("data-code"), $button.attr("data-sender"));
        $button.prop("disabled", true).text(added ? `Added ${added}` : "Already Added");
    }

    function onLabelHover(event) {
        const entered = event.type === "mouseenter";
        mapObjectByKey(event.currentTarget.dataset.key)?.$html.toggleClass("amqbrp-linked", entered);
    }

    // the native click handler only collects when the player is in range, so the label can simply forward it
    function onLabelClicked(event) {
        mapObjectByKey(event.currentTarget.dataset.key)?.$html.trigger("click");
    }

    function onShowEntryHover(event) {
        const key = event.currentTarget.dataset.amqbrpKey;
        $(`#amqbrp-map-labels li[data-key='${key}']`).toggleClass("amqbrp-linked", event.type === "mouseenter");
    }

    // the map keeps its size in pixels: labels that fitted before a resize may overlap after it
    function onWindowResized() {
        clearTimeout(state.relayoutTimeout);
        state.relayoutTimeout = setTimeout(guard(decorateTile), CONFIG.relayoutDelay);
    }

    function onPickedAction(event) {
        event.stopPropagation();
        const $target = $(event.currentTarget);
        const annId = Number($target.closest("tr").attr("data-ann-id"));
        const actions = {
            answer: answerOrToggleSongs,
            songs: toggleSongs,
            closeSongs: () => toggleSongs(state.songsAnnId),
            ann: openAnnPage,
            remove: removePick,
            unhide: unhidePick,
        };
        actions[$target.attr("data-action")]?.(annId);
    }

    function onTileRowClicked(event) {
        const $row = $(event.currentTarget);
        highlightMapObject($row.attr("data-x"), $row.attr("data-y"));
    }

    function onOptionChanged(event) {
        state.settings[event.target.dataset.key] = event.target.checked;
        saveSettings();
        refreshDecorations();
        scheduleRender();
    }

    function onImportClicked() {
        const $input = $("#amqbrp-import-code");
        const result = importCodes($input.val(), "Import");
        showImportFeedback(result);
        if (result.found) $input.val("");
    }

    // native windows only resize from the bottom right corner (CSS resize): the other edges get handles
    function onResizeStart(event) {
        if (event.which !== 1 || !state.window) return;
        event.preventDefault();
        const $window = state.window.$container;
        const start = { x: event.pageX, y: event.pageY, ...$window.position(), width: $window.outerWidth(), height: $window.outerHeight() };
        const edge = event.currentTarget.dataset.edge;
        const onMove = guard((moveEvent) => resizeWindow(edge, start, moveEvent));
        const onUp = () => {
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
    }

    function startBattleRoyal(roomSettings, phase) {
        state.game = createGameState(true);
        state.game.roomSettings = roomSettings ?? null;
        state.game.phase = phase;
        state.songsAnnId = null;
        state.showHidden = false;
        if (state.window?.displayed) selectTab(phase === "quiz" ? "picked" : "tile");
        loadMasterList();
        updateQuizButton();
        scheduleRender();
    }

    function ensureBattleRoyal() {
        if (state.game.active) return;
        startBattleRoyal(battleRoyal.settings ?? lobby.settings, "looting");
    }

    function endBattleRoyal() {
        if (!state.game.active) return;
        state.game = createGameState(false);
        updateQuizButton();
        scheduleRender();
    }

    function addTileObject({ x, y, info }) {
        const object = info.type === "NameEntry"
            ? { x, y, annId: info.annId ?? info.id, names: { eng: info.eng, jap: info.jap } }
            : { x, y, store: true, contents: null };
        state.game.tileObjects.set(tileKey(x, y), object);
    }

    function storeTileCounts(tilePlayerCounts) {
        tilePlayerCounts.forEach((column, x) => {
            column.forEach((count, y) => {
                state.game.tileCounts[tileKey(x, y)] = count;
            });
        });
        state.game.tileCountsReceived = true;
    }

    function syncPickedFromCollection() {
        if (!state.game.active) return;
        const entries = battleRoyal?.collectionController?.entries ?? [];
        entries.forEach(({ id }) => {
            if (!isPicked(id)) state.game.picked.push({ annId: id, names: null });
        });
    }

    function importCodes(text, from) {
        const annIds = [...new Set(parseShareCodes(text))];
        const added = annIds.filter((annId) => !isListed(annId));
        added.forEach((annId) => state.game.imported.push({ annId, from }));
        loadMasterList();
        scheduleRender();
        return { found: annIds.length, added: added.length };
    }

    // every Battle Royale song comes from a looted show, and its looters carry looted in the results;
    // with duplicate shows off, songCounts locks a played show at 0 left, so it is never added
    function trackOtherShow(annId, { songInfo, players }) {
        if (isListed(annId)) return;
        const known = state.game.others.get(annId);
        if (!known && !remainingSongs(annId)) return;
        const names = songInfo.animeNames ? { eng: songInfo.animeNames.english, jap: songInfo.animeNames.romaji } : known?.names ?? null;
        const from = new Set([...(known?.from ?? []), ...lootedBy(players)]);
        state.game.others.set(annId, { annId, names, from: [...from] });
    }

    function readTeammatePosition(sender, message) {
        const match = String(message ?? "").match(CONFIG.positionPattern);
        if (!match || !state.game.active) return;
        const key = tileKey(match[1].charCodeAt(0) - 65, Number(match[2]) - 1);
        state.game.teammates[sender] = key;
        state.game.teammateVisited.add(key);
        refreshTeamDecorations();
        scheduleRender();
    }

    function receiveSharedCode(sender, message, teamMessage) {
        const codes = [...message.matchAll(CONFIG.shareCodePattern)].map((match) => match[0]).join(" ");
        if (!teamMessage || !state.settings.autoImportCodes || !state.game.active) {
            announceSharedCode(sender, codes, parseShareCodes(codes).length);
            return;
        }
        const { found, added } = importCodes(codes, sender);
        const text = added ? `Imported ${plural(added, "show")} from ${escapeText(sender)}.` : `${escapeText(sender)} shared ${plural(found, "show")}, already in your list.`;
        gameChat.systemMessage("BR Plus", text);
    }

    function answerOrToggleSongs(annId) {
        if (canAnswer()) {
            quiz.answerInput.setNewAnswer(animeName(annId, findNames(annId)));
            return;
        }
        toggleSongs(annId);
    }

    function toggleSongs(annId) {
        state.songsAnnId = state.songsAnnId === annId ? null : annId;
        scheduleRender();
    }

    function openAnnPage(annId) {
        window.open(CONFIG.annUrl + annId, "_blank", "noopener");
    }

    function removePick(annId) {
        if (isPicked(annId) && state.game.phase === "looting") {
            if (canDrop()) socket.sendCommand({ type: "quiz", command: "drop entry", data: { id: annId } });
            return;
        }
        if (!isPicked(annId) && isImported(annId)) {
            state.game.imported = state.game.imported.filter((item) => item.annId !== annId);
        } else {
            state.game.hidden.add(annId);
        }
        scheduleRender();
    }

    function unhidePick(annId) {
        state.game.hidden.delete(annId);
        scheduleRender();
    }

    function sendCodesToTeam() {
        if (!isTeamChatAvailable()) return;
        const codes = buildShareCodes(myAnnIds(), CONFIG.chatMaxLength);
        codes.forEach((code) => queueTeamMessage(() => code));
        flashButton($("#amqbrp-send-team"), "Sent", codes.length * CONFIG.chatSendInterval);
    }

    function shareCodesAutomatically() {
        if (battleRoyal?.isSpectator || !myAnnIds().length) return;
        sendCodesToTeam();
    }

    function sharePosition() {
        if (!state.settings.shareTeamPosition || !isTeamChatAvailable() || battleRoyal?.isSpectator) return;
        queueTeamMessage(positionMessage);
    }

    // the message is built when its turn comes: a player who already left the tile sends the newer one
    function positionMessage() {
        const { tileId, phase } = state.game;
        if (!tileId || phase !== "looting") return null;
        const message = `${CONFIG.positionPrefix} ${tileName(tileId.x, tileId.y)}`;
        if (message === state.game.lastPositionMessage) return null;
        state.game.lastPositionMessage = message;
        return message;
    }

    // every team message (codes, positions) waits its turn so the chat is never flooded
    function queueTeamMessage(buildMessage) {
        const sendAt = Math.max(Date.now(), state.nextTeamMessageAt);
        state.nextTeamMessageAt = sendAt + CONFIG.chatSendInterval;
        setTimeout(guard(() => {
            const message = buildMessage();
            if (message) socket.sendCommand({ type: "lobby", command: "game chat message", data: { msg: message, teamMessage: true } });
        }), sendAt - Date.now());
    }

    function announceTeamOptions() {
        if (!isTeamChatAvailable()) return;
        const notes = Object.entries(CONFIG.teamOptionNotes).filter(([key]) => state.settings[key]).map(([, note]) => note);
        if (notes.length) gameChat.systemMessage("BR Plus", `Team options on: ${notes.join(", ")}.`);
    }

    async function copyExportCode() {
        const $input = $("#amqbrp-export-code");
        if (!$input.val()) return;
        try {
            await navigator.clipboard.writeText($input.val());
            flashButton($("#amqbrp-copy"), "Copied");
        } catch {
            $input.trigger("select");
            flashButton($("#amqbrp-copy"), "Press Ctrl+C");
        }
    }

    function clearImported() {
        state.game.imported = [];
        showImportFeedback(null);
        scheduleRender();
    }

    function loadMasterList() {
        if (typeof libraryCacheHandler === "undefined") return;
        libraryCacheHandler.getCache(guard(onMasterListLoaded));
    }

    function onMasterListLoaded() {
        log("master list ready", Object.keys(libraryCacheHandler.animeCache).length);
        refreshDecorations();
        scheduleRender();
    }

    function observeLootTimer() {
        const timer = document.querySelector("#brTimeLeft");
        if (!timer) return;
        new MutationObserver(guard(renderTimer)).observe(timer, { childList: true, characterData: true, subtree: true });
    }

    function highlightMapObject(x, y) {
        const object = battleRoyal?.map?.mapObjects?.[x]?.[y];
        if (!object) return;
        const $html = object.$html.removeClass("amqbrp-highlight");
        void $html[0].offsetWidth;
        $html.addClass("amqbrp-highlight");
        clearTimeout(state.highlightTimeout);
        state.highlightTimeout = setTimeout(() => $html.removeClass("amqbrp-highlight"), CONFIG.highlightDuration);
    }

    function resizeWindow(edge, start, event) {
        const { width: minWidth, height: minHeight } = CONFIG.windowMinSize;
        const directionX = edge.includes("e") ? 1 : edge.includes("w") ? -1 : 0;
        const directionY = edge.includes("s") ? 1 : edge.includes("n") ? -1 : 0;
        const horizontal = resizeAxis(directionX, start.left, start.width, event.pageX - start.x, minWidth, window.innerWidth);
        const vertical = resizeAxis(directionY, start.top, start.height, event.pageY - start.y, minHeight, window.innerHeight);
        state.window.$container.css({ width: horizontal.size, height: vertical.size });
        state.window.updateCurrentPosition(horizontal.start, vertical.start);
    }

    function buildWindow() {
        const $anchor = $("#songHistoryWindow");
        if ($anchor.length) $anchor.after(windowTemplate());
        else $("body").append(windowTemplate());
        const $window = $("#amqbrp-window");
        state.window = createDragWindow($window);
        buildOptionsPanel();
        bindWindowEvents($window);
    }

    function createDragWindow($window) {
        if (typeof DragWindow === "undefined") {
            logError("DragWindow is missing, the window cannot be dragged");
            return null;
        }
        const saved = { ...state.settings.window };
        if (saved.width) $window.css({ width: saved.width, height: saved.height });

        class BrPlusWindow extends DragWindow {
            constructor(...args) {
                super(...args);
                // the native drag does not stop the browser from selecting page text while the mouse moves
                this.addMouseDownListener((event) => event.preventDefault());
            }

            show() {
                super.show();
                if (this.positioned) return;
                this.positioned = true;
                if (saved.left === undefined) this.centerContainer();
                else this.updateCurrentPosition(saved.left, saved.top);
                this.fitWindowInsideContainer();
            }

            updateCurrentPosition(left, top) {
                super.updateCurrentPosition(left, top);
                saveWindowGeometry({ left, top });
            }

            handleSizeChanged(width, height) {
                saveWindowGeometry({ width, height });
            }
        }
        return new BrPlusWindow($window, $window.find(".floatingWindowHeader"));
    }

    function bindWindowEvents($window) {
        $window.on("click", ".tab", (event) => selectTab($(event.currentTarget).attr("data-tab")));
        $window.on("click", "[data-panel='tile'] tr[data-x]", guard(onTileRowClicked));
        $window.on("click", "[data-panel='picked'] [data-action]", guard(onPickedAction));
        $window.on("click", "th[data-sort]", (event) => {
            state.pickedSort = $(event.currentTarget).attr("data-sort");
            scheduleRender();
        });
        $window.on("input", ".amqbrp-search", (event) => {
            state.pickedSearch = event.target.value.trim().toLowerCase();
            scheduleRender();
        });
        $window.on("change", "[data-panel='options'] .amqbrp-option input", guard(onOptionChanged));
        $window.on("change", "#amqbrp-show-hidden", (event) => {
            state.showHidden = event.target.checked;
            scheduleRender();
        });
        $window.on("mousedown", ".amqbrp-resize", guard(onResizeStart));
        $window.on("keydown", "#amqbrp-import-code", (event) => event.key === "Enter" && onImportClicked());
        $("#amqbrp-copy").on("click", guard(copyExportCode));
        $("#amqbrp-send-team").on("click", guard(sendCodesToTeam));
        $("#amqbrp-import").on("click", guard(onImportClicked));
        $("#amqbrp-clear-imported").on("click", guard(clearImported));
    }

    function buildMenuEntry() {
        const $entry = $(`<li class="clickAble" id="amqbrp-menu-entry">BR Plus</li>`).on("click", toggleWindow);
        const $settings = $("#optionListSettings");
        if ($settings.length) $settings.before($entry);
        else $("#optionsContainer ul").prepend($entry);
    }

    function buildQuizButton() {
        const $button = $(`<div id="amqbrp-qp-button" class="clickAble qpOption hide"><i class="fa fa-list-alt qpMenuItem" aria-hidden="true"></i></div>`);
        $button.on("click", toggleWindow).popover({ content: "BR Plus", trigger: "hover", placement: "bottom" });
        $("#qpOptionContainer > div").append($button);
    }

    function buildSidePanel() {
        $("#brTimerContainer").after(sidePanelTemplate());
        $("#amqbrp-side-open").on("click", showWindow);
    }

    function buildOptionsPanel() {
        const $form = panel("options").find(".amqbrp-form");
        CONFIG.optionGroups.forEach((group) => {
            const hint = group.hint ? `<p class="amqbrp-hint">${group.hint}</p>` : "";
            $form.append(`<h4>${group.title}</h4>${hint}`, group.options.map(optionTemplate).join(""));
        });
        $form.append("<h4>List Status Colors</h4>", legendTemplate());
        $form.find(".amqbrp-option input").each((_, input) => {
            input.checked = Boolean(state.settings[input.dataset.key]);
        });
    }

    function toggleWindow() {
        if (state.window?.displayed) state.window.hide();
        else showWindow();
    }

    function showWindow() {
        if (!state.window) return;
        state.window.show();
        if (state.game.active) loadMasterList();
        scheduleRender();
    }

    function selectTab(tab) {
        state.activeTab = tab;
        $("#amqbrp-window .tab").each((_, element) => {
            $(element).toggleClass("selected", element.dataset.tab === tab);
        });
        $("#amqbrp-window .amqbrp-panel").each((_, element) => {
            $(element).toggleClass("hide", element.dataset.panel !== tab);
        });
        scheduleRender();
    }

    function updateQuizButton() {
        $("#amqbrp-qp-button").toggleClass("hide", !state.game.active);
    }

    function scheduleRender() {
        if (state.renderQueued) return;
        state.renderQueued = true;
        requestAnimationFrame(guard(() => {
            state.renderQueued = false;
            render();
        }));
    }

    function render() {
        renderSidePanel();
        renderTabCounts();
        if (!state.window?.displayed) return;
        const renderers = { tile: renderTilePanel, picked: renderPickedPanel, share: renderSharePanel };
        renderers[state.activeTab]?.();
    }

    function renderTabCounts() {
        const tileCount = tileRows().length;
        const pickedCount = pickedItems(false).filter((item) => !isPickHidden(item.annId)).length;
        $("#amqbrp-window [data-tab='tile'] .amqbrp-tab-count").text(tileCount || "");
        $("#amqbrp-window [data-tab='picked'] .amqbrp-tab-count").text(pickedCount || "");
    }

    function renderTimer() {
        const text = $("#brTimeLeft").text().trim();
        const running = Boolean(battleRoyal?.inView) && state.game.phase === "looting" && /^\d+:\d+$/.test(text);
        const [minutes, seconds] = text.split(":").map(Number);
        const $timer = $("#amqbrp-timer").toggleClass("hide", !running);
        $timer.find("span").text(text);
        $timer.toggleClass("text-danger", running && minutes * 60 + seconds <= CONFIG.timerWarningSeconds);
    }

    function renderTilePanel() {
        const $panel = panel("tile");
        const rows = tileRows();
        const message = tileMessage(rows);
        showPanelMessage($panel, message);
        if (message) return;
        $panel.find(".amqbrp-summary").text(tileSummary(rows));
        const columns = columnsTemplate([null, CONFIG.columnWidths.type, songsColumnWidth()]);
        const header = tableHeaderTemplate([{ title: "Anime" }, { title: "Type" }, { title: "Songs" }]);
        $panel.find(".amqbrp-list").html(columns + header + rows.map(tileRowTemplate).join(""));
    }

    function renderPickedPanel() {
        const $panel = panel("picked");
        syncPickedFromCollection();
        const all = pickedItems(false);
        const items = pickedItems(true);
        const message = pickedMessage(items, all);
        showPanelMessage($panel, message, Boolean(all.length));
        $panel.find(".amqbrp-summary").text(pickedSummary(all));
        renderHiddenToggle($panel, all);
        renderSongDetails($panel);
        if (message) return;
        const columns = columnsTemplate([null, CONFIG.columnWidths.type, songsColumnWidth(), CONFIG.columnWidths.actions]);
        const header = tableHeaderTemplate([{ title: "Anime", sort: "name" }, { title: "Type" }, { title: "Songs Left", sort: "songs" }, { title: "" }]);
        $panel.find(".amqbrp-list").html(columns + header + items.map(pickedRowTemplate).join(""));
    }

    function renderHiddenToggle($panel, items) {
        const hiddenCount = items.filter((item) => isPickHidden(item.annId)).length;
        $panel.find(".amqbrp-hidden-toggle").toggleClass("hide", !hiddenCount);
        $panel.find(".amqbrp-hidden-count").text(`(${hiddenCount})`);
        $("#amqbrp-show-hidden").prop("checked", state.showHidden);
    }

    function renderSongDetails($panel) {
        const annId = state.songsAnnId;
        const $details = $panel.find(".amqbrp-details").toggleClass("hide", !annId);
        if (annId) $details.html(songDetailsTemplate(annId));
    }

    function renderSharePanel() {
        const code = buildShareCodes(myAnnIds(), Infinity)[0] ?? "";
        const teamChat = isTeamChatAvailable();
        $("#amqbrp-export-code").val(code);
        $("#amqbrp-copy").prop("disabled", !code);
        $("#amqbrp-send-team")
            .prop("disabled", !code || !teamChat)
            .attr("title", teamChat ? "Send the code in team chat" : "Team chat is only available in team games");
        $("#amqbrp-import-summary").text(importSummary());
        $("#amqbrp-clear-imported").prop("disabled", !state.game.imported.length);
    }

    function renderSidePanel() {
        const size = battleRoyal?.map?.overmapSize;
        const $minimap = $("#amqbrp-minimap");
        const visible = Boolean(size) && state.settings.showMinimap && state.game.active;
        $minimap.toggleClass("hide", !visible);
        if (!visible) return;
        if ($minimap.data("size") !== size) buildMinimapCells($minimap, size);
        $minimap.toggleClass("amqbrp-show-counts", state.settings.showTileCounts && state.game.tileCountsReceived);
        $minimap.find(".brTile").each((_, cell) => updateMinimapCell($(cell)));
    }

    function buildMinimapCells($minimap, size) {
        const percent = 100 / size;
        const cells = [];
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                cells.push(`<div class="brTile" data-x="${x}" data-y="${y}" title="${tileName(x, y)}" style="width: ${percent}%; height: ${percent}%;"><div></div><h2></h2></div>`);
            }
        }
        $minimap.html(cells.join("")).data("size", size);
    }

    function updateMinimapCell($cell) {
        const key = tileKey($cell.attr("data-x"), $cell.attr("data-y"));
        const { tileId, visited, tileCounts } = state.game;
        const current = Boolean(tileId) && tileKey(tileId.x, tileId.y) === key;
        $cell.toggleClass("amqbrp-current", current).toggleClass("amqbrp-visited", !current && visited.has(key));
        $cell.toggleClass("amqbrp-team-visited", !visited.has(key) && isTeamVisited(key));
        $cell.find("h2").text(tileCounts[key] ?? "");
        $cell.children(".amqbrp-mates").remove();
        if (state.settings.shareTeamPosition) $cell.append(teammateMarkersTemplate(key, true));
    }

    function showPanelMessage($panel, message, keepToolbar = false) {
        $panel.find(".amqbrp-empty").toggleClass("hide", !message).text(message ?? "");
        $panel.find(".amqbrp-scroll").toggleClass("hide", Boolean(message));
        $panel.find(".amqbrp-toolbar").toggleClass("hide", Boolean(message) && !keepToolbar);
    }

    function showImportFeedback(result) {
        const $feedback = $("#amqbrp-import-feedback");
        if (!result) {
            $feedback.attr("class", "hide");
            return;
        }
        const text = !result.found ? "No BR Plus code found" : result.added ? `Added ${plural(result.added, "show")}` : "Already in your list";
        $feedback.text(text).attr("class", `label ${result.found ? "label-success" : "label-danger"}`);
    }

    function flashButton($button, text, duration = CONFIG.flashDuration) {
        const original = $button.text();
        $button.text(text).addClass("btn-success").prop("disabled", true);
        setTimeout(() => {
            $button.text(original).removeClass("btn-success");
            scheduleRender();
        }, duration);
    }

    function announceSharedCode(sender, codes, count) {
        const button = `<button type="button" class="btn btn-primary btn-xs amqbrp-chat-import" data-code="${escapeText(codes)}" data-sender="${escapeText(sender)}">Import</button>`;
        gameChat.systemMessage("BR Plus", `${escapeText(sender)} shared ${plural(count, "show")}. ${button}`);
    }

    function refreshDecorations() {
        decorateTile();
        decorateOverview();
        decorateCollectedList();
        state.game.tileObjects.forEach((object) => object.store && decorateDataStore(object));
        renderSidePanel();
    }

    function decorateTile() {
        const map = battleRoyal?.map;
        if (!map?.tileId) return;
        const entries = [];
        forEachMapObject(map, (object, key) => {
            const tileObject = state.game.tileObjects.get(key);
            if (!tileObject || tileObject.store || object.$html.hasClass("removed")) return;
            decorateShowEntry(object, tileObject, key);
            entries.push({ key, object, tileObject });
        });
        layoutMapLabels(map, entries);
        decorateGates(map);
    }

    function decorateShowEntry(entry, tileObject, key) {
        const $entry = entry.$html.attr("data-amqbrp-key", key);
        $entry.removeClass(`amqbrp-linked ${statusClassList()}`);
        const status = state.settings.colorByStatus && listStatus(tileObject.annId);
        if (status) $entry.addClass(`amqbrp-status-${status}`);
    }

    // labels live in their own layer under the entries, so a label can never hide an entry or steal its clicks
    function layoutMapLabels(map, entries) {
        const $layer = mapLabelLayer(map);
        let groups = state.settings.showLabels ? entries.map((entry) => [entry]) : [];
        renderLabelGroups($layer, groups, map, entries);
        for (let pass = 0; pass < CONFIG.labelMergePasses; pass++) {
            const merged = mergeOverlappingGroups(groups, $layer);
            if (merged.length === groups.length) return;
            groups = merged;
            renderLabelGroups($layer, groups, map, entries);
        }
    }

    function mapLabelLayer(map) {
        const $existing = map.$mapContent.children("#amqbrp-map-labels");
        return $existing.length ? $existing : $(`<div id="amqbrp-map-labels"></div>`).prependTo(map.$mapContent);
    }

    function renderLabelGroups($layer, groups, map, entries) {
        $layer.html(groups.map(labelGroupTemplate).join(""));
        const bounds = { width: map.$mapContent.width(), height: map.$mapContent.height() };
        $layer.children().each((index, label) => positionLabel(label, groups[index], map.pointPixelSize, bounds));
        entries.forEach(({ object }) => object.$html.children(".amqbrp-chip").remove());
        groups.filter((group) => group.length > 1).forEach((group) => {
            group.forEach(({ object }, index) => object.$html.append(`<span class="amqbrp-chip">${index + 1}</span>`));
        });
    }

    // whole pixels keep the text sharp (percentages and translate(-50%) land on half pixels); the label stays inside the map
    function positionLabel(label, group, pointPixelSize, bounds) {
        const xs = group.map(({ object }) => object.x * pointPixelSize);
        const ys = group.map(({ object }) => object.y * pointPixelSize);
        const { offsetWidth: width, offsetHeight: height } = label;
        const below = Math.max(...ys) + CONFIG.labelOffset;
        const top = below + height <= bounds.height ? below : Math.min(...ys) - CONFIG.labelOffset - height;
        const left = (Math.min(...xs) + Math.max(...xs)) / 2 - width / 2;
        label.style.left = `${Math.round(clamp(left, 0, bounds.width - width))}px`;
        label.style.top = `${Math.round(clamp(top, 0, bounds.height - height))}px`;
    }

    // a label that touches another label or another entry joins its group: the group shares one numbered label
    function mergeOverlappingGroups(groups, $layer) {
        const labelRects = $layer.children().toArray().map((label) => label.getBoundingClientRect());
        const iconRects = groups.map((group) => group.map(({ object }) => object.$html[0].getBoundingClientRect()));
        const roots = groups.map((_, index) => index);
        const findRoot = (index) => (roots[index] === index ? index : findRoot(roots[index]));
        groups.forEach((_, index) => {
            groups.forEach((__, other) => {
                if (other === index) return;
                const touches = rectsOverlap(labelRects[index], labelRects[other]) || iconRects[other].some((rect) => rectsOverlap(labelRects[index], rect));
                if (touches) roots[findRoot(other)] = findRoot(index);
            });
        });
        return groupByRoot(groups, findRoot);
    }

    function groupByRoot(groups, findRoot) {
        const merged = new Map();
        groups.forEach((group, index) => {
            const root = findRoot(index);
            merged.set(root, [...(merged.get(root) ?? []), ...group]);
        });
        return [...merged.values()].map((group) => group.sort((a, b) => a.object.y - b.object.y || a.object.x - b.object.x));
    }

    function decorateGates(map) {
        Object.entries(map.mapGates).forEach(([direction, gate]) => {
            const [offsetX, offsetY] = CONFIG.gateOffsets[direction];
            const key = tileKey(map.tileId.x + offsetX, map.tileId.y + offsetY);
            const visited = state.game.visited.has(key);
            gate.$html.find("i")
                .toggleClass("text-danger", state.settings.markVisitedExits && visited)
                .toggleClass("amqbrp-team-exit", !visited && isTeamVisited(key));
        });
    }

    function decorateOverview() {
        const map = battleRoyal?.map;
        if (!map || map.tileId) return;
        const showCounts = state.settings.showTileCounts && state.game.tileCountsReceived;
        $("#brMapContent").toggleClass("amqbrp-show-counts", showCounts);
        Object.entries(map.tiles).forEach(([x, column]) => {
            Object.entries(column).forEach(([y, tile]) => decorateOverviewTile(tile.$html, x, y));
        });
    }

    function decorateOverviewTile($tile, x, y) {
        const key = tileKey(x, y);
        const visited = state.game.visited.has(key);
        $tile.toggleClass("amqbrp-visited", visited).toggleClass("amqbrp-team-visited", !visited && isTeamVisited(key));
        $tile.children(".amqbrp-tile-name, .amqbrp-mates").remove();
        if (!state.settings.shareTeamPosition) return;
        $tile.append(`<span class="amqbrp-tile-name">${tileName(x, y)}</span>${teammateMarkersTemplate(key, false)}`);
    }

    function refreshTeamDecorations() {
        const map = battleRoyal?.map;
        if (map?.tileId) decorateGates(map);
        decorateOverview();
        renderSidePanel();
    }

    function decorateCollectedList() {
        const entries = battleRoyal?.collectionController?.entries ?? [];
        entries.forEach(({ $entry, id }) => decorateNameItem($entry, id, $entry.children(".brEntryDrop")));
    }

    function decorateDataStore(store) {
        const object = battleRoyal?.map?.mapObjects?.[store.x]?.[store.y];
        if (!object?.$containerContent) return;
        (store.contents ?? []).forEach(({ annId }) => {
            decorateNameItem(object.$containerContent.children(`.brContainerEntry-${annId}`), annId);
        });
    }

    function decorateNameItem($item, annId, $insertAfter) {
        $item.children(".amqbrp-type").remove();
        $item.removeClass(statusClassList());
        const status = state.settings.colorByStatus && listStatus(annId);
        if (status) $item.addClass(`amqbrp-status-${status}`);
        const badge = typeBadgeTemplate(annId);
        if (!badge) return;
        if ($insertAfter?.length) $insertAfter.after(badge);
        else $item.prepend(badge);
    }

    function windowTemplate() {
        return `
<div class="floatingWindow hide" id="amqbrp-window">
    <div class="floatingWindowInner">
        <div class="floatingWindowHeader">
            <div id="amqbrp-timer" class="hide" title="Looting time left"><i class="fa fa-clock-o" aria-hidden="true"></i><span>--:--</span></div>
            <h4 class="floatingWindowTitle">BR Plus</h4>
            <button type="button" class="close"><span>×</span></button>
        </div>
        <div class="tabContainer">${CONFIG.tabs.map(tabTemplate).join("")}</div>
        <div class="floatingWindowContent">
            ${listPanelTemplate("tile", "")}
            ${listPanelTemplate("picked", pickedToolbarTemplate(), `<div class="amqbrp-details hide"></div>`)}
            ${sharePanelTemplate()}
            <div class="amqbrp-panel hide" data-panel="options"><div class="amqbrp-form"></div></div>
        </div>
    </div>
    ${CONFIG.resizeEdges.map((edge) => `<div class="amqbrp-resize amqbrp-resize-${edge}" data-edge="${edge}"></div>`).join("")}
</div>`;
    }

    function tabTemplate({ id, title }, index) {
        return `<div class="tab clickAble${index === 0 ? " selected" : ""}" data-tab="${id}"><div>${title}<span class="amqbrp-tab-count"></span></div></div>`;
    }

    function listPanelTemplate(id, toolbarContent, footer = "") {
        return `
<div class="amqbrp-panel${id === "tile" ? "" : " hide"}" data-panel="${id}">
    <div class="amqbrp-toolbar">${toolbarContent}<span class="amqbrp-summary"></span></div>
    <div class="amqbrp-scroll"><table class="shSongTable amqbrp-table amqbrp-list"></table></div>
    <div class="amqbrp-empty hide"></div>
    ${footer}
</div>`;
    }

    function pickedToolbarTemplate() {
        return `
<input type="text" class="form-control input-sm amqbrp-search" placeholder="Search">
<div class="amqbrp-option amqbrp-hidden-toggle hide">
    <div class="customCheckbox">
        <input type="checkbox" id="amqbrp-show-hidden">
        <label for="amqbrp-show-hidden"><i class="fa fa-check" aria-hidden="true"></i></label>
    </div>
    <label for="amqbrp-show-hidden">Show hidden <span class="amqbrp-hidden-count"></span></label>
</div>`;
    }

    function sharePanelTemplate() {
        return `
<div class="amqbrp-panel hide" data-panel="share">
    <div class="amqbrp-form">
        <h4>Export</h4>
        <p class="amqbrp-hint">Give this code to your teammates: it holds the shows you collected.</p>
        <div class="amqbrp-form-row">
            <input type="text" class="form-control input-sm" id="amqbrp-export-code" readonly placeholder="Collect shows to get a code">
            <button type="button" class="btn btn-primary btn-sm" id="amqbrp-copy">Copy</button>
            <button type="button" class="btn btn-primary btn-sm" id="amqbrp-send-team">Send to Team</button>
        </div>
        <h4>Import</h4>
        <p class="amqbrp-hint">Paste one or more codes. Codes sent in chat get an Import button, or are imported directly with the Team option.</p>
        <div class="amqbrp-form-row">
            <input type="text" class="form-control input-sm" id="amqbrp-import-code" placeholder="BRP1:…">
            <button type="button" class="btn btn-primary btn-sm" id="amqbrp-import">Import</button>
        </div>
        <div class="amqbrp-form-row">
            <span id="amqbrp-import-feedback" class="hide"></span>
            <span id="amqbrp-import-summary"></span>
            <button type="button" class="btn btn-danger btn-sm" id="amqbrp-clear-imported">Clear Imported</button>
        </div>
    </div>
</div>`;
    }

    function sidePanelTemplate() {
        return `
<div id="amqbrp-side" class="container qpSideContainer floatingContainer">
    <div class="row">
        <h3>BR Plus</h3>
    </div>
    <div id="amqbrp-minimap" class="hide"></div>
    <button type="button" class="btn btn-primary btn-sm" id="amqbrp-side-open" title="Alt + O">Open Window</button>
</div>`;
    }

    function optionTemplate({ key, label }) {
        const id = `amqbrp-option-${key}`;
        return `
<div class="amqbrp-option">
    <div class="customCheckbox">
        <input type="checkbox" id="${id}" data-key="${key}">
        <label for="${id}"><i class="fa fa-check" aria-hidden="true"></i></label>
    </div>
    <label for="${id}">${label}</label>
</div>`;
    }

    function legendTemplate() {
        const items = Object.entries(CONFIG.statusNames).map(([id, name]) => `<span class="amqbrp-legend-item"><span class="amqbrp-status-bar amqbrp-status-${id}"></span>${name}</span>`);
        return `<div class="amqbrp-legend">${items.join("")}</div>`;
    }

    // fixed column widths keep long names from widening the table past the window
    function columnsTemplate(widths) {
        const columns = widths.map((width) => (width ? `<col style="width: ${width}px;">` : "<col>"));
        return `<colgroup>${columns.join("")}</colgroup>`;
    }

    function tableHeaderTemplate(columns) {
        const cells = columns.map(({ title, sort }) => {
            const active = sort && sort === state.pickedSort ? ' <i class="fa fa-caret-down" aria-hidden="true"></i>' : "";
            return `<th${sort ? ` data-sort="${sort}"` : ""}>${title}${active}</th>`;
        });
        return `<tr>${cells.join("")}</tr>`;
    }

    function tileRowTemplate(row) {
        const storeIcon = row.inStore ? '<i class="fa fa-database amqbrp-dim" title="In a data store" aria-hidden="true"></i>' : "";
        return `
<tr class="shRow" data-x="${row.x}" data-y="${row.y}" title="Click to find it on the map">
    <td class="amqbrp-name-cell">${statusBarTemplate(row.annId)}${nameLineTemplate(animeName(row.annId, row.names), storeIcon + ownerBadgeTemplate(row.annId))}</td>
    <td>${escapeText(categoryText(getAnime(row.annId)))}</td>
    <td class="amqbrp-songs">${songLabelsTemplate(row.annId)}</td>
</tr>`;
    }

    function pickedRowTemplate(item) {
        const hint = canAnswer() ? "click to answer" : "click to see the songs";
        return `
<tr class="${pickedRowClasses(item)}" data-ann-id="${item.annId}">
    <td class="amqbrp-name-cell">${statusBarTemplate(item.annId)}${nameLineTemplate(animeName(item.annId, item.names), fromLabelTemplate(item), { action: "answer", hint })}</td>
    <td title="${escapeText(categoryText(getAnime(item.annId)))}">${escapeText(categoryText(getAnime(item.annId)))}</td>
    <td class="amqbrp-songs">${songLabelsTemplate(item.annId)}</td>
    <td class="amqbrp-actions">${pickedActionsTemplate(item)}</td>
</tr>`;
    }

    function fromLabelTemplate(item) {
        if (item.kind === "mine") return "";
        const names = item.from.length ? item.from.join(", ") : "Unknown";
        if (item.kind === "imported") return `<span class="label label-info" title="Imported">${escapeText(names)}</span>`;
        return `<span class="label label-warning" title="${escapeText(`Picked by ${names}`)}">${escapeText(names)}</span>`;
    }

    function pickedRowClasses(item) {
        const classes = ["shRow"];
        if (item.kind !== "mine") classes.push(`amqbrp-${item.kind}`);
        if (isPickHidden(item.annId)) classes.push("amqbrp-hidden");
        if (item.annId === state.songsAnnId) classes.push("amqbrp-selected");
        return classes.join(" ");
    }

    function pickedActionsTemplate(item) {
        const actions = [
            `<i class="fa fa-music" data-action="songs" title="Songs" aria-hidden="true"></i>`,
            `<i class="fa fa-external-link" data-action="ann" title="Open on ANN" aria-hidden="true"></i>`,
        ];
        if (state.game.hidden.has(item.annId)) {
            actions.push(`<i class="fa fa-undo" data-action="unhide" title="Show in the list again" aria-hidden="true"></i>`);
        } else if (!isPickHidden(item.annId) && isRemovable(item)) {
            actions.push(`<i class="fa fa-times" data-action="remove" title="${removeTitle(item)}" aria-hidden="true"></i>`);
        }
        return actions.join("");
    }

    function songDetailsTemplate(annId) {
        const anime = getAnime(annId);
        const songs = anime?.songs ? CONFIG.songTypes.flatMap((type) => anime.songs[type.key].map((song) => songRowTemplate(song, type, annId))) : [];
        const placeholder = anime?.songs ? "No songs" : "Song data is loading…";
        const rows = songs.join("") || `<tr><td colspan="4" class="amqbrp-dim">${placeholder}</td></tr>`;
        return `<table class="shSongTable amqbrp-table">${columnsTemplate([52, null, null, 40])}${songDetailsHeaderTemplate(annId)}${rows}</table>`;
    }

    function songDetailsHeaderTemplate(annId) {
        const name = escapeText(animeName(annId, findNames(annId)));
        const counts = songCountText(annId);
        return `
<tr>
    <th colspan="3" title="${name}">${typeBadgeTemplate(annId)}${name}${counts ? `<span class="amqbrp-dim"> · ${counts} left</span>` : ""}</th>
    <th><i class="fa fa-times clickAble" data-action="closeSongs" title="Close" aria-hidden="true"></i></th>
</tr>`;
    }

    function songRowTemplate(song, type, annId) {
        const eligible = enabledSongTypes().includes(type) && isSongEligible(song, type, state.game.roomSettings);
        const number = type.key === "INS" ? "" : song.number ?? "";
        const played = state.game.playedSongs[annId]?.has(song.annSongId);
        const title = escapeText(song.songEntry?.name ?? "");
        const artist = escapeText(song.songEntry?.artist?.name ?? "");
        const rowAttributes = eligible ? "" : ' class="amqbrp-dim" title="Not playable with the room settings"';
        return `
<tr${rowAttributes}>
    <td><b>${type.label}${number}</b></td>
    <td title="${title}">${title}</td>
    <td class="amqbrp-dim" title="${artist}">${artist}</td>
    <td>${played ? '<i class="fa fa-check" title="Played" aria-hidden="true"></i>' : ""}</td>
</tr>`;
    }

    function songLabelsTemplate(annId) {
        const counts = songCounts(annId);
        if (!counts) return "";
        return counts.map((count) => `<span class="label ${countLabelClass(count)}" title="${countTitle(count)}">${count.type.label} ${count.remaining}</span>`).join("");
    }

    function labelGroupTemplate(group) {
        const numbered = group.length > 1;
        const items = group.map((entry, index) => labelItemTemplate(entry, numbered ? index + 1 : null)).join("");
        return `<ul class="amqbrp-label${numbered ? " amqbrp-cluster" : ""}">${items}</ul>`;
    }

    function labelItemTemplate({ key, tileObject }, index) {
        const { annId, names } = tileObject;
        const name = escapeText(animeName(annId, names));
        const status = state.settings.colorByStatus && listStatus(annId);
        const counts = state.settings.showSongCounts ? songCountText(annId) : "";
        return `
<li class="${status ? `amqbrp-tint-${status}` : ""}" data-key="${key}" title="${name}">
    ${index ? `<span class="amqbrp-chip">${index}</span>` : ""}
    <div class="amqbrp-label-text">
        <div class="amqbrp-label-line">${typeBadgeTemplate(annId)}${name}</div>
        ${counts ? `<div class="amqbrp-label-line amqbrp-label-counts">${counts}</div>` : ""}
    </div>
</li>`;
    }

    function typeBadgeTemplate(annId) {
        if (!state.settings.showType) return "";
        const text = categoryText(getAnime(annId), true);
        return text ? `<span class="amqbrp-type">${escapeText(text)}</span>` : "";
    }

    function statusBarTemplate(annId) {
        const status = listStatus(annId);
        return status ? `<span class="amqbrp-status-bar amqbrp-status-${status}" title="${CONFIG.statusNames[status]}"></span>` : "";
    }

    function ownerBadgeTemplate(annId) {
        if (isPicked(annId)) return '<span class="label label-success">Yours</span>';
        const imported = state.game.imported.find((item) => item.annId === annId);
        return imported ? `<span class="label label-info" title="Imported">${escapeText(imported.from)}</span>` : "";
    }

    function teammateMarkersTemplate(key, short) {
        const names = teammatesAt(key);
        if (!names.length) return "";
        const markers = names.map((name) => `<span class="amqbrp-mate" title="${escapeText(name)}">${escapeText(short ? name.charAt(0).toUpperCase() : name)}</span>`);
        // a span: the native .brTile > div rule is the tile's hover veil and would hide the markers
        return `<span class="amqbrp-mates">${markers.join("")}</span>`;
    }

    function nameLineTemplate(name, extras, { action, hint } = {}) {
        const title = escapeText(hint ? `${name} (${hint})` : name);
        const actionAttribute = action ? ` data-action="${action}"` : "";
        return `<div class="amqbrp-name-line"><span class="amqbrp-name"${actionAttribute} title="${title}">${escapeText(name)}</span>${extras}</div>`;
    }

    function styleTemplate() {
        const { width: minWidth, height: minHeight } = CONFIG.windowMinSize;
        return `
#amqbrp-window { top: 0; left: 0; width: 620px; height: 440px; min-width: ${minWidth}px; min-height: ${minHeight}px; }
#amqbrp-window .floatingWindowInner { height: 100%; }
#amqbrp-window .floatingWindowContent { height: calc(100% - 61px); padding-bottom: 0; }
#amqbrp-window .floatingWindowHeader { user-select: none; }
#amqbrp-timer { position: absolute; left: 14px; top: 0; height: 100%; display: flex; align-items: center; gap: 6px; font-size: 18px; }
.amqbrp-resize { position: absolute; z-index: 10; }
#amqbrp-window .close { position: relative; z-index: 11; }
.amqbrp-resize-n, .amqbrp-resize-s { left: 12px; right: 12px; height: 6px; cursor: ns-resize; }
.amqbrp-resize-e, .amqbrp-resize-w { top: 12px; bottom: 12px; width: 6px; cursor: ew-resize; }
.amqbrp-resize-ne, .amqbrp-resize-nw, .amqbrp-resize-sw { width: 12px; height: 12px; }
.amqbrp-resize-n, .amqbrp-resize-ne, .amqbrp-resize-nw { top: 0; }
.amqbrp-resize-s, .amqbrp-resize-sw { bottom: 0; }
.amqbrp-resize-e, .amqbrp-resize-ne { right: 0; }
.amqbrp-resize-w, .amqbrp-resize-nw, .amqbrp-resize-sw { left: 0; }
.amqbrp-resize-ne, .amqbrp-resize-sw { cursor: nesw-resize; }
.amqbrp-resize-nw { cursor: nwse-resize; }
.amqbrp-tab-count:not(:empty) { margin-left: 6px; opacity: 0.7; }
.amqbrp-panel { display: flex; flex-direction: column; height: 100%; }
.amqbrp-toolbar { display: flex; align-items: center; gap: 10px; padding: 6px 12px; min-height: 42px; }
.amqbrp-toolbar .form-control { width: 200px; min-width: 90px; flex-shrink: 1; }
.amqbrp-toolbar .amqbrp-option { margin: 0; white-space: nowrap; }
.amqbrp-summary { margin-left: auto; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; opacity: 0.8; }
.amqbrp-scroll { flex: 1; min-height: 60px; overflow: auto; }
.amqbrp-empty { flex: 1; display: flex; align-items: center; justify-content: center; padding: 20px; text-align: center; font-size: 18px; opacity: 0.8; }
.amqbrp-details { flex: 0 1 auto; max-height: 45%; min-height: 0; overflow: auto; }
.amqbrp-table { width: 100%; table-layout: fixed; }
.amqbrp-table th, .amqbrp-table td { padding: 3px 8px; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.amqbrp-table th[data-sort] { cursor: pointer; }
.amqbrp-table td.amqbrp-name-cell { position: relative; padding-left: 14px; }
.amqbrp-table .amqbrp-name-line { display: flex; align-items: center; width: auto; min-width: 0; max-width: 100%; padding: 0; }
.amqbrp-name-line > .amqbrp-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.amqbrp-name-line > :not(.amqbrp-name) { flex-shrink: 0; margin-left: 6px; }
.amqbrp-name-line > .label { max-width: 45%; overflow: hidden; text-overflow: ellipsis; }
.amqbrp-name[data-action] { cursor: pointer; }
.amqbrp-selected .amqbrp-name { font-weight: bold; }
.amqbrp-table tr.amqbrp-hidden { opacity: 0.45; }
.amqbrp-songs .label { display: inline-block; min-width: 40px; margin-right: 4px; }
.amqbrp-actions { text-align: right; }
.amqbrp-actions .fa { margin-left: 12px; cursor: pointer; opacity: 0.7; }
.amqbrp-actions .fa:hover, .amqbrp-selected .amqbrp-actions [data-action='songs'] { opacity: 1; }
.amqbrp-dim { opacity: 0.45; }
.amqbrp-form { height: 100%; padding: 4px 18px 12px; overflow: auto; }
.amqbrp-form h4 { margin: 12px 0 6px; }
.amqbrp-form-row { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.amqbrp-form-row .form-control { flex: 1; }
.amqbrp-form-row #amqbrp-clear-imported { margin-left: auto; }
.amqbrp-hint { margin: 0 0 6px; opacity: 0.7; }
.amqbrp-option { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.amqbrp-option > label { margin: 0; font-weight: normal; cursor: pointer; }
.amqbrp-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; }
.amqbrp-legend-item { position: relative; padding-left: 12px; }
.amqbrp-status-bar { position: absolute; left: 3px; top: 3px; bottom: 3px; width: 4px; }
#amqbrp-map-labels { position: absolute; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; }
.amqbrp-label { position: absolute; width: max-content; text-align: left; max-width: 180px; margin: 0; padding: 0; list-style: none; font-size: 12px; line-height: 16px; border-radius: 4px; overflow: hidden; pointer-events: auto; user-select: none; }
.amqbrp-cluster { max-width: 220px; }
.amqbrp-label > li { display: flex; align-items: center; gap: 6px; padding: 3px 8px 3px 6px; cursor: pointer; }
.amqbrp-label-text { min-width: 0; }
.amqbrp-label-line { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.amqbrp-label-counts { font-size: 11px; opacity: 0.7; }
.amqbrp-label .amqbrp-type { display: inline-block; margin-right: 5px; padding: 0 4px; border-radius: 3px; font-size: 10px; line-height: 14px; letter-spacing: 0.3px; vertical-align: 1px; }
.amqbrp-chip { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; width: 16px; height: 16px; border-radius: 50%; font-size: 10px; font-weight: bold; line-height: 1; }
.brShowEntry > .amqbrp-chip { position: absolute; top: -8px; right: -9px; width: 15px; height: 15px; pointer-events: none; }
.brShowEntry:hover, .brShowEntry.amqbrp-linked, .brMapObject.amqbrp-highlight { z-index: 3; }
.brShowEntry.amqbrp-linked > i { transform: scale(1.2); }
.brMapObject.amqbrp-highlight > i { animation: amqbrp-pulse 0.4s ease-in-out 6 alternate; }
@keyframes amqbrp-pulse { to { transform: scale(1.8); } }
.amqbrp-type { margin-right: 4px; font-weight: bold; }
#brCollectedList > li > .amqbrp-type { margin-left: 2px; }
#brMapContent.amqbrp-show-counts .brTile > h2 { opacity: 0.7; }
#brMapContent .brTile.amqbrp-visited > div { opacity: 0.15; }
#brMapContent .brTile.amqbrp-visited:hover > div { opacity: 0.35; }
#amqbrp-side { margin-top: 20px; padding-bottom: 12px; }
#amqbrp-side-open { margin-top: 4px; }
#amqbrp-minimap { position: relative; width: 100%; aspect-ratio: 1; margin-top: 4px; }
#amqbrp-minimap .brTile { cursor: default; }
#amqbrp-minimap .brTile > h2 { font-size: 14px; }
#amqbrp-minimap .brTile:hover > div { opacity: 0; }
#amqbrp-minimap .brTile.amqbrp-visited > div { opacity: 0.3; }
#amqbrp-minimap .brTile.amqbrp-current > div { opacity: 0.85; }
#amqbrp-minimap.amqbrp-show-counts .brTile > h2 { opacity: 0.8; }
.brTile > .amqbrp-tile-name { position: absolute; top: 3px; left: 5px; font-size: 11px; line-height: 1; opacity: 0.6; pointer-events: none; }
.amqbrp-mates { position: absolute; left: 2px; right: 2px; bottom: 3px; display: flex; flex-wrap: wrap; justify-content: center; gap: 2px; pointer-events: none; }
.amqbrp-mate { max-width: 100%; padding: 0 5px; border-radius: 8px; font-size: 11px; line-height: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#amqbrp-minimap .amqbrp-mates { top: 0; bottom: 0; left: 0; right: 0; align-items: center; align-content: center; }
#amqbrp-minimap .amqbrp-mate { width: 13px; height: 13px; padding: 0; border-radius: 50%; font-size: 9px; font-weight: bold; line-height: 13px; text-align: center; }
.brTile.amqbrp-team-visited { outline-offset: -5px; }
#amqbrp-minimap .brTile.amqbrp-team-visited { outline-offset: -3px; }
#amqbrp-qp-button { width: 30px; height: 100%; }
${mapLabelStyleTemplate()}
${colorStyleTemplate()}`;
    }

    function mapLabelStyleTemplate() {
        const colors = CONFIG.mapLabelColors;
        return `
.amqbrp-label { background-color: ${colors.background}; color: ${colors.text}; box-shadow: 0 1px 4px ${colors.shadow}; }
.amqbrp-label > li { border-left: 3px solid transparent; }
.amqbrp-label > li + li { border-top: 1px solid ${colors.divider}; }
.amqbrp-label > li:hover, .amqbrp-label > li.amqbrp-linked { box-shadow: inset 0 0 0 1px ${colors.hover}; }
.amqbrp-label .amqbrp-type { background-color: ${colors.tag}; }
.amqbrp-chip { background-color: ${colors.chip}; color: ${colors.chipText}; }
.brShowEntry > .amqbrp-chip { box-shadow: 0 0 0 1px ${colors.tintBase}; }
.brShowEntry.amqbrp-linked { outline: 2px solid ${colors.hover}; outline-offset: 3px; }`;
    }

    function colorStyleTemplate() {
        const rules = Object.entries(CONFIG.statusColors).map(([id, color]) => `
.brShowEntry.amqbrp-status-${id} { box-shadow: 0 0 0 2px ${color}; }
.brShowEntry.active.amqbrp-status-${id} { box-shadow: 0 0 0 2px ${color}, 0 0 8px 3px ${CONFIG.mapLabelColors.activeGlow}; }
li.amqbrp-status-${id} { border-left: 3px solid ${color}; }
.amqbrp-label > li.amqbrp-tint-${id} { background-color: ${mixColors(color, CONFIG.mapLabelColors.tintBase, CONFIG.labelTintMix)}; border-left-color: ${color}; }
.amqbrp-status-bar.amqbrp-status-${id} { background-color: ${color}; }`);
        return `${rules.join("")}
.amqbrp-table tr.amqbrp-imported:not(:hover) { background-color: ${CONFIG.importedRowTint}; }
.amqbrp-table tr.amqbrp-other:not(:hover) { background-color: ${CONFIG.otherRowTint}; }
.amqbrp-mate { background-color: ${CONFIG.teamColor}; color: ${CONFIG.mapLabelColors.text}; box-shadow: 0 0 0 1px ${CONFIG.mapLabelColors.tintBase}; }
.brTileGate > i.amqbrp-team-exit { color: ${CONFIG.teamColor}; }
.brTile.amqbrp-team-visited { outline: 1px dashed ${CONFIG.teamColor}; }
#amqbrp-minimap { background-color: ${CONFIG.minimapBackground}; }`;
    }

    function injectStyle() {
        const style = document.createElement("style");
        style.id = "amqbrp-style";
        style.textContent = styleTemplate();
        document.head.appendChild(style);
    }

    function createGameState(active) {
        return {
            active,
            phase: "idle",
            roomSettings: null,
            tileId: null,
            visited: new Set(),
            tileCounts: {},
            tileCountsReceived: false,
            tileObjects: new Map(),
            picked: [],
            imported: [],
            hidden: new Set(),
            playedSongs: {},
            others: new Map(),
            teammates: {},
            teammateVisited: new Set(),
            lastPositionMessage: null,
        };
    }

    function tileRows() {
        const rows = [];
        state.game.tileObjects.forEach((object) => {
            if (!object.store) {
                rows.push({ ...object, inStore: false });
                return;
            }
            (object.contents ?? []).forEach((content) => rows.push({ ...content, x: object.x, y: object.y, inStore: true }));
        });
        return rows.sort((a, b) => compareText(animeName(a.annId, a.names), animeName(b.annId, b.names)));
    }

    function tileMessage(rows) {
        if (!state.game.active) return "Join a Battle Royale to see the shows around you.";
        if (state.game.phase !== "looting") return "The looting phase is over.";
        if (!state.game.tileId) return "Pick a tile on the map to list its shows.";
        if (!rows.length && !unopenedStoreCount()) return "No shows left on this tile.";
        return null;
    }

    function tileSummary(rows) {
        const stores = unopenedStoreCount();
        const { x, y } = state.game.tileId;
        const storeText = stores ? ` · ${plural(stores, "unopened data store")}` : "";
        const mates = state.settings.shareTeamPosition ? teammatesAt(tileKey(x, y)) : [];
        const mateText = mates.length ? ` · With ${mates.join(", ")}` : "";
        return `Tile ${tileName(x, y)} · ${plural(rows.length, "show")}${storeText}${mateText}`;
    }

    function unopenedStoreCount() {
        return [...state.game.tileObjects.values()].filter((object) => object.store && !object.contents).length;
    }

    function pickedItems(filtered) {
        const mine = state.game.picked.map((pick) => ({ ...pick, kind: "mine", from: [] }));
        const imported = state.game.imported.filter((item) => !isPicked(item.annId)).map((item) => ({ annId: item.annId, names: null, kind: "imported", from: [item.from] }));
        const items = [...mine, ...imported, ...otherItems()];
        if (!filtered) return items;
        return items.filter((item) => state.showHidden || !isPickHidden(item.annId)).filter(matchesPickedSearch).sort(comparePickedItems);
    }

    function otherItems() {
        if (!state.settings.trackOtherShows) return [];
        return [...state.game.others.values()].filter((item) => !isListed(item.annId)).map((item) => ({ ...item, kind: "other" }));
    }

    function isPickHidden(annId) {
        return state.game.hidden.has(annId) || (state.settings.hideFinishedShows && isExhausted(annId));
    }

    // only shows that already played can run out: a show with no playable song from the start stays listed
    function isExhausted(annId) {
        const counts = songCounts(annId);
        return Boolean(counts && state.game.playedSongs[annId]) && counts.every((count) => count.remaining === 0);
    }

    function isRemovable(item) {
        return item.kind !== "mine" || canDrop() || state.game.phase !== "looting";
    }

    function removeTitle(item) {
        if (item.kind === "imported") return "Remove from the list";
        return item.kind === "mine" && state.game.phase === "looting" ? "Drop from your inventory" : "Hide from the list";
    }

    function matchesPickedSearch(item) {
        if (!state.pickedSearch) return true;
        const names = getAnime(item.annId)?.searchNames ?? [];
        return [animeName(item.annId, item.names).toLowerCase(), ...names].some((name) => name.includes(state.pickedSearch));
    }

    function comparePickedItems(a, b) {
        if (state.pickedSort === "songs") return remainingSongs(b.annId) - remainingSongs(a.annId);
        return compareText(animeName(a.annId, a.names), animeName(b.annId, b.names));
    }

    function pickedMessage(items, all) {
        if (items.length) return null;
        if (!all.length) return "Shows you collect or import appear here.";
        if (all.every((item) => isPickHidden(item.annId))) return "Every show is hidden.";
        return "No show matches your search.";
    }

    function pickedSummary(all) {
        const visible = all.filter((item) => !isPickHidden(item.annId));
        const totals = enabledSongTypes().map((type) => {
            const left = visible.reduce((sum, item) => sum + (songCounts(item.annId)?.find((count) => count.type === type)?.remaining ?? 0), 0);
            return `${left} ${type.label}`;
        });
        return `${plural(visible.length, "show")} · ${totals.join(" · ")} left`;
    }

    function songsColumnWidth() {
        const { songLabel, songPadding } = CONFIG.columnWidths;
        return Math.max(enabledSongTypes().length, 1) * songLabel + songPadding;
    }

    function importSummary() {
        const count = state.game.imported.length;
        return count ? `${plural(count, "imported show")} in your list` : "No imported shows";
    }

    function songCounts(annId) {
        const anime = getAnime(annId);
        if (!anime?.songs) return null;
        const played = state.game.playedSongs[annId];
        const locked = Boolean(played) && state.game.roomSettings?.modifiers?.duplicates === false;
        return enabledSongTypes().map((type) => {
            const eligible = eligibleSongs(anime, type);
            const playedCount = anime.songs[type.key].filter((song) => played?.has(song.annSongId)).length;
            const eligiblePlayed = eligible.filter((song) => played?.has(song.annSongId)).length;
            const remaining = locked ? 0 : eligible.length - eligiblePlayed;
            return { type, total: eligible.length, playedCount, remaining, locked };
        });
    }

    function remainingSongs(annId) {
        return (songCounts(annId) ?? []).reduce((sum, count) => sum + count.remaining, 0);
    }

    function songCountText(annId) {
        const counts = songCounts(annId);
        return counts ? counts.map((count) => `${count.remaining} ${count.type.label}`).join(" · ") : "";
    }

    function countLabelClass(count) {
        if (count.locked || (count.playedCount && !count.remaining)) return "label-danger";
        if (count.playedCount) return "label-warning";
        return count.total ? "label-default" : "label-default amqbrp-dim";
    }

    function countTitle(count) {
        if (count.locked) return "Duplicate shows are off: no other song of this show can play";
        return `${count.remaining} of ${count.total} ${count.type.label} can still play`;
    }

    function enabledSongTypes() {
        const standard = state.game.roomSettings?.songType?.standardValue;
        return CONFIG.songTypes.filter((type) => !standard || standard[type.setting]);
    }

    function eligibleSongs(anime, type) {
        return anime.songs[type.key].filter((song) => isSongEligible(song, type, state.game.roomSettings));
    }

    function isSongEligible(song, type, roomSettings) {
        if (!song.uploaded) return false;
        if (!roomSettings) return true;
        if (song.rebroadcast && !roomSettings.modifiers?.rebroadcastSongs) return false;
        if (song.dub && !roomSettings.modifiers?.dubSongs) return false;
        const category = CONFIG.songCategories[song.songEntry?.category];
        return !category || roomSettings[type.categories]?.[category] !== false;
    }

    function getAnime(annId) {
        if (typeof libraryCacheHandler === "undefined") return null;
        return libraryCacheHandler.getCachedAnime(annId) ?? null;
    }

    function listStatus(annId) {
        if (typeof libraryCacheHandler === "undefined") return null;
        const status = libraryCacheHandler.animeListMapCache?.[annId];
        return CONFIG.statusColors[status] ? status : null;
    }

    function animeName(annId, names) {
        if (names?.eng || names?.jap) return pickName(names);
        return getAnime(annId)?.mainName ?? `ANN ${annId}`;
    }

    function pickName({ eng, jap }) {
        if (!eng) return jap;
        if (!jap) return eng;
        return options.useRomajiNames ? jap : eng;
    }

    function findNames(annId) {
        const tileObject = [...state.game.tileObjects.values()].find((object) => object.annId === annId);
        return tileObject?.names ?? state.game.picked.find((pick) => pick.annId === annId)?.names ?? state.game.others.get(annId)?.names ?? null;
    }

    function categoryText(anime, short = false) {
        const { name, number } = anime?.category ?? {};
        if (!name) return "";
        const typeKey = name.toLowerCase().replace(/ /g, "_");
        const base = (short && CONFIG.categoryShortNames[typeKey]) || translatedTypeName(name);
        // the master list sends numbers as strings like "2.0"
        const value = Number(number);
        if (!number || Number.isNaN(value)) return base;
        return base.length === 1 ? `${base}${value}` : `${base} ${value}`;
    }

    // the master list mixes cases ("Movie", "movie"): the client's own type translation normalizes and localizes it
    function translatedTypeName(name) {
        if (typeof localizationHandler === "undefined") return name;
        return localizationHandler.translate(localizationHandler.convertCategoryToBaseKey(name));
    }

    function rectsOverlap(a, b) {
        if (!a.width || !b.width) return false;
        const gap = CONFIG.labelGap;
        return a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;
    }

    function resizeAxis(direction, start, size, delta, minSize, viewportSize) {
        if (direction > 0) return { start, size: clamp(size + delta, minSize, viewportSize - start) };
        if (direction < 0) {
            const end = start + size;
            const newStart = clamp(start + delta, 0, end - minSize);
            return { start: newStart, size: end - newStart };
        }
        return { start, size };
    }

    function clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    function mapObjectByKey(key) {
        const [x, y] = String(key).split(",");
        return battleRoyal?.map?.mapObjects?.[x]?.[y] ?? null;
    }

    // native show entries read info.annId, but the server sends info.id: match them to the spawn payload by position
    function forEachMapObject(map, callback) {
        Object.entries(map.mapObjects).forEach(([x, column]) => {
            Object.entries(column).forEach(([y, object]) => callback(object, tileKey(x, y)));
        });
    }

    function statusClassList() {
        return Object.keys(CONFIG.statusColors).map((id) => `amqbrp-status-${id}`).join(" ");
    }

    function isPicked(annId) {
        return state.game.picked.some((pick) => pick.annId === annId);
    }

    function isImported(annId) {
        return state.game.imported.some((item) => item.annId === annId);
    }

    function isListed(annId) {
        return isPicked(annId) || isImported(annId);
    }

    function lootedBy(players = []) {
        return players
            .filter((player) => player.looted || player.listStatus === LIST_STATUS.LOOTED)
            .map((player) => quiz.players?.[player.gamePlayerId])
            .filter((player) => player && !player.isSelf)
            .map((player) => player.name);
    }

    function isTeamVisited(key) {
        return state.settings.shareTeamPosition && state.game.teammateVisited.has(key);
    }

    function teammatesAt(key) {
        return Object.entries(state.game.teammates).filter(([, at]) => at === key).map(([name]) => name);
    }

    function myAnnIds() {
        syncPickedFromCollection();
        return state.game.picked.map((pick) => pick.annId);
    }

    function canAnswer() {
        return state.game.phase === "quiz" && Boolean(quiz?.inQuiz) && !quiz.isSpectator;
    }

    function canDrop() {
        return state.game.phase === "looting" && !battleRoyal?.isSpectator && state.game.roomSettings?.modifiers?.lootDropping !== false;
    }

    function isTeamChatAvailable() {
        return Boolean(gameChat?.getTeamChatToggleSwitchActive?.());
    }

    function buildShareCodes(annIds, maxLength) {
        const codes = [];
        let parts = [];
        annIds.forEach((annId) => {
            const part = annId.toString(36);
            if (parts.length && shareCode([...parts, part]).length > maxLength) {
                codes.push(shareCode(parts));
                parts = [];
            }
            parts.push(part);
        });
        if (parts.length) codes.push(shareCode(parts));
        return codes;
    }

    function shareCode(parts) {
        return CONFIG.shareCodePrefix + parts.join(".");
    }

    function parseShareCodes(text) {
        return [...String(text ?? "").matchAll(CONFIG.shareCodePattern)]
            .flatMap((match) => match[1].split("."))
            .map((part) => parseInt(part, 36))
            .filter((annId) => Number.isInteger(annId) && annId > 0);
    }

    function panel(id) {
        return $(`#amqbrp-window [data-panel='${id}']`);
    }

    function tileKey(x, y) {
        return `${x},${y}`;
    }

    function tileName(x, y) {
        return `${String.fromCharCode(65 + Number(x))}${Number(y) + 1}`;
    }

    function compareText(a, b) {
        return String(a).localeCompare(String(b));
    }

    function plural(count, word) {
        return `${count} ${word}${count === 1 ? "" : "s"}`;
    }

    // a solid blend keeps label text sharp: a translucent tint lets the map show through the letters
    function mixColors(color, baseColor, ratio) {
        const channels = (hex) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
        const base = channels(baseColor);
        const mixed = channels(color).map((value, index) => Math.round(value * ratio + base[index] * (1 - ratio)));
        return `rgb(${mixed.join(", ")})`;
    }

    function escapeText(text) {
        const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
        return String(text ?? "").replace(/[&<>"']/g, (character) => entities[character]);
    }

    // native BR listeners are bound when the view opens, after ours: wait for them to draw before decorating
    function afterNativeRender(callback) {
        setTimeout(guard(callback), 0);
    }

    function loadSettings() {
        try {
            const saved = JSON.parse(localStorage.getItem(CONFIG.storageKey)) ?? {};
            return { ...CONFIG.defaultSettings, ...saved };
        } catch (error) {
            logError("could not read settings", error);
            return { ...CONFIG.defaultSettings };
        }
    }

    function saveSettings() {
        localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.settings));
    }

    function saveWindowGeometry(geometry) {
        state.settings.window = { ...state.settings.window, ...geometry };
        clearTimeout(state.saveTimeout);
        state.saveTimeout = setTimeout(saveSettings, CONFIG.saveDelay);
    }

    function guard(handler) {
        return (...args) => {
            try {
                return handler(...args);
            } catch (error) {
                logError(error);
            }
        };
    }

    const log = (...args) => CONFIG.debug && console.log(CONFIG.logPrefix, ...args);
    const logError = (...args) => console.error(CONFIG.logPrefix, ...args);

    const loadCheck = setInterval(() => {
        if (!document.querySelector("#loadingScreen.hidden")) return;
        clearInterval(loadCheck);
        guard(init)();
    }, 500);
})();
