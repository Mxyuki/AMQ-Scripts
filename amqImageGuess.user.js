// ==UserScript==
// @name         AMQ Image Guess
// @namespace    https://github.com/Mxyuki
// @version      1.4.0
// @description  Image Guess game mode: guess the anime from still images of its video while the song stays muted.
// @homepageURL  https://github.com/Mxyuki/AMQ-Scripts/blob/main/amqImageGuess.user.js
// @updateURL    https://github.com/Mxyuki/AMQ-Scripts/raw/refs/heads/main/amqImageGuess.user.js
// @downloadURL  https://github.com/Mxyuki/AMQ-Scripts/raw/refs/heads/main/amqImageGuess.user.js
// @match        https://animemusicquiz.com/*
// @grant        none
// ==/UserScript==

"use strict";

(() => {
    if (typeof Listener === "undefined") return;

    const CONFIG = {
        debug: false,
        logPrefix: "[AMQ ImageGuess]",
        version: typeof GM_info === "undefined" ? "dev" : GM_info.script.version,
        scriptUrl: "https://github.com/Mxyuki/AMQ-Scripts/blob/main/amqImageGuess.user.js",
        storageKey: "amqImageGuess.settings",
        modeName: "Image Guess",
        roomPrefix: "[IG]",
        roomNameMaxLength: 20,
        roomBadgeText: "IG",
        configMessagePattern:
            /^\[IG\] (\d+) images?, (?:every (\d+)s|all at once), (?:random moments (\d+)-(\d+)|moments ([\d/]+))%$/,
        checkMessagePattern: /^\[IG\] This room plays Image Guess v(\S+?):/,
        replyMessagePattern: /^\[IG\] I have Image Guess v(\S+)$/,
        pinMessagePattern: /^This room plays Image Guess, get the script: /,
        rankedGameMode: "Ranked",
        directMessageMaxLength: 92,
        directMessageIntervalMs: 1000,
        memberCheckDelayMs: 1500,
        memberCheckTimeoutMs: 5000,
        moveAttempts: 3,
        moveRetryMs: 2000,
        startMoveTimeoutMs: 3000,
        startMovePollMs: 200,
        pinDelayMs: 1000,
        guessTime: { min: 1, max: 75, nativeMax: 60, default: 20 },
        imageCount: { min: 1, max: 10 },
        interval: { min: 0, max: 30 },
        momentRange: { min: 0, max: 100 },
        minMomentGap: 3,
        frameResolutions: [720, 480],
        frameMaxWidth: 1280,
        frameEndMarginSeconds: 0.1,
        defaultAspect: 16 / 9,
        metadataTimeoutMs: 15000,
        seekTimeoutMs: 10000,
        announceDelayMs: 800,
        spectatorAnnounceCooldownMs: 20000,
        resizeDelayMs: 150,
        cellGapPx: 4,
        timerBandPx: 30,
        zoomMarginPx: 20,
        zoomWheelFactor: 1.25,
        zoomMaxScale: 6,
        defaults: {
            enabled: false,
            config: {
                imageCount: 4,
                interval: 3,
                randomMoments: true,
                randomRange: [5, 95],
                fixedMoments: [20, 40, 60, 80],
            },
        },
        selectors: {
            hostModal: "#mhHostModal",
            hostButton: "#mhHostButton",
            previewButtons: "#mhRoomTilePreviewButtons",
            settingsScroll: "#mhMainContainerInner",
            quizSettings: "#mhQuizSettings",
            lastSettingsSection: "#mhAnimeSettings",
            roomNameInput: "#mhRoomNameInput",
            nativeGuessTime: "#mhPlayLength",
            nativeExtraGuessTime: "#mhExtraGuessTime",
            videoHider: "#qpVideoHider",
            hiderText: "#qpHiderText",
            extraTimeCounter: "#qpExtraTimeCounter",
            quizPage: "#quizPage",
            roomContainer: "#rbRoomContainer",
            lobbyRoomName: "#lobbyRoomName",
            roomNames: ".rbrRoomName, #lobbyRoomName",
        },
        text: {
            modeHelp:
                "Guess the anime from still images of its video instead of the song. The song stays muted until the answer is shown. Every player needs the Image Guess script.",
            guessTimeHelp: "Time to answer. Image Guess merges Guess Time and Extra Guess Time into one slider.",
            imageCountHelp: "How many images each song shows.",
            intervalHelp: "Seconds between two images. 0 shows every image at the start.",
            momentsHelp:
                "Where in the song the images are taken. Drag the handles (at least 3% apart), or turn on Random to pick them inside a range. Random moments are the same for every player.",
            unknownConfig: "The host shares the image settings when the game starts.",
            noVideo: "No video for this song, the song plays instead.",
            nameTooLongTitle: "Room Name Too Long",
            nameTooLong: "Image Guess room names can have up to 16 characters.",
            pinMessage: (url) => `This room plays Image Guess, get the script: ${url}`,
            checkMessage: (version) =>
                `[IG] This room plays Image Guess v${version}: get the script from the pinned chat message`,
            replyMessage: (version) => `[IG] I have Image Guess v${version}`,
            updateMessage: (version, url) => `[IG] Update to v${version}: ${url}`,
            updateMessageShort: (version) =>
                `[IG] Update Image Guess to v${version} to play here, link in the pinned chat message`,
            passedCheck: "Image Guess check passed",
            passedCount: "Players who passed the Image Guess check",
            startCheckTitle: "Image Guess Check",
            startCheckMessage: (names) =>
                `${names.join(", ")} did not pass the Image Guess check yet. Move them to spectators and start, or wait for the check?`,
            startCheckAccept: "Move and Start",
            startCheckWait: "Wait",
            moveFailed: (names) => `Could not move ${names.join(", ")} to spectators.`,
            newerVersionMessage: (hostVersion, version) =>
                `[IG] The host has Image Guess v${hostVersion}, you have v${version}: versions must match to play`,
        },
    };

    const state = {
        saved: null,
        roomConfig: null,
        soloIg: false,
        hostName: null,
        lastAnnouncedMessage: null,
        lastSpectatorAnnounce: 0,
        rankedRoom: false,
        pinPending: false,
        pinnedMessage: null,
        members: new Map(),
        directMessageQueue: [],
        directMessageTimer: null,
        jobs: new Map(),
        round: null,
        resizeTimer: null,
        zoomIndex: null,
        zoomView: { scale: 1, x: 0, y: 0 },
        ui: {
            enabled: false,
            hasConfig: true,
            fixedMoments: [],
            dragIndex: null,
            guessTime: null,
            guessTimeRange: null,
            guessTimeRandom: null,
            imageCount: null,
            interval: null,
            momentsRange: null,
            momentsRandom: null,
        },
    };

    const log = (...args) => CONFIG.debug && console.log(CONFIG.logPrefix, ...args);
    const logError = (...args) => console.error(CONFIG.logPrefix, ...args);

    function init() {
        state.saved = loadSavedSettings();
        // independent parts: one failing must not take the others down
        const parts = [injectStyle, buildSettingsUI, buildStage, buildPassedCountBar, wrapHostModal, wrapLobby, wrapDirectMessages, observeRoomNames, bindListeners];
        parts.forEach((part) => guard(part)());
        log("ready", CONFIG.version);
    }

    function bindListeners() {
        const roomEntryHandlers = {
            "Host Game": onHostGame,
            "Join Game": onJoinRoom,
            "Spectate Game": onJoinRoom,
        };
        const handlers = {
            "Host Promotion": onHostPromotion,
            "New Player": onNewPlayer,
            "New Spectator": onNewSpectator,
            "Spectator Change To Player": onSpectatorChangeToPlayer,
            "Player Left": onPlayerLeft,
            "Spectator Left": onSpectatorLeft,
            "Room Settings Changed": onRoomSettingsChanged,
            "Game Starting": onGameStarting,
            "quiz over": onQuizOver,
            "Game Chat Message": onChatMessage,
            "game chat update": onChatUpdate,
            "pin chat message": onPinChatMessage,
            "remove pinned message": onRemovePinnedMessage,
            "chat message": onDirectMessage,
            "play next song": onPlayNextSong,
        };
        // the client binds its quiz listeners when the quiz view opens, after ours: defer what needs its result
        const deferredHandlers = {
            "quiz next video info": onNextVideoInfo,
            "play next song": onSongStarted,
            "answer results": onAnswerResults,
            "quiz tiny video hint": onVideoHint,
            "quiz blur video hint": onVideoHint,
        };
        Object.entries(roomEntryHandlers).forEach(([event, handler]) => new Listener(event, guard(handler)).bindListener());
        Object.entries(handlers).forEach(([event, handler]) => new Listener(event, guard(unlessRanked(handler))).bindListener());
        Object.entries(deferredHandlers).forEach(([event, handler]) => new Listener(event, defer(unlessRanked(handler))).bindListener());
    }

    function wrapHostModal() {
        const originalGetSettings = HostModal.prototype.getSettings;
        HostModal.prototype.getSettings = function (...args) {
            const settings = originalGetSettings.apply(this, args);
            try {
                return adjustSettings(settings, args[0]);
            } catch (error) {
                logError("could not apply Image Guess settings", error);
                return settings;
            }
        };
        const originalUpdateSetting = HostModal.prototype.updateSetting;
        HostModal.prototype.updateSetting = function (...args) {
            originalUpdateSetting.apply(this, args);
            guard(onHostModalSettingUpdated)(...args);
        };
    }

    function onHostGame(payload) {
        resetRoomState(false);
        state.rankedRoom = false;
        state.hostName = payload?.hostName ?? selfName;
        setTimeout(guard(() => isIgHost() && sendPinMessage()), CONFIG.pinDelayMs);
    }

    function onJoinRoom(payload) {
        if (!payload || payload.error) return;
        resetRoomState(true);
        // stays set until the player hosts or joins another room, even after leaving this one
        state.rankedRoom = payload.settings?.gameMode === CONFIG.rankedGameMode;
        if (state.rankedRoom) return;
        state.hostName = payload.hostName ?? null;
        state.pinnedMessage = payload.pinnedMessage?.message ?? null;
    }

    function onPinChatMessage(payload) {
        state.pinnedMessage = payload?.message ?? null;
    }

    function onRemovePinnedMessage() {
        state.pinnedMessage = null;
    }

    function onHostPromotion(payload) {
        setHostName(payload?.newHost);
    }

    function onNewPlayer(player) {
        onMemberJoined(player?.name);
    }

    function onNewSpectator(spectator) {
        onMemberJoined(spectator?.name);
        if (!quiz.inQuiz || !quiz.isHost || quiz.soloMode || !isIgActive()) return;
        if (Date.now() - state.lastSpectatorAnnounce < CONFIG.spectatorAnnounceCooldownMs) return;
        state.lastSpectatorAnnounce = Date.now();
        announceConfig(true);
    }

    function onSpectatorChangeToPlayer(player) {
        setTimeout(guard(() => checkMember(player?.name)), 0);
    }

    function onPlayerLeft(payload) {
        onMemberLeft(payload?.player?.name);
        setHostName(payload?.newHost);
    }

    function onSpectatorLeft(payload) {
        onMemberLeft(payload?.spectator);
        setHostName(payload?.newHost);
    }

    function onRoomSettingsChanged(payload) {
        const changes = payload?.changes;
        if (!changes || !("roomName" in changes)) return;
        // runs before the lobby applies the change, so lobby.settings still has the old name
        const wasIgRoom = isIgRoomName(lobby.settings?.roomName);
        if (isIgRoomName(changes.roomName)) {
            if (!wasIgRoom) setTimeout(guard(onRoomBecameIg), 0);
            return;
        }
        if (!lobby.isHost) state.roomConfig = null;
        if (wasIgRoom && lobby.isHost) removeScriptPin();
        resetMembers();
    }

    function onRoomBecameIg() {
        scheduleCheckRender();
        if (!isIgHost()) return;
        sendPinMessage();
        checkRoomMembers();
    }

    function onGameStarting() {
        clearRound();
        clearJobs();
        if (!lobby.isHost || lobby.soloMode || !isIgRoomName(lobby.settings?.roomName)) return;
        state.roomConfig = state.roomConfig ?? state.saved.config;
        announceConfig(true);
    }

    function onQuizOver(payload) {
        if (payload?.hostName) state.hostName = payload.hostName;
        clearRound();
        clearJobs();
        // players may have joined from the queue during the game
        setTimeout(guard(checkRoomMembers), CONFIG.memberCheckDelayMs);
    }

    function onChatMessage(payload) {
        pinOwnMessage(payload);
        handleConfigMessage(payload);
    }

    function onDirectMessage(payload) {
        const { sender, message } = payload ?? {};
        if (typeof message !== "string") return;
        const inRoom = lobby?.inLobby || quiz?.inQuiz;
        if (CONFIG.checkMessagePattern.test(message) && inRoom && sender === currentHostName()) {
            queueDirectMessage(sender, CONFIG.text.replyMessage(CONFIG.version));
            return;
        }
        const reply = CONFIG.replyMessagePattern.exec(message);
        if (reply) onMemberReplied(sender, reply[1]);
    }

    // a late reply still counts: a slow connection must not lock out a player who has the script
    function onMemberReplied(name, version) {
        const member = state.members.get(name);
        if (!member?.pending && member?.result !== "missing") return;
        log("member version", name, version);
        if (version === CONFIG.version) {
            settleMember(name, "ok");
            return;
        }
        queueDirectMessage(name, versionMismatchMessage(version));
        settleMember(name, "outdated");
    }

    // the server batches most chat messages, our own included, into "game chat update"
    function onChatUpdate(payload) {
        payload?.messages?.forEach(onChatMessage);
    }

    function handleConfigMessage(chatMessage) {
        const text = chatMessage?.message;
        if (typeof text !== "string" || !text.startsWith(CONFIG.roomPrefix) || chatMessage.teamMessage) return;
        if (chatMessage.sender !== currentHostName()) return;
        const config = parseConfigMessage(text);
        if (!config) return;
        log("config from host", config);
        applyRoomConfig(config);
    }

    function onPlayNextSong() {
        // runs before the client starts the song, so the audio never leaks
        if (isIgActive()) muteUpcomingPlayer();
    }

    function onNextVideoInfo(payload) {
        if (!isIgActive() || !payload?.videoInfo) return;
        startJob(payload.videoInfo);
        pruneJobs();
    }

    function onSongStarted() {
        clearRound();
        if (isIgActive()) startRound(currentJob());
    }

    function onAnswerResults() {
        const job = state.round?.job;
        clearRound();
        if (job) discardJob(job);
    }

    function onVideoHint() {
        hideStage();
    }

    function onHostModalSettingUpdated(setting, change) {
        if (inRankedRoom()) return;
        if (setting === "roomName") applyRoomNameToModal(change);
        if (setting === "guessTime" || setting === "extraGuessTime") syncMergedFromNative();
    }

    function onHostModalShow() {
        const ranked = inRankedRoom();
        $("#amqig-settings").toggleClass("hide", ranked);
        if (ranked) {
            setIgEnabled(false, false);
            return;
        }
        setIgEnabled(igEnabledForModal(), false);
        if (state.ui.enabled) syncMergedFromNative();
        const editable = !$(CONFIG.selectors.quizSettings).hasClass("disabled");
        // the client only disables the sections it knew at startup
        $("#amqig-settings").toggleClass("disabled", !editable);
        let config = state.roomConfig ?? (editable ? state.saved.config : null);
        if (isHostingNewRoom()) config = state.saved.config;
        if (isPreviewMode()) config = null;
        state.ui.hasConfig = Boolean(config);
        if (config) writeUiConfig(config);
        updateSettingsVisibility();
    }

    function startRound(job) {
        if (!job || (job.failed && !hasReadyFrame(job))) {
            fallbackToSong();
            return;
        }
        quizVideoController.muteVideo();
        state.round = { job, shown: 0, timers: [] };
        showStage();
        scheduleReveals(job.positions.length, activeConfig().interval);
    }

    function scheduleReveals(count, interval) {
        for (let shown = 1; shown <= count; shown++) {
            const delay = (shown - 1) * interval * 1000;
            state.round.timers.push(setTimeout(guard(() => revealImages(shown)), delay));
        }
    }

    function revealImages(shown) {
        if (!state.round) return;
        state.round.shown = shown;
        renderGrid();
    }

    function clearRound() {
        state.round?.timers.forEach(clearTimeout);
        state.round = null;
        hideStage();
    }

    function fallbackToSong() {
        clearRound();
        quizVideoController.unmuteVideo();
        gameChat.systemMessage(CONFIG.modeName, CONFIG.text.noVideo);
    }

    function muteUpcomingPlayer() {
        const { moePlayers, nextMoePlayerId } = quizVideoController;
        moePlayers?.[nextMoePlayerId]?.mute();
    }

    function currentJob() {
        const job = state.jobs.get(quizVideoController.getCurrentSongId());
        if (job && job.configKey === configKey(activeConfig())) return job;
        const player = quizVideoController.getCurrentPlayer();
        if (!player?.videoMap) return null;
        return startJob({ id: player.songId, videoMap: player.videoMap, encrypted: player.encrypted });
    }

    function startJob(videoInfo) {
        const config = activeConfig();
        const job = {
            id: videoInfo.id,
            videoInfo,
            configKey: configKey(config),
            positions: computeMoments(config, videoInfo.id),
            frames: [],
            aspect: CONFIG.defaultAspect,
            video: null,
            cancelled: false,
            failed: false,
        };
        const previous = state.jobs.get(job.id);
        if (previous && previous !== state.round?.job) cancelJob(previous);
        state.jobs.set(job.id, job);
        extractFrames(job).catch((error) => failJob(job, error));
        log("extracting", job.id, job.positions);
        return job;
    }

    async function extractFrames(job) {
        const url = pickVideoUrl(job.videoInfo);
        if (!url) throw new Error("no video file for this song");
        job.video = createFrameVideo(url);
        await waitForMediaEvent(job.video, "loadedmetadata", CONFIG.metadataTimeoutMs);
        const { duration, videoWidth, videoHeight } = job.video;
        if (!Number.isFinite(duration) || !videoWidth) throw new Error("the file has no usable video track");
        job.aspect = videoWidth / videoHeight;
        for (let index = 0; index < job.positions.length && !job.cancelled; index++) {
            await captureFrame(job, index);
        }
        releaseVideo(job.video);
    }

    async function captureFrame(job, index) {
        const video = job.video;
        const time = (job.positions[index] / 100) * video.duration;
        try {
            await seekVideo(video, Math.max(0, Math.min(time, video.duration - CONFIG.frameEndMarginSeconds)));
            if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
                await waitForMediaEvent(video, "loadeddata", CONFIG.seekTimeoutMs);
            }
            if (job.cancelled) return;
            job.frames[index] = { status: "ready", canvas: drawFrame(video) };
        } catch (error) {
            if (job.cancelled || video.error) throw error;
            logError(`image ${index + 1} of song ${job.id} failed`, error);
            job.frames[index] = { status: "error" };
        }
        onFrameSettled(job, index);
    }

    function onFrameSettled(job, index) {
        if (state.round?.job === job && index < state.round.shown) renderGrid();
    }

    function failJob(job, error) {
        if (job.cancelled) return;
        job.failed = true;
        logError(`no images for song ${job.id}`, error);
        if (job.video) releaseVideo(job.video);
        job.positions.forEach((_, index) => {
            job.frames[index] = job.frames[index] ?? { status: "error" };
        });
        if (state.round?.job !== job) return;
        if (hasReadyFrame(job)) renderGrid();
        else fallbackToSong();
    }

    function cancelJob(job) {
        job.cancelled = true;
        if (job.video) releaseVideo(job.video);
    }

    function discardJob(job) {
        cancelJob(job);
        if (state.jobs.get(job.id) === job) state.jobs.delete(job.id);
    }

    function clearJobs() {
        state.jobs.forEach(cancelJob);
        state.jobs.clear();
    }

    function pruneJobs() {
        const keep = new Set([state.round?.job, [...state.jobs.values()].pop()]);
        state.jobs.forEach((job, id) => {
            if (keep.has(job)) return;
            cancelJob(job);
            state.jobs.delete(id);
        });
    }

    function restartPendingJobs() {
        const key = configKey(activeConfig());
        [...state.jobs.values()]
            .filter((job) => job !== state.round?.job && job.configKey !== key)
            .forEach((job) => startJob(job.videoInfo));
    }

    function applyRoomConfig(config) {
        const changed = configKey(config) !== configKey(activeConfig());
        state.roomConfig = config;
        if (changed) restartPendingJobs();
    }

    function announceConfig(force) {
        const message = formatConfigMessage(state.roomConfig ?? state.saved.config);
        if (!force && message === state.lastAnnouncedMessage) return;
        state.lastAnnouncedMessage = message;
        sendGameChat(message);
        log("announced", message);
    }

    function sendPinMessage() {
        state.pinPending = true;
        sendGameChat(CONFIG.text.pinMessage(CONFIG.scriptUrl));
    }

    // match the start only: the server may escape or alter the link part of the message
    function pinOwnMessage(payload) {
        if (!state.pinPending || payload?.sender !== selfName || payload.messageId == null) return;
        if (!isScriptPinMessage(payload.message)) return;
        state.pinPending = false;
        socket.sendCommand({ type: "lobby", command: "pin message", data: { messageId: payload.messageId } });
    }

    function checkRoomMembers() {
        if (!lobby.inLobby || !isIgHost()) return;
        const spectators = gameChat.spectators.map((spectator) => spectator.name);
        [...lobby.allPlayerNames, ...spectators].forEach(checkMember);
    }

    function onMemberJoined(name) {
        if (!isMemberToCheck(name)) return;
        // give the newcomer's client time to learn who hosts the room
        setTimeout(guard(() => testMember(name)), CONFIG.memberCheckDelayMs);
    }

    function checkMember(name) {
        if (!isMemberToCheck(name)) return;
        enforceVerdict(name);
        if (!state.members.get(name)?.result) testMember(name);
    }

    function testMember(name) {
        if (!isMemberToCheck(name)) return;
        const member = state.members.get(name) ?? { result: null, pending: false, timer: null, moveTimer: null };
        if (member.pending) return;
        member.pending = true;
        state.members.set(name, member);
        queueDirectMessage(name, CONFIG.text.checkMessage(CONFIG.version), () => {
            if (!member.pending) return;
            member.timer = setTimeout(guard(() => member.pending && settleMember(name, "missing")), CONFIG.memberCheckTimeoutMs);
        });
    }

    function settleMember(name, result) {
        const member = state.members.get(name);
        if (!member) return;
        clearTimeout(member.timer);
        Object.assign(member, { result, pending: false, timer: null });
        enforceVerdict(name);
        scheduleCheckRender();
    }

    function enforceVerdict(name) {
        if (isRejected(state.members.get(name))) moveToSpectators(name);
    }

    // the server can ignore the move, e.g. while the player is still joining: check again and retry
    function moveToSpectators(name, attempt = 1) {
        const member = state.members.get(name);
        if (!member || member.moveTimer || !lobby.inLobby || !isIgHost() || !lobby.allPlayerNames.includes(name)) return;
        log("moving to spectators", name, member.result, attempt);
        sendSpectatorMove(name);
        if (attempt >= CONFIG.moveAttempts) return;
        member.moveTimer = setTimeout(
            guard(() => {
                member.moveTimer = null;
                if (isRejected(member)) moveToSpectators(name, attempt + 1);
            }),
            CONFIG.moveRetryMs,
        );
    }

    function sendSpectatorMove(name) {
        socket.sendCommand({ type: "lobby", command: "change player to spectator", data: { playerName: name } });
    }

    // a member who leaves is forgotten: they are only judged again by the check of their next join
    function onMemberLeft(name) {
        const member = state.members.get(name);
        if (!member) return;
        clearMemberTimers(member);
        state.members.delete(name);
        scheduleCheckRender();
    }

    function resetMembers() {
        state.members.forEach(clearMemberTimers);
        state.members.clear();
        scheduleCheckRender();
    }

    function clearMemberTimers(member) {
        clearTimeout(member.timer);
        clearTimeout(member.moveTimer);
        member.timer = null;
        member.moveTimer = null;
    }

    function resetRoomState(clearConfig) {
        clearRound();
        clearJobs();
        resetMembers();
        clearDirectMessageQueue();
        state.lastAnnouncedMessage = null;
        state.pinPending = false;
        state.pinnedMessage = null;
        if (clearConfig) state.roomConfig = null;
    }

    function setHostName(name) {
        if (!name) return;
        state.hostName = name;
        scheduleCheckRender();
        if (name === selfName) setTimeout(guard(checkRoomMembers), CONFIG.memberCheckDelayMs);
    }

    function versionMismatchMessage(version) {
        if (compareVersions(version, CONFIG.version) > 0) return CONFIG.text.newerVersionMessage(CONFIG.version, version);
        const message = CONFIG.text.updateMessage(CONFIG.version, CONFIG.scriptUrl);
        if (message.length <= CONFIG.directMessageMaxLength) return message;
        return CONFIG.text.updateMessageShort(CONFIG.version);
    }

    function removeScriptPin() {
        if (!isScriptPinMessage(state.pinnedMessage)) return;
        socket.sendCommand({ type: "lobby", command: "remove pinned message" });
    }

    function queueDirectMessage(target, message, onSent) {
        state.directMessageQueue.push({ target, message, onSent });
        if (!state.directMessageTimer) sendNextDirectMessage();
    }

    function sendNextDirectMessage() {
        if (isScriptDisabled()) {
            clearDirectMessageQueue();
            return;
        }
        const next = state.directMessageQueue.shift();
        state.directMessageTimer = next ? setTimeout(sendNextDirectMessage, CONFIG.directMessageIntervalMs) : null;
        if (!next) return;
        try {
            socket.sendCommand({ type: "social", command: "chat message", data: { target: next.target, message: next.message } });
            next.onSent?.();
        } catch (error) {
            logError("could not send a direct message", error);
        }
    }

    function clearDirectMessageQueue() {
        clearTimeout(state.directMessageTimer);
        state.directMessageTimer = null;
        state.directMessageQueue = [];
    }

    function wrapLobby() {
        const originalUpdatePlayerCounter = Lobby.prototype.updatePlayerCounter;
        Lobby.prototype.updatePlayerCounter = function (...args) {
            originalUpdatePlayerCounter.apply(this, args);
            if (!isScriptDisabled()) scheduleCheckRender();
        };
        const originalFireMainButtonEvent = Lobby.prototype.fireMainButtonEvent;
        Lobby.prototype.fireMainButtonEvent = function (...args) {
            const start = () => originalFireMainButtonEvent.apply(this, args);
            const unchecked = guard(uncheckedPlayersOnStart)(this, args[0]) ?? [];
            if (!unchecked.length) return start();
            confirmStartWithUnchecked(unchecked, start);
        };
    }

    function uncheckedPlayersOnStart(lobbyInstance, dueStartTrigger) {
        if (!isIgHost() || !isStartClick(lobbyInstance, dueStartTrigger)) return [];
        return lobbyInstance.allPlayerNames.filter((name) => name !== selfName && !hasPassedCheck(name));
    }

    // mirrors the guards at the top of Lobby.fireMainButtonEvent: only a click that starts the game is checked
    function isStartClick(lobbyInstance, dueStartTrigger) {
        const button = lobbyInstance.mainButton;
        const active = button.inDueMode ? (dueStartTrigger ? button.dueStartActive : button.dueJoinActive) : button.active;
        return active && lobbyInstance.isHost && (!lobbyInstance.isSpectator || dueStartTrigger);
    }

    function confirmStartWithUnchecked(names, start) {
        const { startCheckTitle, startCheckMessage, startCheckAccept, startCheckWait } = CONFIG.text;
        messageDisplayer.displayOption(startCheckTitle, startCheckMessage(names), startCheckAccept, startCheckWait, guard(() => moveThenStart(names, start)));
    }

    function moveThenStart(names, start) {
        names.forEach(sendSpectatorMove);
        const deadline = Date.now() + CONFIG.startMoveTimeoutMs;
        const waitForMoves = () => {
            if (!lobby.inLobby) return;
            const stillPlaying = names.filter((name) => lobby.allPlayerNames.includes(name));
            if (!stillPlaying.length) {
                start();
                return;
            }
            if (Date.now() < deadline) {
                setTimeout(guard(waitForMoves), CONFIG.startMovePollMs);
                return;
            }
            messageDisplayer.displayMessage(CONFIG.text.startCheckTitle, CONFIG.text.moveFailed(stillPlaying));
        };
        waitForMoves();
    }

    function wrapDirectMessages() {
        if (typeof ChatBar === "undefined" || typeof ChatBox === "undefined") return;
        // version checks are script to script: they never reach the chat boxes of players who have the script
        const originalHandleMessage = ChatBar.prototype.handleMessage;
        ChatBar.prototype.handleMessage = function (...args) {
            if (!isVersionCheckMessage(args[1])) originalHandleMessage.apply(this, args);
        };
        const originalWriteMessage = ChatBox.prototype.writeMessage;
        ChatBox.prototype.writeMessage = function (...args) {
            if (!isVersionCheckMessage(args[1])) originalWriteMessage.apply(this, args);
        };
    }

    function scheduleLobbyAnnouncement() {
        if (!lobby.inLobby || !lobby.isHost || lobby.soloMode) return;
        setTimeout(
            guard(() => {
                if (lobby.inLobby && lobby.isHost && state.roomConfig) announceConfig(false);
            }),
            CONFIG.announceDelayMs,
        );
    }

    function adjustSettings(settings, onlyStaticSettings) {
        if (!settings || inRankedRoom() || $(CONFIG.selectors.hostModal).hasClass("quizBuilderMode")) return settings;
        if (state.ui.enabled) {
            applyMergedGuessTime(settings);
            if (!onlyStaticSettings && !prefixRoomName(settings)) return false;
        }
        if (!onlyStaticSettings) commitHostConfig(state.ui.enabled);
        return settings;
    }

    function prefixRoomName(settings) {
        const baseName = isIgRoomName(settings.roomName) ? settings.roomName.slice(CONFIG.roomPrefix.length) : settings.roomName;
        const roomName = CONFIG.roomPrefix + baseName;
        if (roomName.length <= CONFIG.roomNameMaxLength) {
            settings.roomName = roomName;
            return true;
        }
        messageDisplayer.displayMessage(CONFIG.text.nameTooLongTitle, CONFIG.text.nameTooLong);
        $(CONFIG.selectors.roomNameInput).addClass("alert-danger");
        return false;
    }

    function commitHostConfig(enabled) {
        if (hostModal.soloMode) state.soloIg = enabled;
        if (isHostingNewRoom()) state.saved.enabled = enabled;
        state.roomConfig = enabled ? readUiConfig() : null;
        if (enabled) state.saved.config = state.roomConfig;
        persistSaved();
        if (enabled) scheduleLobbyAnnouncement();
    }

    function applyRoomNameToModal(roomName) {
        const isIgRoom = isIgRoomName(roomName);
        if (isIgRoom) $(CONFIG.selectors.roomNameInput).val(roomName.slice(CONFIG.roomPrefix.length));
        setIgEnabled(isIgRoom || (isHostingNewRoom() && state.saved.enabled), false);
    }

    function setIgEnabled(enabled, fromUser) {
        const wasEnabled = state.ui.enabled;
        state.ui.enabled = enabled;
        $("#amqig-enabled").prop("checked", enabled);
        if (enabled && !wasEnabled) syncMergedFromNative();
        if (!enabled && wasEnabled && fromUser) syncNativeFromMerged();
        updateSettingsVisibility();
    }

    function updateSettingsVisibility() {
        const { enabled, hasConfig } = state.ui;
        nativeGuessTimeColumn().children().not("#amqig-guessTimeBlock").toggleClass("hide", enabled);
        $(CONFIG.selectors.nativeExtraGuessTime).closest(".col-xs-6").toggleClass("hide", enabled);
        $("#amqig-guessTimeBlock").toggleClass("hide", !enabled);
        $("#amqig-options").toggleClass("hide", !enabled || !hasConfig);
        $("#amqig-unknownNote").toggleClass("hide", !enabled || hasConfig);
        $("#amqig-roomPrefix").toggleClass("hide", !enabled);
        const reserved = enabled ? CONFIG.roomPrefix.length : 0;
        $(CONFIG.selectors.roomNameInput).attr("maxlength", CONFIG.roomNameMaxLength - reserved);
        relayoutSettings();
        $(CONFIG.selectors.settingsScroll).perfectScrollbar("update");
    }

    function relayoutSettings() {
        const { guessTime, guessTimeRange, imageCount, interval, momentsRange } = state.ui;
        [guessTime, guessTimeRange, imageCount, interval, momentsRange].forEach((combo) => combo?.relayout());
    }

    function readNativeGuessTimes() {
        return {
            guess: {
                on: hostModal.playLengthRandomSwitch.getOn(),
                value: hostModal.playLengthSliderCombo.getValue(),
                range: hostModal.playLengthRangeSliderCombo.getValue(),
            },
            extra: {
                on: hostModal.extraGuessTimeRandomSwitch.getOn(),
                value: hostModal.extraGuessTimeSliderCombo.getValue(),
                range: hostModal.extraGuessTimeRangeSliderCombo.getValue(),
            },
        };
    }

    function mergeGuessTimes({ guess, extra }) {
        const randomOn = guess.on || extra.on;
        const guessRange = guess.on || !randomOn ? guess.range : [guess.value, guess.value];
        const extraRange = extra.on || !randomOn ? extra.range : [extra.value, extra.value];
        const { min, max } = CONFIG.guessTime;
        return {
            randomOn,
            value: clamp(guess.value + extra.value, min, max),
            range: [clamp(guessRange[0] + extraRange[0], min, max), clamp(guessRange[1] + extraRange[1], min, max)],
        };
    }

    function splitGuessTime({ randomOn, value, range }) {
        const nativeMax = CONFIG.guessTime.nativeMax;
        const guessValue = Math.min(value, nativeMax);
        const [low, high] = range;
        return {
            guessTime: {
                randomOn,
                standardValue: guessValue,
                randomValue: [Math.min(low, nativeMax), Math.min(high, nativeMax)],
            },
            extraGuessTime: {
                randomOn: randomOn && high > nativeMax,
                standardValue: value - guessValue,
                randomValue: [Math.max(0, low - nativeMax), Math.max(0, high - nativeMax)],
            },
        };
    }

    function readMergedGuessTime() {
        return {
            randomOn: state.ui.guessTimeRandom.getOn(),
            value: state.ui.guessTime.getValue(),
            range: state.ui.guessTimeRange.getValue(),
        };
    }

    function sameGuessTime(first, second) {
        return JSON.stringify(first) === JSON.stringify(second);
    }

    function syncMergedFromNative() {
        const merged = mergeGuessTimes(readNativeGuessTimes());
        state.ui.guessTime.setValue(merged.value);
        state.ui.guessTimeRange.setValue(merged.range);
        state.ui.guessTimeRandom.setOn(merged.randomOn);
    }

    function syncNativeFromMerged() {
        const merged = readMergedGuessTime();
        if (sameGuessTime(merged, mergeGuessTimes(readNativeGuessTimes()))) return;
        const { guessTime, extraGuessTime } = splitGuessTime(merged);
        const { playLengthSliderCombo, playLengthRangeSliderCombo, playLengthRandomSwitch } = hostModal;
        applyNativeGuessTime([playLengthSliderCombo, playLengthRangeSliderCombo, playLengthRandomSwitch], guessTime);
        const { extraGuessTimeSliderCombo, extraGuessTimeRangeSliderCombo, extraGuessTimeRandomSwitch } = hostModal;
        applyNativeGuessTime(
            [extraGuessTimeSliderCombo, extraGuessTimeRangeSliderCombo, extraGuessTimeRandomSwitch],
            extraGuessTime,
        );
    }

    function applyNativeGuessTime([valueCombo, rangeCombo, randomSwitch], setting) {
        valueCombo.setValue(setting.standardValue);
        rangeCombo.setValue(setting.randomValue);
        randomSwitch.setOn(setting.randomOn);
    }

    function applyMergedGuessTime(settings) {
        const merged = readMergedGuessTime();
        // untouched slider: keep the exact native values so "Change" does not report a fake difference
        if (sameGuessTime(merged, mergeGuessTimes(readNativeGuessTimes()))) return;
        Object.assign(settings, splitGuessTime(merged));
    }

    function readUiConfig() {
        return normalizeConfig({
            imageCount: state.ui.imageCount.getValue(),
            interval: state.ui.interval.getValue(),
            randomMoments: state.ui.momentsRandom.getOn(),
            randomRange: state.ui.momentsRange.getValue(),
            fixedMoments: state.ui.fixedMoments,
        });
    }

    function writeUiConfig(config) {
        state.ui.fixedMoments = [...config.fixedMoments];
        state.ui.imageCount.setValue(config.imageCount);
        state.ui.interval.setValue(config.interval);
        state.ui.momentsRange.setValue(config.randomRange);
        state.ui.momentsRandom.setOn(config.randomMoments);
        renderMomentHandles();
        updateIntervalSummary();
    }

    function updateIntervalSummary() {
        const lastImageAt = (state.ui.imageCount.getValue() - 1) * state.ui.interval.getValue();
        const merged = readMergedGuessTime();
        const shortestGuessTime = merged.randomOn ? merged.range[0] : merged.value;
        const text = lastImageAt === 0 ? "All images at the start" : `Last image at ${lastImageAt}s`;
        $("#amqig-intervalSummary").text(text).toggleClass("text-danger", lastImageAt >= shortestGuessTime);
    }

    function injectStyle() {
        const gap = CONFIG.cellGapPx;
        const band = CONFIG.timerBandPx;
        $("head").append(`<style id="amqig-style">
            #amqig-roomPrefix { position: absolute; right: calc(50% + 131px); bottom: 0; height: 34px; line-height: 34px; font-size: 17px; }
            #amqig-enabledCheckbox { margin: 0 auto; }
            #mhMainContainer.mhQuickView #amqig-settings { margin-top: -30px; }
            #amqig-settings .mhSettingCategory { width: 140px; }
            #amqig-options > .row { margin-bottom: 12px; }
            #amqig-guessTimeRangeSlider { width: 169px; }
            #amqig-momentsRangeSlider { width: 300px; }
            #amqig-momentsSlider { width: 400px; margin-top: 8px; touch-action: none; user-select: none; }
            #amqig-momentsSlider > .slider-handle.amqig-active { z-index: 1; }
            #amqig-fixedMomentsValues, #amqig-intervalSummary { margin: 4px 0 0; }
            #amqig-grid { position: absolute; top: 0; left: 0; bottom: ${band}px; width: 100%; transform: none; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: ${gap}px; }
            .amqig-row { display: flex; justify-content: center; gap: ${gap}px; }
            .amqig-cell { display: flex; align-items: center; justify-content: center; overflow: hidden; }
            .amqig-cell > .fa { font-size: 32px; }
            .amqig-frame { display: block; width: 100%; height: 100%; }
            #amqig-timer { position: absolute; top: auto; bottom: 0; left: 0; width: 100%; height: ${band}px; line-height: ${band}px; transform: none; text-align: center; font-size: 22px; }
            #amqig-zoom { position: absolute; z-index: 1000; overflow: hidden; }
            #amqig-zoom > canvas { display: block; width: 100%; height: 100%; transform-origin: 0 0; }
            .amqig-roomBadge { margin-right: 5px; vertical-align: middle; }
            .amqig-passedBadge { margin-left: 6px; vertical-align: middle; font-size: 50%; }
            #amqig-passedCountLoad { left: 0; width: 30%; }
            @media screen and (max-height: 749px) {
                #amqig-roomPrefix { bottom: 2px; height: 24px; line-height: 24px; }
            }
        </style>`);
    }

    function buildSettingsUI() {
        // the Quick tab lines up its sections with fixed negative margins: add a section at the end and
        // put the merged slider in the native guess time column, so no native block changes height
        $(settingsTemplate()).insertAfter(CONFIG.selectors.lastSettingsSection);
        $(guessTimeTemplate()).prependTo(nativeGuessTimeColumn());
        $('<span id="amqig-roomPrefix" class="hide"></span>')
            .text(CONFIG.roomPrefix)
            .insertBefore(CONFIG.selectors.roomNameInput);
        setupGuessTimeControls();
        setupImageControls();
        setupMomentsControls();
        addHelpPopovers();
        $("#amqig-enabled").on("change", guard((event) => setIgEnabled(event.target.checked, true)));
        $(CONFIG.selectors.hostModal)
            .on("show.bs.modal", guard(onHostModalShow))
            .on("shown.bs.modal", guard(relayoutSettings));
        writeUiConfig(state.saved.config);
        updateSettingsVisibility();
    }

    function settingsTemplate() {
        return `
            <div id="amqig-settings" class="mhSettingContainer quizBuilderHidden">
                <div class="mhSettingCategoryContainer">
                    <div class="mhSettingCategory leftRightButtonTop">
                        <div>${CONFIG.modeName}</div>
                    </div>
                </div>
                <div class="row">
                    <div class="col-xs-12">
                        ${labelTemplate(CONFIG.modeName, "amqig-modeIcon", "amqig-enabled")}
                        <div id="amqig-enabledCheckbox" class="customCheckbox">
                            <input type="checkbox" id="amqig-enabled">
                            <label for="amqig-enabled"><i class="fa fa-check" aria-hidden="true"></i></label>
                        </div>
                    </div>
                </div>
                <p id="amqig-unknownNote" class="hide">${CONFIG.text.unknownConfig}</p>
                <div id="amqig-options" class="hide">
                    <div class="row">
                        <div class="col-xs-6">${singleSliderTemplate("Images", "amqig-imageCount")}</div>
                        <div class="col-xs-6">
                            ${singleSliderTemplate("Image Interval", "amqig-interval")}
                            <p id="amqig-intervalSummary"></p>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-xs-12">${momentsTemplate()}</div>
                    </div>
                </div>
            </div>`;
    }

    function labelTemplate(title, iconId, forId = "") {
        return `<label${forId ? ` for="${forId}"` : ""}>
            <span>${title}</span>
            <span class="glyphicon glyphicon-question-sign" id="${iconId}"></span>
        </label>`;
    }

    function singleSliderTemplate(title, id) {
        return `${labelTemplate(title, `${id}Icon`)}
            <input class="sliderInput" id="${id}" data-slider-id="${id}Slider" type="text">
            <input id="${id}Text" type="text" class="minWell text-center">`;
    }

    function rangeSliderTemplate(id) {
        return `<input id="${id}Min" type="text" class="minWell text-center mhRangeSliderTextBox">
            <input class="sliderInput" id="${id}Range" data-slider-id="${id}RangeSlider" type="text">
            <input id="${id}Max" type="text" class="minWell text-center mhRangeSliderTextBox">`;
    }

    function randomSwitchTemplate(id, rowClass) {
        return `<div class="row ${rowClass}">
            <div class="mhSwitchContainer">
                <div id="${id}" class="switchContainer slider-track">
                    <div class="slider-tick-container">
                        <div class="switchOff slider-tick round"></div>
                        <div class="switchOn slider-tick round"></div>
                    </div>
                </div>
                <label>${nativeText("game_settings.random", "Random")}</label>
            </div>
        </div>`;
    }

    function guessTimeTemplate() {
        return `<div id="amqig-guessTimeBlock" class="hide">
            ${labelTemplate(nativeText("game_settings.guess_time.title", "Guess Time"), "amqig-guessTimeIcon")}
            <div id="amqig-guessTimeSpecificContainer">
                <input class="sliderInput" id="amqig-guessTime" data-slider-id="amqig-guessTimeSlider" type="text">
                <input id="amqig-guessTimeText" type="text" class="minWell text-center">
            </div>
            <div id="amqig-guessTimeRangeContainer" class="hidden mhQuickHidden">${rangeSliderTemplate("amqig-guessTime")}</div>
            ${randomSwitchTemplate("amqig-guessTimeRandomSwitch", "mhQuickHidden")}
        </div>`;
    }

    function momentsTemplate() {
        return `${labelTemplate("Image Moments", "amqig-momentsIcon")}
            <div id="amqig-fixedMomentsContainer">
                <div id="amqig-momentsSlider" class="slider slider-horizontal">
                    <div class="slider-track">
                        <div class="slider-track-low"></div>
                        <div class="slider-selection"></div>
                        <div class="slider-track-high"></div>
                    </div>
                    <div class="tooltip tooltip-main top" role="presentation">
                        <div class="tooltip-arrow"></div>
                        <div class="tooltip-inner"></div>
                    </div>
                </div>
                <p><b id="amqig-fixedMomentsValues"></b></p>
            </div>
            <div id="amqig-randomMomentsContainer" class="hidden">
                ${rangeSliderTemplate("amqig-moments")}
                <p><b>${nativeText("game_settings.sample_point.percent_into_song", "% Into Song")}</b></p>
            </div>
            ${randomSwitchTemplate("amqig-momentsRandomSwitch", "")}`;
    }

    function setupGuessTimeControls() {
        const { min, max, default: value } = CONFIG.guessTime;
        state.ui.guessTime = new SliderTextCombo($("#amqig-guessTime"), $("#amqig-guessTimeText"), {
            min,
            max,
            value,
            formatter: (seconds) => nativeText("game_settings.guess_time.time_display", `${seconds}s`, { number: seconds }),
        });
        state.ui.guessTimeRange = new SliderTextCombo(
            $("#amqig-guessTimeRange"),
            [$("#amqig-guessTimeMin"), $("#amqig-guessTimeMax")],
            { min, max, value: [min, max], range: true, formatter: formatSecondsRange },
        );
        state.ui.guessTimeRandom = new Switch($("#amqig-guessTimeRandomSwitch"));
        state.ui.guessTimeRandom.addContainerToggle(
            $("#amqig-guessTimeRangeContainer"),
            $("#amqig-guessTimeSpecificContainer"),
        );
        state.ui.guessTimeRandom.addListener(guard(relayoutSettings));
        [state.ui.guessTime, state.ui.guessTimeRange].forEach((combo) => combo.addListener(guard(updateIntervalSummary)));
        state.ui.guessTimeRandom.addListener(guard(updateIntervalSummary));
    }

    // bootstrap-slider also formats each handle of a range slider alone, with a plain number
    function formatSecondsRange(value) {
        if (!Array.isArray(value)) return `${value}s`;
        const [low, high] = value;
        return nativeText("game_settings.guess_time.time_range_display", `${low}-${high}s`, { number: low, number2: high });
    }

    function formatPercentRange(value) {
        return Array.isArray(value) ? `${value[0]}-${value[1]}%` : `${value}%`;
    }

    function setupImageControls() {
        state.ui.imageCount = new SliderTextCombo($("#amqig-imageCount"), $("#amqig-imageCountText"), {
            ...CONFIG.imageCount,
            value: CONFIG.defaults.config.imageCount,
        });
        state.ui.imageCount.addListener(guard(onImageCountChanged));
        state.ui.interval = new SliderTextCombo($("#amqig-interval"), $("#amqig-intervalText"), {
            ...CONFIG.interval,
            value: CONFIG.defaults.config.interval,
            formatter: (seconds) => `${seconds}s`,
        });
        state.ui.interval.addListener(guard(updateIntervalSummary));
    }

    function onImageCountChanged(count) {
        state.ui.fixedMoments = resizeMoments(state.ui.fixedMoments, count);
        renderMomentHandles();
        updateIntervalSummary();
    }

    function setupMomentsControls() {
        const { min, max } = CONFIG.momentRange;
        state.ui.momentsRange = new SliderTextCombo(
            $("#amqig-momentsRange"),
            [$("#amqig-momentsMin"), $("#amqig-momentsMax")],
            { min, max, value: CONFIG.defaults.config.randomRange, range: true, formatter: formatPercentRange },
        );
        state.ui.momentsRandom = new Switch($("#amqig-momentsRandomSwitch"));
        state.ui.momentsRandom.addContainerToggle($("#amqig-randomMomentsContainer"), $("#amqig-fixedMomentsContainer"));
        state.ui.momentsRandom.addListener(guard(relayoutSettings));
        bindMomentsSliderEvents();
    }

    function addHelpPopovers() {
        const popovers = {
            "#amqig-modeIcon": CONFIG.text.modeHelp,
            "#amqig-guessTimeIcon": CONFIG.text.guessTimeHelp,
            "#amqig-imageCountIcon": CONFIG.text.imageCountHelp,
            "#amqig-intervalIcon": CONFIG.text.intervalHelp,
            "#amqig-momentsIcon": CONFIG.text.momentsHelp,
        };
        Object.entries(popovers).forEach(([selector, content]) => {
            $(selector).popover({ trigger: "hover", placement: "top", content });
        });
    }

    function bindMomentsSliderEvents() {
        const slider = document.getElementById("amqig-momentsSlider");
        slider.addEventListener("pointerdown", guard(onMomentsPointerDown));
        slider.addEventListener("pointermove", guard(onMomentsPointerMove));
        slider.addEventListener("pointerup", guard(onMomentsPointerUp));
        slider.addEventListener("pointercancel", guard(onMomentsPointerUp));
        $(slider)
            .on("mouseenter", ".slider-handle", (event) => showMomentTooltip(Number(event.currentTarget.dataset.index)))
            .on("mouseleave", ".slider-handle", guard(onMomentHandleLeave))
            .on("keydown", ".slider-handle", guard(onMomentsKeyDown));
    }

    function onMomentsPointerDown(event) {
        if (event.button !== 0 || !state.ui.fixedMoments.length) return;
        const onHandle = event.target.classList.contains("slider-handle");
        const percent = pointerPercent(event);
        const index = onHandle ? Number(event.target.dataset.index) : nearestMomentIndex(percent);
        state.ui.dragIndex = index;
        event.currentTarget.setPointerCapture(event.pointerId);
        if (!onHandle) moveMoment(index, percent);
        $("#amqig-momentsSlider > .slider-handle").eq(index).trigger("focus");
        showMomentTooltip(index);
        event.preventDefault();
    }

    function onMomentsPointerMove(event) {
        if (state.ui.dragIndex === null) return;
        moveMoment(state.ui.dragIndex, pointerPercent(event));
    }

    function onMomentsPointerUp(event) {
        if (state.ui.dragIndex === null) return;
        state.ui.dragIndex = null;
        event.currentTarget.releasePointerCapture?.(event.pointerId);
        hideMomentTooltip();
    }

    function onMomentHandleLeave() {
        if (state.ui.dragIndex === null) hideMomentTooltip();
    }

    function onMomentsKeyDown(event) {
        const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
        if (!step) return;
        const index = Number(event.currentTarget.dataset.index);
        moveMoment(index, state.ui.fixedMoments[index] + step);
        event.preventDefault();
    }

    function moveMoment(index, percent) {
        const moments = state.ui.fixedMoments;
        const gap = CONFIG.minMomentGap;
        const lower = index === 0 ? CONFIG.momentRange.min : moments[index - 1] + gap;
        const upper = index === moments.length - 1 ? CONFIG.momentRange.max : moments[index + 1] - gap;
        moments[index] = clamp(Math.round(percent), lower, upper);
        positionMomentHandles();
        showMomentTooltip(index);
    }

    function renderMomentHandles() {
        const $slider = $("#amqig-momentsSlider");
        const $handles = $slider.children(".slider-handle");
        if ($handles.length !== state.ui.fixedMoments.length) {
            $handles.remove();
            state.ui.fixedMoments.forEach((_, index) => {
                $slider.append(`<div class="slider-handle round" role="slider" tabindex="0" data-index="${index}"></div>`);
            });
        }
        positionMomentHandles();
    }

    function positionMomentHandles() {
        const moments = state.ui.fixedMoments;
        const $slider = $("#amqig-momentsSlider");
        $slider.children(".slider-handle").each((index, handle) => {
            handle.style.left = `${moments[index]}%`;
        });
        const first = moments[0] ?? 0;
        const last = moments[moments.length - 1] ?? 0;
        $slider.find(".slider-selection").css({ left: `${first}%`, width: `${last - first}%` });
        $("#amqig-fixedMomentsValues").text(moments.map((moment) => `${moment}%`).join(" · "));
    }

    function showMomentTooltip(index) {
        const $tooltip = $("#amqig-momentsSlider > .tooltip");
        const moment = state.ui.fixedMoments[index];
        $tooltip.find(".tooltip-inner").text(`${moment}%`);
        $tooltip.addClass("in").css({ left: `${moment}%` });
        $tooltip.css({ marginLeft: -$tooltip.outerWidth() / 2 });
        $("#amqig-momentsSlider > .slider-handle").removeClass("amqig-active").eq(index).addClass("amqig-active");
    }

    function hideMomentTooltip() {
        $("#amqig-momentsSlider > .tooltip").removeClass("in");
    }

    function pointerPercent(event) {
        const rect = document.querySelector("#amqig-momentsSlider > .slider-track").getBoundingClientRect();
        return clamp(((event.clientX - rect.left) / rect.width) * 100, CONFIG.momentRange.min, CONFIG.momentRange.max);
    }

    function nearestMomentIndex(percent) {
        const distances = state.ui.fixedMoments.map((moment) => Math.abs(moment - percent));
        return distances.indexOf(Math.min(...distances));
    }

    function buildPassedCountBar() {
        const $bar = $(`<div id="amqig-passedCountLoad" class="lobbyLoadCountBar progress-bar-info hide"></div>`);
        $("#lobbyCountContainer").append($bar);
        $bar.tooltip({ title: CONFIG.text.passedCount, placement: "left", container: "#lobbyPage" });
    }

    // a deferred render sees the lobby after the client has applied the event that triggered it
    function scheduleCheckRender() {
        setTimeout(guard(renderCheckState), 0);
    }

    function renderCheckState() {
        const show = Boolean(lobby?.inLobby) && isIgHost();
        renderPassedBadges(show);
        renderPassedCount(show);
    }

    function renderPassedBadges(show) {
        Object.values(lobby.players ?? {}).forEach((player) => {
            const $name = player.lobbySlot?.$NAME_CONTAINER;
            if (!$name) return;
            const passed = show && hasPassedCheck(player.name);
            const $badge = $name.children(".amqig-passedBadge");
            if (passed === $badge.length > 0) return;
            $badge.tooltip("destroy").remove();
            if (passed) $name.append(buildPassedBadge());
            player.lobbySlot.updateLayout();
        });
    }

    function buildPassedBadge() {
        return $(`<span class="label label-success amqig-passedBadge"><i class="fa fa-check" aria-hidden="true"></i></span>`).tooltip({
            title: CONFIG.text.passedCheck,
            placement: "top",
            container: "#lobbyPage",
        });
    }

    function renderPassedCount(show) {
        const $bar = $("#amqig-passedCountLoad");
        $bar.toggleClass("hide", !show);
        if (!show) return;
        const passed = lobby.allPlayerNames.filter((name) => name === selfName || hasPassedCheck(name)).length;
        $bar.css("height", `${(passed / lobby.settings.roomSize) * 100}%`);
    }

    function buildStage() {
        $(CONFIG.selectors.videoHider).after(`
            <div id="amqig-stage" class="qpVideoOverlay hide">
                <div id="amqig-grid"></div>
                <div id="amqig-timer" class="hide"></div>
            </div>`);
        $(CONFIG.selectors.quizPage).append('<div id="amqig-zoom" class="clickAble hide"><canvas></canvas></div>');
        // mousedown would blur the answer box
        $("#amqig-grid")
            .on("mousedown", (event) => event.preventDefault())
            .on("click", ".amqig-cell", guard(onCellClick));
        $("#amqig-zoom")
            .on("mousedown", (event) => event.preventDefault())
            .on("click", guard(closeZoom));
        $(document).on("keydown", guard(onDocumentKeyDown)).on("mousedown", guard(onDocumentMouseDown));
        // not passive, so the wheel zooms the image instead of scrolling the page
        document.getElementById("amqig-grid").addEventListener("wheel", guard(onGridWheel), { passive: false });
        document.getElementById("amqig-zoom").addEventListener("wheel", guard(onZoomWheel), { passive: false });
        $(window).on("resize", onWindowResize);
        observeTimer();
    }

    // these document handlers must return nothing: jQuery cancels the event when a handler returns false
    function onDocumentKeyDown(event) {
        if (state.zoomIndex === null) return;
        const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (event.key === "Escape") closeZoom();
        if (!direction) return;
        // the answer box keeps the focus while zoomed: the arrows browse the images instead of moving the caret
        event.preventDefault();
        stepZoom(direction);
    }

    function onDocumentMouseDown(event) {
        if (!$(event.target).closest("#amqig-zoom, .amqig-cell").length) closeZoom();
    }

    function showStage() {
        $("#amqig-stage").removeClass("hide");
        updateTimerBadge();
    }

    function hideStage() {
        $("#amqig-stage").addClass("hide");
        $("#amqig-grid").empty();
        closeZoom();
    }

    function renderGrid() {
        const round = state.round;
        const $grid = $("#amqig-grid").empty();
        if (!round?.shown) return;
        const layout = computeGridLayout(round.shown, $grid.width(), $grid.height(), round.job.aspect);
        let index = 0;
        layout.rowCounts.forEach((rowCount) => {
            const $row = $('<div class="amqig-row"></div>').appendTo($grid);
            for (let column = 0; column < rowCount; column++) $row.append(buildCell(round.job, index++, layout));
        });
    }

    function buildCell(job, index, { cellWidth, cellHeight }) {
        const frame = job.frames[index];
        const $cell = $(`<div class="amqig-cell" data-index="${index}"></div>`).css({ width: cellWidth, height: cellHeight });
        if (frame?.status === "ready") return $cell.addClass("clickAble").append(frame.canvas);
        const icon = frame?.status === "error" ? "fa-exclamation-triangle" : "fa-spinner fa-pulse";
        return $cell.append(`<i class="fa ${icon}" aria-hidden="true"></i>`);
    }

    function onCellClick(event) {
        openZoom(Number(event.currentTarget.dataset.index));
    }

    function openZoom(index) {
        const sourceCanvas = state.round?.job.frames[index]?.canvas;
        if (!sourceCanvas) return;
        const $zoom = $("#amqig-zoom");
        const canvas = $zoom.children("canvas")[0];
        canvas.width = sourceCanvas.width;
        canvas.height = sourceCanvas.height;
        canvas.getContext("2d").drawImage(sourceCanvas, 0, 0);
        state.zoomIndex = index;
        $zoom.removeClass("hide");
        positionZoom();
    }

    function stepZoom(direction) {
        const { job, shown } = state.round ?? {};
        if (!job) return;
        const readyIndexes = job.frames
            .slice(0, shown)
            .map((frame, index) => (frame?.status === "ready" ? index : null))
            .filter((index) => index !== null);
        if (readyIndexes.length < 2) return;
        const position = readyIndexes.indexOf(state.zoomIndex);
        openZoom(readyIndexes[(position + direction + readyIndexes.length) % readyIndexes.length]);
    }

    function positionZoom() {
        const $zoom = $("#amqig-zoom");
        if ($zoom.hasClass("hide")) return;
        const area = document.querySelector(CONFIG.selectors.quizPage).getBoundingClientRect();
        const origin = $zoom[0].offsetParent?.getBoundingClientRect() ?? { top: 0, left: 0 };
        const margin = CONFIG.zoomMarginPx;
        const canvas = $zoom.children("canvas")[0];
        const aspect = canvas.width / canvas.height;
        const width = Math.min(area.width - 2 * margin, (area.height - 2 * margin) * aspect);
        const height = width / aspect;
        $zoom.css({
            top: area.top - origin.top + (area.height - height) / 2,
            left: area.left - origin.left + (area.width - width) / 2,
            width,
            height,
        });
        resetZoomView();
    }

    function onGridWheel(event) {
        const cell = event.target.closest(".amqig-cell");
        if (!cell || event.deltaY >= 0) return;
        event.preventDefault();
        openZoom(Number(cell.dataset.index));
    }

    function onZoomWheel(event) {
        event.preventDefault();
        const view = state.zoomView;
        if (event.deltaY > 0 && view.scale <= 1) {
            closeZoom();
            return;
        }
        // proportional to the wheel distance, so touchpads zoom as smoothly as mouse wheels
        const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE;
        const distance = clamp(lines ? event.deltaY * 33 : event.deltaY, -100, 100);
        const scale = clamp(view.scale * CONFIG.zoomWheelFactor ** (-distance / 100), 1, CONFIG.zoomMaxScale);
        const rect = event.currentTarget.getBoundingClientRect();
        zoomAround(scale, event.clientX - rect.left, event.clientY - rect.top, rect);
    }

    function zoomAround(scale, pointX, pointY, { width, height }) {
        const view = state.zoomView;
        const ratio = scale / view.scale;
        view.x = clamp(pointX - (pointX - view.x) * ratio, width - width * scale, 0);
        view.y = clamp(pointY - (pointY - view.y) * ratio, height - height * scale, 0);
        view.scale = scale;
        applyZoomView();
    }

    function resetZoomView() {
        state.zoomView = { scale: 1, x: 0, y: 0 };
        applyZoomView();
    }

    function applyZoomView() {
        const { scale, x, y } = state.zoomView;
        $("#amqig-zoom > canvas").css("transform", `translate(${x}px, ${y}px) scale(${scale})`);
    }

    function closeZoom() {
        state.zoomIndex = null;
        $("#amqig-zoom").addClass("hide");
    }

    function onWindowResize() {
        clearTimeout(state.resizeTimer);
        state.resizeTimer = setTimeout(
            guard(() => {
                if (state.round) renderGrid();
                positionZoom();
            }),
            CONFIG.resizeDelayMs,
        );
    }

    function observeTimer() {
        const observer = new MutationObserver(guard(updateTimerBadge));
        [CONFIG.selectors.hiderText, CONFIG.selectors.extraTimeCounter].forEach((selector) => {
            const element = document.querySelector(selector);
            if (element) observer.observe(element, { childList: true, characterData: true, subtree: true });
        });
    }

    function updateTimerBadge() {
        // one countdown for guess time + extra guess time, read from the hidden native counter
        const main = Number.parseInt($(CONFIG.selectors.hiderText).text(), 10);
        const extra = Number.parseInt($(CONFIG.selectors.extraTimeCounter).text(), 10) || 0;
        const visible = Boolean(state.round) && Number.isFinite(main);
        $("#amqig-timer")
            .toggleClass("hide", !visible)
            .text(visible ? main + extra : "");
    }

    function observeRoomNames() {
        const observer = new MutationObserver(guard(onRoomNamesMutated));
        [CONFIG.selectors.roomContainer, CONFIG.selectors.lobbyRoomName].forEach((selector) => {
            const element = document.querySelector(selector);
            if (element) observer.observe(element, { childList: true, characterData: true, subtree: true });
        });
        document.querySelectorAll(CONFIG.selectors.roomNames).forEach(decorateRoomName);
    }

    function onRoomNamesMutated(mutations) {
        const names = new Set();
        mutations.forEach(({ target, addedNodes }) => {
            const element = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
            const owner = element?.closest(CONFIG.selectors.roomNames);
            if (owner) names.add(owner);
            addedNodes.forEach((node) => node.querySelectorAll?.(CONFIG.selectors.roomNames).forEach((name) => names.add(name)));
        });
        names.forEach(decorateRoomName);
    }

    function decorateRoomName(element) {
        const text = element.textContent.trim();
        if (!text.startsWith(CONFIG.roomPrefix)) return;
        const badge = document.createElement("span");
        badge.className = "label label-info amqig-roomBadge";
        badge.textContent = CONFIG.roomBadgeText;
        element.replaceChildren(badge, text.slice(CONFIG.roomPrefix.length));
        $(badge).tooltip({ title: CONFIG.modeName, placement: "top", container: "body" });
    }

    function isIgRoomName(roomName) {
        return typeof roomName === "string" && roomName.startsWith(CONFIG.roomPrefix);
    }

    function isIgActive() {
        const settings = quiz?.quizSettings;
        if (!settings || isScriptDisabled()) return false;
        // a solo room may not keep its name, so the host also remembers what it picked
        return isIgRoomName(settings.roomName) || Boolean(quiz.soloMode && state.soloIg);
    }

    function isIgHost() {
        if (isScriptDisabled()) return false;
        if (lobby?.inLobby) return lobby.isHost && !lobby.soloMode && isIgRoomName(lobby.settings?.roomName);
        return Boolean(quiz?.inQuiz && quiz.isHost && !quiz.soloMode && isIgActive());
    }

    function inRankedRoom() {
        if (lobby?.inLobby) return lobby.settings?.gameMode === CONFIG.rankedGameMode;
        return Boolean(quiz?.inQuiz && quiz.gameMode === CONFIG.rankedGameMode);
    }

    // a ranked room switches the script off until the player hosts or joins another room
    function isScriptDisabled() {
        return state.rankedRoom || inRankedRoom();
    }

    function unlessRanked(handler) {
        return (...args) => {
            if (!isScriptDisabled()) handler(...args);
        };
    }

    function isMemberToCheck(name) {
        return Boolean(name) && name !== selfName && isIgHost();
    }

    function hasPassedCheck(name) {
        return state.members.get(name)?.result === "ok";
    }

    function isRejected(member) {
        return member?.result === "outdated" || member?.result === "missing";
    }

    function isScriptPinMessage(message) {
        return typeof message === "string" && CONFIG.pinMessagePattern.test(message);
    }

    function isVersionCheckMessage(message) {
        if (typeof message !== "string") return false;
        return CONFIG.checkMessagePattern.test(message) || CONFIG.replyMessagePattern.test(message);
    }

    function sendGameChat(message) {
        socket.sendCommand({ type: "lobby", command: "game chat message", data: { msg: message, teamMessage: false } });
    }

    function nativeGuessTimeColumn() {
        return $(CONFIG.selectors.nativeGuessTime).closest(".col-xs-6");
    }

    function igEnabledForModal() {
        if (isHostingNewRoom()) return state.saved.enabled;
        if (isPreviewMode() || !lobby?.inLobby) return state.ui.enabled;
        return isIgRoomName(lobby.settings?.roomName) || Boolean(lobby.soloMode && state.soloIg);
    }

    function isHostingNewRoom() {
        return !$(CONFIG.selectors.hostButton).hasClass("hidden");
    }

    function isPreviewMode() {
        return !$(CONFIG.selectors.previewButtons).hasClass("hidden");
    }

    function currentHostName() {
        return state.hostName ?? lobby?.hostName ?? null;
    }

    function hasReadyFrame(job) {
        return job.frames.some((frame) => frame?.status === "ready");
    }

    function activeConfig() {
        return state.roomConfig ?? normalizeConfig(CONFIG.defaults.config);
    }

    function configKey(config) {
        const moments = config.randomMoments ? config.randomRange : config.fixedMoments;
        return JSON.stringify([config.imageCount, config.randomMoments, moments]);
    }

    function formatConfigMessage(config) {
        const images = `${config.imageCount} ${config.imageCount === 1 ? "image" : "images"}`;
        const timing = config.interval > 0 ? `every ${config.interval}s` : "all at once";
        const moments = config.randomMoments
            ? `random moments ${config.randomRange[0]}-${config.randomRange[1]}%`
            : `moments ${config.fixedMoments.join("/")}%`;
        return `${CONFIG.roomPrefix} ${images}, ${timing}, ${moments}`;
    }

    function parseConfigMessage(message) {
        const match = CONFIG.configMessagePattern.exec(message);
        if (!match) return null;
        const [, count, interval, rangeLow, rangeHigh, fixed] = match;
        return normalizeConfig({
            imageCount: Number(count),
            interval: Number(interval ?? 0),
            randomMoments: fixed === undefined,
            randomRange: [Number(rangeLow), Number(rangeHigh)],
            fixedMoments: fixed ? fixed.split("/").map(Number) : [],
        });
    }

    function normalizeConfig(raw) {
        const defaults = CONFIG.defaults.config;
        const imageCount = clampInteger(raw.imageCount, CONFIG.imageCount, defaults.imageCount);
        return {
            imageCount,
            interval: clampInteger(raw.interval, CONFIG.interval, defaults.interval),
            randomMoments: raw.randomMoments !== false,
            randomRange: normalizeRange(raw.randomRange) ?? [...defaults.randomRange],
            fixedMoments: normalizeMoments(raw.fixedMoments, imageCount),
        };
    }

    function normalizeRange(range) {
        if (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isFinite)) return null;
        return range.map((value) => clamp(Math.round(value), CONFIG.momentRange.min, CONFIG.momentRange.max)).sort((a, b) => a - b);
    }

    function normalizeMoments(moments, count) {
        const valid = Array.isArray(moments) && moments.length && moments.every(Number.isFinite);
        if (!valid) return spreadMoments(count).map(Math.round);
        const { min, max } = CONFIG.momentRange;
        const sorted = moments.map((moment) => clamp(Math.round(moment), min, max)).sort((a, b) => a - b);
        const resized = resizeMoments(sorted, count);
        const spaced = resized.every((moment, index) => index === 0 || moment - resized[index - 1] >= CONFIG.minMomentGap);
        return spaced ? resized : spreadMoments(count).map(Math.round);
    }

    function resizeMoments(moments, count) {
        const result = moments.slice(0, count);
        while (result.length < count) {
            const bounds = [CONFIG.momentRange.min, ...result, CONFIG.momentRange.max];
            const gaps = bounds.slice(1).map((bound, index) => bound - bounds[index]);
            const widest = gaps.indexOf(Math.max(...gaps));
            result.splice(widest, 0, Math.round((bounds[widest] + bounds[widest + 1]) / 2));
        }
        return result;
    }

    function spreadMoments(count, low = CONFIG.momentRange.min, high = CONFIG.momentRange.max) {
        return Array.from({ length: count }, (_, index) => low + ((index + 1) * (high - low)) / (count + 1));
    }

    function computeMoments(config, songId) {
        if (!config.randomMoments) return [...config.fixedMoments];
        // seeded by the song so every player gets the same images
        const random = seededRandom(String(songId));
        return randomMoments(config.imageCount, config.randomRange, random);
    }

    function randomMoments(count, [low, high], random) {
        const gap = CONFIG.minMomentGap;
        const slack = high - low - (count - 1) * gap;
        if (slack < 0) return spreadMoments(count, low, high);
        return Array.from({ length: count }, () => random() * slack)
            .sort((a, b) => a - b)
            .map((offset, index) => low + offset + index * gap);
    }

    function seededRandom(text) {
        let seed = hashString(text);
        return () => {
            seed = (seed + 0x6d2b79f5) | 0;
            let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
            return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
        };
    }

    function hashString(text) {
        let hash = 2166136261;
        for (const character of text) {
            hash ^= character.codePointAt(0);
            hash = Math.imul(hash, 16777619);
        }
        return hash >>> 0;
    }

    function computeGridLayout(count, width, height, aspect) {
        const gap = CONFIG.cellGapPx;
        let best = { rows: 1, cellWidth: 0 };
        for (let rows = 1; rows <= count; rows++) {
            const columns = Math.ceil(count / rows);
            const widthLimit = (width - gap * (columns - 1)) / columns;
            const heightLimit = ((height - gap * (rows - 1)) / rows) * aspect;
            const cellWidth = Math.min(widthLimit, heightLimit);
            if (cellWidth > best.cellWidth + 0.5) best = { rows, cellWidth };
        }
        const cellWidth = Math.max(0, Math.floor(best.cellWidth));
        return { rowCounts: distributeRows(count, best.rows), cellWidth, cellHeight: Math.floor(cellWidth / aspect) };
    }

    function distributeRows(count, rows) {
        const counts = Array(rows).fill(Math.floor(count / rows));
        let extra = count % rows;
        // spread the longer rows symmetrically so the grid mirrors top to bottom when possible
        if (rows % 2 === 1 && extra % 2 === 1) {
            counts[(rows - 1) / 2]++;
            extra--;
        }
        for (let index = 0; extra >= 2 && index < Math.floor(rows / 2); index++) {
            counts[index]++;
            counts[rows - 1 - index]++;
            extra -= 2;
        }
        for (let index = 0; extra > 0; index++, extra--) counts[index]++;
        return counts;
    }

    function pickVideoUrl(videoInfo) {
        const videoMap = videoInfo?.videoMap;
        if (!videoMap) return null;
        const priority = options.getHostPriorityList?.();
        const hosts = [...new Set([...(Array.isArray(priority) ? priority : []), ...Object.keys(videoMap)])];
        for (const resolution of CONFIG.frameResolutions) {
            const host = hosts.find((name) => videoMap[name]?.[resolution] != null);
            if (host) return videoResolver.formatUrl(videoMap[host][resolution], videoInfo.encrypted);
        }
        return null;
    }

    function createFrameVideo(url) {
        const video = document.createElement("video");
        video.muted = true;
        video.preload = "metadata";
        video.src = url;
        return video;
    }

    function releaseVideo(video) {
        video.removeAttribute("src");
        video.load();
    }

    function seekVideo(video, time) {
        if (video.error) return Promise.reject(new Error("the video failed to load"));
        const seeked = waitForMediaEvent(video, "seeked", CONFIG.seekTimeoutMs);
        video.currentTime = time;
        return seeked;
    }

    function waitForMediaEvent(media, eventName, timeoutMs) {
        return new Promise((resolve, reject) => {
            const cleanup = () => {
                clearTimeout(timer);
                media.removeEventListener(eventName, onEvent);
                media.removeEventListener("error", onError);
            };
            const onEvent = () => {
                cleanup();
                resolve();
            };
            const onError = () => {
                cleanup();
                reject(new Error(media.error?.message || `video error ${media.error?.code ?? ""}`));
            };
            const timer = setTimeout(() => {
                cleanup();
                reject(new Error(`${eventName} timed out`));
            }, timeoutMs);
            media.addEventListener(eventName, onEvent);
            media.addEventListener("error", onError);
        });
    }

    function drawFrame(video) {
        const scale = Math.min(1, CONFIG.frameMaxWidth / video.videoWidth);
        const canvas = document.createElement("canvas");
        canvas.className = "amqig-frame";
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
        return canvas;
    }

    function loadSavedSettings() {
        const defaults = { enabled: CONFIG.defaults.enabled, config: normalizeConfig(CONFIG.defaults.config) };
        try {
            const stored = JSON.parse(localStorage.getItem(CONFIG.storageKey)) ?? {};
            const config = normalizeConfig({ ...CONFIG.defaults.config, ...stored.config });
            return { ...defaults, ...stored, config };
        } catch (error) {
            logError("could not read saved settings", error);
            return defaults;
        }
    }

    function persistSaved() {
        localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.saved));
    }

    function nativeText(key, fallback, params) {
        const text = localizationHandler?.translate(key, params);
        return text && text !== key ? text : fallback;
    }

    function compareVersions(first, second) {
        const parse = (version) => String(version).split(".").map((part) => Number.parseInt(part, 10) || 0);
        const [left, right] = [parse(first), parse(second)];
        for (let index = 0; index < Math.max(left.length, right.length); index++) {
            const difference = (left[index] ?? 0) - (right[index] ?? 0);
            if (difference) return Math.sign(difference);
        }
        return 0;
    }

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    function clampInteger(value, { min, max }, fallback) {
        const number = Number(value);
        return Number.isFinite(number) ? clamp(Math.round(number), min, max) : fallback;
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

    function defer(handler) {
        return (payload) => setTimeout(guard(() => handler(payload)), 0);
    }

    const loadCheck = setInterval(() => {
        if (!document.querySelector("#loadingScreen.hidden")) return;
        clearInterval(loadCheck);
        try {
            init();
        } catch (error) {
            logError("init failed", error);
        }
    }, 500);
})();
