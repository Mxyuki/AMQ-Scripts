// ==UserScript==
// @name         AMQ Skin Plus
// @namespace    https://github.com/Mxyuki/AMQ-Scripts
// @version      5.0.0
// @description  Rebuilds the avatar shop: character browser, recolor grid, filters, wishlist, bulk buy, gacha with drop rates and pull animation, emotes, backgrounds and decorations.
// @author       Myuki
// @match        https://*.animemusicquiz.com/*
// @downloadURL  https://github.com/Mxyuki/AMQ-Scripts/raw/refs/heads/main/amqSkinPlus.user.js
// @updateURL    https://github.com/Mxyuki/AMQ-Scripts/raw/refs/heads/main/amqSkinPlus.user.js
// ==/UserScript==

"use strict";

(() => {
    if (typeof Listener === "undefined") return;

    const CONFIG = {
        debug: false,
        prefix: "amqas",
        storageKey: "amqAvatarShop.settings",
        tileImageSize: 250,
        revealImageSize: 600,
        renderDelayMs: 100,
        walletRefreshMs: 1000,
        flatChunkSize: 200,
        minChargeMs: 1800,
        flipIntervalMs: 260,
        highTierPauseMs: 700,
        nativeDoneFallbackMs: 25000,
        bulkDelayMs: 500,
        bulkResponseTimeoutMs: 10000,
        resonancePointsPerRoll: 1,
        resonanceMaxWithoutTarget: 50,
        particleCount: 28,
        historyMax: 1000,
        historyMinOverlap: 5,
        historyPageSize: 12,
        featuredCount: 3,
        featuredMinTier: 3,
        // AMQ gives 1 ticket per level up and 6 on every tenth level
        levelTickets: { regular: 1, tenth: 6 },
        ratesRowLimit: 250,
        spineLoadMaxFrames: 900,
        // odds published in the client's ticket help text (avatar_window.ticket_system)
        rollRates: { 1: 0.85, 2: 0.1, 3: 0.045, 4: 0.005 },
        // help text: a focused roll has a 50% chance to be a non-duplicate of the focus, rarity odds unchanged
        focusChance: 0.5,
        noteIconSrc: "/img/ui/currency/Icon_Normal.svg",
        rhythmIconSrc: "https://animemusicquiz.com/cdn/v1/ui/currency/30px/rhythm.webp",
        tokenIconSrc: "https://animemusicquiz.com/cdn/v1/badges/50px/avatar-token.webp",
        // avatar canvases come in three heights; the client widens the shorter ones (sizeMod20/51) so characters match
        sizeModsByRatio: [
            { ratio: 375 / 250, scale: 1 },
            { ratio: 354 / 250, scale: 1.2 },
            { ratio: 321 / 250, scale: 1.51 },
        ],
        tiers: {
            0: { label: "T0", name: "Notes" },
            1: { label: "T1", name: "Common" },
            2: { label: "T2", name: "Rare" },
            3: { label: "T3", name: "Epic" },
            4: { label: "T4", name: "Legendary" },
        },
        // rarity colors carry meaning AMQ has no class for; 1-4 are the client's own roll animation tier colors
        tierColors: { 0: "#9e9e9e", 1: "#efe0cd", 2: "#66abff", 3: "#c27be0", 4: "#eda55a" },
        // the player asked for a self-contained look (like AMQ Friend List Plus) that Stylus themes do not repaint
        palette: {
            base: "rgba(27, 27, 27, 0.98)",
            glass: "rgba(27, 27, 27, 0.86)",
            panel: "rgba(255, 255, 255, 0.045)",
            panelHover: "rgba(255, 255, 255, 0.075)",
            inset: "rgba(0, 0, 0, 0.22)",
            border: "rgba(255, 255, 255, 0.08)",
            borderStrong: "rgba(255, 255, 255, 0.16)",
            text: "#dfe7ff",
            muted: "rgba(217, 217, 217, 0.55)",
            accent: "#4497ea",
            accentHover: "#5aa6f0",
            accentSoft: "rgba(68, 151, 234, 0.16)",
            success: "#5cc77a",
            danger: "#e7726e",
            dangerSoft: "rgba(217, 83, 79, 0.18)",
            gold: "#e5be6a",
            wish: "#e8799f",
        },
        tabs: [
            { id: "avatars", label: "Avatars", icon: "users" },
            { id: "wishlist", label: "Wishlist", icon: "heart" },
            { id: "favorites", label: "Favorites", icon: "star" },
            { id: "tickets", label: "Gacha", icon: "ticket", nativeSection: "tickets" },
            { id: "emotes", label: "Emotes", icon: "smile-o" },
            { id: "backgrounds", label: "Backgrounds", icon: "picture-o" },
            { id: "decorations", label: "Decorations", icon: "magic" },
        ],
        gachaPages: [
            { id: "summon", label: "Summon", icon: "star" },
            { id: "shop", label: "Shop", icon: "shopping-bag" },
            { id: "gift", label: "Gift", icon: "gift" },
            { id: "history", label: "History", icon: "history" },
        ],
        choices: {
            view: [["characters", "Characters"], ["skins", "All Skins"]],
            ownership: [["all", "All"], ["owned", "Owned"], ["unowned", "Not Owned"]],
            availability: [["all", "All"], ["obtainable", "Obtainable"], ["unobtainable", "Unobtainable"]],
            season: [["all", "All"], ["seasonal", "Seasonal"], ["permanent", "Permanent"]],
            base: [["all", "All"], ["ready", "No Rhythm Base"], ["locked", "Needs Rhythm Base"]],
            sort: [["default", "Default"], ["newest", "Newest"], ["name", "Name"], ["progress", "Progress"]],
            side: [["front", "Front"], ["back", "Back"]],
        },
        rateKinds: [["all", "All"], ["skin", "Skins"], ["emote", "Emotes"], ["background", "Backgrounds"], ["decoration", "Decorations"]],
        options: [
            { key: "seeThrough", label: "See-through Background" },
            { key: "customGacha", label: "Pull Animation" },
            { key: "animateSkins", label: "Animate Animated Skins" },
        ],
        defaultSettings: {
            view: "characters",
            sort: "default",
            tiers: [],
            ownership: "all",
            availability: "all",
            season: "all",
            base: "all",
            customGacha: true,
            seeThrough: false,
            animateSkins: false,
            wishlist: [],
            history: [],
            knownCharacterIds: null,
            knownLineIds: null,
        },
        defaultItemFilters: { search: "", ownership: "all", availability: "all", tiers: [], side: "front" },
        targetPreset: { tiers: [3, 4], ownership: "unowned", availability: "obtainable", season: "all", base: "all" },
    };

    const P = CONFIG.prefix;

    const state = {
        settings: null,
        catalog: null,
        tab: "avatars",
        gachaPage: "summon",
        headerKey: null,
        search: "",
        searchTokens: [],
        favoriteSearch: "",
        wishlistSearch: "",
        characterId: null,
        lineId: null,
        matches: new Set(),
        flatQueue: [],
        flatObserver: null,
        renderTimer: null,
        walletTimer: null,
        previewFrame: null,
        pickingTarget: null,
        resonance: { avatarId: null, colorId: null, points: 0, target: null },
        gacha: null,
        pendingNativeGacha: null,
        bulk: null,
        rates: null,
        itemFilters: {},
        collapsedGroups: new Set(),
        spines: [],
        gift: { name: null, avatarInfo: null, message: "", search: "" },
        historyLimit: CONFIG.historyPageSize,
        amqRecentRewards: null,
        featured: null,
        ui: {},
    };

    const log = (...args) => CONFIG.debug && console.log("[AMQ AvatarShop]", ...args);
    const logError = (...args) => console.error("[AMQ AvatarShop]", ...args);

    function init() {
        if (!storeWindow?.topBar) {
            logError("store window not set up, script disabled");
            return;
        }
        state.settings = loadSettings();
        ["emotes", "backgrounds", "decorations"].forEach((kind) => {
            state.itemFilters[kind] = structuredClone(CONFIG.defaultItemFilters);
        });
        readInitialResonance();
        safely(syncAmqHistory);
        injectStyle();
        buildUI();
        buildPreviewHead();
        wrapClientMethods();
        bindListeners();
        window.amqAvatarShop = { testPull };
        log("ready");
    }

    function bindListeners() {
        new Listener("unlock avatar", onUnlockAvatar).bindListener();
        new Listener("ticket roll result", onTicketRollResult).bindListener();
        new Listener("ticket roll error", onTicketRollError).bindListener();
        new Listener("set resonance target", onSetResonanceTarget).bindListener();
        new Listener("new favorite avatar", onFavoritesChanged).bindListener();
        new Listener("remove favorite avatar", onFavoritesChanged).bindListener();
        ["lock avatar", "use avatar", "emote unlocked", "emote locked", "background unlocked", "background locked", "decoration unlocked", "decoration locked"]
            .forEach((event) => new Listener(event, onStoreItemChanged).bindListener());
    }

    function onUnlockAvatar(payload) {
        if (state.bulk?.waiting && !payload.ticketReward) {
            safely(() => onBulkResponse(payload));
            return;
        }
        onStoreItemChanged();
    }

    function onStoreItemChanged() {
        if (state.bulk?.running) return;
        scheduleRender();
        schedulePreview();
    }

    function onFavoritesChanged() {
        if (state.tab === "favorites") scheduleRender();
    }

    function onSetResonanceTarget(payload) {
        if (!payload.succ || !state.pickingTarget) return;
        stopPickingTarget();
        state.gachaPage = "summon";
        selectTab("tickets");
    }

    function onTicketRollResult(payload) {
        safely(() => recordHistory(payload.rewardList));
        safely(() => receiveGachaResults(payload.rewardList, payload.resonanceState));
    }

    function onTicketRollError() {
        safely(() => closeGacha(false));
    }

    function onResonanceState(resonanceState) {
        state.resonance = toResonance(resonanceState);
        scheduleRender();
    }

    function wrapClientMethods() {
        wrapAfter(StoreWindow.prototype, "show", () => onStoreShown());
        wrapAfter(StoreWindow.prototype, "hide", () => onStoreHidden());
        wrapAfter(StoreWindow.prototype, "showSkin", (characterId, avatarId) => openCharacter(characterId, avatarId));
        wrapAfter(StoreWindow.prototype, "showTicketStore", () => openGachaPage("shop"));
        wrapAfter(StoreResonanceSystem.prototype, "setupState", (resonanceState) => onResonanceState(resonanceState));
        wrapAfter(StoreAvatarColumn.prototype, "displayAvatar", () => schedulePreview());
        wrapAfter(StoreAvatarColumn.prototype, "updateActionButton", () => schedulePreview());
        wrapRollMethods();
        silenceDuringBulk(storePriceModal, "transactionComplete");
        silenceDuringBulk(storePriceModal, "transactionFailed");
    }

    function wrapRollMethods() {
        const proto = StoreTicketRollSelector.prototype;
        wrapAfter(proto, "executeSingleRoll", function () {
            if (state.settings.customGacha) startGacha(1, { selector: this });
        });
        wrapAfter(proto, "executeTenRoll", function () {
            if (state.settings.customGacha) startGacha(10, { selector: this });
        });
        wrapAfter(proto, "displayRollSelection", () => exitNativeRoll());
        wrapAfter(proto, "handleDisplayMultiRollTierEndResult", () => markNativeDone());
        wrapAfter(StoreInsdeRewardContainer.prototype, "animationDone", () => markNativeDone());
    }

    function wrapAfter(target, methodName, after) {
        const original = target[methodName];
        target[methodName] = function (...args) {
            const result = original.apply(this, args);
            try {
                after.apply(this, args);
            } catch (error) {
                logError(`after ${methodName}`, error);
            }
            return result;
        };
    }

    // every purchase pops a "transaction complete" message; a bulk buy shows its own progress instead
    function silenceDuringBulk(target, methodName) {
        const original = target[methodName];
        target[methodName] = function (...args) {
            if (state.bulk?.running) return undefined;
            return original.apply(this, args);
        };
    }

    function onStoreShown() {
        if (!state.catalog) state.catalog = buildCatalog();
        refreshWallet();
        clearInterval(state.walletTimer);
        state.walletTimer = setInterval(refreshWallet, CONFIG.walletRefreshMs);
        selectTab(state.tab);
        schedulePreview();
    }

    function onStoreHidden() {
        clearInterval(state.walletTimer);
        destroySpines();
    }

    function buildCatalog() {
        const characters = storeWindow.getAllCharacters().map(buildCharacter);
        const colors = characters.flatMap((character) => character.lines.flatMap((line) => line.colors));
        colors.forEach((entry, index) => {
            entry.index = index;
        });
        rememberKnownContent(characters);
        log(`catalog: ${characters.length} characters, ${colors.length} recolors`);
        return {
            characters,
            colors,
            colorByKey: new Map(colors.map((entry) => [entry.key, entry])),
            characterById: new Map(characters.map((character) => [character.id, character])),
        };
    }

    function buildCharacter(source, index) {
        const character = { id: source.characterId, order: index, name: source.defaultAvatar.avatarName, source, lines: [] };
        character.lines = source.avatars.map((avatar) => buildLine(avatar, character));
        return character;
    }

    function buildLine(avatar, character) {
        const line = { id: avatar.avatarId, name: avatar.outfitName, tier: avatar.ticketTier || 0, source: avatar, character };
        line.iconSrc = cdnFormater.newStoreAvatarIconSrc(avatar.avatarName, avatar.outfitName);
        line.colors = avatar.colors.map((color) => buildColor(color, line)).sort(compareColors);
        line.defaultColor = line.colors.find((entry) => entry.source.defaultColor) || line.colors[0];
        return line;
    }

    function buildColor(color, line) {
        const entry = { key: colorKey(line.id, color.colorId), name: capitalizeMajorWords(color.name), source: color, line };
        entry.character = line.character;
        entry.tier = colorTier(color, line.source);
        entry.searchText = [line.character.name, line.name, color.name, tierSearchWords(entry.tier)].join(" ").toLowerCase();
        return entry;
    }

    // a T4 line is its own avatar, so its recolors keep their own tier (notes recolors are T0)
    function colorTier(color, avatar) {
        if (color.ticketTier) return color.ticketTier;
        if (color.defaultColor) return avatar.ticketTier || 0;
        return 0;
    }

    function compareColors(a, b) {
        if (a.source.defaultColor !== b.source.defaultColor) return a.source.defaultColor ? -1 : 1;
        if (a.tier !== b.tier) return a.tier - b.tier;
        return a.name.localeCompare(b.name);
    }

    function rememberKnownContent(characters) {
        const settings = state.settings;
        if (!settings.knownCharacterIds) settings.knownCharacterIds = characters.map((character) => character.id);
        if (!settings.knownLineIds) settings.knownLineIds = characters.flatMap((character) => character.lines.map((line) => line.id));
        saveSettings();
    }

    function markCharacterSeen(character) {
        const settings = state.settings;
        let changed = false;
        if (!settings.knownCharacterIds.includes(character.id)) {
            settings.knownCharacterIds.push(character.id);
            changed = true;
        }
        character.lines.forEach((line) => {
            if (settings.knownLineIds.includes(line.id)) return;
            settings.knownLineIds.push(line.id);
            changed = true;
        });
        if (changed) saveSettings();
    }

    const colorKey = (avatarId, colorId) => `${avatarId}-${colorId}`;
    const isOwned = (entry) => entry.source.unlocked === true;
    const isLineUnlocked = (line) => isOwned(line.defaultColor);
    const isObtainable = (entry) => Boolean(entry.source.active && entry.line.source.active);
    const isSeasonal = (entry) => Boolean(entry.source.limited || entry.line.source.limited);
    // event colors stay hidden until owned, same as the client
    const isHiddenColor = (entry) => Boolean(entry.source.eventColor) && !isOwned(entry);
    const isNewCharacter = (character) => !state.settings.knownCharacterIds?.includes(character.id);
    const isNewLine = (line) => !state.settings.knownLineIds?.includes(line.id);
    const isWished = (key) => state.settings.wishlist.includes(key);
    const tokensOf = (text) => text.toLowerCase().split(/\s+/).filter(Boolean);
    const fromWishButton = (event) => $(event.target).closest(`.${P}-wishButton`).length > 0;

    // a notes recolor of a seasonal or premium line can't be bought before its rhythm base skin
    function needsRhythmBase(entry) {
        return !entry.source.defaultColor && entry.line.tier > 0 && !isLineUnlocked(entry.line);
    }

    function isEquipped(entry) {
        const active = storeWindow.activeAvatar;
        return active.avatarId === entry.line.id && active.colorId === entry.source.colorId;
    }

    function isPreviewed(entry) {
        const current = storeWindow.avatarColumn?.currentAvatar;
        return current?.avatarId === entry.line.id && current?.colorId === entry.source.colorId;
    }

    function isResonanceTarget(entry) {
        return state.resonance.avatarId === entry.line.id && state.resonance.colorId === entry.source.colorId;
    }

    function tierSearchWords(tier) {
        return `t${tier} ${CONFIG.tiers[tier].name}`;
    }

    // mirrors the client's unlock button price: tiered recolors skip a notes base, tiered bases cost rhythm
    function unlockCost(entry, lineUnlocked = isLineUnlocked(entry.line)) {
        const color = entry.source;
        const avatar = entry.line.source;
        const cost = { notes: 0, rhythm: 0, includesBase: false };
        if (!color.ticketTier && !(avatar.ticketTier && !lineUnlocked)) {
            cost.notes = color.colorPrice + (lineUnlocked ? 0 : avatar.notePrice);
            cost.includesBase = !lineUnlocked;
            return cost;
        }
        if (color.ticketTier) cost.rhythm += TICKET_TIER_RHYTHM_PRICES[color.ticketTier];
        else cost.notes += color.colorPrice || 0;
        if (lineUnlocked) return cost;
        if (avatar.ticketTier) cost.rhythm += TICKET_TIER_RHYTHM_PRICES[avatar.ticketTier];
        else if (!color.ticketTier) cost.notes += avatar.notePrice;
        cost.includesBase = Boolean(avatar.ticketTier) || !color.ticketTier;
        return cost;
    }

    function isPurchasable(entry) {
        if (isOwned(entry) || !isObtainable(entry) || entry.source.unique || entry.source.eventColor) return false;
        const avatar = entry.line.source;
        const needsPaidBase = !isLineUnlocked(entry.line) && (avatar.realMoneyPrice || avatar.patreonTierToUnlock);
        if (needsPaidBase) return false;
        const cost = unlockCost(entry);
        return cost.notes > 0 || cost.rhythm > 0;
    }

    function computeMatches() {
        state.searchTokens = tokensOf(state.search);
        state.matches = new Set(state.catalog.colors.filter(matchesFilters).map((entry) => entry.key));
    }

    function matchesFilters(entry) {
        const settings = state.settings;
        if (isHiddenColor(entry)) return false;
        if (settings.tiers.length && !settings.tiers.includes(entry.tier)) return false;
        if (!matchesChoice(settings.ownership, isOwned(entry), "owned")) return false;
        if (!matchesChoice(settings.availability, isObtainable(entry), "obtainable")) return false;
        if (!matchesChoice(settings.season, isSeasonal(entry), "seasonal")) return false;
        if (!matchesChoice(settings.base, !needsRhythmBase(entry), "ready")) return false;
        return state.searchTokens.every((token) => entry.searchText.includes(token));
    }

    function matchesChoice(choice, value, positiveChoice) {
        return choice === "all" || (choice === positiveChoice) === value;
    }

    function filtersActive() {
        const settings = state.settings;
        const defaults = CONFIG.defaultSettings;
        return Boolean(state.search.trim()) ||
            settings.tiers.length > 0 ||
            ["ownership", "availability", "season", "base"].some((key) => settings[key] !== defaults[key]);
    }

    const visibleColors = (line) => line.colors.filter((entry) => !isHiddenColor(entry));
    const matchingColors = (line) => line.colors.filter((entry) => state.matches.has(entry.key));
    const characterColors = (character) => character.lines.flatMap(visibleColors);
    const countMatches = (character) => character.lines.reduce((sum, line) => sum + matchingColors(line).length, 0);

    function sortCharacters(characters) {
        const sorted = [...characters];
        const sort = state.settings.sort;
        if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
        if (sort === "newest") sorted.sort((a, b) => b.id - a.id);
        if (sort === "progress") sorted.sort((a, b) => completion(b) - completion(a));
        return sorted;
    }

    function completion(character) {
        const colors = characterColors(character);
        return colors.length ? colors.filter(isOwned).length / colors.length : 0;
    }

    function buildUI() {
        const $root = $(rootTemplate());
        $("#storeWindow").addClass(`${P}-active`).append($root);
        state.ui = {
            $root,
            $tabs: $root.find(`#${P}-tabs`),
            $sidebar: $root.find(`#${P}-sidebar`),
            $main: $root.find(`#${P}-main`),
            $header: $root.find(`#${P}-header`),
            $content: $root.find(`#${P}-content`),
            $options: $root.find(`#${P}-options`),
            $bulk: $root.find(`#${P}-bulk`),
            $overlay: $root.find(`#${P}-overlay`),
        };
        buildSidebar();
        bindUIEvents();
        bindContentEvents();
        bindOverlayEvents();
        applyOptions();
        state.ui.$main.perfectScrollbar({ suppressScrollX: true, wheelSpeed: 2 });
        initTooltips($root);
        const storeElement = document.getElementById("storeWindow");
        storeElement.addEventListener("error", onImageError, true);
        storeElement.addEventListener("load", onImageLoad, true);
        [state.ui.$content, state.ui.$overlay].forEach(($container) => $container.on("click", `.${P}-wishButton`, onWishClicked));
    }

    // tooltips are tagged so a re-render can drop the ones whose element vanished under the mouse;
    // hover only: bootstrap's default "hover focus" keeps the bubble open on a clicked (focused) button
    function initTooltips($container) {
        $container.tooltip({
            selector: "[data-toggle='tooltip']",
            container: "body",
            trigger: "hover",
            placement: "top",
            template: `<div class="tooltip ${P}-tooltip" role="tooltip"><div class="tooltip-arrow"></div><div class="tooltip-inner"></div></div>`,
        });
    }

    function clearTooltips() {
        $(`.${P}-tooltip, .${P}-popover`).remove();
    }

    function rootTemplate() {
        const tabs = CONFIG.tabs.map((tab) => `
            <div class="${P}-tab clickAble" data-tab="${tab.id}"><i class="fa fa-${tab.icon}" aria-hidden="true"></i>${tab.label}</div>`).join("");
        return `
            <div id="${P}-root">
                <div id="${P}-nav">
                    <div id="${P}-close" class="clickAble"><i class="fa fa-times" aria-hidden="true"></i></div>
                    <div id="${P}-tabs">${tabs}</div>
                    <div id="${P}-wallet">
                        ${walletItem("notes", CONFIG.noteIconSrc, "Notes")}
                        ${walletItem("rhythm", CONFIG.rhythmIconSrc, "Rhythm")}
                        ${walletItem("tickets", cdnFormater.newTicketSrc(1), "Tickets")}
                        ${walletItem("tokens", CONFIG.tokenIconSrc, "Avatar Tokens")}
                    </div>
                    <div id="${P}-optionsButton" class="${P}-iconButton clickAble" data-toggle="tooltip" data-placement="bottom" title="Options">
                        <i class="fa fa-cog" aria-hidden="true"></i>
                    </div>
                    <div id="${P}-options" class="${P}-popup hide">${optionsTemplate()}</div>
                </div>
                <div id="${P}-sidebar"></div>
                <div id="${P}-main">
                    <div id="${P}-header"></div>
                    <div id="${P}-content"></div>
                </div>
                <div id="${P}-bulk" class="${P}-popup hide"></div>
                <div id="${P}-overlay" class="hide"><div class="${P}-dialog ${P}-popup"></div></div>
            </div>`;
    }

    function walletItem(id, iconSrc, title) {
        return `
            <div class="${P}-walletItem" id="${P}-wallet-${id}" data-toggle="tooltip" data-placement="bottom" title="${title}">
                <img class="${P}-icon" src="${iconSrc}" alt=""><span>0</span>
            </div>`;
    }

    function optionsTemplate() {
        const rows = CONFIG.options.map(({ key, label }) => `
            <label class="${P}-switchRow clickAble">
                <span>${label}</span>
                <input type="checkbox" class="${P}-switchInput" data-option="${key}">
                <span class="${P}-switch"></span>
            </label>`).join("");
        return `<div class="${P}-sectionTitle">Options</div>${rows}`;
    }

    function buildSidebar() {
        const choices = CONFIG.choices;
        state.ui.$sidebar.html(`
            ${searchBox(`${P}-search`, "Character, Skin or Color")}
            ${choiceGroup("View", "view", choices.view)}
            <div class="${P}-group">
                <div class="${P}-sectionTitle">Rarity</div>
                <div class="${P}-choices ${P}-tierChoices">${tierChips([0, 1, 2, 3, 4])}</div>
            </div>
            ${choiceGroup("Ownership", "ownership", choices.ownership)}
            ${choiceGroup("Availability", "availability", choices.availability)}
            ${choiceGroup("Season", "season", choices.season)}
            ${choiceGroup("Base Skin", "base", choices.base, "Seasonal and premium lines need their Rhythm base skin before any notes recolor")}
            ${choiceGroup("Sort Characters", "sort", choices.sort)}
            <div class="${P}-sidebarFooter">
                <button id="${P}-bulkBuy" class="${P}-btn ${P}-btn-accent"><i class="fa fa-shopping-cart" aria-hidden="true"></i> Buy Filtered <span></span></button>
                <button id="${P}-reset" class="${P}-btn"><i class="fa fa-undo" aria-hidden="true"></i> Reset Filters</button>
                <div id="${P}-stats"></div>
            </div>`);
        state.ui.$search = state.ui.$sidebar.find(`#${P}-search`);
        state.ui.$stats = state.ui.$sidebar.find(`#${P}-stats`);
        state.ui.$bulkButton = state.ui.$sidebar.find(`#${P}-bulkBuy`);
    }

    function searchBox(id, placeholder, value = "", attributes = "") {
        return `
            <div class="${P}-searchBox">
                <i class="fa fa-search" aria-hidden="true"></i>
                <input id="${id}" class="${P}-input" type="text" placeholder="${placeholder}" autocomplete="off" value="${escapeHtml(value)}" ${attributes}>
            </div>`;
    }

    function choiceGroup(title, setting, options, help = "") {
        const buttons = options.map(([value, label]) => `
            <button class="${P}-chip" data-setting="${setting}" data-value="${value}">${label}</button>`).join("");
        const helpIcon = help ? ` <i class="fa fa-question-circle" aria-hidden="true" data-toggle="tooltip" title="${help}"></i>` : "";
        return `<div class="${P}-group"><div class="${P}-sectionTitle">${title}${helpIcon}</div><div class="${P}-choices">${buttons}</div></div>`;
    }

    function tierChips(tiers, attribute = "data-tier") {
        return tiers.map((tier) => `
            <button class="${P}-chip ${P}-tierChip" ${attribute}="${tier}" data-toggle="tooltip" title="${tierTitle(tier)}">
                ${tierBadge(tier)} ${CONFIG.tiers[tier].name}
            </button>`).join("");
    }

    function tierTitle(tier) {
        const info = CONFIG.tiers[tier];
        const price = tier === 0 ? "Notes" : `${TICKET_TIER_RHYTHM_PRICES[tier]} Rhythm`;
        return `${info.label} ${info.name} (${price})`;
    }

    function tierBadge(tier) {
        const content = tier === 0
            ? `<img class="${P}-icon" src="${CONFIG.noteIconSrc}" alt="">`
            : "<i class=\"fa fa-star\" aria-hidden=\"true\"></i>".repeat(tier);
        return `<span class="${P}-tierBadge ${P}-tier${tier}">${content}</span>`;
    }

    function baseTierHint(entry) {
        if (entry.line.tier <= entry.tier || entry.line.tier === 0) return "";
        const info = CONFIG.tiers[entry.line.tier];
        const owned = isLineUnlocked(entry.line) ? " (owned)" : "";
        const title = `${info.label} ${info.name} skin line: the base skin costs ${TICKET_TIER_RHYTHM_PRICES[entry.line.tier]} Rhythm${owned}`;
        return `<span class="${P}-baseTier ${P}-tier${entry.line.tier}" data-toggle="tooltip" title="${title}">base ${"<i class=\"fa fa-star\" aria-hidden=\"true\"></i>".repeat(entry.line.tier)}</span>`;
    }

    function wishButton(key) {
        const wished = isWished(key);
        return `
            <span class="${P}-wishButton clickAble ${wished ? `${P}-wished` : ""}" data-wish="${key}" data-toggle="tooltip" title="${wished ? "Remove from Wishlist" : "Add to Wishlist"}">
                <i class="fa fa-heart${wished ? "" : "-o"}" aria-hidden="true"></i>
            </span>`;
    }

    function bindUIEvents() {
        const ui = state.ui;
        ui.$root.on("click", `#${P}-close`, () => storeWindow.toggle());
        ui.$root.on("click", `#${P}-optionsButton`, () => ui.$options.toggleClass("hide"));
        ui.$options.on("change", "[data-option]", onOptionChanged);
        ui.$tabs.on("click", `.${P}-tab`, (event) => selectTab($(event.currentTarget).data("tab")));
        ui.$sidebar.on("click", "[data-setting]", onChoiceClicked);
        ui.$sidebar.on("click", `.${P}-tierChip`, onTierChipClicked);
        ui.$sidebar.on("click", `#${P}-reset`, resetFilters);
        ui.$sidebar.on("click", `#${P}-bulkBuy`, () => safely(() => startBulkBuy(bulkScope(), "Buy Filtered Skins")));
        ui.$search.on("input", () => {
            state.search = ui.$search.val();
            scheduleRender();
        });
        ui.$bulk.on("click", "[data-bulk]", (event) => onBulkButton($(event.currentTarget).data("bulk")));
    }

    function bindContentEvents() {
        const ui = state.ui;
        ui.$header.on("click", "[data-nav]", onNavClicked);
        ui.$header.on("click", "[data-gacha-page]", (event) => openGachaPage($(event.currentTarget).data("gacha-page")));
        ui.$header.on("input", "[data-search-for]", onHeaderSearch);
        ui.$header.on("click", "[data-item-filter]", onItemFilterClicked);
        ui.$header.on("click", `#${P}-autoSwitch`, cycleAutoSwitch);
        ui.$content.on("click", "[data-character]", (event) => openCharacter($(event.currentTarget).data("character")));
        ui.$content.on("click", "[data-line]", (event) => openLine($(event.currentTarget).data("line")));
        ui.$content.on("click", "[data-color]", (event) => !fromWishButton(event) && onTileClicked($(event.currentTarget)));
        ui.$content.on("click", "[data-favorite]", onFavoriteClicked);
        ui.$content.on("click", "[data-item]", (event) => onItemClicked($(event.currentTarget)));
        ui.$content.on("click", "[data-group]", (event) => toggleGroup($(event.currentTarget).data("group")));
        ui.$content.on("click", "[data-action]", (event) => safely(() => onContentAction($(event.currentTarget))));
        ui.$content.on("click", "[data-pull]", (event) => safely(() => doPull(Number($(event.currentTarget).data("pull")))));
        ui.$content.on("click", "[data-focus]", (event) => onFocusClicked(Number($(event.currentTarget).data("focus"))));
        ui.$content.on("click", "[data-pack]", (event) => !$(event.target).closest("button").prop("disabled") && safely(() => buyPack(Number($(event.currentTarget).data("pack")))));
        ui.$content.on("click", "[data-friend]", (event) => selectGiftFriend(String($(event.currentTarget).data("friend"))));
        ui.$content.on("click", "[data-history]", (event) => previewHistoryReward($(event.currentTarget).data("history")));
        ui.$content.on("input", `#${P}-friendSearch`, (event) => updateFriendList(event.currentTarget.value));
        ui.$content.on("input", `#${P}-giftMessage`, (event) => {
            state.gift.message = event.currentTarget.value;
        });
    }

    function onOptionChanged(event) {
        state.settings[$(event.currentTarget).data("option")] = event.currentTarget.checked;
        saveSettings();
        applyOptions();
        render();
    }

    function applyOptions() {
        state.ui.$options.find("[data-option]").each((_, input) => {
            input.checked = Boolean(state.settings[$(input).data("option")]);
        });
        $("#storeWindow").toggleClass(`${P}-seeThrough`, Boolean(state.settings.seeThrough));
    }

    // animated skins have no static body art, fall back to their head icon
    function onImageError(event) {
        const image = event.target;
        if (!image.dataset?.fallback) return;
        image.src = image.dataset.fallback;
        delete image.dataset.fallback;
        image.classList.add(`${P}-headArt`);
    }

    // scale from the real canvas shape so a wrong size flag can't shrink or crop a skin
    function onImageLoad(event) {
        const image = event.target;
        if (!image.classList?.contains(`${P}-avatarImage`) || image.classList.contains(`${P}-headArt`)) return;
        const ratio = image.naturalHeight / image.naturalWidth;
        const closest = CONFIG.sizeModsByRatio.reduce((best, mod) => (Math.abs(mod.ratio - ratio) < Math.abs(best.ratio - ratio) ? mod : best));
        image.style.width = `${closest.scale * 100}%`;
        image.style.left = `${((1 - closest.scale) / 2) * 100}%`;
    }

    function onChoiceClicked(event) {
        const $button = $(event.currentTarget);
        state.settings[$button.data("setting")] = String($button.data("value"));
        saveSettings();
        scheduleRender();
    }

    function onTierChipClicked(event) {
        state.settings.tiers = toggleInList(state.settings.tiers, Number($(event.currentTarget).data("tier")));
        saveSettings();
        scheduleRender();
    }

    function toggleInList(list, value) {
        return list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];
    }

    function resetFilters() {
        const defaults = CONFIG.defaultSettings;
        ["ownership", "availability", "season", "base"].forEach((key) => {
            state.settings[key] = defaults[key];
        });
        state.settings.tiers = [];
        state.search = "";
        state.ui.$search.val("");
        saveSettings();
        scheduleRender();
    }

    function onNavClicked(event) {
        const target = $(event.currentTarget).data("nav");
        if (target === "home") state.characterId = null;
        if (target === "home" || target === "character") state.lineId = null;
        if (target === "cancelTarget") stopPickingTarget();
        render();
        scrollToTop();
    }

    function onHeaderSearch(event) {
        const target = $(event.currentTarget).data("search-for");
        const value = event.currentTarget.value;
        if (target === "favorites") state.favoriteSearch = value;
        else if (target === "wishlist") state.wishlistSearch = value;
        else state.itemFilters[target].search = value;
        scheduleRender();
    }

    function onContentAction($button) {
        const action = $button.data("action");
        const actions = {
            rates: openRates,
            resetFilters,
            resonanceView: viewResonanceTarget,
            resonanceTarget: startPickingTarget,
            redeem: () => $("#swTicketRedeemCodeContainer").trigger("click"),
            patreon: () => $("#patreonModal").modal("show"),
            clearFriend: () => selectGiftFriend(null),
            buyWishlist: () => startBulkBuy(wishlistEntries().filter(isPurchasable), "Buy Wishlist"),
            clearObtained: clearObtainedWishes,
            moreHistory: showMoreHistory,
            clearHistory: confirmClearHistory,
        };
        actions[action]?.();
    }

    function selectTab(tabId) {
        const tab = CONFIG.tabs.find((entry) => entry.id === tabId) || CONFIG.tabs[0];
        if (tab.id !== "tickets") closeGacha(false);
        state.tab = tab.id;
        state.headerKey = null;
        state.ui.$tabs.find(`.${P}-tab`).removeClass(`${P}-selected`).filter(`[data-tab='${tab.id}']`).addClass(`${P}-selected`);
        state.ui.$root.attr("data-tab", tab.id);
        if (tab.nativeSection) openNativeSection(tab.nativeSection);
        else closeNativeSections();
        render();
        scrollToTop();
    }

    function openNativeSection(name) {
        const icon = storeWindow.topBar[name]._topIcon;
        if (icon.open && icon.active) return;
        icon.$iconImage.trigger("click");
    }

    function closeNativeSections() {
        let anyOpen = false;
        ["tickets", "emotes", "backgrounds", "decorations"].forEach((name) => {
            const icon = storeWindow.topBar[name]._topIcon;
            if (!icon.open) return;
            icon.open = false;
            anyOpen = true;
        });
        if (anyOpen) storeWindow.mainContainer.clearSelection();
    }

    function openCharacter(characterId, lineId = null) {
        if (!state.catalog) state.catalog = buildCatalog();
        state.characterId = characterId;
        state.lineId = lineId;
        if (state.tab !== "avatars") selectTab("avatars");
        render();
        scrollToTop();
    }

    function openLine(lineId) {
        state.lineId = lineId;
        render();
        scrollToTop();
    }

    function previewEntry(entry) {
        storeWindow.handleAvatarSelected(entry.source.fullDescription, entry.source.backgroundDescription);
    }

    function onTileClicked($tile) {
        const entry = state.catalog.colorByKey.get($tile.data("color"));
        if (!entry) return;
        previewEntry(entry);
        markSelected($tile);
    }

    function markSelected($element) {
        state.ui.$root.find(`.${P}-selected[data-color], .${P}-selected[data-item], .${P}-selected[data-favorite]`).removeClass(`${P}-selected`);
        $element.addClass(`${P}-selected`);
    }

    function scheduleRender() {
        clearTimeout(state.renderTimer);
        state.renderTimer = setTimeout(() => safely(render), CONFIG.renderDelayMs);
    }

    function render() {
        clearTimeout(state.renderTimer);
        if (!state.catalog || !storeWindow.open) return;
        clearTooltips();
        disconnectFlatObserver();
        destroySpines();
        const renderers = {
            avatars: renderAvatars,
            wishlist: renderWishlist,
            favorites: renderFavorites,
            tickets: renderGachaPage,
            emotes: () => renderItemTab("emotes"),
            backgrounds: () => renderItemTab("backgrounds"),
            decorations: () => renderItemTab("decorations"),
        };
        renderers[state.tab]();
        initSpines();
        state.ui.$main.perfectScrollbar("update");
    }

    function setHeader(key, builder) {
        if (state.headerKey === key) return;
        state.headerKey = key;
        state.ui.$header.html(builder());
    }

    function renderAvatars() {
        computeMatches();
        const character = state.catalog.characterById.get(state.characterId);
        if (!character) {
            state.characterId = null;
            renderHeader([]);
            if (state.settings.view === "skins") renderFlat();
            else renderCharacterGrid();
        } else {
            markCharacterSeen(character);
            renderCharacter(character);
        }
        updateSidebarState();
    }

    function updateSidebarState() {
        const settings = state.settings;
        state.ui.$sidebar.find("[data-setting]").each((_, button) => {
            const selected = settings[$(button).data("setting")] === String($(button).data("value"));
            $(button).toggleClass(`${P}-selected`, selected);
        });
        state.ui.$sidebar.find(`.${P}-tierChip`).each((_, chip) => {
            $(chip).toggleClass(`${P}-selected`, settings.tiers.includes(Number($(chip).data("tier"))));
        });
        const total = state.catalog.colors.filter((entry) => !isHiddenColor(entry)).length;
        state.ui.$stats.text(`${formatNumber(state.matches.size)} / ${formatNumber(total)} skins match`);
        const purchasable = bulkScope().length;
        state.ui.$bulkButton.prop("disabled", purchasable === 0).find("span").text(`(${purchasable})`);
    }

    function renderHeader(crumbs) {
        const parts = [`<span class="clickAble" data-nav="home"><i class="fa fa-th" aria-hidden="true"></i> All Characters</span>`];
        crumbs.forEach(({ label, nav }) => {
            parts.push(`<i class="fa fa-angle-right" aria-hidden="true"></i>`);
            parts.push(nav ? `<span class="clickAble" data-nav="${nav}">${escapeHtml(label)}</span>` : `<b>${escapeHtml(label)}</b>`);
        });
        state.headerKey = null;
        state.ui.$header.html(`
            ${targetBanner()}
            <div class="${P}-banner ${P}-backgroundBanner">
                <i class="fa fa-picture-o" aria-hidden="true"></i> Background Mode: pick any skin to use its background
            </div>
            <div class="${P}-breadcrumb">${parts.join(" ")}</div>`);
    }

    function targetBanner() {
        if (!state.pickingTarget) return "";
        return `
            <div class="${P}-banner ${P}-targetBanner">
                <i class="fa fa-crosshairs" aria-hidden="true"></i>
                Choose an Epic or Legendary skin, then press the target button next to Unlock in the preview.
                <button class="${P}-btn ${P}-btn-small" data-nav="cancelTarget">Cancel</button>
            </div>`;
    }

    function renderCharacterGrid() {
        const showAll = !filtersActive();
        const cards = sortCharacters(state.catalog.characters)
            .map((character) => ({ character, matches: countMatches(character) }))
            .filter(({ matches }) => showAll || matches > 0)
            .map(({ character, matches }) => characterCard(character, matches, showAll));
        state.ui.$content.html(cards.length
            ? `<div class="${P}-grid ${P}-characterGrid">${cards.join("")}</div>`
            : emptyMessage());
    }

    function characterCard(character, matches, showAll) {
        const colors = characterColors(character);
        const owned = colors.filter(isOwned).length;
        const lineCount = character.lines.length;
        const matchText = showAll ? `${lineCount} line${lineCount > 1 ? "s" : ""}` : `${matches} match${matches > 1 ? "es" : ""}`;
        return `
            <div class="${P}-card ${P}-characterCard clickAble" data-character="${character.id}">
                ${isNewCharacter(character) ? `<span class="${P}-newLabel">New</span>` : ""}
                ${characterArt(character)}
                <div class="${P}-cardName">${escapeHtml(character.name)}</div>
                <div class="${P}-cardMeta"><span>${owned}/${colors.length}</span><span>${matchText}</span></div>
                ${progressBar(percentOf(owned, colors.length), owned === colors.length)}
            </div>`;
    }

    function characterArt(character) {
        const entry = character.lines[0].defaultColor;
        return `
            <div class="${P}-characterArt" style="background-image: url('${entry.source.backgroundSrc}')">
                <img src="${avatarHeadSrc(entry)}" loading="lazy" alt="">
            </div>`;
    }

    function progressBar(percent, complete) {
        return `<div class="${P}-bar ${complete ? `${P}-barComplete` : ""}"><div style="width: ${percent}%"></div></div>`;
    }

    function emptyMessage(title = "No Skins Match", body = `<button data-action="resetFilters" class="${P}-btn ${P}-btn-accent">Reset Filters</button>`) {
        return `
            <div class="${P}-empty">
                <i class="fa fa-search" aria-hidden="true"></i>
                <h3>${title}</h3>
                ${body}
            </div>`;
    }

    function renderCharacter(character) {
        if (character.lines.length === 1) state.lineId = character.lines[0].id;
        const line = character.lines.find((entry) => entry.id === state.lineId);
        const multiLine = character.lines.length > 1;
        const crumbs = [{ label: character.name, nav: line && multiLine ? "character" : null }];
        if (line && multiLine) crumbs.push({ label: line.name });
        renderHeader(crumbs);
        if (line) renderLine(character, line);
        else renderLinePicker(character);
    }

    function renderLinePicker(character) {
        state.ui.$content.html(`
            ${characterSummary(character)}
            <div class="${P}-grid ${P}-lineGrid">${character.lines.map(lineCard).join("")}</div>`);
    }

    function characterSummary(character) {
        const colors = characterColors(character);
        const owned = colors.filter(isOwned).length;
        return `
            <div class="${P}-summary">
                <img class="${P}-summaryIcon" src="${avatarHeadSrc(character.lines[0].defaultColor)}" alt="">
                <div>
                    <h2>${escapeHtml(character.name)}</h2>
                    <div class="${P}-muted">${character.lines.length} skin lines · ${owned}/${colors.length} owned · ${countMatches(character)} matching</div>
                </div>
            </div>`;
    }

    function lineCard(line) {
        const colors = visibleColors(line);
        const owned = colors.filter(isOwned).length;
        const matches = matchingColors(line).length;
        return `
            <div class="${P}-card ${P}-lineCard clickAble ${matches ? "" : `${P}-faded`}" data-line="${line.id}">
                ${isNewLine(line) ? `<span class="${P}-newLabel">New</span>` : ""}
                ${artBlock(line.defaultColor)}
                <div class="${P}-cardRow">${tierBadge(line.tier)}${lineFlags(line)}</div>
                <div class="${P}-cardName">${escapeHtml(line.name)}</div>
                <div class="${P}-cardMeta"><span>${owned}/${colors.length} owned</span><span>${matches} match${matches === 1 ? "" : "es"}</span></div>
                ${progressBar(percentOf(owned, colors.length), owned === colors.length)}
            </div>`;
    }

    function lineFlags(line) {
        const flags = [];
        if (line.tier > 0 && !isLineUnlocked(line)) flags.push(flagIcon("lock", `Base skin costs ${TICKET_TIER_RHYTHM_PRICES[line.tier]} Rhythm`, `${P}-tier${line.tier}`));
        if (line.source.limited) flags.push(flagIcon("leaf", line.source.seasonalGroupName || "Seasonal"));
        if (!line.source.active) flags.push(flagIcon("ban", "Unobtainable", `${P}-textDanger`));
        return `<span class="${P}-flags">${flags.join("")}</span>`;
    }

    function flagIcon(icon, title, extraClass = "") {
        return `<i class="fa fa-${icon} ${extraClass}" aria-hidden="true" data-toggle="tooltip" title="${escapeHtml(title)}"></i>`;
    }

    function renderLine(character, line) {
        const strip = character.lines.length > 1 ? lineStrip(character, line) : "";
        const colors = matchingColors(line);
        const tiles = colors.map((entry) => colorTile(entry)).join("");
        state.ui.$content.html(`
            ${strip}
            ${lineSummary(line)}
            ${colors.length ? `<div class="${P}-grid ${P}-tileGrid">${tiles}</div>` : emptyMessage()}`);
    }

    function lineStrip(character, currentLine) {
        const chips = character.lines.map((line) => `
            <div class="${P}-lineChip clickAble ${line === currentLine ? `${P}-selected` : ""} ${matchingColors(line).length ? "" : `${P}-faded`}" data-line="${line.id}">
                <img src="${line.iconSrc}" loading="lazy" alt="">
                <span>${escapeHtml(line.name)}</span>
                ${tierBadge(line.tier)}
            </div>`).join("");
        return `<div class="${P}-lineStrip">${chips}</div>`;
    }

    function lineSummary(line) {
        const colors = visibleColors(line);
        const owned = colors.filter(isOwned).length;
        const tierCounts = [0, 1, 2, 3, 4]
            .map((tier) => ({ tier, count: colors.filter((entry) => entry.tier === tier).length }))
            .filter(({ count }) => count > 0)
            .map(({ tier, count }) => `<span class="${P}-tierCount">${tierBadge(tier)} ${count}</span>`);
        return `
            <div class="${P}-summary ${P}-lineSummary">
                <h2>${escapeHtml(line.name)} ${escapeHtml(line.character.name)}</h2>
                ${tierBadge(line.tier)}
                ${lineFlags(line)}
                <span class="${P}-muted">${owned}/${colors.length} owned</span>
                <span class="${P}-tierCounts">${tierCounts.join("")}</span>
            </div>`;
    }

    function colorTile(entry, showOwner = false) {
        const classes = [`${P}-tile`, "clickAble", `${P}-tierFrame${entry.tier}`];
        if (isOwned(entry)) classes.push(`${P}-owned`);
        if (isPreviewed(entry)) classes.push(`${P}-selected`);
        if (isWished(entry.key)) classes.push(`${P}-wishedTile`);
        return `
            <div class="${classes.join(" ")}" data-color="${entry.key}">
                ${artBlock(entry)}
                <div class="${P}-tileTop"><span class="${P}-badges">${tierBadge(entry.tier)}${baseTierHint(entry)}</span>${tileFlags(entry)}</div>
                ${isOwned(entry) ? "" : wishButton(entry.key)}
                <div class="${P}-tileFooter">
                    <div class="${P}-tileName">${escapeHtml(entry.name)}</div>
                    ${tilePrice(entry)}
                    ${showOwner ? `<div class="${P}-tileOwner">${escapeHtml(entry.line.name)} ${escapeHtml(entry.character.name)}</div>` : ""}
                </div>
            </div>`;
    }

    function artBlock(entry, { optionActive = true, decorations = [], backgroundSrc = entry.source.backgroundSrc } = {}) {
        const decorationImages = decorations.map(({ src, front }) => `
            <img class="avatarDecoration ${front ? "avatarDecorationFront" : ""}" src="${src}" loading="lazy" alt="">`).join("");
        if (entry.source.animated) return animatedArtBlock(entry, backgroundSrc, decorationImages);
        return `
            <div class="${P}-art" style="background-image: url('${backgroundSrc}')">
                ${decorationImages}
                <img class="${P}-avatarImage" src="${avatarImageSrc(entry, CONFIG.tileImageSize, optionActive)}" loading="lazy" alt="" data-fallback="${avatarHeadSrc(entry)}">
            </div>`;
    }

    // the head stays visible until the spine skeleton has loaded, and when WebGL is off
    function animatedArtBlock(entry, backgroundSrc, decorationImages) {
        return `
            <div class="${P}-art" style="background-image: url('${backgroundSrc}')" data-spine="${entry.key}">
                ${decorationImages}
                <img class="${P}-avatarImage ${P}-headArt" src="${avatarHeadSrc(entry)}" loading="lazy" alt="">
            </div>`;
    }

    // animatedHeadColorName is the default color's name on most skins, so static art must use the color's own name
    function avatarImageSrc(entry, size, optionActive = true) {
        const avatar = entry.line.source;
        return cdnFormater.newSizedAvatarSrc(avatar.avatarName, avatar.outfitName, avatar.optionName, optionActive, entry.source.name, cdnFormater.AVATAR_POSE_IDS.BASE, size);
    }

    // getAvatarHeadSrc swaps in animatedHeadColorName, which recolors share; only animated colors need it
    function avatarHeadSrc(entry) {
        const color = entry.source;
        if (color.animatedHeadColorName) return color.getAvatarHeadSrc(true).src;
        const { avatarName, outfitName, optionName } = color.avatar;
        return cdnFormater.newAvatarHeadSrc(avatarName, outfitName, optionName, true, color.name);
    }

    function tileFlags(entry) {
        const flags = [];
        if (isEquipped(entry)) flags.push(flagIcon("user", "In Use", `${P}-textSuccess`));
        if (isResonanceTarget(entry)) flags.push(flagIcon("crosshairs", "Resonance Target", `${P}-textAccent`));
        if (isOwned(entry)) flags.push(flagIcon("check", "Owned", `${P}-textSuccess`));
        if (!isObtainable(entry)) flags.push(flagIcon("ban", "Unobtainable", `${P}-textDanger`));
        if (isSeasonal(entry)) flags.push(flagIcon("leaf", entry.source.seasonalGroupName || "Seasonal"));
        if (entry.source.animated) flags.push(flagIcon("film", "Animated"));
        if (entry.source.unique) flags.push(flagIcon("diamond", "Unique"));
        return `<span class="${P}-flags">${flags.join("")}</span>`;
    }

    function tilePrice(entry) {
        if (isOwned(entry)) return `<div class="${P}-tilePrice ${P}-textSuccess">Owned</div>`;
        if (!isObtainable(entry)) return `<div class="${P}-tilePrice ${P}-textDanger">Unavailable</div>`;
        if (entry.source.unique) return `<div class="${P}-tilePrice ${P}-textGold">Unique</div>`;
        return `<div class="${P}-tilePrice">${costHtml(unlockCost(entry))}</div>`;
    }

    function costHtml({ notes, rhythm }) {
        const parts = [];
        if (notes) parts.push(`<span><img class="${P}-icon" src="${CONFIG.noteIconSrc}" alt="">${formatNumber(notes)}</span>`);
        if (rhythm) parts.push(`<span><img class="${P}-icon" src="${CONFIG.rhythmIconSrc}" alt="">${formatNumber(rhythm)}</span>`);
        return parts.join("") || "Free";
    }

    function renderFlat() {
        state.flatQueue = sortCharacters(state.catalog.characters)
            .flatMap((character) => character.lines.flatMap(matchingColors));
        state.ui.$content.html(state.flatQueue.length ? `<div class="${P}-grid ${P}-tileGrid"></div>` : emptyMessage());
        appendFlatChunk();
    }

    function appendFlatChunk() {
        const chunk = state.flatQueue.splice(0, CONFIG.flatChunkSize);
        if (!chunk.length) return;
        state.ui.$content.children(`.${P}-tileGrid`).append(chunk.map((entry) => colorTile(entry, true)).join(""));
        initSpines();
        state.ui.$main.perfectScrollbar("update");
        if (state.flatQueue.length) observeFlatSentinel();
    }

    function observeFlatSentinel() {
        const $sentinel = $(`<div class="${P}-sentinel"></div>`).appendTo(state.ui.$content);
        state.flatObserver = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            disconnectFlatObserver();
            $sentinel.remove();
            safely(appendFlatChunk);
        }, { root: state.ui.$main[0], rootMargin: "600px" });
        state.flatObserver.observe($sentinel[0]);
    }

    function disconnectFlatObserver() {
        state.flatObserver?.disconnect();
        state.flatObserver = null;
    }

    function initSpines() {
        if (!state.catalog || typeof webGlEnabled !== "function" || !webGlEnabled()) return;
        $("#storeWindow").find("[data-spine]").not(`.${P}-spineReady`).each((_, element) => {
            const entry = state.catalog.colorByKey.get(element.dataset.spine);
            if (entry) safely(() => createSpine(element, entry.source));
        });
    }

    function createSpine(element, color) {
        element.classList.add(`${P}-spineReady`);
        const $host = $(`<div class="${P}-spineHost"></div>`).appendTo(element);
        const display = new AvatarDisplayHandler($host);
        display.displayAvatarAnimated(color.jsonSrc, color.atlasSrc, true);
        const spine = { display, element, frozen: !state.settings.animateSkins, loaded: false, removed: false };
        spine.observer = new ResizeObserver(() => spine.loaded && spine.frozen && refreshFrozenSpine(spine));
        spine.observer.observe(element);
        state.spines.push(spine);
        waitForSpine(spine, 0);
    }

    function waitForSpine(spine, frames) {
        if (spine.removed || frames > CONFIG.spineLoadMaxFrames) return;
        if (!spine.display.spineAnimater?.spineCanvas?.assetLoadDone) {
            requestAnimationFrame(() => waitForSpine(spine, frames + 1));
            return;
        }
        spine.loaded = true;
        spine.element.classList.add(`${P}-spineLoaded`);
        if (spine.frozen) freezeAfterFrames(spine);
    }

    // a still skeleton shows the whole animated skin without keeping a render loop per tile
    function freezeAfterFrames(spine) {
        requestAnimationFrame(() => requestAnimationFrame(() => {
            if (!spine.removed) spine.display.handleDetatched();
        }));
    }

    // resizing a WebGL canvas clears it, so a frozen skin draws one more frame
    function refreshFrozenSpine(spine) {
        if (spine.removed) return;
        spine.display.handleDisplayed();
        freezeAfterFrames(spine);
    }

    function destroySpines() {
        state.spines.forEach((spine) => {
            spine.removed = true;
            spine.observer.disconnect();
            safely(() => spine.display.handleRemoved());
        });
        state.spines = [];
    }

    function onWishClicked(event) {
        event.stopPropagation();
        event.preventDefault();
        toggleWish(String($(event.currentTarget).data("wish")));
    }

    function toggleWish(key) {
        state.settings.wishlist = toggleInList(state.settings.wishlist, key);
        saveSettings();
        clearTooltips();
        const wished = isWished(key);
        $(`[data-wish='${key}']`).each((_, button) => {
            $(button).toggleClass(`${P}-wished`, wished)
                .attr("data-original-title", wished ? "Remove from Wishlist" : "Add to Wishlist")
                .find(".fa").toggleClass("fa-heart", wished).toggleClass("fa-heart-o", !wished);
        });
        $(`[data-color='${key}']`).toggleClass(`${P}-wishedTile`, wished);
        if (state.tab === "wishlist") scheduleRender();
    }

    function wishlistEntries() {
        return state.settings.wishlist
            .map((key) => state.catalog.colorByKey.get(key))
            .filter(Boolean)
            .sort((a, b) => a.index - b.index);
    }

    function renderWishlist() {
        setHeader("wishlist", () => `
            <div class="${P}-filterBar">
                <div class="${P}-breadcrumb"><b><i class="fa fa-heart ${P}-textWish" aria-hidden="true"></i> Wishlist</b></div>
                ${searchBox(`${P}-wishlistSearch`, "Search Wishlist", state.wishlistSearch, "data-search-for=\"wishlist\"")}
            </div>`);
        const tokens = tokensOf(state.wishlistSearch);
        const entries = wishlistEntries().filter((entry) => tokens.every((token) => entry.searchText.includes(token)));
        if (!state.settings.wishlist.length) {
            state.ui.$content.html(emptyMessage("Your Wishlist Is Empty", `<div class="${P}-muted">Press the heart on any skin you don't own to save it here.</div>`));
            return;
        }
        const wanted = entries.filter((entry) => !isOwned(entry));
        const obtained = entries.filter(isOwned);
        state.ui.$content.html(`
            ${wishlistSummary(wanted)}
            ${wanted.length ? `<div class="${P}-grid ${P}-tileGrid">${wanted.map((entry) => colorTile(entry, true)).join("")}</div>` : ""}
            ${obtained.length ? wishlistObtained(obtained) : ""}`);
    }

    function wishlistSummary(wanted) {
        const purchasable = wanted.filter(isPurchasable);
        const total = buildBulkPlan(purchasable).total;
        const gachaOnly = wanted.length - purchasable.length;
        return `
            <div class="${P}-summary">
                <div>
                    <h2>${wanted.length} Wanted</h2>
                    <div class="${P}-muted">${purchasable.length} buyable for ${costText(total)}${gachaOnly ? ` · ${gachaOnly} gacha-only or unavailable` : ""}</div>
                </div>
                <button class="${P}-btn ${P}-btn-accent ${P}-pushRight" data-action="buyWishlist" ${purchasable.length ? "" : "disabled"}>
                    <i class="fa fa-shopping-cart" aria-hidden="true"></i> Buy Wishlist (${purchasable.length})
                </button>
            </div>`;
    }

    function wishlistObtained(obtained) {
        return `
            <div class="${P}-sectionHeader">
                <span><i class="fa fa-check ${P}-textSuccess" aria-hidden="true"></i> Obtained (${obtained.length})</span>
                <button class="${P}-btn ${P}-btn-small" data-action="clearObtained">Clear Obtained</button>
            </div>
            <div class="${P}-grid ${P}-tileGrid">${obtained.map((entry) => colorTile(entry, true)).join("")}</div>`;
    }

    function clearObtainedWishes() {
        state.settings.wishlist = state.settings.wishlist.filter((key) => {
            const entry = state.catalog.colorByKey.get(key);
            return entry && !isOwned(entry);
        });
        saveSettings();
        render();
    }

    function favoriteController() {
        return storeWindow.topBar.favorites;
    }

    function renderFavorites() {
        setHeader("favorites", favoritesHeader);
        const favorites = favoriteController().favoriteAvatars;
        if (!favorites.length) {
            state.ui.$content.html(emptyMessage("No Favorites Yet", `<div class="${P}-muted">Use the star next to Use/Unlock in the preview to save a look.</div>`));
            return;
        }
        const tokens = tokensOf(state.favoriteSearch);
        const entries = favorites.map(favoriteEntry).filter(Boolean)
            .filter(({ search }) => tokens.every((token) => search.includes(token)));
        state.ui.$content.html(`
            <div class="${P}-muted ${P}-countLine">${entries.length} / ${favorites.length} favorites</div>
            <div class="${P}-grid ${P}-favoriteGrid">${entries.map(favoriteCard).join("")}</div>`);
    }

    function favoritesHeader() {
        return `
            <div class="${P}-filterBar">
                <div class="${P}-breadcrumb"><b><i class="fa fa-star" aria-hidden="true"></i> Favorites</b></div>
                ${searchBox(`${P}-favoriteSearch`, "Search Favorites", state.favoriteSearch, "data-search-for=\"favorites\"")}
                <button id="${P}-autoSwitch" class="${P}-btn" data-toggle="tooltip" data-placement="bottom" title="${escapeHtml(localizationHandler.translate("avatar_window.favorites.auto_switch.description"))}">
                    <i class="fa fa-random" aria-hidden="true"></i> Auto Switch: <span>${escapeHtml(autoSwitchLabel())}</span>
                </button>
            </div>`;
    }

    function autoSwitchLabel() {
        const keys = favoriteController().AUTO_SWITCH_AVATAR_KEYS;
        return localizationHandler.translate(keys[options.autoSwitchFavoritedAvatars]);
    }

    function cycleAutoSwitch() {
        const favorites = favoriteController();
        const keys = favorites.AUTO_SWITCH_AVATAR_KEYS;
        const next = keys[options.autoSwitchFavoritedAvatars + 1] ? options.autoSwitchFavoritedAvatars + 1 : 0;
        options.setAutoSwitchFavoritedAvatars(next);
        favorites.updateSwitchStateText(keys[next]);
        state.ui.$header.find(`#${P}-autoSwitch span`).text(autoSwitchLabel());
    }

    function favoriteEntry(favorite) {
        const entry = state.catalog.colorByKey.get(colorKey(favorite.avatar.avatarId, favorite.avatar.colorId));
        if (!entry) return null;
        const search = [entry.searchText, favoriteBackgroundName(favorite)].join(" ").toLowerCase();
        return { favorite, entry, search };
    }

    function favoriteBackgroundName(favorite) {
        if (favorite.background.backgroundUniqueId) {
            return storeWindow.getUniqueBackground(favorite.background.backgroundUniqueId)?.name || "";
        }
        return storeWindow.getAvatarFromAvatarId(favorite.background.avatarId)?.avatarName || "";
    }

    function favoriteCard({ favorite, entry }) {
        const controller = favoriteController();
        const active = controller.getActiveAvatarFavoriteIndex() === controller.favoriteAvatars.indexOf(favorite);
        const art = artBlock(entry, {
            optionActive: favorite.avatar.optionActive,
            decorations: favoriteDecorations(favorite),
            backgroundSrc: favoriteBackgroundSrc(favorite),
        });
        return `
            <div class="${P}-card ${P}-favoriteCard clickAble" data-favorite="${favorite.favoriteId}">
                ${art}
                <div class="${P}-tileTop">${tierBadge(entry.tier)}<span class="${P}-flags">${active ? flagIcon("user", "In Use", `${P}-textSuccess`) : ""}</span></div>
                <div class="${P}-cardName">${escapeHtml(entry.name)}</div>
                <div class="${P}-cardMeta"><span>${escapeHtml(entry.line.name)} ${escapeHtml(entry.character.name)}</span></div>
                <div class="${P}-favoriteActions">
                    <button class="${P}-btn ${P}-btn-accent ${P}-btn-small" data-favorite-action="use" ${active ? "disabled" : ""}>${active ? "In Use" : "Use"}</button>
                    <button class="${P}-btn ${P}-btn-danger ${P}-btn-small" data-favorite-action="remove" data-toggle="tooltip" title="Remove Favorite"><i class="fa fa-trash" aria-hidden="true"></i></button>
                </div>
            </div>`;
    }

    function favoriteDecorations(favorite) {
        return [favorite.backDecorationId, favorite.frontDecorationId]
            .map((decorationId) => decorationId && storeWindow.getAvatarDecoration(decorationId))
            .filter(Boolean)
            .map((decoration) => ({ src: cdnFormater.newDecorationSrc(decoration.fileName), front: decoration.front }));
    }

    function favoriteBackgroundSrc(favorite) {
        const size = cdnFormater.BACKGROUND_STORE_TILE_SIZE;
        if (favorite.background.backgroundUniqueId) {
            const background = storeWindow.getUniqueBackground(favorite.background.backgroundUniqueId);
            return cdnFormater.newAvatarBackgroundSrc(background.fileName, size);
        }
        const backgroundAvatar = storeWindow.getAvatarFromAvatarId(favorite.background.avatarId);
        return backgroundAvatar.colorMap[favorite.background.colorId].backgroundSrc;
    }

    function onFavoriteClicked(event) {
        const $card = $(event.currentTarget);
        const favorite = favoriteController().favoriteAvatars.find((entry) => entry.favoriteId === $card.data("favorite"));
        if (!favorite) return;
        const action = $(event.target).closest("[data-favorite-action]").data("favorite-action");
        if (action === "use") favoriteController().toggleFavoritedAvatar(favorite);
        else if (action === "remove") confirmRemoveFavorite(favorite);
        else previewFavorite(favorite);
        markSelected($card);
    }

    function previewFavorite(favorite) {
        const mock = new StoreColorMock(favorite.avatar, favorite.background, favorite.frontDecorationId, favorite.backDecorationId);
        storeWindow.handleAvatarSelected(mock.fullDescription, mock.backgroundDescription, favorite.frontDecorationId, favorite.backDecorationId);
    }

    function confirmRemoveFavorite(favorite) {
        messageDisplayer.displayOption("Remove Favorite?", "This look will be removed from your favorites.", "Remove", "Cancel", () => {
            socket.sendCommand({ type: "avatar", command: "remove favorite avatar", data: { favoriteId: favorite.favoriteId } });
        });
    }

    function emoteGroupName(group) {
        const label = group.$content.find("[data-i18n]").first().text().trim();
        return label || capitalizeMajorWords(group.name);
    }

    function emoteItems() {
        return storeWindow.topBar.emotes.groups.flatMap((group) => {
            const groupName = emoteGroupName(group);
            return group.emotes.map((emote) => storeItem("emote", emote, {
                group: groupName,
                owned: emote.unlocked,
                active: true,
                imageSrc: emote.src,
                subtitle: groupName,
            }));
        });
    }

    function backgroundItems() {
        return storeWindow.topBar.backgrounds.backgrounds.map((background) => storeItem("background", background, {
            owned: background.unlocked,
            active: background.active,
            limited: background.limited,
            seasonName: background.seasonName,
            imageSrc: background.src,
            subtitle: background.artistName ? `Art: ${background.artistName}` : "Background",
        }));
    }

    function decorationItems() {
        return storeWindow.topBar.decorations.decorations.map((decoration) => storeItem("decoration", decoration, {
            owned: decoration.unlocked,
            active: decoration.active,
            limited: decoration.limited,
            seasonName: decoration.seasonName,
            front: decoration.front,
            imageSrc: decoration.src,
            subtitle: `${decoration.front ? "Front" : "Back"} Decoration`,
        }));
    }

    function storeItem(kind, source, extra) {
        const name = capitalizeMajorWords(source.name);
        const tier = source.tier || 0;
        return {
            kind,
            id: source.id,
            key: `${kind}:${source.id}`,
            name,
            tier,
            source,
            searchText: [name, extra.subtitle, extra.seasonName || "", tier ? tierSearchWords(tier) : ""].join(" ").toLowerCase(),
            ...extra,
            // AMQ sends these flags as 0/1 on some item types
            owned: Boolean(extra.owned),
            active: Boolean(extra.active),
            front: Boolean(extra.front),
        };
    }

    const ITEM_TABS = {
        emotes: { items: emoteItems, label: "Emotes", icon: "smile-o", placeholder: "Search Emotes or Groups" },
        backgrounds: { items: backgroundItems, label: "Backgrounds", icon: "picture-o", placeholder: "Search Backgrounds or Artists", availability: true },
        decorations: { items: decorationItems, label: "Decorations", icon: "magic", placeholder: "Search Decorations", availability: true, side: true },
    };

    function renderItemTab(kind) {
        const tab = ITEM_TABS[kind];
        const every = tab.items();
        setHeader(kind, () => itemFilterBar(kind, tab, presentTiers(every)));
        updateItemFilterBar(kind);
        const all = every.filter((item) => !tab.side || item.front === (state.itemFilters[kind].side === "front"));
        const items = all.filter((item) => matchesItemFilters(item, state.itemFilters[kind]));
        const owned = all.filter((item) => item.owned).length;
        const count = `<div class="${P}-muted ${P}-countLine">${items.length} shown · ${owned}/${all.length} owned</div>`;
        if (!items.length) {
            state.ui.$content.html(count + emptyMessage(`No ${tab.label} Match`, ""));
            return;
        }
        const body = kind === "emotes" ? emoteGroupsHtml(items) : `<div class="${P}-grid ${P}-itemGrid ${P}-itemGrid-${kind}">${items.map(itemTile).join("")}</div>`;
        state.ui.$content.html(count + body);
    }

    // every emote is 1 star, background 3 and decoration 2 today: rarity chips only show once a tab mixes rarities
    function presentTiers(items) {
        return [...new Set(items.map((item) => item.tier))].filter(Boolean).sort((a, b) => a - b);
    }

    function itemFilterBar(kind, tab, tiers) {
        const choices = CONFIG.choices;
        return `
            <div class="${P}-filterBar">
                <div class="${P}-breadcrumb"><b><i class="fa fa-${tab.icon}" aria-hidden="true"></i> ${tab.label}</b></div>
                ${searchBox(`${P}-itemSearch-${kind}`, tab.placeholder, state.itemFilters[kind].search, `data-search-for="${kind}"`)}
                ${tab.side ? itemChoiceGroup("side", choices.side) : ""}
                ${itemChoiceGroup("ownership", choices.ownership)}
                ${tab.availability ? itemChoiceGroup("availability", choices.availability) : ""}
                ${tiers.length > 1 ? `<div class="${P}-choices ${P}-inlineChoices">${tierChips(tiers, "data-item-filter=\"tiers\" data-value")}</div>` : ""}
            </div>`;
    }

    function itemChoiceGroup(filter, options) {
        const buttons = options.map(([value, label]) => `
            <button class="${P}-chip" data-item-filter="${filter}" data-value="${value}">${label}</button>`).join("");
        return `<div class="${P}-choices ${P}-inlineChoices">${buttons}</div>`;
    }

    function updateItemFilterBar(kind) {
        const filters = state.itemFilters[kind];
        state.ui.$header.find("[data-item-filter]").each((_, button) => {
            const filter = $(button).data("item-filter");
            const value = $(button).data("value");
            const selected = filter === "tiers" ? filters.tiers.includes(Number(value)) : filters[filter] === String(value);
            $(button).toggleClass(`${P}-selected`, selected);
        });
    }

    function onItemFilterClicked(event) {
        const filters = state.itemFilters[state.tab];
        const filter = $(event.currentTarget).data("item-filter");
        const value = $(event.currentTarget).data("value");
        if (filter === "tiers") filters.tiers = toggleInList(filters.tiers, Number(value));
        else filters[filter] = String(value);
        render();
    }

    function matchesItemFilters(item, filters) {
        if (filters.tiers.length && !filters.tiers.includes(item.tier)) return false;
        if (!matchesChoice(filters.ownership, item.owned, "owned")) return false;
        if (!matchesChoice(filters.availability, item.active, "obtainable")) return false;
        return tokensOf(filters.search).every((token) => item.searchText.includes(token));
    }

    function emoteGroupsHtml(items) {
        const groups = new Map();
        items.forEach((item) => groups.set(item.group, [...(groups.get(item.group) || []), item]));
        return [...groups.entries()].map(([name, groupItems]) => {
            const collapsed = state.collapsedGroups.has(name);
            const owned = groupItems.filter((item) => item.owned).length;
            return `
                <div class="${P}-sectionHeader clickAble" data-group="${escapeHtml(name)}">
                    <span><i class="fa fa-chevron-${collapsed ? "right" : "down"}" aria-hidden="true"></i> ${escapeHtml(name)}</span>
                    <span class="${P}-muted">${owned}/${groupItems.length}</span>
                </div>
                ${collapsed ? "" : `<div class="${P}-grid ${P}-itemGrid ${P}-itemGrid-emotes">${groupItems.map(itemTile).join("")}</div>`}`;
        }).join("");
    }

    function toggleGroup(name) {
        const key = String(name);
        if (state.collapsedGroups.has(key)) state.collapsedGroups.delete(key);
        else state.collapsedGroups.add(key);
        render();
    }

    function itemTile(item) {
        const classes = [`${P}-tile`, "clickAble", `${P}-itemTile`, `${P}-tierFrame${item.tier}`];
        if (item.owned) classes.push(`${P}-owned`);
        return `
            <div class="${classes.join(" ")}" data-item="${item.key}">
                ${itemArt(item)}
                <div class="${P}-tileTop"><span class="${P}-badges">${item.tier ? tierBadge(item.tier) : ""}</span>${itemFlags(item)}</div>
                <div class="${P}-tileFooter">
                    <div class="${P}-tileName">${escapeHtml(item.name)}</div>
                    ${itemPrice(item)}
                    <div class="${P}-tileOwner">${escapeHtml(item.subtitle)}</div>
                </div>
            </div>`;
    }

    function itemArt(item) {
        if (item.kind === "emote") return `<div class="${P}-art ${P}-emoteTileArt"><img src="${item.imageSrc}" loading="lazy" alt=""></div>`;
        if (item.kind === "background") return `<div class="${P}-art" style="background-image: url('${item.imageSrc}')"></div>`;
        const base = activeAvatarEntry();
        const ghost = base ? `<img class="${P}-avatarImage ${P}-ghostAvatar" src="${avatarImageSrc(base, CONFIG.tileImageSize)}" loading="lazy" alt="">` : "";
        return `
            <div class="${P}-art ${P}-decorationArt">
                ${item.front ? ghost : ""}
                <img class="avatarDecoration ${item.front ? "avatarDecorationFront" : ""}" src="${item.imageSrc}" loading="lazy" alt="">
                ${item.front ? "" : ghost}
            </div>`;
    }

    function itemFlags(item) {
        const flags = [];
        if (item.owned) flags.push(flagIcon("check", "Owned", `${P}-textSuccess`));
        if (!item.active) flags.push(flagIcon("ban", "Unobtainable", `${P}-textDanger`));
        if (item.limited || item.seasonName) flags.push(flagIcon("leaf", item.seasonName || "Seasonal"));
        return `<span class="${P}-flags">${flags.join("")}</span>`;
    }

    function itemPrice(item) {
        if (item.owned) return `<div class="${P}-tilePrice ${P}-textSuccess">Owned</div>`;
        if (!item.active) return `<div class="${P}-tilePrice ${P}-textDanger">Unavailable</div>`;
        if (!item.tier) return `<div class="${P}-tilePrice ${P}-textGold">Exclusive</div>`;
        return `<div class="${P}-tilePrice">${costHtml({ notes: 0, rhythm: TICKET_TIER_RHYTHM_PRICES[item.tier] })}</div>`;
    }

    function onItemClicked($tile) {
        const [kind, rawId] = String($tile.data("item")).split(":");
        const id = Number(rawId);
        markSelected($tile);
        if (kind === "background") storeWindow.handleUniqueBackgroundSelected(storeWindow.getUniqueBackground(id).backgroundDescription);
        if (kind === "decoration") storeWindow.handleDecorationSelected(storeWindow.getAvatarDecoration(id).decorationDescription);
        if (kind === "emote") buyEmote(id);
    }

    function buyEmote(emoteId) {
        const emote = emoteItems().find((item) => item.id === emoteId);
        if (!emote || emote.owned || !emote.tier) return;
        storePriceModal.showEmote([
            { name: localizationHandler.translate("avatar_window.item_types.emote"), hidePrice: true, bold: true },
            { name: emote.source.name, rhythmPrice: TICKET_TIER_RHYTHM_PRICES[emote.tier] },
        ], emoteId);
    }

    function activeAvatarEntry() {
        const active = storeWindow.activeAvatar;
        return state.catalog?.colorByKey.get(colorKey(active.avatarId, active.colorId)) || null;
    }

    function openGachaPage(page) {
        state.gachaPage = page;
        if (state.tab !== "tickets") selectTab("tickets");
        else render();
    }

    function renderGachaPage() {
        state.headerKey = null;
        state.ui.$header.html(gachaNav());
        const pages = { summon: renderSummon, shop: renderShop, gift: renderGift, history: renderHistory };
        pages[state.gachaPage]();
    }

    function gachaNav() {
        const pages = CONFIG.gachaPages.map((page) => `
            <div class="${P}-subTab clickAble ${page.id === state.gachaPage ? `${P}-selected` : ""}" data-gacha-page="${page.id}">
                <i class="fa fa-${page.icon}" aria-hidden="true"></i> ${page.label}
            </div>`).join("");
        return `<div class="${P}-subTabs">${pages}</div>`;
    }

    function rollSelector() {
        return storeWindow.topBar.tickets.rollSelector;
    }

    function currentFocus() {
        return rollSelector().targetSelector.currentTarget || null;
    }

    function rollCost(count) {
        const proto = StoreTicketRollSelector.prototype;
        const single = count === 1;
        return {
            tickets: single ? proto.ONE_ROLL_PRICE : proto.TEN_ROLL_PRICE,
            tokens: currentFocus() ? (single ? proto.ONE_ROLL_TOKEN_PRICE : proto.TEN_ROLL_TOKEN_PRICE) : 0,
        };
    }

    function buildPool() {
        const skins = state.catalog.colors
            .filter((entry) => entry.tier >= 1 && isObtainable(entry) && !entry.source.eventColor)
            .map(skinPoolItem);
        const others = [...emoteItems(), ...backgroundItems(), ...decorationItems()]
            .filter((item) => item.tier >= 1 && item.active)
            .map((item) => ({ ...item, focusNames: [item.seasonName].filter(Boolean).map((name) => name.toLowerCase()), thumb: item.imageSrc }));
        return [...skins, ...others];
    }

    function skinPoolItem(entry) {
        const season = entry.source.seasonalGroupName || entry.line.source.seasonalGroupName;
        return {
            kind: "skin",
            key: entry.key,
            entry,
            name: entry.name,
            subtitle: `${entry.line.name} ${entry.character.name}`,
            tier: entry.tier,
            owned: isOwned(entry),
            focusNames: [entry.character.name, season].filter(Boolean).map((name) => name.toLowerCase()),
            thumb: avatarHeadSrc(entry),
            searchText: entry.searchText,
        };
    }

    const matchesFocus = (item, focus) => Boolean(focus) && item.focusNames.includes(focus.name.toLowerCase());

    // estimate: AMQ publishes rarity odds only, so items inside one rarity are assumed equally likely
    function rateCalculator(pool, focus) {
        const tiers = {};
        pool.forEach((item) => {
            const tier = tiers[item.tier] || (tiers[item.tier] = { total: 0, focusNew: 0 });
            tier.total++;
            if (!item.owned && matchesFocus(item, focus)) tier.focusNew++;
        });
        const rateOf = (item) => {
            const tier = tiers[item.tier];
            const base = CONFIG.rollRates[item.tier] / tier.total;
            if (!focus || !tier.focusNew) return base;
            const focused = !item.owned && matchesFocus(item, focus) ? CONFIG.rollRates[item.tier] * CONFIG.focusChance / tier.focusNew : 0;
            return base * (1 - CONFIG.focusChance) + focused;
        };
        return { tiers, rateOf };
    }

    function renderSummon() {
        const focus = currentFocus();
        const pool = buildPool();
        const { rateOf } = rateCalculator(pool, focus);
        state.ui.$content.html(`
            <div class="${P}-summon">
                ${summonBanner(pool, focus, rateOf)}
                <div id="${P}-resonance" class="${P}-panel">${resonancePanelHtml()}</div>
                ${focusPanel(pool, focus)}
            </div>`);
        initResonanceHelp();
    }

    function summonBanner(pool, focus, rateOf) {
        const unowned = pool.filter((item) => !item.owned);
        const newPerPull = unowned.reduce((sum, item) => sum + rateOf(item), 0);
        const wished = unowned.filter((item) => item.kind === "skin" && isWished(item.key));
        const wishPerPull = wished.reduce((sum, item) => sum + rateOf(item), 0);
        const busy = Boolean(state.gacha || state.pendingNativeGacha);
        const featured = featuredEntries(pool, focus);
        return `
            <div class="${P}-banner ${P}-summonBanner ${focus ? `${P}-focusBanner` : ""}">
                <div class="${P}-bannerBackdrop" style="${featured.length ? `background-image: url('${featured[0].source.backgroundSrc}')` : ""}"></div>
                <div class="${P}-bannerArt">${featured.map(bannerCard).join("")}</div>
                <div class="${P}-bannerInfo">
                    <div class="${P}-bannerTag">${focus ? "Rate Up" : "Standard Banner"}</div>
                    <h2 class="${P}-bannerTitle">${focus ? `${escapeHtml(focus.name)} Focus` : "Standard Summon"}</h2>
                    <div class="${P}-muted">${focus ? `Half of your rolls give a new ${escapeHtml(focus.name)} item while any are left.` : "Every skin, emote, background and decoration in rotation can drop."}</div>
                    <div class="${P}-rateChips">${[1, 2, 3, 4].map((tier) => `<span class="${P}-rateChip">${tierBadge(tier)} ${formatPercent(CONFIG.rollRates[tier])}</span>`).join("")}</div>
                    <div class="${P}-poolStats">
                        <span><b>${formatNumber(unowned.length)}</b> new items left</span>
                        <span><b>${formatPercent(newPerPull)}</b> new per pull</span>
                        <span class="${P}-textWish"><i class="fa fa-heart" aria-hidden="true"></i> <b>${wished.length}</b> wishlisted · ${formatPercent(wishPerPull)} per pull</span>
                    </div>
                    <div class="${P}-pullButtons">${pullButton(1, busy)}${pullButton(10, busy)}</div>
                    <button class="${P}-btn ${P}-ratesButton" data-action="rates"><i class="fa fa-percent" aria-hidden="true"></i> Drop Rates</button>
                </div>
            </div>`;
    }

    function bannerCard(entry, index) {
        return `
            <div class="${P}-bannerCard ${P}-bannerCardTier${entry.tier}">
                ${artBlock(entry)}
                ${index === 0 ? `<div class="${P}-pickUp">Pick Up</div>` : ""}
                <div class="${P}-bannerCardName">${tierBadge(entry.tier)}<b>${escapeHtml(entry.name)}</b><small>${escapeHtml(entry.line.name)} ${escapeHtml(entry.character.name)}</small></div>
            </div>`;
    }

    function pullButton(count, busy) {
        const cost = rollCost(count);
        const wallet = walletValues();
        const short = cost.tickets > wallet.tickets || cost.tokens > wallet.tokens;
        const tokens = cost.tokens ? `<span class="${cost.tokens > wallet.tokens ? P + "-textDanger" : ""}"><img class="${P}-icon" src="${CONFIG.tokenIconSrc}" alt="">${cost.tokens}</span>` : "";
        return `
            <button class="${P}-pullButton ${count === 10 ? `${P}-pullButtonMain` : ""}" data-pull="${count}" ${busy ? "disabled" : ""}>
                <span class="${P}-pullLabel">${busy ? "Finishing…" : `Pull x${count}`}</span>
                <span class="${P}-pullCost ${short ? `${P}-short` : ""}">
                    <span class="${cost.tickets > wallet.tickets ? P + "-textDanger" : ""}"><img class="${P}-icon" src="${cdnFormater.newTicketSrc(count === 10 ? 3 : 1)}" alt="">${cost.tickets}</span>
                    ${tokens}
                </span>
            </button>`;
    }

    // picked once per focus and page load so the banner does not reshuffle on every render
    function featuredEntries(pool, focus) {
        const key = focus ? `focus:${focus.id}` : "standard";
        if (state.featured?.key !== key) state.featured = { key, entries: pickFeatured(pool, focus) };
        return state.featured.entries;
    }

    function pickFeatured(pool, focus) {
        const skins = pool.filter((item) => item.kind === "skin" && (focus ? matchesFocus(item, focus) : item.tier >= CONFIG.featuredMinTier));
        const lines = shuffled([...new Set(skins.map((item) => item.entry.line))]);
        if (!lines.length) return focus ? pickFeatured(pool, null) : [];
        const picks = lines.slice(0, CONFIG.featuredCount).map(lineShowcase);
        // fewer lines than cards: a line comes back with its lowest, then its highest remaining rarity
        for (let index = 0; picks.length < CONFIG.featuredCount && index < lines.length * CONFIG.featuredCount; index++) {
            const extra = lineFiller(lines[index % lines.length], picks);
            if (extra) picks.push(extra);
        }
        return picks.sort((a, b) => b.tier - a.tier);
    }

    function lineShowcase(line) {
        return visibleColors(line).reduce((best, entry) => (entry.tier > best.tier ? entry : best));
    }

    function lineFiller(line, picks) {
        const left = visibleColors(line).filter((entry) => !picks.includes(entry)).sort((a, b) => a.tier - b.tier);
        if (!left.length) return null;
        const used = picks.filter((entry) => entry.line === line).length;
        return used % 2 ? left[0] : left[left.length - 1];
    }

    function focusPanel(pool, focus) {
        const targets = rollSelector().targetSelector.rollTargets;
        const chips = targets.map((target) => {
            const left = pool.filter((item) => !item.owned && matchesFocus(item, target)).length;
            return `
                <div class="${P}-focusChip clickAble ${focus === target ? `${P}-selected` : ""} ${left ? "" : `${P}-faded`}" data-focus="${target.id}">
                    <img src="${target.src}" alt="">
                    <span>${escapeHtml(localizationHandler.translate(target.nameKey) || target.name)}</span>
                    <small>${left} new</small>
                </div>`;
        }).join("");
        return `
            <div class="${P}-panel ${P}-focusPanel">
                <div class="${P}-panelTitle">
                    <span><i class="fa fa-bullseye" aria-hidden="true"></i> Focus</span>
                    <span class="${P}-muted ${P}-small">Costs Avatar Tokens (1 per pull) · 50% chance per pull of a new item from the focus</span>
                </div>
                <div class="${P}-focusGrid">
                    <div class="${P}-focusChip clickAble ${focus ? "" : `${P}-selected`}" data-focus="0"><i class="fa fa-ban" aria-hidden="true"></i><span>No Focus</span><small>free</small></div>
                    ${chips}
                </div>
            </div>`;
    }

    function onFocusClicked(targetId) {
        const selector = rollSelector().targetSelector;
        const target = selector.rollTargets.find((entry) => entry.id === targetId);
        if (target) selector.selectTarget(target);
        else selector.clearTarget();
        render();
    }

    // the client's own buttons run every check (tickets, tokens, resonance warnings) before rolling
    function doPull(count) {
        if (state.gacha || state.pendingNativeGacha) return;
        const selector = rollSelector();
        if (selector.$mainContainer.hasClass("hide")) $("#swTicketOptionUseButton").trigger("click");
        if (!state.settings.customGacha) enterNativeRoll();
        (count === 10 ? selector.$tenRollButton : selector.$oneRollButton).trigger("click");
        if (selector.$executeContainer.hasClass("hide")) {
            exitNativeRoll();
            return;
        }
        selector.$executeRollButton.trigger("click");
    }

    function enterNativeRoll() {
        $("#storeWindow").addClass(`${P}-nativeRoll`);
    }

    function exitNativeRoll() {
        const $window = $("#storeWindow");
        if (!$window.hasClass(`${P}-nativeRoll`)) return;
        $window.removeClass(`${P}-nativeRoll`);
        if (state.tab === "tickets") scheduleRender();
    }

    function openRates() {
        state.rates = { focusId: currentFocus()?.id || 0, kind: "all", tiers: [], newOnly: false, search: "" };
        state.ui.$overlay.removeClass("hide").find(`.${P}-dialog`).attr("class", `${P}-dialog ${P}-popup ${P}-ratesDialog`).html(ratesDialogHtml());
        renderRatesBody();
    }

    function closeOverlay() {
        clearTooltips();
        state.ui.$overlay.addClass("hide").find(`.${P}-dialog`).empty();
        state.rates = null;
        if (state.bulk?.phase === "review") state.bulk = null;
    }

    function ratesDialogHtml() {
        const targets = rollSelector().targetSelector.rollTargets;
        const options = [`<option value="0">No Focus</option>`, ...targets.map((target) => `<option value="${target.id}" ${target.id === state.rates.focusId ? "selected" : ""}>${escapeHtml(target.name)} Focus</option>`)];
        const kinds = CONFIG.rateKinds.map(([value, label]) => `<button class="${P}-chip" data-rates-kind="${value}">${label}</button>`).join("");
        return `
            <div class="${P}-dialogHeader">
                <h2><i class="fa fa-percent" aria-hidden="true"></i> Drop Rates</h2>
                <span class="${P}-iconButton clickAble" data-overlay-close><i class="fa fa-times" aria-hidden="true"></i></span>
            </div>
            <div class="${P}-muted ${P}-small">Rarity odds come from AMQ. AMQ does not publish odds per item, so per-item rates assume every item of a rarity is equally likely. Duplicates still drop and give Rhythm.</div>
            <div id="${P}-ratesTable"></div>
            <div class="${P}-filterBar ${P}-ratesControls">
                ${searchBox(`${P}-ratesSearch`, "Search Rewards")}
                <select id="${P}-ratesFocus" class="${P}-input ${P}-select">${options.join("")}</select>
                <div class="${P}-choices ${P}-inlineChoices">${kinds}</div>
                <div class="${P}-choices ${P}-inlineChoices">${tierChips([1, 2, 3, 4], "data-rates-tier")}</div>
                <label class="${P}-switchRow clickAble"><span>New Only</span><input type="checkbox" class="${P}-switchInput" id="${P}-ratesNew"><span class="${P}-switch"></span></label>
            </div>
            <div id="${P}-ratesList"></div>`;
    }

    function bindOverlayEvents() {
        const $overlay = state.ui.$overlay;
        // a handler returning false cancels the click in jQuery, which would block every checkbox in the overlay
        $overlay.on("click", (event) => {
            if (event.target === $overlay[0]) closeOverlay();
        });
        $overlay.on("click", "[data-overlay-close]", closeOverlay);
        $overlay.on("input", `#${P}-ratesSearch`, (event) => updateRates({ search: event.currentTarget.value }));
        $overlay.on("change", `#${P}-ratesFocus`, (event) => updateRates({ focusId: Number(event.currentTarget.value) }));
        $overlay.on("change", `#${P}-ratesNew`, (event) => updateRates({ newOnly: event.currentTarget.checked }));
        $overlay.on("click", "[data-rates-kind]", (event) => updateRates({ kind: String($(event.currentTarget).data("rates-kind")) }));
        $overlay.on("click", "[data-rates-tier]", (event) => updateRates({ tiers: toggleInList(state.rates.tiers, Number($(event.currentTarget).data("rates-tier"))) }));
        $overlay.on("click", "[data-rate-skin]", (event) => !fromWishButton(event) && previewKey($(event.currentTarget).data("rate-skin")));
        $overlay.on("change", "[data-bulk-pick]", (event) => onBulkPick(event.currentTarget));
        $overlay.on("click", "[data-bulk-action]", (event) => safely(() => onBulkReviewAction($(event.currentTarget).data("bulk-action"))));
    }

    function updateRates(changes) {
        if (!state.rates) return;
        Object.assign(state.rates, changes);
        renderRatesBody();
    }

    function previewKey(key) {
        const entry = state.catalog.colorByKey.get(key);
        if (entry) previewEntry(entry);
    }

    function renderRatesBody() {
        const rates = state.rates;
        const focus = rollSelector().targetSelector.rollTargets.find((target) => target.id === rates.focusId) || null;
        const pool = buildPool();
        const plain = rateCalculator(pool, null);
        const focused = rateCalculator(pool, focus);
        const $dialog = state.ui.$overlay.find(`.${P}-dialog`);
        $dialog.find("[data-rates-kind]").each((_, chip) => $(chip).toggleClass(`${P}-selected`, $(chip).data("rates-kind") === rates.kind));
        $dialog.find("[data-rates-tier]").each((_, chip) => $(chip).toggleClass(`${P}-selected`, rates.tiers.includes(Number($(chip).data("rates-tier")))));
        $dialog.find(`#${P}-ratesTable`).html(ratesTable(focused.tiers, focus));
        $dialog.find(`#${P}-ratesList`).html(ratesList(pool, plain.rateOf, focused.rateOf, focus));
    }

    function ratesTable(tiers, focus) {
        const rows = [1, 2, 3, 4].map((tier) => {
            const info = tiers[tier] || { total: 0, focusNew: 0 };
            return `
                <tr>
                    <td>${tierBadge(tier)} ${CONFIG.tiers[tier].name}</td>
                    <td><b>${formatPercent(CONFIG.rollRates[tier])}</b></td>
                    <td>${formatNumber(info.total)}</td>
                    <td>${info.total ? formatPercent(CONFIG.rollRates[tier] / info.total) : "-"}</td>
                    ${focus ? `<td>${info.focusNew} new</td>` : ""}
                </tr>`;
        }).join("");
        return `
            <table class="${P}-table">
                <thead><tr><th>Rarity</th><th>Chance</th><th>Items</th><th>Each Item</th>${focus ? `<th>${escapeHtml(focus.name)}</th>` : ""}</tr></thead>
                <tbody>${rows}</tbody>
            </table>`;
    }

    function ratesList(pool, plainRate, focusRate, focus) {
        const rates = state.rates;
        const tokens = tokensOf(rates.search);
        const items = pool
            .filter((item) => rates.kind === "all" || item.kind === rates.kind)
            .filter((item) => !rates.tiers.length || rates.tiers.includes(item.tier))
            .filter((item) => !rates.newOnly || !item.owned)
            .filter((item) => tokens.every((token) => item.searchText.includes(token)))
            .sort((a, b) => focusRate(b) - focusRate(a) || b.tier - a.tier || a.name.localeCompare(b.name));
        const rows = items.slice(0, CONFIG.ratesRowLimit).map((item) => rateRow(item, plainRate(item), focusRate(item), focus)).join("");
        const more = items.length > CONFIG.ratesRowLimit ? `<div class="${P}-muted ${P}-small">Showing ${CONFIG.ratesRowLimit} of ${formatNumber(items.length)}, refine the search to see more.</div>` : "";
        return `
            <div class="${P}-rateRow ${P}-rateHead">
                <span></span><span>Reward</span><span>Rarity</span><span>Per Pull</span><span>${focus ? "With Focus" : ""}</span><span>In 10 Pulls</span>
            </div>
            ${rows || `<div class="${P}-muted">No rewards match.</div>`}
            ${more}`;
    }

    function rateRow(item, plainRate, focusRate, focus) {
        const tenPulls = 1 - Math.pow(1 - focusRate, 10);
        const boosted = focus && focusRate > plainRate;
        const skinAttributes = item.kind === "skin" ? `data-rate-skin="${item.key}"` : "";
        return `
            <div class="${P}-rateRow ${item.owned ? `${P}-faded` : ""} ${item.kind === "skin" ? "clickAble" : ""}" ${skinAttributes}>
                <img class="${P}-rateThumb ${P}-rateThumb-${item.kind}" src="${item.thumb}" loading="lazy" alt="">
                <span class="${P}-rateName">
                    <b>${escapeHtml(item.name)}</b>
                    <small>${escapeHtml(item.subtitle)}${item.owned ? " · Owned" : ""}</small>
                </span>
                <span>${tierBadge(item.tier)} ${item.kind === "skin" && !item.owned ? wishButton(item.key) : ""}</span>
                <span>${formatPercent(plainRate)}</span>
                <span class="${boosted ? P + "-textSuccess" : ""}">${focus ? formatPercent(focusRate) : ""}</span>
                <span>${formatPercent(tenPulls)}</span>
            </div>`;
    }

    function storeController() {
        return storeWindow.topBar.tickets.storeSelector;
    }

    function shopPacks() {
        const controller = storeController();
        const values = StoreTicketStoreController.prototype.ENTRY_VALUES.filter((value) => !value.promo || controller.entries.some((entry) => entry.promo));
        return controller.entries
            .map((entry, index) => ({ entry, index, ...values[index] }))
            .filter((pack) => pack.amount && pack.price);
    }

    function renderShop() {
        const packs = shopPacks();
        state.ui.$content.html(`
            <div class="${P}-shopHeader">
                <div>
                    <h2>Ticket Shop</h2>
                    <div class="${P}-muted">Tickets pay for pulls (2 per pull). Avatar Tokens pay for the Focus.</div>
                </div>
                <div class="${P}-pushRight ${P}-shopLinks">
                    <button class="${P}-btn" data-action="rates"><i class="fa fa-percent" aria-hidden="true"></i> Drop Rates</button>
                    <button class="${P}-btn" data-action="redeem"><i class="fa fa-key" aria-hidden="true"></i> Redeem Code</button>
                </div>
            </div>
            <div class="${P}-packGrid">${packs.map((pack) => packCard(pack, packs, false)).join("")}</div>
            <div class="${P}-panel ${P}-patreonCard clickAble" data-action="patreon">
                <img src="/img/ui/patreon.png" alt="">
                <div><b>Back the Patreon</b><div class="${P}-muted">Monthly tickets, avatar tokens and exclusive skins.</div></div>
                <i class="fa fa-chevron-right ${P}-pushRight" aria-hidden="true"></i>
            </div>`);
    }

    function packCard(pack, packs, gift) {
        const soldOut = pack.entry.$entry.hasClass("disabled");
        const bonus = Math.round((pack.amount / pack.price / packBaseRate(packs) - 1) * 100);
        const best = !pack.promo && pack === bestValuePack(packs);
        const ribbon = pack.promo ? "Special Offer" : best ? "Best Value" : "";
        const usd = typeof eurToUsdRate !== "undefined" && eurToUsdRate ? `≈ $${(pack.price * eurToUsdRate).toFixed(2)}` : "";
        return `
            <div class="${P}-pack ${pack.promo ? `${P}-packPromo` : ""} ${best ? `${P}-packBest` : ""} ${soldOut ? `${P}-faded` : ""}" data-pack="${pack.index}">
                ${ribbon ? `<div class="${P}-packRibbon">${ribbon}</div>` : ""}
                <div class="${P}-packArt">
                    <img src="${cdnFormater.newTicketSrc(packTicketTier(pack.amount))}" alt="">
                    <span class="${P}-packCount">x${pack.amount}</span>
                </div>
                <h3>${pack.amount} Ticket${pack.amount > 1 ? "s" : ""}</h3>
                <div class="${P}-packBonus"><img class="${P}-icon" src="${CONFIG.tokenIconSrc}" alt=""> +${pack.tokens} Avatar Token${pack.tokens > 1 ? "s" : ""}</div>
                <div class="${P}-muted ${P}-small">€${(pack.price / pack.amount).toFixed(2)} per ticket${bonus > 0 ? ` · <span class="${P}-textSuccess">+${bonus}% tickets</span>` : ""}</div>
                ${pack.promo ? `<div class="${P}-textGold ${P}-small">One-time offer</div>` : ""}
                <button class="${P}-btn ${P}-btn-accent ${P}-packBuy" ${soldOut ? "disabled" : ""}>
                    ${soldOut ? "Sold Out" : `${gift ? "<i class=\"fa fa-gift\" aria-hidden=\"true\"></i> " : ""}€${pack.price.toFixed(2)}`}
                    ${usd && !soldOut ? `<small>${usd}</small>` : ""}
                </button>
            </div>`;
    }

    function packBaseRate(packs) {
        const single = packs.find((pack) => pack.amount === 1) || packs[0];
        return single.amount / single.price;
    }

    function bestValuePack(packs) {
        const value = (pack) => pack.amount / pack.price;
        return packs.filter((pack) => !pack.promo).reduce((best, pack) => (!best || value(pack) > value(best) ? pack : best), null);
    }

    function packTicketTier(amount) {
        if (amount >= 70) return 4;
        if (amount >= 26) return 3;
        if (amount >= 12) return 2;
        return 1;
    }

    function buyPack(index) {
        const pack = shopPacks().find((entry) => entry.index === index);
        if (!pack || pack.entry.$entry.hasClass("disabled")) return;
        const gift = storeController().giftTargetController;
        if (state.gachaPage !== "gift") {
            gift.active = false;
            pack.entry.$entry.trigger("click");
            return;
        }
        if (!state.gift.name) {
            messageDisplayer.displayMessage("Choose a Friend", "Pick the friend who should receive the tickets first.");
            return;
        }
        gift.selectTarget(state.gift.name, state.gift.avatarInfo);
        gift.$targetMessageInput.val(state.gift.message);
        gift.active = true;
        pack.entry.$entry.trigger("click");
    }

    function friends() {
        const online = new Set(Object.values(socialTab.onlineFriends).map((friend) => friend.friendInfo.name));
        return socialTab.getAllFriendInfo()
            .map((info) => ({ ...info, online: online.has(info.name) }))
            .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
    }

    function friendHeadSrc(avatarInfo) {
        return cdnFormater.newAvatarHeadSrc(avatarInfo.avatarName, avatarInfo.outfitName, avatarInfo.optionName, avatarInfo.optionActive, avatarInfo.colorName);
    }

    function renderGift() {
        const packs = shopPacks().filter((pack) => !pack.promo);
        const selected = state.gift.name;
        state.ui.$content.html(`
            <div class="${P}-giftLayout">
                <div class="${P}-panel ${P}-giftPanel">
                    <div class="${P}-panelTitle"><span><i class="fa fa-gift" aria-hidden="true"></i> Gift Tickets</span></div>
                    <div class="${P}-giftTarget">
                        ${selected ? `<img src="${friendHeadSrc(state.gift.avatarInfo)}" alt=""><b>${escapeHtml(selected)}</b><button class="${P}-btn ${P}-btn-small ${P}-pushRight" data-action="clearFriend">Change</button>` : `<span class="${P}-muted">Choose a friend below</span>`}
                    </div>
                    ${selected ? "" : searchBox(`${P}-friendSearch`, "Search Friends", state.gift.search)}
                    ${selected ? "" : `<div id="${P}-friendList" class="${P}-friendList">${friendListHtml(state.gift.search)}</div>`}
                    <textarea id="${P}-giftMessage" class="${P}-input ${P}-textarea" maxlength="200" placeholder="Message (optional)">${escapeHtml(state.gift.message)}</textarea>
                </div>
                <div class="${P}-packGrid">${packs.map((pack) => packCard(pack, packs, true)).join("")}</div>
            </div>`);
    }

    function friendListHtml(search) {
        const tokens = tokensOf(search);
        const list = friends().filter((friend) => tokens.every((token) => friend.name.toLowerCase().includes(token)));
        if (!list.length) return `<div class="${P}-muted ${P}-small">No friends found.</div>`;
        return list.map((friend) => `
            <div class="${P}-friend clickAble" data-friend="${escapeHtml(friend.name)}">
                <img src="${friendHeadSrc(friend.avatarInfo)}" loading="lazy" alt="">
                <span>${escapeHtml(friend.name)}</span>
                <i class="fa fa-circle ${friend.online ? P + "-textSuccess" : P + "-muted"}" aria-hidden="true"></i>
            </div>`).join("");
    }

    function updateFriendList(search) {
        state.gift.search = search;
        state.ui.$content.find(`#${P}-friendList`).html(friendListHtml(search));
    }

    function selectGiftFriend(name) {
        const friend = name ? friends().find((entry) => entry.name === name) : null;
        state.gift.name = friend?.name || null;
        state.gift.avatarInfo = friend?.avatarInfo || null;
        render();
    }

    function recordHistory(rewardList) {
        addHistorySession({
            time: Date.now(),
            count: rewardList.length,
            focus: currentFocus()?.name || null,
            rewards: rewardList.map(compactReward),
        });
    }

    function addHistorySession(session) {
        const history = [session, ...state.settings.history];
        let total = 0;
        state.settings.history = history.filter((entry) => (total += entry.count) <= CONFIG.historyMax || entry === session);
        saveSettings();
    }

    function compactReward({ type, tier, rhythm, description = {} }) {
        const fields = ["avatarId", "colorId", "characterId", "avatarName", "outfitName", "optionName", "colorName", "backgroundFileName", "animated", "sizeModifier", "name", "fileName", "uniqueBackgroundId", "decorationId", "emoteId"];
        const compact = {};
        fields.filter((field) => description[field] !== undefined).forEach((field) => { compact[field] = description[field]; });
        return { type, tier, rhythm: rhythm || 0, description: compact };
    }

    function rewardSignature({ type, tier, rhythm, description }) {
        const ids = {
            avatar: `${description.avatarId}-${description.colorId}`,
            color: `${description.avatarId}-${description.colorId}`,
            background: description.uniqueBackgroundId,
            decoration: description.decorationId,
            emote: description.emoteId ?? description.name,
        };
        return `${type}:${ids[type] ?? description.name}:${tier}:${rhythm ? 1 : 0}`;
    }

    // sessions keep rewards in pull order; AMQ lists the newest reward first
    const newestFirst = (sessions) => sessions.flatMap((session) => [...session.rewards].reverse());

    // AMQ keeps the last 50 rewards from every device: those not in the log yet were pulled elsewhere
    function syncAmqHistory() {
        const recent = state.amqRecentRewards;
        state.amqRecentRewards = null;
        if (!recent?.length) return;
        const unlogged = countUnloggedRewards(recent.map(rewardSignature), newestFirst(state.settings.history).map(rewardSignature));
        if (!unlogged) return;
        const rewards = recent.slice(0, unlogged).map(compactReward).reverse();
        addHistorySession({ time: Date.now(), count: rewards.length, focus: null, synced: true, rewards });
        log("synced", rewards.length, "rewards from AMQ");
    }

    // the oldest AMQ rewards must line up with the newest logged ones; with thousands of items a false match is unlikely
    function countUnloggedRewards(recent, logged) {
        for (let start = 0; start < recent.length; start++) {
            const overlap = Math.min(recent.length - start, logged.length);
            if (!overlap || overlap < Math.min(CONFIG.historyMinOverlap, recent.length - start, logged.length)) continue;
            if (recent.slice(start, start + overlap).every((signature, index) => signature === logged[index])) return start;
        }
        return recent.length;
    }

    function renderHistory() {
        const sessions = state.settings.history;
        const shown = sessions.slice(0, state.historyLimit);
        const more = sessions.length > shown.length
            ? `<button class="${P}-btn ${P}-moreButton" data-action="moreHistory">Show More (${sessions.length - shown.length} left)</button>`
            : "";
        state.ui.$content.html(`
            ${historyStats(sessions)}
            ${sessions.length ? shown.map(historySession).join("") + more : `<div class="${P}-empty"><i class="fa fa-history" aria-hidden="true"></i><h3>No Pulls Logged Yet</h3><div class="${P}-muted">Your pulls show up here, along with the last 50 rewards AMQ keeps from any device.</div></div>`}`);
    }

    function showMoreHistory() {
        state.historyLimit += CONFIG.historyPageSize;
        render();
    }

    function historyStats(sessions) {
        const rewards = newestFirst(sessions);
        const count = (tier) => rewards.filter((reward) => reward.tier === tier).length;
        const share = (tier) => (rewards.length ? formatPercent(count(tier) / rewards.length) : "-");
        const since = (minTier) => {
            const index = rewards.findIndex((reward) => reward.tier >= minTier);
            return index === -1 ? `${rewards.length}+` : index;
        };
        const rhythm = rewards.reduce((sum, reward) => sum + (reward.rhythm || 0), 0);
        const stat = (label, value, detail) => `<div class="${P}-stat"><b>${value}</b><span>${label}</span><small>${detail}</small></div>`;
        return `
            <div class="${P}-statRow">
                ${stat("Pulls Logged", formatNumber(rewards.length), `${sessions.length} sessions`)}
                ${stat("Epic", count(3), share(3))}
                ${stat("Legendary", count(4), share(4))}
                ${stat("Since Last Epic+", since(3), "pulls")}
                ${stat("Since Last Legendary", since(4), "pulls")}
                ${stat("Rhythm", formatNumber(rhythm), "from duplicates")}
                ${sessions.length ? `<button class="${P}-btn ${P}-btn-small ${P}-pushRight" data-action="clearHistory">Clear Log</button>` : ""}
            </div>`;
    }

    function historySession(session, sessionIndex) {
        const best = Math.max(...session.rewards.map((reward) => reward.tier));
        const rhythm = session.rewards.reduce((sum, reward) => sum + (reward.rhythm || 0), 0);
        const cards = session.rewards.map((reward, index) => historyCard(reward, `${sessionIndex}:${index}`)).join("");
        const title = session.synced
            ? `<b><i class="fa fa-cloud-download" aria-hidden="true"></i> Synced From AMQ</b><span class="${P}-muted">${session.count} rewards pulled on another device or before the script, found ${formatDate(session.time)}</span>`
            : `<b>Pull x${session.count}</b><span class="${P}-muted">${formatDate(session.time)}</span>`;
        return `
            <div class="${P}-historySession ${P}-tierFrame${best}">
                <div class="${P}-historyHeader">
                    ${title}
                    ${session.focus ? `<span class="${P}-muted"><i class="fa fa-bullseye" aria-hidden="true"></i> ${escapeHtml(session.focus)}</span>` : ""}
                    <span class="${P}-pushRight">${rhythm ? `<img class="${P}-icon" src="${CONFIG.rhythmIconSrc}" alt="">+${rhythm}` : ""}</span>
                </div>
                <div class="${P}-historyCards">${cards}</div>
            </div>`;
    }

    function historyCard(reward, id) {
        const info = resultInfo(reward);
        return `
            <div class="${P}-historyCard ${P}-pullTier${reward.tier} ${isWishedResult(reward) ? `${P}-wishedDrop` : ""} clickAble" data-history="${id}" style="--${P}-card-glow: ${CONFIG.tierColors[reward.tier]}">
                ${resultArtHtml(reward, CONFIG.tileImageSize)}
                <div class="${P}-pullStars">${stars(reward.tier)}</div>
                ${resultBadges(reward)}
                <div class="${P}-pullName">${escapeHtml(info.title)}<small>${escapeHtml(info.subtitle)}</small></div>
            </div>`;
    }

    function previewHistoryReward(id) {
        const [sessionIndex, rewardIndex] = String(id).split(":").map(Number);
        const reward = state.settings.history[sessionIndex]?.rewards[rewardIndex];
        if (reward) safely(() => previewReward(reward));
    }

    function previewReward(reward) {
        const description = reward.description;
        if (reward.type === "background") {
            storeWindow.handleUniqueBackgroundSelected(storeWindow.getUniqueBackground(description.uniqueBackgroundId).backgroundDescription);
        } else if (reward.type === "decoration") {
            storeWindow.handleDecorationSelected(storeWindow.getAvatarDecoration(description.decorationId).decorationDescription);
        } else if (reward.type === "avatar" || reward.type === "color") {
            previewKey(colorKey(description.avatarId, description.colorId));
        }
    }

    function confirmClearHistory() {
        messageDisplayer.displayOption("Clear Pull Log?", "The pull log will be deleted. AMQ's last 50 rewards come back at the next login.", "Clear", "Cancel", () => {
            state.settings.history = [];
            saveSettings();
            render();
        });
    }

    function walletValues() {
        return {
            notes: xpBar.currentCreditCount || 0,
            rhythm: storeWindow.rhythm || 0,
            tickets: xpBar.currentTicketCount || 0,
            tokens: storeWindow.avatarTokens || 0,
        };
    }

    function refreshWallet() {
        Object.entries(walletValues()).forEach(([id, value]) => {
            state.ui.$root.find(`#${P}-wallet-${id} span`).text(formatNumber(value));
        });
    }

    function bulkScope() {
        const character = state.catalog.characterById.get(state.characterId);
        const lines = character
            ? character.lines.filter((line) => !state.lineId || line.id === state.lineId)
            : state.catalog.characters.flatMap((entry) => entry.lines);
        return lines.flatMap(matchingColors).filter(isPurchasable);
    }

    function buildBulkPlan(entries, budget = null) {
        const unlockedLines = new Set();
        const total = { notes: 0, rhythm: 0 };
        const plan = [];
        entries.forEach((entry) => {
            const cost = unlockCost(entry, isLineUnlocked(entry.line) || unlockedLines.has(entry.line.id));
            if (budget && (total.notes + cost.notes > budget.notes || total.rhythm + cost.rhythm > budget.rhythm)) return;
            plan.push({ entry, cost });
            total.notes += cost.notes;
            total.rhythm += cost.rhythm;
            if (cost.includesBase || entry.source.defaultColor) unlockedLines.add(entry.line.id);
        });
        return { plan, total };
    }

    function startBulkBuy(entries, title) {
        if (state.bulk?.running || !entries.length) return;
        const sorted = [...entries].sort((a, b) => a.index - b.index);
        state.bulk = { phase: "review", title, entries: sorted, selected: new Set(sorted.map((entry) => entry.key)) };
        state.ui.$overlay.removeClass("hide").find(`.${P}-dialog`).attr("class", `${P}-dialog ${P}-popup ${P}-bulkDialog`).html(bulkReviewHtml());
        renderBulkFooter();
    }

    function bulkReviewHtml() {
        const bulk = state.bulk;
        const rows = [...bulk.entries]
            .sort((a, b) => costWeight(unlockCost(b)) - costWeight(unlockCost(a)))
            .map(bulkRow).join("");
        return `
            <div class="${P}-dialogHeader">
                <h2><i class="fa fa-shopping-cart" aria-hidden="true"></i> ${escapeHtml(bulk.title)}</h2>
                <span class="${P}-iconButton clickAble" data-overlay-close><i class="fa fa-times" aria-hidden="true"></i></span>
            </div>
            <div class="${P}-muted ${P}-small">Untick anything you don't want. Most expensive first. Skins are bought one by one, ${CONFIG.bulkDelayMs} ms apart.</div>
            <div class="${P}-bulkTools">
                <button class="${P}-btn ${P}-btn-small" data-bulk-action="all">Select All</button>
                <button class="${P}-btn ${P}-btn-small" data-bulk-action="none">Select None</button>
                <button class="${P}-btn ${P}-btn-small" data-bulk-action="affordable">Select Affordable</button>
            </div>
            <div class="${P}-bulkList">${rows}</div>
            <div class="${P}-bulkFooter"></div>`;
    }

    const costWeight = (cost) => cost.rhythm * 1000 + cost.notes;

    function bulkRow(entry) {
        const checked = state.bulk.selected.has(entry.key);
        return `
            <label class="${P}-bulkRow clickAble ${checked ? "" : `${P}-faded`}">
                <input type="checkbox" class="${P}-checkbox" data-bulk-pick="${entry.key}" ${checked ? "checked" : ""}>
                <img src="${avatarHeadSrc(entry)}" loading="lazy" alt="">
                <span class="${P}-rateName"><b>${escapeHtml(entry.name)}</b><small>${escapeHtml(entry.line.name)} ${escapeHtml(entry.character.name)}</small></span>
                <span>${tierBadge(entry.tier)} ${baseTierHint(entry)}</span>
                <span class="${P}-tilePrice">${costHtml(unlockCost(entry))}</span>
            </label>`;
    }

    function onBulkPick(input) {
        const key = $(input).data("bulk-pick");
        if (input.checked) state.bulk.selected.add(key);
        else state.bulk.selected.delete(key);
        $(input).closest(`.${P}-bulkRow`).toggleClass(`${P}-faded`, !input.checked);
        renderBulkFooter();
    }

    function selectedBulkEntries() {
        return state.bulk.entries.filter((entry) => state.bulk.selected.has(entry.key));
    }

    function renderBulkFooter() {
        const { plan, total } = buildBulkPlan(selectedBulkEntries());
        const wallet = walletValues();
        const affordable = total.notes <= wallet.notes && total.rhythm <= wallet.rhythm;
        state.ui.$overlay.find(`.${P}-bulkFooter`).html(`
            <div>
                <div><b>${plan.length}</b> selected · ${costHtml(total)}</div>
                <div class="${P}-small ${affordable ? P + "-muted" : P + "-textDanger"}">You have ${costText(wallet)}${affordable ? "" : " · not enough, untick some skins or press Select Affordable"}</div>
            </div>
            <button class="${P}-btn" data-overlay-close>Cancel</button>
            <button class="${P}-btn ${P}-btn-accent" data-bulk-action="buy" ${plan.length && affordable ? "" : "disabled"}>Buy ${plan.length}</button>`);
    }

    function onBulkReviewAction(action) {
        const bulk = state.bulk;
        if (!bulk || bulk.phase !== "review") return;
        if (action === "buy") {
            const { plan } = buildBulkPlan(selectedBulkEntries());
            closeOverlayKeepBulk();
            runBulk(plan);
            return;
        }
        if (action === "all") bulk.selected = new Set(bulk.entries.map((entry) => entry.key));
        if (action === "none") bulk.selected = new Set();
        if (action === "affordable") bulk.selected = affordableSelection(bulk.entries);
        state.ui.$overlay.find(`.${P}-dialog`).html(bulkReviewHtml());
        renderBulkFooter();
    }

    function affordableSelection(entries) {
        const cheapestFirst = [...entries].sort((a, b) => costWeight(unlockCost(a)) - costWeight(unlockCost(b)));
        const picked = new Set(buildBulkPlan(cheapestFirst, walletValues()).plan.map(({ entry }) => entry.key));
        return picked;
    }

    function closeOverlayKeepBulk() {
        clearTooltips();
        state.ui.$overlay.addClass("hide").find(`.${P}-dialog`).empty();
    }

    function costText({ notes, rhythm }) {
        const parts = [];
        if (notes) parts.push(`${formatNumber(notes)} Notes`);
        if (rhythm) parts.push(`${formatNumber(rhythm)} Rhythm`);
        return parts.join(" + ") || "nothing";
    }

    function runBulk(plan) {
        state.bulk = { phase: "run", plan, index: 0, bought: 0, running: true, stopped: false, error: null, waiting: null, startWallet: walletValues() };
        state.ui.$bulk.removeClass("hide");
        renderBulkPanel();
        bulkNext();
    }

    function bulkNext() {
        const bulk = state.bulk;
        if (!bulk || bulk.stopped || bulk.index >= bulk.plan.length) {
            finishBulk();
            return;
        }
        const { entry } = bulk.plan[bulk.index];
        if (isOwned(entry)) {
            bulk.index++;
            bulkNext();
            return;
        }
        const cost = unlockCost(entry);
        const wallet = walletValues();
        if (cost.notes > wallet.notes || cost.rhythm > wallet.rhythm) {
            bulk.error = `Not enough currency for ${entry.name} ${entry.line.name} ${entry.character.name}.`;
            finishBulk();
            return;
        }
        sendBulkUnlock(bulk, entry);
    }

    function sendBulkUnlock(bulk, entry) {
        bulk.waiting = entry;
        bulk.timeout = setTimeout(() => safely(() => onBulkResponse({ succ: false, error: "No answer from the server." })), CONFIG.bulkResponseTimeoutMs);
        renderBulkPanel();
        socket.sendCommand({ type: "avatar", command: "unlock avatar", data: { avatarId: entry.line.id, colorId: entry.source.colorId } });
    }

    function onBulkResponse(payload) {
        const bulk = state.bulk;
        if (!bulk?.waiting) return;
        clearTimeout(bulk.timeout);
        bulk.waiting = null;
        if (!payload.succ) {
            bulk.error = payload.error || "Purchase failed.";
            finishBulk();
            return;
        }
        bulk.bought++;
        bulk.index++;
        renderBulkPanel();
        bulk.timeout = setTimeout(() => safely(bulkNext), CONFIG.bulkDelayMs);
    }

    function finishBulk() {
        const bulk = state.bulk;
        if (!bulk || !bulk.running) return;
        clearTimeout(bulk.timeout);
        bulk.running = false;
        bulk.done = true;
        renderBulkPanel();
        refreshWallet();
        render();
    }

    function onBulkButton(action) {
        const bulk = state.bulk;
        if (!bulk) return;
        if (action === "stop") {
            bulk.stopped = true;
            if (!bulk.waiting) finishBulk();
            renderBulkPanel();
        }
        if (action === "close") {
            state.bulk = null;
            state.ui.$bulk.addClass("hide");
        }
    }

    function renderBulkPanel() {
        const bulk = state.bulk;
        if (!bulk || bulk.phase !== "run") return;
        const total = bulk.plan.length;
        const current = bulk.plan[Math.min(bulk.index, total - 1)]?.entry;
        const status = bulk.done ? bulkResultText(bulk) : `Buying ${escapeHtml(current.name)} · ${escapeHtml(current.line.name)} ${escapeHtml(current.character.name)}`;
        state.ui.$bulk.html(`
            <div class="${P}-sectionTitle"><i class="fa fa-shopping-cart" aria-hidden="true"></i> Bulk Buy</div>
            <div class="${P}-bulkCount"><b>${bulk.bought}</b> / ${total}</div>
            <div class="${P}-bar ${P}-bulkBar ${bulk.done && !bulk.error ? `${P}-barComplete` : ""}"><div style="width: ${percentOf(bulk.bought, total)}%"></div></div>
            <div class="${P}-bulkStatus ${bulk.error ? `${P}-textDanger` : ""}">${status}</div>
            ${bulk.done
                ? `<button class="${P}-btn ${P}-btn-accent" data-bulk="close">Close</button>`
                : `<button class="${P}-btn ${P}-btn-danger" data-bulk="stop" ${bulk.stopped ? "disabled" : ""}>${bulk.stopped ? "Stopping…" : "Stop"}</button>`}`);
    }

    function bulkResultText(bulk) {
        const wallet = walletValues();
        const spent = { notes: Math.max(0, bulk.startWallet.notes - wallet.notes), rhythm: Math.max(0, bulk.startWallet.rhythm - wallet.rhythm) };
        const spentText = `Spent ${costText(spent)}.`;
        if (bulk.error) return `${escapeHtml(bulk.error)} ${spentText}`;
        if (bulk.stopped) return `Stopped. ${spentText}`;
        return `All done! ${spentText}`;
    }

    function buildPreviewHead() {
        const $head = $(`<div id="${P}-preview"></div>`);
        $("#swRightColumn").prepend($head);
        state.ui.$preview = $head;
        initTooltips($head);
        $head.on("click", `#${P}-myAvatar`, () => safely(showMyAvatar));
        $head.on("click", `.${P}-wishButton`, onWishClicked);
    }

    function schedulePreview() {
        cancelAnimationFrame(state.previewFrame);
        state.previewFrame = requestAnimationFrame(() => safely(renderPreviewHead));
    }

    function previewedEntry() {
        const current = storeWindow.avatarColumn?.currentAvatar;
        if (!current || !state.catalog) return null;
        return state.catalog.colorByKey.get(colorKey(current.avatarId, current.colorId)) || null;
    }

    function renderPreviewHead() {
        if (!state.ui.$preview || !state.catalog) return;
        clearTooltips();
        const entry = previewedEntry();
        const extras = previewExtras(entry);
        state.ui.$preview.html(`
            <div class="${P}-previewTop">
                <span class="${P}-sectionTitle">Preview</span>
                <button id="${P}-myAvatar" class="${P}-btn ${P}-btn-small" ${isPreviewingActive() ? "disabled" : ""} data-toggle="tooltip" data-placement="left" title="Show the avatar, background and decorations you are using">
                    <i class="fa fa-user" aria-hidden="true"></i> My Avatar
                </button>
            </div>
            ${entry ? previewInfo(entry) : `<div class="${P}-muted">Pick a skin to preview it.</div>`}
            ${extras.length ? `<div class="${P}-previewExtras">${extras.join("")}</div>` : ""}`);
    }

    function previewInfo(entry) {
        const status = isEquipped(entry)
            ? `<span class="${P}-pill ${P}-textSuccess"><i class="fa fa-user" aria-hidden="true"></i> In Use</span>`
            : isOwned(entry) ? `<span class="${P}-pill ${P}-textSuccess"><i class="fa fa-check" aria-hidden="true"></i> Owned</span>`
                : `<span class="${P}-pill">${tilePrice(entry).replace(/<\/?div[^>]*>/g, "")}</span>`;
        return `
            <div class="${P}-previewName">
                <span>${escapeHtml(entry.name)}</span>
                ${isOwned(entry) ? "" : wishButton(entry.key)}
            </div>
            <div class="${P}-muted">${escapeHtml(entry.line.name)} ${escapeHtml(entry.character.name)}</div>
            <div class="${P}-previewBadges">${tierBadge(entry.tier)}${baseTierHint(entry)}${status}${isSeasonal(entry) ? `<span class="${P}-pill"><i class="fa fa-leaf" aria-hidden="true"></i> ${escapeHtml(entry.source.seasonalGroupName || "Seasonal")}</span>` : ""}</div>`;
    }

    function previewExtras(entry) {
        const column = storeWindow.avatarColumn;
        const extras = [];
        const background = column?.currentBackground;
        const current = column?.currentAvatar;
        if (background?.backgroundUniqueId) {
            extras.push(previewExtra("picture-o", `Background: ${capitalizeMajorWords(background.backgroundName || background.name || "")}`));
        } else if (background && current && (background.avatarId !== current.avatarId || background.colorId !== current.colorId)) {
            const owner = state.catalog.colorByKey.get(colorKey(background.avatarId, background.colorId));
            if (owner) extras.push(previewExtra("picture-o", `Background: ${owner.name} ${owner.line.name} ${owner.character.name}`));
        }
        [column?.currentFrontDecoration, column?.currentBackDecoration].filter(Boolean)
            .forEach((decoration) => extras.push(previewExtra("magic", `${decoration.front ? "Front" : "Back"}: ${capitalizeMajorWords(decoration.name)}`)));
        return extras;
    }

    function previewExtra(icon, text) {
        return `<span class="${P}-pill"><i class="fa fa-${icon}" aria-hidden="true"></i> ${escapeHtml(text)}</span>`;
    }

    function isPreviewingActive() {
        const column = storeWindow.avatarColumn;
        const current = column?.currentAvatar;
        const active = storeWindow.activeAvatar;
        return Boolean(current) &&
            current.avatarId === active.avatarId &&
            current.colorId === active.colorId &&
            column.currentBackground?.backgroundVert === storeWindow.activeBackground.backgroundVert &&
            (column.currentFrontDecoration?.decorationId ?? null) === (storeWindow.activeFrontDecorationId ?? null) &&
            (column.currentBackDecoration?.decorationId ?? null) === (storeWindow.activeBackDecorationId ?? null);
    }

    function showMyAvatar() {
        const entry = activeAvatarEntry();
        if (!entry) return;
        const active = storeWindow.activeAvatar;
        const description = { ...entry.source.fullDescription, optionActive: active.optionActive };
        storeWindow.handleAvatarSelected(description, storeWindow.activeBackground, storeWindow.activeFrontDecorationId, storeWindow.activeBackDecorationId);
    }

    function readInitialResonance() {
        const system = storeWindow.resonanceSystem;
        const target = Number($("#swResonancePointTarget").text());
        state.resonance = {
            avatarId: system.targetAvatarId,
            colorId: system.targetColorId,
            points: system.currentPoints,
            target: Number.isFinite(target) && target > 0 ? target : null,
        };
    }

    function toResonance(resonanceState = {}) {
        return {
            avatarId: resonanceState.avatarId || null,
            colorId: resonanceState.colorId || null,
            points: resonanceState.resonancePoints || 0,
            target: resonanceState.resonanceTarget || null,
        };
    }

    function resonanceEntry() {
        const { avatarId, colorId } = state.resonance;
        if (!avatarId || !state.catalog) return null;
        return state.catalog.colorByKey.get(colorKey(avatarId, colorId)) || null;
    }

    function resonancePanelHtml() {
        const entry = resonanceEntry();
        return `
            <div class="${P}-panelTitle">
                <span><i class="fa fa-crosshairs" aria-hidden="true"></i> Resonance</span>
                <i class="fa fa-question-circle clickAble ${P}-resonanceHelp" aria-hidden="true"></i>
            </div>
            ${entry ? resonanceTargetBlock(entry) : resonanceNoTargetBlock()}`;
    }

    function resonanceTargetBlock(entry) {
        const { points, target } = state.resonance;
        const rollsLeft = target ? Math.max(0, Math.ceil((target - points) / CONFIG.resonancePointsPerRoll)) : null;
        const ticketsLeft = rollsLeft === null ? 0 : rollsLeft * StoreTicketRollSelector.prototype.ONE_ROLL_PRICE;
        return `
            <div class="${P}-resonanceCard ${P}-tierFrame${entry.tier}">
                ${artBlock(entry)}
                <div class="${P}-tileTop">${tierBadge(entry.tier)}</div>
            </div>
            <div class="${P}-resonanceName">${escapeHtml(entry.name)} <span class="${P}-muted">${escapeHtml(entry.line.name)} ${escapeHtml(entry.character.name)}</span></div>
            ${progressBar(percentOf(points, target), target && points >= target)}
            <div class="${P}-resonancePoints"><b>${points}</b> / ${target ?? "?"} points</div>
            ${rollsLeft === null ? "" : `<div class="${P}-muted ${P}-small">≈ ${rollsLeft} pulls left (${ticketsLeft} tickets)</div>${ticketLevelHtml(ticketsLeft)}`}
            ${isObtainable(entry) ? "" : `<div class="${P}-textDanger ${P}-small">Target out of rotation: pulls earn no points.</div>`}
            <div class="${P}-resonanceActions">
                <button class="${P}-btn" data-action="resonanceView">View</button>
                <button class="${P}-btn ${P}-btn-accent" data-action="resonanceTarget">Change Target</button>
            </div>`;
    }

    function ticketLevelHtml(ticketsNeeded) {
        if (!ticketsNeeded || typeof xpBar === "undefined") return "";
        const missing = ticketsNeeded - (xpBar.currentTicketCount || 0);
        if (missing <= 0) return `<div class="${P}-textSuccess ${P}-small"><i class="fa fa-check" aria-hidden="true"></i> You already have enough tickets</div>`;
        const level = levelForTickets(xpBar.level, missing);
        return `<div class="${P}-small ${P}-levelGoal"><i class="fa fa-level-up" aria-hidden="true"></i> Enough tickets at <b>Level ${level}</b> <span class="${P}-muted">(+${level - xpBar.level})</span></div>`;
    }

    function levelForTickets(level, missing) {
        let reached = level;
        for (let left = missing; left > 0; left -= reached % 10 === 0 ? CONFIG.levelTickets.tenth : CONFIG.levelTickets.regular) reached++;
        return reached;
    }

    function resonanceNoTargetBlock() {
        const { points } = state.resonance;
        return `
            <div class="${P}-resonanceEmpty">
                <i class="fa fa-crosshairs" aria-hidden="true"></i>
                <b>No Target Selected</b>
                <div class="${P}-muted ${P}-small">${points} / ${CONFIG.resonanceMaxWithoutTarget} points kept without a target. Extra points are lost.</div>
            </div>
            <button class="${P}-btn ${P}-btn-accent" data-action="resonanceTarget">Choose Target</button>`;
    }

    function initResonanceHelp() {
        const text = localizationHandler.translate("avatar_window.resonance_system.how_it_works.description").replace(/_BREAK_/g, "<br><br>");
        state.ui.$content.find(`.${P}-resonanceHelp`).popover({
            trigger: "hover",
            html: true,
            placement: "left",
            container: "body",
            template: `<div class="popover ${P}-popover" role="tooltip"><div class="arrow"></div><h3 class="popover-title"></h3><div class="popover-content"></div></div>`,
            title: localizationHandler.translate("avatar_window.resonance_system.how_it_works.title"),
            content: text,
        });
    }

    function viewResonanceTarget() {
        const entry = resonanceEntry();
        if (!entry) return;
        openCharacter(entry.character.id, entry.line.id);
        previewEntry(entry);
    }

    function startPickingTarget() {
        const settings = state.settings;
        state.pickingTarget = { tiers: settings.tiers, ownership: settings.ownership, availability: settings.availability, season: settings.season, base: settings.base };
        Object.assign(settings, { ...CONFIG.targetPreset, tiers: [...CONFIG.targetPreset.tiers] });
        state.characterId = null;
        state.lineId = null;
        selectTab("avatars");
    }

    function stopPickingTarget() {
        if (!state.pickingTarget) return;
        Object.assign(state.settings, state.pickingTarget);
        state.pickingTarget = null;
        saveSettings();
        scheduleRender();
    }

    function startGacha(count, { selector = null, simulated = false } = {}) {
        closeGacha(false);
        state.gacha = {
            count,
            selector,
            simulated,
            results: null,
            resonanceBefore: { ...state.resonance },
            resonanceAfter: null,
            startedAt: Date.now(),
            phase: "charging",
            nativeDone: simulated,
            skipRequested: false,
            revealed: 0,
            timers: [],
        };
        buildGachaOverlay();
        log("gacha start", count);
    }

    function receiveGachaResults(rewardList, resonanceState) {
        const gacha = state.gacha;
        if (!gacha || gacha.results) return;
        gacha.results = rewardList;
        gacha.resonanceAfter = resonanceState ? toResonance(resonanceState) : { ...state.resonance };
        gacha.maxTier = Math.max(...rewardList.map((result) => result.tier));
        if (gacha.skipRequested) {
            openRevealInstant();
            return;
        }
        gachaLater(showOmen, Math.max(0, CONFIG.minChargeMs - (Date.now() - gacha.startedAt)));
    }

    function gachaLater(callback, delay) {
        const gacha = state.gacha;
        if (!gacha) return;
        gacha.timers.push(setTimeout(() => safely(callback), delay));
    }

    function markNativeDone(gacha = state.gacha || state.pendingNativeGacha) {
        if (!gacha || gacha.nativeDone) return;
        gacha.nativeDone = true;
        if (gacha === state.pendingNativeGacha) state.pendingNativeGacha = null;
        gacha.onNativeDone?.();
    }

    function buildGachaOverlay() {
        const particles = Array.from({ length: CONFIG.particleCount }, () => {
            const style = `--x: ${Math.random() * 100}%; --delay: ${(Math.random() * 3).toFixed(2)}s; --duration: ${(2 + Math.random() * 2.5).toFixed(2)}s; --size: ${(3 + Math.random() * 6).toFixed(1)}px`;
            return `<span class="${P}-particle" style="${style}"></span>`;
        }).join("");
        const $overlay = $(`
            <div id="${P}-gacha" class="${P}-phase-charging">
                <div class="${P}-gachaBackdrop"></div>
                <div class="${P}-gachaRays"></div>
                <div class="${P}-gachaRings"><div class="${P}-ring"></div><div class="${P}-ring"></div><div class="${P}-ring"></div></div>
                <div class="${P}-gachaParticles">${particles}</div>
                <div class="${P}-gachaCore clickAble"><img class="${P}-gachaTicket" src="${cdnFormater.newTicketSrc(2)}" alt=""></div>
                <div class="${P}-gachaPrompt">Summoning…</div>
                <div class="${P}-gachaStage"></div>
                <div class="${P}-gachaFooter"></div>
                <div class="${P}-gachaFlash"></div>
                <button class="${P}-btn ${P}-gachaSkip">Skip <i class="fa fa-forward" aria-hidden="true"></i></button>
            </div>`);
        setGachaColor($overlay, 2);
        $overlay.on("click", `.${P}-gachaCore`, () => safely(openReveal));
        $overlay.on("click", `.${P}-gachaSkip`, () => safely(skipGacha));
        $overlay.on("click", `.${P}-pullCard.${P}-flipped`, (event) => safely(() => showSpotlight(Number($(event.currentTarget).data("index")))));
        $overlay.on("click", `.${P}-spotlight`, () => $overlay.find(`.${P}-spotlight`).remove());
        $overlay.on("click", "[data-gacha]", (event) => safely(() => onGachaButton($(event.currentTarget).data("gacha"))));
        $("#storeWindow").append($overlay);
        state.gacha.$overlay = $overlay;
    }

    function setGachaColor($overlay, tier) {
        $overlay[0].style.setProperty(`--${P}-glow`, CONFIG.tierColors[tier]);
    }

    function setGachaPhase(phase) {
        const $overlay = state.gacha.$overlay;
        $overlay.removeClass((_, classes) => classes.split(" ").filter((name) => name.startsWith(`${P}-phase-`)).join(" "));
        $overlay.addClass(`${P}-phase-${phase}`);
        state.gacha.phase = phase;
    }

    function showOmen() {
        const gacha = state.gacha;
        if (!gacha || gacha.phase !== "charging") return;
        setGachaColor(gacha.$overlay, gacha.maxTier);
        gacha.$overlay.find(`.${P}-gachaTicket`).attr("src", cdnFormater.newTicketSrc(gacha.maxTier));
        gacha.$overlay.toggleClass(`${P}-high`, gacha.maxTier >= 3).toggleClass(`${P}-legendary`, gacha.maxTier >= 4);
        gacha.$overlay.find(`.${P}-gachaPrompt`).text("Tap to Open");
        setGachaPhase("omen");
    }

    function openReveal() {
        const gacha = state.gacha;
        if (!gacha || gacha.phase !== "omen") return;
        setGachaPhase("flash");
        gachaLater(() => {
            if (gacha.count === 1) revealSingle();
            else revealMultiple();
        }, 450);
    }

    function revealSingle() {
        const gacha = state.gacha;
        setGachaPhase("reveal");
        const result = gacha.results[0];
        gacha.$overlay.find(`.${P}-gachaStage`).html(bigCardHtml(result, "single"));
        loadBigCardArt(gacha.$overlay.find(`.${P}-bigCard`), result);
        gacha.revealed = 1;
        gachaLater(showGachaSummary, 1200);
    }

    function revealMultiple() {
        const gacha = state.gacha;
        setGachaPhase("cards");
        setGachaColor(gacha.$overlay, gacha.maxTier);
        const cards = gacha.results.map((result, index) => pullCardHtml(result, index)).join("");
        gacha.$overlay.find(`.${P}-gachaStage`).html(`<div class="${P}-pullGrid">${cards}</div>`);
        gachaLater(flipNextCard, 500);
    }

    function flipNextCard() {
        const gacha = state.gacha;
        if (!gacha || gacha.revealed >= gacha.results.length) return;
        const index = gacha.revealed;
        const result = gacha.results[index];
        gacha.$overlay.find(`.${P}-pullCard[data-index='${index}']`).addClass(`${P}-flipped`);
        gacha.revealed++;
        if (gacha.revealed >= gacha.results.length) {
            gachaLater(showGachaSummary, 600);
            return;
        }
        const pause = result.tier >= 3 || isWishedResult(result) ? CONFIG.highTierPauseMs : CONFIG.flipIntervalMs;
        gachaLater(flipNextCard, pause);
    }

    function skipGacha() {
        const gacha = state.gacha;
        if (!gacha) return;
        if (!gacha.results) {
            gacha.skipRequested = true;
            return;
        }
        if (["charging", "omen", "flash"].includes(gacha.phase)) {
            openRevealInstant();
            return;
        }
        if (gacha.phase === "cards") {
            gacha.$overlay.find(`.${P}-pullCard`).addClass(`${P}-flipped`);
            gacha.revealed = gacha.results.length;
        }
        showGachaSummary();
    }

    function openRevealInstant() {
        const gacha = state.gacha;
        gacha.timers.forEach(clearTimeout);
        gacha.timers = [];
        setGachaColor(gacha.$overlay, gacha.maxTier);
        if (gacha.count === 1) {
            revealSingle();
            showGachaSummary();
            return;
        }
        revealMultiple();
        gacha.$overlay.find(`.${P}-pullCard`).addClass(`${P}-flipped`);
        gacha.revealed = gacha.results.length;
        showGachaSummary();
    }

    function isWishedResult(result) {
        if (result.type !== "avatar" && result.type !== "color") return false;
        return isWished(colorKey(result.description.avatarId, result.description.colorId));
    }

    function resultInfo(result) {
        const description = result.description;
        const names = {
            avatar: () => ({ title: `${capitalizeMajorWords(description.outfitName)} ${description.avatarName}`, subtitle: "New Skin" }),
            color: () => ({ title: capitalizeMajorWords(description.colorName), subtitle: `${description.outfitName} ${description.avatarName}` }),
            background: () => ({ title: capitalizeMajorWords(description.name), subtitle: "Background" }),
            decoration: () => ({ title: capitalizeMajorWords(description.name), subtitle: "Decoration" }),
            emote: () => ({ title: description.name, subtitle: "Emote" }),
        };
        return (names[result.type] || names.emote)();
    }

    function resultArtHtml(result, size) {
        const description = result.description;
        if (result.type === "avatar" || result.type === "color") {
            const background = cdnFormater.newAvatarBackgroundSrc(description.backgroundFileName, cdnFormater.BACKGROUND_STORE_TILE_SIZE);
            const src = cdnFormater.newSizedAvatarSrc(description.avatarName, description.outfitName, description.optionName, true, description.colorName, cdnFormater.AVATAR_POSE_IDS.BASE, size);
            const head = cdnFormater.newAvatarHeadSrc(description.avatarName, description.outfitName, description.optionName, true, description.colorName);
            const entry = state.catalog?.colorByKey.get(colorKey(description.avatarId, description.colorId));
            // animated colors only have a placeholder still; their real look is the animated head
            if (entry?.source.animated) return `<div class="${P}-art" style="background-image: url('${background}')"><img class="${P}-avatarImage ${P}-headArt" src="${avatarHeadSrc(entry)}" loading="lazy" alt=""></div>`;
            return `<div class="${P}-art" style="background-image: url('${background}')"><img class="${P}-avatarImage" src="${src}" loading="lazy" alt="" data-fallback="${head}"></div>`;
        }
        if (result.type === "background") {
            const background = cdnFormater.newAvatarBackgroundSrc(description.fileName, cdnFormater.BACKGROUND_STORE_TILE_SIZE);
            return `<div class="${P}-art" style="background-image: url('${background}')"></div>`;
        }
        if (result.type === "decoration") {
            return `<div class="${P}-art"><img class="avatarDecoration" src="${cdnFormater.newDecorationSrc(description.fileName)}" alt=""></div>`;
        }
        return `<div class="${P}-art ${P}-emoteArt"><img src="${cdnFormater.newEmoteSrc(description.name)}" alt=""></div>`;
    }

    function resultBadges(result) {
        const wish = isWishedResult(result) ? `<div class="${P}-wishRibbon"><i class="fa fa-heart" aria-hidden="true"></i> Wishlist</div>` : "";
        if (result.rhythm) {
            return `${wish}<div class="${P}-dupe"><img class="${P}-icon" src="${CONFIG.rhythmIconSrc}" alt="">+${result.rhythm}</div>`;
        }
        return `${wish}<div class="${P}-newBadge">NEW!</div>`;
    }

    function stars(tier) {
        return Array.from({ length: tier }, (_, index) => `<i class="fa fa-star" style="--i: ${index}" aria-hidden="true"></i>`).join("");
    }

    function pullCardHtml(result, index) {
        const info = resultInfo(result);
        return `
            <div class="${P}-pullCard ${P}-pullTier${result.tier} ${isWishedResult(result) ? `${P}-wishedDrop` : ""}" data-index="${index}" style="--${P}-card-glow: ${CONFIG.tierColors[result.tier]}; --i: ${index}">
                <div class="${P}-pullCardInner">
                    <div class="${P}-pullFace ${P}-pullBack"><img src="${cdnFormater.newTicketSrc(result.tier)}" alt=""></div>
                    <div class="${P}-pullFace ${P}-pullFront clickAble">
                        ${resultArtHtml(result, CONFIG.tileImageSize)}
                        <div class="${P}-pullStars">${stars(result.tier)}</div>
                        ${resultBadges(result)}
                        <div class="${P}-pullName">${escapeHtml(info.title)}<small>${escapeHtml(info.subtitle)}</small></div>
                    </div>
                </div>
            </div>`;
    }

    function bigCardHtml(result, mode) {
        const info = resultInfo(result);
        return `
            <div class="${P}-bigCard ${P}-bigCard-${mode} ${isWishedResult(result) ? `${P}-wishedDrop` : ""}" style="--${P}-card-glow: ${CONFIG.tierColors[result.tier]}">
                <div class="${P}-bigRays"></div>
                <div class="${P}-bigArt">${resultArtHtml(result, CONFIG.revealImageSize)}</div>
                <div class="${P}-bigInfo">
                    <div class="${P}-bigStars">${stars(result.tier)}</div>
                    <div class="${P}-bigTier">${CONFIG.tiers[result.tier].name}</div>
                    <h2>${escapeHtml(info.title)}</h2>
                    <div>${escapeHtml(info.subtitle)}</div>
                    ${resultBadges(result)}
                </div>
            </div>`;
    }

    // animated skins only exist as spine data, so the big card swaps the static art for the native spine player
    function loadBigCardArt($card, result) {
        if (!result.description?.animated) return;
        const description = result.description;
        const $art = $card.find(`.${P}-bigArt .${P}-art`);
        $art.find("img").remove();
        const display = new AvatarDisplayHandler($art);
        display.displayAvatarAnimated(
            cdnFormater.newAnimatedAvatarJsonSrc(description.avatarName, description.outfitName, true),
            cdnFormater.newAnimatedAvatarAtlasSrc(description.avatarName, description.outfitName, true),
            true,
        );
        state.gacha.bigDisplay = display;
    }

    function showSpotlight(index) {
        const gacha = state.gacha;
        if (!gacha?.results?.[index]) return;
        gacha.$overlay.find(`.${P}-spotlight`).remove();
        gacha.$overlay.append(`<div class="${P}-spotlight clickAble">${bigCardHtml(gacha.results[index], "spotlight")}</div>`);
    }

    function showGachaSummary() {
        const gacha = state.gacha;
        if (!gacha || gacha.phase === "done") return;
        gacha.$overlay.addClass(`${P}-phase-done`);
        gacha.phase = "done";
        const newCount = gacha.results.filter((result) => !result.rhythm).length;
        const wishCount = gacha.results.filter(isWishedResult).length;
        const rhythm = gacha.results.reduce((sum, result) => sum + (result.rhythm || 0), 0);
        gacha.$overlay.find(`.${P}-gachaFooter`).html(`
            <div class="${P}-gachaTotals">
                <span class="${P}-newBadge">${newCount} New</span>
                ${wishCount ? `<span class="${P}-wishRibbon ${P}-wishTotal"><i class="fa fa-heart" aria-hidden="true"></i> ${wishCount} from your Wishlist!</span>` : ""}
                ${rhythm ? `<span class="${P}-dupe"><img class="${P}-icon" src="${CONFIG.rhythmIconSrc}" alt="">+${rhythm} Rhythm</span>` : ""}
            </div>
            ${gachaResonanceHtml(gacha)}
            <div class="${P}-gachaButtons">
                ${gacha.simulated ? "" : `<button class="${P}-btn" data-gacha="again1">Pull x1</button><button class="${P}-btn" data-gacha="again10">Pull x10</button>`}
                <button class="${P}-btn ${P}-btn-accent" data-gacha="close">Close</button>
            </div>`);
        animateResonanceBar(gacha);
    }

    function gachaResonanceHtml(gacha) {
        const after = gacha.resonanceAfter || gacha.resonanceBefore;
        const entry = after.avatarId ? state.catalog?.colorByKey.get(colorKey(after.avatarId, after.colorId)) : null;
        const label = entry ? `${entry.name} ${entry.line.name} ${entry.character.name}` : "No Target";
        const target = after.target || CONFIG.resonanceMaxWithoutTarget;
        const gained = after.points - gacha.resonanceBefore.points;
        return `
            <div class="${P}-gachaResonance">
                <div><i class="fa fa-crosshairs" aria-hidden="true"></i> Resonance: ${escapeHtml(label)}</div>
                ${progressBar(percentOf(gacha.resonanceBefore.points, target), false)}
                <div>${after.points} / ${after.target ?? "?"} ${gained > 0 ? `<span class="${P}-textSuccess">(+${gained})</span>` : ""}</div>
            </div>`;
    }

    function animateResonanceBar(gacha) {
        const after = gacha.resonanceAfter || gacha.resonanceBefore;
        const target = after.target || CONFIG.resonanceMaxWithoutTarget;
        const $bar = gacha.$overlay.find(`.${P}-gachaResonance .${P}-bar > div`);
        gachaLater(() => $bar.css("width", `${percentOf(after.points, target)}%`), 150);
    }

    const percentOf = (value, total) => (total ? Math.min(100, Math.round((value / total) * 100)) : 0);

    function onGachaButton(action) {
        const gacha = state.gacha;
        if (!gacha) return;
        if (action === "close") closeGacha(true);
        if (action === "again1" || action === "again10") closeGacha(true, () => doPull(action === "again10" ? 10 : 1));
    }

    // the client keeps animating its own reveal under the overlay; go back to the roll menu only once it is done
    function closeGacha(returnToSelection, afterNative = null) {
        const gacha = state.gacha;
        if (!gacha) return;
        gacha.timers.forEach(clearTimeout);
        gacha.bigDisplay?.handleRemoved?.();
        gacha.$overlay?.remove();
        state.gacha = null;
        if (returnToSelection) waitForNative(gacha, afterNative);
        refreshWallet();
        if (state.tab === "tickets") scheduleRender();
    }

    function waitForNative(gacha, afterNative) {
        gacha.onNativeDone = () => safely(() => {
            finishNativeRoll(gacha);
            afterNative?.();
        });
        if (gacha.nativeDone) {
            gacha.onNativeDone();
            return;
        }
        state.pendingNativeGacha = gacha;
        setTimeout(() => markNativeDone(gacha), CONFIG.nativeDoneFallbackMs);
    }

    function finishNativeRoll(gacha) {
        if (gacha.finished || !gacha.selector) return;
        gacha.finished = true;
        gacha.selector.displayRollSelection();
        if (state.tab === "tickets") scheduleRender();
    }

    // console helper: amqAvatarShop.testPull(1), testPull(1, 4), testPull(10, 4), testPull(10, [1, 2, 3, 4]), testPull(10, 3, true) for a wishlist drop
    function testPull(count = 10, tiers = null, withWish = false) {
        if (![1, 10].includes(count)) return "count must be 1 or 10";
        if (!storeWindow.open) storeWindow.toggle();
        if (!state.catalog) state.catalog = buildCatalog();
        openGachaPage("summon");
        const rewardList = buildTestTiers(count, tiers).map((tier) => fakeResult(tier));
        const wished = wishlistEntries().filter((entry) => entry.tier >= 1);
        if (withWish && !wished.length) return "wishlist has no gacha items (rarity 1 to 4) to drop";
        if (withWish) rewardList[rewardList.length - 1] = fakeResult(null, wished[Math.floor(Math.random() * wished.length)]);
        const resonanceState = {
            avatarId: state.resonance.avatarId,
            colorId: state.resonance.colorId,
            resonancePoints: state.resonance.points + count,
            resonanceTarget: state.resonance.target,
        };
        startGacha(count, { simulated: true });
        setTimeout(() => safely(() => receiveGachaResults(rewardList, resonanceState)), 600);
        return `simulated ${count} pull${count > 1 ? "s" : ""}: tiers ${rewardList.map((result) => result.tier).join(", ")}`;
    }

    function buildTestTiers(count, tiers) {
        if (Array.isArray(tiers)) return Array.from({ length: count }, (_, index) => clampTier(tiers[index] ?? randomTier()));
        const list = Array.from({ length: count }, randomTier);
        if (tiers) list[Math.floor(Math.random() * count)] = clampTier(tiers);
        return list;
    }

    const clampTier = (tier) => Math.min(4, Math.max(1, Number(tier) || 1));

    function randomTier() {
        const roll = Math.random();
        if (roll < CONFIG.rollRates[4]) return 4;
        if (roll < CONFIG.rollRates[4] + CONFIG.rollRates[3]) return 3;
        if (roll < CONFIG.rollRates[4] + CONFIG.rollRates[3] + CONFIG.rollRates[2]) return 2;
        return 1;
    }

    function fakeResult(tier, forced = null) {
        const candidates = state.catalog.colors.filter((entry) => entry.tier === tier && !isHiddenColor(entry));
        const entry = forced || candidates[Math.floor(Math.random() * candidates.length)];
        const avatar = entry.line.source;
        return {
            type: entry.source.defaultColor ? "avatar" : "color",
            tier: entry.tier,
            rhythm: isOwned(entry) ? TICKET_TIER_RHYTHM_PRICES[entry.tier] / 4 : 0,
            description: {
                avatarId: entry.line.id,
                colorId: entry.source.colorId,
                characterId: entry.character.id,
                avatarName: avatar.avatarName,
                outfitName: avatar.outfitName,
                optionName: avatar.optionName,
                colorName: entry.source.name,
                sizeModifier: entry.source.sizeModifier,
                animated: entry.source.animated,
                backgroundFileName: entry.source.backgroundVert,
            },
        };
    }

    function scrollToTop() {
        state.ui.$main.scrollTop(0);
        state.ui.$main.perfectScrollbar("update");
    }

    function loadSettings() {
        try {
            const saved = JSON.parse(localStorage.getItem(CONFIG.storageKey) || "{}");
            return { ...structuredClone(CONFIG.defaultSettings), ...saved };
        } catch (error) {
            logError("settings unreadable, using defaults", error);
            return structuredClone(CONFIG.defaultSettings);
        }
    }

    function saveSettings() {
        try {
            localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.settings));
        } catch (error) {
            logError("settings not saved", error);
        }
    }

    function safely(callback) {
        try {
            callback();
        } catch (error) {
            logError(error);
        }
    }

    // the client's numberWithCommas returns "" for 0
    function shuffled(list) {
        const copy = [...list];
        for (let index = copy.length - 1; index > 0; index--) {
            const other = Math.floor(Math.random() * (index + 1));
            [copy[index], copy[other]] = [copy[other], copy[index]];
        }
        return copy;
    }

    function formatNumber(value) {
        return Number(value || 0).toLocaleString("en-US");
    }

    function formatPercent(probability) {
        const value = probability * 100;
        if (value >= 10) return `${value.toFixed(1)}%`;
        if (value >= 0.1) return `${value.toFixed(2)}%`;
        if (value === 0) return "0%";
        return `${value.toPrecision(2)}%`;
    }

    function formatDate(time) {
        return new Date(time).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    }

    function escapeHtml(text) {
        return String(text ?? "").replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
    }

    function injectStyle() {
        const tierVariables = Object.entries(CONFIG.tierColors).map(([tier, color]) => `--${P}-tier${tier}: ${color};`);
        const paletteVariables = Object.entries(CONFIG.palette).map(([name, value]) => `--${P}-${name}: ${value};`);
        const style = document.createElement("style");
        style.id = `${P}-style`;
        style.textContent = layoutCss() + pagesLayoutCss() + themeCss([...tierVariables, ...paletteVariables].join(" ")) + previewCss() + gachaCss();
        document.head.appendChild(style);
    }

    function layoutCss() {
        return `
#storeWindow.${P}-active #swTopBarContainer,
#storeWindow.${P}-active #swRightColumnTop,
#storeWindow.${P}-active #swResonanceContainer { display: none; }
#storeWindow.${P}-active #swContentContainer { visibility: hidden; }
#storeWindow.${P}-active #swContentTicketsContainer { margin-top: 56px; height: calc(100% - 56px); }
#storeWindow.${P}-active .swMainMessageContainer { top: calc(50% + 56px); }
#storeWindow.${P}-nativeRoll #swContentContainer { visibility: visible; }
#storeWindow.${P}-nativeRoll #${P}-root { pointer-events: none; }
#storeWindow.${P}-nativeRoll #${P}-main, #storeWindow.${P}-nativeRoll #${P}-sidebar { visibility: hidden; }
#storeWindow.${P}-nativeRoll #${P}-nav { pointer-events: auto; }

#${P}-root { position: absolute; left: 0; top: 0; bottom: 0; right: 300px; z-index: 6; display: grid; grid-template-columns: 1fr; grid-template-rows: 56px 1fr; }
#${P}-root[data-tab='avatars'] { grid-template-columns: 260px 1fr; }
#${P}-root:not([data-tab='avatars']) #${P}-sidebar { display: none; }
#${P}-nav { grid-column: 1 / -1; position: relative; display: flex; align-items: center; gap: 10px; padding-right: 12px; z-index: 8; }
#${P}-close { font-size: 24px; width: 56px; height: 56px; display: flex; align-items: center; justify-content: center; flex: none; }
#${P}-tabs { display: flex; flex: 1; gap: 4px; height: 100%; align-items: center; overflow-x: auto; }
.${P}-tab { display: flex; align-items: center; gap: 7px; padding: 7px 12px; white-space: nowrap; }
#${P}-wallet { display: flex; gap: 6px; }
.${P}-walletItem { display: flex; align-items: center; gap: 5px; padding: 4px 9px; }
.${P}-icon { height: 1.15em; width: auto; vertical-align: middle; }
.${P}-iconButton { width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; flex: none; }
.${P}-popup { position: absolute; z-index: 40; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
#${P}-options { top: 54px; right: 12px; width: 260px; }
#${P}-bulk { left: 50%; bottom: 24px; transform: translateX(-50%); width: min(460px, 90%); align-items: stretch; z-index: 45; }
.${P}-switchRow { display: flex; align-items: center; gap: 10px; margin: 0; font-weight: normal; }
.${P}-switchRow > span:first-child { flex: 1; }
.${P}-switchInput { display: none; }
.${P}-switch { position: relative; width: 38px; height: 20px; flex: none; }
.${P}-switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; transition: transform 0.15s; }
.${P}-switchInput:checked + .${P}-switch::after { transform: translateX(18px); }

#${P}-sidebar { grid-row: 2; padding: 14px; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; z-index: 1; }
.${P}-searchBox { position: relative; min-width: 200px; }
.${P}-searchBox > .fa { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); }
.${P}-input { width: 100%; height: 34px; padding: 0 10px 0 32px; }
.${P}-select, .${P}-textarea { padding: 0 10px; width: auto; }
.${P}-textarea { width: 100%; height: 70px; padding: 8px 10px; resize: none; }
.${P}-group { display: flex; flex-direction: column; gap: 6px; }
.${P}-choices { display: flex; flex-wrap: wrap; gap: 4px; }
.${P}-inlineChoices { flex-wrap: nowrap; }
.${P}-chip { flex: 1 1 auto; padding: 5px 8px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; }
.${P}-tierChoices > .${P}-chip { flex: 1 1 40%; justify-content: flex-start; }
.${P}-sidebarFooter { margin-top: auto; display: flex; flex-direction: column; gap: 6px; }
#${P}-stats { text-align: center; }

#${P}-main { grid-row: 2; position: relative; overflow: hidden; padding: 0 22px 40px; }
#${P}-header { padding-top: 12px; }
.${P}-breadcrumb { margin: 0 0 14px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 20px; }
.${P}-filterBar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
.${P}-filterBar .${P}-breadcrumb { margin: 0; }
.${P}-filterBar .${P}-searchBox { width: 260px; }
.${P}-countLine { margin-bottom: 10px; }
.${P}-pushRight { margin-left: auto; }
.${P}-banner { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 8px 12px; margin-bottom: 10px; }
.${P}-backgroundBanner { display: none; }
#storeWindow.backgroundMode .${P}-backgroundBanner { display: flex; }
.${P}-sectionHeader { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 12px; margin: 6px 0 12px; font-weight: 700; }

.${P}-grid { display: grid; gap: 16px; margin-bottom: 26px; }
.${P}-characterGrid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
.${P}-lineGrid { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
.${P}-tileGrid { grid-template-columns: repeat(auto-fill, minmax(145px, 1fr)); gap: 12px; }
.${P}-favoriteGrid { grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); }
.${P}-itemGrid { grid-template-columns: repeat(auto-fill, minmax(145px, 1fr)); gap: 12px; }
.${P}-itemGrid-emotes { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); }

.${P}-card, .${P}-tile { position: relative; display: flex; flex-direction: column; overflow: hidden; container-type: inline-size; transition: transform 0.15s ease-out, background 0.15s, border-color 0.15s; }
.${P}-characterArt { aspect-ratio: 1 / 1; overflow: hidden; background-size: cover; background-position: center; }
.${P}-characterArt > img { width: 100%; height: 100%; object-fit: contain; }
.${P}-cardName { font-size: 15px; font-weight: 700; padding: 7px 10px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.${P}-cardMeta { display: flex; justify-content: space-between; gap: 6px; padding: 2px 10px 8px; font-size: 11px; font-weight: 600; }
.${P}-cardRow { display: flex; justify-content: space-between; align-items: center; padding: 7px 10px 0; }
.${P}-bar { height: 5px; overflow: hidden; flex: none; }
.${P}-bar > div { height: 100%; transition: width 1.2s ease-out; }
.${P}-card > .${P}-bar { margin: 0 10px 10px; }
.${P}-newLabel { position: absolute; top: 7px; left: 7px; z-index: 8; padding: 1px 6px; font-size: 10px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.${P}-tileTop { position: absolute; top: 0; left: 0; right: 0; display: flex; justify-content: space-between; align-items: flex-start; padding: 6px; z-index: 6; pointer-events: none; }
.${P}-badges { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; }
.${P}-flags { display: flex; gap: 5px; pointer-events: auto; }
.${P}-wishButton { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; font-size: 15px; }
.${P}-tile > .${P}-wishButton { position: absolute; z-index: 7; right: 6px; top: calc(150cqw - 34px); opacity: 0; transition: opacity 0.15s, transform 0.15s; }
.${P}-tile:hover > .${P}-wishButton, .${P}-tile > .${P}-wishButton.${P}-wished { opacity: 1; }
.${P}-wishButton:hover { transform: scale(1.15); }

.${P}-art { position: relative; aspect-ratio: 2 / 3; background-size: cover; background-position: center; overflow: hidden; flex: none; }
.${P}-avatarImage { position: absolute; bottom: 0; left: 0; width: 100%; pointer-events: none; }
.${P}-avatarImage.${P}-headArt { width: 80%; left: 10%; bottom: 12%; }
.${P}-spineLoaded > .${P}-headArt { display: none; }
.${P}-art > .${P}-spineHost { position: absolute; inset: 0; }
.${P}-art > .avatarDecoration { position: absolute; left: 0; bottom: 0; width: 100%; pointer-events: none; }
.${P}-ghostAvatar { opacity: 0.35; }
.${P}-emoteTileArt { aspect-ratio: 1 / 1; display: flex; align-items: center; justify-content: center; }
.${P}-emoteTileArt > img { width: 70%; height: 70%; object-fit: contain; }
.${P}-tileFooter { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; column-gap: 6px; row-gap: 2px; padding: 6px 8px 7px; }
.${P}-tileName { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; flex: 1; }
.${P}-tilePrice { white-space: nowrap; font-size: 11px; font-weight: 700; display: flex; align-items: center; gap: 6px; }
.${P}-tilePrice > span { display: inline-flex; align-items: center; gap: 2px; }
.${P}-tileOwner { flex-basis: 100%; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.${P}-tierBadge, .${P}-baseTier, .${P}-pill { display: inline-flex; align-items: center; gap: 1px; padding: 1px 6px; font-size: 10px; line-height: 16px; white-space: nowrap; }
.${P}-baseTier { font-size: 9px; gap: 2px; text-transform: uppercase; font-weight: 800; pointer-events: auto; }
.${P}-pill { font-size: 11px; gap: 4px; padding: 2px 8px; }

.${P}-summary { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; margin-bottom: 14px; padding: 12px 14px; }
.${P}-summary h2 { margin: 0; font-size: 22px; font-weight: 700; }
.${P}-summaryIcon { height: 64px; }
.${P}-tierCounts { display: flex; gap: 10px; margin-left: auto; }
.${P}-tierCount { display: inline-flex; align-items: center; gap: 4px; font-weight: 700; }
.${P}-lineStrip { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
.${P}-lineChip { display: flex; align-items: center; gap: 8px; padding: 4px 12px 4px 4px; white-space: nowrap; }
.${P}-lineChip > img { height: 38px; }
.${P}-sentinel { height: 1px; }
.${P}-empty { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 70px 20px; text-align: center; }
.${P}-empty > .fa { font-size: 42px; }
.${P}-empty h3 { margin: 0; }

.${P}-favoriteActions { display: flex; gap: 6px; padding: 0 10px 10px; }
.${P}-favoriteActions [data-favorite-action='use'] { flex: 1; }

#${P}-overlay { position: absolute; inset: 0; z-index: 50; display: flex; align-items: center; justify-content: center; }
#${P}-overlay.hide { display: none; }
.${P}-dialog { position: relative; width: min(980px, 94%); max-height: 88%; overflow: hidden; }
.${P}-dialogHeader { display: flex; align-items: center; gap: 10px; }
.${P}-dialogHeader h2 { margin: 0; font-size: 22px; flex: 1; }
.${P}-small { font-size: 12px; }
.${P}-table { width: 100%; }
.${P}-table th, .${P}-table td { padding: 5px 8px; }
#${P}-ratesList, .${P}-bulkList { overflow-y: auto; min-height: 120px; flex: 1; }
.${P}-rateRow { display: grid; grid-template-columns: 44px minmax(0, 1fr) 110px 80px 90px 90px; align-items: center; gap: 10px; padding: 4px 8px; }
.${P}-rateHead { position: sticky; top: 0; z-index: 2; font-size: 11px; font-weight: 800; text-transform: uppercase; }
.${P}-rateThumb { width: 40px; height: 40px; object-fit: contain; }
.${P}-rateThumb-background { object-fit: cover; }
.${P}-rateName { display: flex; flex-direction: column; min-width: 0; }
.${P}-rateName > * { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.${P}-ratesControls { margin: 0; }
.${P}-ratesControls .${P}-searchBox { width: 220px; }
.${P}-bulkDialog { width: min(760px, 94%); }
.${P}-bulkTools { display: flex; gap: 6px; }
.${P}-bulkRow { display: grid; grid-template-columns: 22px 40px minmax(0, 1fr) auto auto; align-items: center; gap: 10px; padding: 5px 8px; margin: 0; font-weight: normal; }
.${P}-bulkRow > img { width: 40px; height: 40px; object-fit: contain; }
.${P}-checkbox { width: 16px; height: 16px; margin: 0; }
.${P}-bulkFooter { display: flex; align-items: center; gap: 10px; }
.${P}-bulkFooter > div { flex: 1; }
.${P}-bulkCount { font-size: 22px; text-align: center; }
.${P}-bulkBar { height: 10px; }
.${P}-bulkStatus { text-align: center; min-height: 20px; }
`;
    }

    function pagesLayoutCss() {
        return `
.${P}-subTabs { display: inline-flex; gap: 2px; padding: 3px; margin-bottom: 14px; }
.${P}-subTab { display: flex; align-items: center; gap: 7px; padding: 6px 14px; font-weight: 700; }
.${P}-summon { display: grid; grid-template-columns: minmax(0, 1fr) 270px; gap: 16px; align-items: start; }
.${P}-summonBanner { position: relative; display: grid; grid-template-columns: 400px minmax(0, 1fr); gap: 24px; padding: 18px 22px; margin: 0; align-items: stretch; justify-content: stretch; overflow: hidden; isolation: isolate; }
.${P}-bannerBackdrop { position: absolute; inset: 0; z-index: -2; background-size: cover; background-position: center; transform: scale(1.3); pointer-events: none; }
.${P}-summonBanner::after { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; }
.${P}-bannerArt { position: relative; height: 320px; }
.${P}-bannerCard { position: absolute; bottom: 20px; left: 50%; width: 146px; overflow: hidden; transform: translateX(-50%); }
.${P}-bannerCard:nth-child(1) { z-index: 3; width: 190px; bottom: 4px; }
.${P}-bannerCard:nth-child(2) { margin-left: -122px; transform: translateX(-50%) rotate(-6deg); }
.${P}-bannerCard:nth-child(3) { margin-left: 122px; transform: translateX(-50%) rotate(6deg); }
.${P}-bannerCardName { position: absolute; left: 0; right: 0; bottom: 0; z-index: 3; display: flex; flex-direction: column; align-items: flex-start; padding: 24px 8px 6px; line-height: 1.2; }
.${P}-bannerCardName b { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.${P}-bannerCardName small { font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.${P}-bannerCardName .${P}-tierBadge { margin-bottom: 4px; }
.${P}-bannerCard:not(:nth-child(1)) .${P}-bannerCardName small { display: none; }
.${P}-pickUp { position: absolute; top: 10px; left: 0; z-index: 3; padding: 2px 8px; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; }
.${P}-bannerInfo { display: flex; flex-direction: column; gap: 10px; max-width: 640px; min-width: 0; }
.${P}-bannerTag { align-self: flex-start; padding: 0 0 0 8px; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
.${P}-bannerTitle { margin: 0; font-size: 28px; font-weight: 700; line-height: 1.15; }
.${P}-rateChips { display: inline-flex; flex-wrap: wrap; align-self: flex-start; gap: 16px; padding: 6px 12px; }
.${P}-poolStats { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 12px; }
.${P}-rateChip { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; font-size: 12px; }
.${P}-pullButtons { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: auto; }
.${P}-pullButton { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 11px 10px; }
.${P}-pullLabel { font-size: 16px; font-weight: 700; letter-spacing: 0.04em; }
.${P}-pullCost { display: flex; gap: 12px; font-weight: 700; }
.${P}-pullCost > span { display: inline-flex; align-items: center; gap: 4px; }
.${P}-ratesButton { align-self: flex-start; }
#${P}-resonance { padding: 14px; display: flex; flex-direction: column; gap: 9px; }
.${P}-panel { padding: 14px; }
.${P}-panelTitle { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin: -14px -14px 4px; padding: 9px 14px; font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.${P}-panelTitle .${P}-small { text-transform: none; letter-spacing: 0; font-weight: normal; }
.${P}-resonanceCard { position: relative; width: 150px; margin: 0 auto; overflow: hidden; }
.${P}-resonanceName { font-weight: 700; }
.${P}-resonanceName .${P}-muted { display: block; font-weight: normal; font-size: 12px; }
.${P}-resonanceEmpty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 0; text-align: center; }
.${P}-resonanceEmpty > .fa { font-size: 38px; }
.${P}-resonanceActions { display: flex; gap: 6px; }
.${P}-resonanceActions .${P}-btn { flex: 1; }
.${P}-focusPanel { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 12px; }
.${P}-focusGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 8px; }
.${P}-focusChip { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px 6px; text-align: center; }
.${P}-focusChip > img { width: 42px; height: 42px; object-fit: contain; }
.${P}-focusChip > .fa { font-size: 30px; height: 42px; line-height: 42px; }
.${P}-focusChip > span { font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.${P}-focusChip > small { font-size: 11px; }

.${P}-shopHeader { display: flex; align-items: center; gap: 14px; margin-bottom: 16px; }
.${P}-shopHeader h2 { margin: 0; font-size: 26px; font-weight: 800; }
.${P}-shopLinks { display: flex; gap: 8px; }
.${P}-packGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 16px; margin-bottom: 18px; }
.${P}-pack { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 18px 14px 14px; text-align: center; cursor: pointer; overflow: hidden; transition: transform 0.15s; }
.${P}-pack h3 { margin: 2px 0 0; font-size: 20px; font-weight: 800; }
.${P}-packRibbon { position: absolute; top: 12px; left: 0; padding: 2px 9px; font-size: 10px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; }
.${P}-packArt { position: relative; height: 96px; display: flex; align-items: center; justify-content: center; }
.${P}-packArt > img { height: 88px; }
.${P}-packCount { position: absolute; right: -14px; bottom: 0; font-size: 18px; font-weight: 900; }
.${P}-packBonus { display: flex; align-items: center; gap: 5px; font-weight: 700; }
.${P}-packBuy { width: 100%; margin-top: auto; flex-direction: column; gap: 0; font-size: 16px; }
.${P}-packBuy small { font-size: 11px; font-weight: 600; }
.${P}-patreonCard { display: flex; align-items: center; gap: 14px; }
.${P}-patreonCard > img { height: 42px; }
.${P}-giftLayout { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 16px; align-items: start; }
.${P}-giftPanel { display: flex; flex-direction: column; gap: 10px; }
.${P}-giftTarget { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 10px; }
.${P}-giftTarget > img, .${P}-friend > img { width: 40px; height: 40px; object-fit: contain; }
.${P}-friendList { max-height: 320px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
.${P}-friend { display: flex; align-items: center; gap: 10px; padding: 4px 8px; }
.${P}-friend > span { flex: 1; font-weight: 700; }
.${P}-friend > .fa { font-size: 9px; }

.${P}-statRow { display: flex; flex-wrap: wrap; gap: 10px; align-items: stretch; margin-bottom: 16px; }
.${P}-statRow > .${P}-btn { align-self: center; }
.${P}-stat { display: flex; flex-direction: column; justify-content: center; padding: 8px 14px; min-width: 120px; }
.${P}-stat > b { font-size: 22px; }
.${P}-stat > span, .${P}-stat > small { font-size: 11px; }
.${P}-historySession { padding: 10px 12px 12px; margin-bottom: 14px; }
.${P}-historyHeader { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.${P}-historyCards { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
.${P}-historyCard { position: relative; aspect-ratio: 2 / 3; overflow: hidden; }
.${P}-historyCard .${P}-art { position: absolute; inset: 0; aspect-ratio: auto; }
.${P}-historyCard .${P}-pullName { font-size: 11px; padding: 14px 4px 4px; }
.${P}-historyCard .${P}-newBadge, .${P}-historyCard .${P}-dupe { position: absolute; top: 20px; right: 4px; z-index: 2; font-size: 10px; }
.${P}-historyCard .${P}-wishRibbon { position: absolute; top: 40px; right: 4px; z-index: 2; font-size: 10px; }
.${P}-moreButton { display: flex; margin: 0 auto 20px; }
`;
    }

    function themeCss(variables) {
        return `
#${P}-root, #${P}-gacha, #${P}-preview, #swRightColumn, .${P}-popover { ${variables} }
#${P}-root { color: var(--${P}-text); background: var(--${P}-base); }
#${P}-root, #${P}-root * { scrollbar-color: rgba(121, 146, 210, 0.7) rgba(15, 18, 26, 0.42); }
#${P}-root ::-webkit-scrollbar { width: 9px; height: 9px; }
#${P}-root ::-webkit-scrollbar-track { background: rgba(15, 18, 26, 0.5); border-radius: 999px; }
#${P}-root ::-webkit-scrollbar-thumb { background: linear-gradient(180deg, rgba(152, 177, 255, 0.85), rgba(101, 120, 177, 0.62)); border: 2px solid rgba(15, 18, 26, 0.8); border-radius: 999px; }

#storeWindow.${P}-seeThrough { background-color: transparent; }
#storeWindow.${P}-seeThrough #${P}-root { background: transparent; --${P}-panel: rgba(27, 27, 27, 0.9); --${P}-panelHover: rgba(48, 48, 48, 0.94); }
#storeWindow.${P}-seeThrough :is(.${P}-panel, .${P}-stat, .${P}-focusChip, .${P}-historySession, .${P}-sectionHeader, .${P}-chip, .${P}-btn, .${P}-subTabs, .${P}-pack, .${P}-tile) { backdrop-filter: blur(6px); }
#storeWindow.${P}-seeThrough #${P}-header > *, #storeWindow.${P}-seeThrough .${P}-countLine, #storeWindow.${P}-seeThrough .${P}-empty { background: var(--${P}-glass); border-radius: 8px; backdrop-filter: blur(6px); }
#storeWindow.${P}-seeThrough #${P}-header > * { padding: 8px 10px; }
#storeWindow.${P}-seeThrough #${P}-header > .${P}-subTabs { padding: 3px; }
#storeWindow.${P}-seeThrough .${P}-countLine { display: inline-block; padding: 3px 12px; color: var(--${P}-text); }
#storeWindow.${P}-seeThrough #${P}-sidebar, #storeWindow.${P}-seeThrough #${P}-nav { background: var(--${P}-glass); backdrop-filter: blur(6px); }
#storeWindow.${P}-seeThrough .${P}-card, #storeWindow.${P}-seeThrough .${P}-tile, #storeWindow.${P}-seeThrough .${P}-summary, #storeWindow.${P}-seeThrough .${P}-lineChip { background-color: var(--${P}-glass); }
#storeWindow.${P}-nativeRoll #${P}-root { background: transparent; }

#${P}-nav { background: #1b1b1b; border-bottom: 1px solid var(--${P}-border); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.5); }
#${P}-close, .${P}-iconButton { border-radius: 6px; color: rgba(223, 231, 255, 0.8); }
#${P}-close:hover, .${P}-iconButton:hover { color: #fff; background: rgba(255, 255, 255, 0.1); }
.${P}-tab { border-radius: 6px; font-weight: 700; font-size: 13px; color: var(--${P}-muted); transition: background 0.15s, color 0.15s; }
.${P}-tab:hover { background: var(--${P}-panel); color: var(--${P}-text); }
.${P}-tab.${P}-selected { background: var(--${P}-panel); color: #fff; box-shadow: inset 0 -2px 0 var(--${P}-accent); }
.${P}-subTabs { background: var(--${P}-inset); border: 1px solid var(--${P}-border); border-radius: 8px; }
.${P}-subTab { border-radius: 6px; font-size: 13px; color: var(--${P}-muted); transition: background 0.15s, color 0.15s; }
.${P}-subTab:hover { color: var(--${P}-text); }
.${P}-subTab.${P}-selected { background: rgba(255, 255, 255, 0.1); color: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4); }
.${P}-walletItem { border-radius: 6px; background: var(--${P}-inset); border: 1px solid var(--${P}-border); font-weight: 700; font-size: 13px; }

.${P}-popup { background: #242424; border: 1px solid var(--${P}-border); border-radius: 8px; box-shadow: 0 0 10px 2px #000; color: var(--${P}-text); }
.${P}-panel { background: var(--${P}-panel); border: 1px solid var(--${P}-border); border-radius: 8px; color: var(--${P}-text); }
.${P}-panelTitle { background: rgba(0, 0, 0, 0.18); border-bottom: 1px solid var(--${P}-border); border-radius: 8px 8px 0 0; color: var(--${P}-text); }
#${P}-overlay { background: rgba(0, 0, 0, 0.65); }
.${P}-sectionTitle { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--${P}-muted); }
.${P}-sectionHeader { border-radius: 6px; background: rgba(0, 0, 0, 0.18); border: 1px solid var(--${P}-border); font-size: 12px; letter-spacing: 0.06em; text-transform: uppercase; }
.${P}-sectionHeader .${P}-muted { text-transform: none; letter-spacing: 0; }
.${P}-switch { border-radius: 999px; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.12); transition: background 0.15s; }
.${P}-switch::after { border-radius: 50%; background: var(--${P}-text); }
.${P}-switchInput:checked + .${P}-switch { background: var(--${P}-accent); }

#${P}-sidebar { background: rgba(0, 0, 0, 0.15); border-right: 1px solid var(--${P}-border); }
.${P}-input { border: 1px solid transparent; border-radius: 6px; background: rgba(255, 255, 255, 0.05); color: var(--${P}-text); font-size: 12px; font-weight: 700; letter-spacing: 0.04em; outline: none; }
.${P}-input::placeholder { color: rgba(196, 206, 235, 0.6); text-transform: uppercase; }
.${P}-input:focus { background: rgba(255, 255, 255, 0.08); border-color: var(--${P}-borderStrong); }
.${P}-searchBox > .fa { color: rgba(196, 206, 235, 0.6); }
.${P}-select option { background: #1b1b1b; color: var(--${P}-text); }
.${P}-chip, .${P}-btn { border: 1px solid var(--${P}-border); border-radius: 6px; background: rgba(255, 255, 255, 0.05); color: var(--${P}-text); font-size: 12px; font-weight: 700; transition: background 0.15s, border-color 0.15s; }
.${P}-chip:hover, .${P}-btn:hover { background: rgba(255, 255, 255, 0.09); border-color: var(--${P}-borderStrong); }
.${P}-chip.${P}-selected { background: var(--${P}-accentSoft); border-color: rgba(68, 151, 234, 0.6); color: #fff; }
.${P}-btn { padding: 7px 12px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.${P}-btn-small { padding: 4px 9px; font-size: 11px; }
.${P}-btn-accent { background: var(--${P}-accent); border-color: var(--${P}-accent); color: #fff; }
.${P}-btn-accent:hover { background: var(--${P}-accentHover); border-color: var(--${P}-accentHover); }
.${P}-btn-danger { background: var(--${P}-dangerSoft); border-color: rgba(217, 83, 79, 0.35); color: var(--${P}-danger); }
.${P}-btn-danger:hover { background: rgba(217, 83, 79, 0.3); }
.${P}-btn:disabled { opacity: 0.45; cursor: default; }
#${P}-stats, .${P}-muted { color: var(--${P}-muted); }
.${P}-textSuccess { color: var(--${P}-success); }
.${P}-textDanger { color: var(--${P}-danger); }
.${P}-textAccent { color: var(--${P}-accent); }
.${P}-textGold { color: var(--${P}-gold); }
.${P}-textWish { color: var(--${P}-wish); }

.${P}-breadcrumb .clickAble { color: var(--${P}-muted); }
.${P}-breadcrumb .clickAble:hover { color: var(--${P}-text); }
.${P}-banner { border-radius: 8px; background: var(--${P}-accentSoft); border: 1px solid rgba(68, 151, 234, 0.35); border-left: 3px solid var(--${P}-accent); }
.${P}-card, .${P}-tile, .${P}-summary, .${P}-lineChip, .${P}-focusChip, .${P}-stat, .${P}-historySession, .${P}-giftTarget, .${P}-friend { background-color: var(--${P}-panel); border: 1px solid var(--${P}-border); border-radius: 8px; }
.${P}-card:hover, .${P}-tile:hover, .${P}-lineChip:hover, .${P}-focusChip:hover, .${P}-friend:hover { background-color: var(--${P}-panelHover); border-color: var(--${P}-borderStrong); }
.${P}-tile.${P}-selected, .${P}-card.${P}-selected, .${P}-lineChip.${P}-selected, .${P}-focusChip.${P}-selected { border-color: var(--${P}-accent); box-shadow: 0 0 0 1px var(--${P}-accent); }
.${P}-focusChip.${P}-selected { background-color: var(--${P}-accentSoft); }
.${P}-tile.${P}-wishedTile { border-color: var(--${P}-wish); }
.${P}-faded { opacity: 0.45; }
.${P}-art, .${P}-characterArt { background-color: rgba(0, 0, 0, 0.3); }
.${P}-summaryIcon, .${P}-lineChip > img { border-radius: 6px; }
.${P}-bar { border-radius: 999px; background: rgba(255, 255, 255, 0.08); }
.${P}-bar > div { border-radius: 999px; background: var(--${P}-accent); }
.${P}-bar.${P}-barComplete > div { background: var(--${P}-success); }
.${P}-newLabel { border-radius: 4px; background: var(--${P}-accent); color: #fff; }
.${P}-tileOwner { color: var(--${P}-muted); }
.${P}-tierBadge, .${P}-baseTier, .${P}-pill { border-radius: 4px; background: rgba(20, 20, 20, 0.8); border: 1px solid rgba(255, 255, 255, 0.08); }
.${P}-baseTier { opacity: 0.9; border: 1px dashed currentColor; }
.${P}-wishButton { border-radius: 6px; background: rgba(20, 20, 20, 0.8); border: 1px solid rgba(255, 255, 255, 0.1); color: #fff; }
.${P}-wishButton.${P}-wished { color: var(--${P}-wish); }
.${P}-empty > .fa { color: var(--${P}-muted); }
${[0, 1, 2, 3, 4].map((tier) => `.${P}-tier${tier} { color: var(--${P}-tier${tier}); }`).join("\n")}
${[1, 2, 3, 4].map((tier) => `.${P}-tierFrame${tier}, .${P}-bannerCardTier${tier} { --${P}-rarity: var(--${P}-tier${tier}); }`).join("\n")}
/* rarity shows as a thin strip under the art and a tint fading from the top-left corner, never as a glow */
.${P}-tileFooter { border-top: 2px solid color-mix(in srgb, var(--${P}-rarity, transparent) 70%, transparent); }
.${P}-historySession, .${P}-card { background-image: linear-gradient(165deg, color-mix(in srgb, var(--${P}-rarity, transparent) 16%, transparent) 0%, transparent 40%); }
.${P}-resonanceCard { border-radius: 8px; border: 1px solid color-mix(in srgb, var(--${P}-rarity, white) 45%, transparent); }
.${P}-flags .fa { text-shadow: 0 1px 3px #000; }
.${P}-owned .${P}-tileName { color: #fff; }

.${P}-table { border-collapse: separate; border-spacing: 0; background: var(--${P}-panel); border: 1px solid var(--${P}-border); border-radius: 8px; }
.${P}-table th { color: var(--${P}-muted); font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; border-bottom: 1px solid var(--${P}-border); }
.${P}-rateRow { border-bottom: 1px solid var(--${P}-border); }
.${P}-rateRow.clickAble:hover { background: var(--${P}-panelHover); }
.${P}-rateHead { background: #1f1f1f; color: var(--${P}-muted); letter-spacing: 0.06em; }
.${P}-rateName small, .${P}-bulkRow small { color: var(--${P}-muted); }
.${P}-rateThumb, .${P}-bulkRow > img { border-radius: 6px; background: rgba(0, 0, 0, 0.25); }
.${P}-bulkRow { border-bottom: 1px solid var(--${P}-border); }
.${P}-bulkRow:hover { background: var(--${P}-panelHover); }
.${P}-bulkFooter { border-top: 1px solid var(--${P}-border); padding-top: 10px; }

.${P}-summonBanner { color: var(--${P}-text); background: #171717; border: 1px solid var(--${P}-border); border-radius: 10px; box-shadow: 0 0 10px 2px #000; }
.${P}-bannerBackdrop { filter: blur(22px) saturate(1.3); opacity: 0.4; -webkit-mask-image: linear-gradient(90deg, #000 20%, transparent 70%); mask-image: linear-gradient(90deg, #000 20%, transparent 70%); }
.${P}-summonBanner::after { background: linear-gradient(165deg, rgba(68, 151, 234, 0.2) 0%, rgba(68, 151, 234, 0.05) 40%, transparent 70%); }
.${P}-focusBanner::after { background: linear-gradient(165deg, rgba(232, 121, 159, 0.2) 0%, rgba(232, 121, 159, 0.05) 40%, transparent 70%); }
.${P}-bannerCard { border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.14); box-shadow: 0 6px 18px rgba(0, 0, 0, 0.6); }
.${P}-bannerCardName { background: linear-gradient(0deg, rgba(0, 0, 0, 0.85) 40%, transparent); border-bottom: 3px solid var(--${P}-rarity, transparent); color: #fff; }
.${P}-bannerCardName small { color: rgba(223, 231, 255, 0.7); }
.${P}-pickUp { background: var(--${P}-accent); color: #fff; border-radius: 0 4px 4px 0; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.5); }
.${P}-bannerTag { border-left: 3px solid var(--${P}-accent); color: rgba(223, 231, 255, 0.75); }
.${P}-focusBanner .${P}-bannerTag { border-left-color: var(--${P}-wish); }
.${P}-bannerTitle { color: #fff; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6); }
.${P}-rateChips { background: var(--${P}-inset); border: 1px solid var(--${P}-border); border-radius: 6px; }
.${P}-poolStats { color: var(--${P}-muted); }
.${P}-poolStats b { color: var(--${P}-text); }
.${P}-pullButton { border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 8px; color: #fff; background: rgba(255, 255, 255, 0.07); box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35); transition: background 0.15s, border-color 0.15s; }
.${P}-pullButton:hover { background: rgba(255, 255, 255, 0.11); border-color: var(--${P}-borderStrong); }
.${P}-pullButtonMain { background: var(--${P}-accent); border-color: var(--${P}-accent); }
.${P}-pullButtonMain:hover { background: var(--${P}-accentHover); border-color: var(--${P}-accentHover); }
.${P}-pullButton:disabled { opacity: 0.5; }
.${P}-pullCost { background: rgba(0, 0, 0, 0.22); border-radius: 4px; padding: 1px 8px; font-size: 12px; }
.${P}-pack { background: var(--${P}-panel); border: 1px solid var(--${P}-border); border-radius: 8px; transition: border-color 0.15s, background-color 0.15s; }
.${P}-pack:hover { background-color: var(--${P}-panelHover); border-color: var(--${P}-borderStrong); }
.${P}-packPromo { border-color: rgba(229, 190, 106, 0.5); background-image: linear-gradient(165deg, rgba(229, 190, 106, 0.2) 0%, transparent 45%); }
.${P}-packBest { border-color: rgba(68, 151, 234, 0.55); background-image: linear-gradient(165deg, rgba(68, 151, 234, 0.2) 0%, transparent 45%); }
.${P}-packRibbon { background: var(--${P}-accent); color: #fff; border-radius: 0 4px 4px 0; }
.${P}-packPromo .${P}-packRibbon { background: var(--${P}-gold); color: #2a1d05; }
.${P}-packCount { color: #fff; text-shadow: 0 1px 4px #000; }
.${P}-packArt > img { filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.5)); }
.${P}-stat > span { order: -1; margin-bottom: 2px; font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--${P}-muted); }
.${P}-stat > b { color: #fff; font-weight: 700; }
.${P}-stat > small { color: var(--${P}-muted); }
.${P}-historyCard { border-radius: 6px; border: 1px solid color-mix(in srgb, var(--${P}-card-glow) 60%, transparent); }
.${P}-wishedDrop .${P}-pullFront, .${P}-historyCard.${P}-wishedDrop, .${P}-wishedDrop .${P}-bigArt { outline: 2px solid var(--${P}-wish); outline-offset: 2px; }
.${P}-wishRibbon { display: inline-flex; align-items: center; gap: 4px; padding: 1px 6px; border-radius: 4px; font-weight: 700; font-size: 11px; background: var(--${P}-wish); color: #fff; }
`;
    }

    // the native preview column is restyled here; colors only replace AMQ's dark panels with the script palette
    function previewCss() {
        const column = `#storeWindow.${P}-active #swRightColumn`;
        return `
${column} { display: flex; flex-direction: column; color: var(--${P}-text); }
${column} #swRightColumnBottom { flex: 1; height: auto; min-height: 0; background: var(--${P}-base); border-left: 1px solid var(--${P}-border); }
#${P}-preview { flex: none; display: flex; flex-direction: column; gap: 5px; padding: 12px 14px 10px; background: var(--${P}-base); border-left: 1px solid var(--${P}-border); border-bottom: 1px solid var(--${P}-border); }
.${P}-previewTop { display: flex; align-items: center; justify-content: space-between; }
.${P}-previewName { display: flex; align-items: center; gap: 8px; font-size: 19px; font-weight: 700; line-height: 1.2; }
.${P}-previewName > span:first-child { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.${P}-previewBadges, .${P}-previewExtras { display: flex; flex-wrap: wrap; gap: 5px; }
${column} #swRightColumnAvatarNameContainer { display: none; }
${column} .leftRightButtonTop, ${column} .rightLeftTopBottom, ${column} .leftRightButtonTop > *, ${column} .rightLeftTopBottom > * { transform: none; box-shadow: none; }
${column} #swRightColumnAvatarContainer { height: auto; padding: 10px 0 0; }
${column} #swRightColumnAvatarImageContainer { margin: 0 auto; border-radius: 8px; overflow: hidden; border: 1px solid var(--${P}-border); box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5); }
${column} #swRightColumnAvatarChangeBackgroundButtonOuter { top: 18px; left: 33px; width: auto; height: auto; overflow: visible; z-index: 2; }
${column} #swRightColumnAvatarChangeBackgroundButton, ${column} #swRightColumnAvatarToggleButton { position: static; width: auto; padding: 2px 9px; border-radius: 5px; background: rgba(20, 20, 20, 0.8); border: 1px solid var(--${P}-border); font-size: 12px; font-weight: 700; }
${column} #swRightColumnAvatarToggleButton { position: absolute; top: 18px; right: 33px; z-index: 2; }
${column} #swRightColumnAvatarChangeBackgroundButton:hover, ${column} #swRightColumnAvatarToggleButton:hover { background: var(--${P}-accentSoft); }
${column} #swRightColumnAvatarChangeBackgroundButton.active { background: var(--${P}-accent); }
${column} #swRightColumnAvatarChangeBackgroundButtonInner, ${column} #swRightColumnAvatarToggleButtonInner { margin: 0; padding: 0; }
${column} #swRightColumnAvatarPoseContainer { display: flex; align-items: center; height: 34px; margin: 8px 12px 0; padding: 0 8px; border: 1px solid var(--${P}-border); border-radius: 6px; background: var(--${P}-panel); font-size: 13px; }
${column} #swRightColumnAvatarPoseTextContainer { float: none; width: auto; margin: 0 6px 0 0; padding: 0; background: transparent; font-weight: 700; color: var(--${P}-muted); }
${column} #swRightColumnAvatarPoseTextContainer > div { margin: 0; }
${column} .swRightColumnAvatarPoseContainer { float: none; flex: 1; text-align: center; }
${column} #swRightColumnActionButtonContainer { padding: 10px 12px; }
${column} #swRightColumnActionButton { border-radius: 8px; background: transparent; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45); }
${column} #swRightColumActionButtonMainContainer { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 50px; padding: 4px 58px 4px 12px; background: var(--${P}-accent); opacity: 1; transition: background 0.15s; }
${column} #swRightColumnActionButtonText { flex: none; font-size: 26px; line-height: 1.1; }
${column} #swRightColumnActionButtonPriceContainer, ${column} #swRightColumnActionButtonRhythmPriceContainer { position: static; transform: none; display: flex; align-items: center; gap: 4px; height: auto; padding: 2px 9px; border-radius: 4px; background: rgba(0, 0, 0, 0.22); font-size: 14px; font-weight: 700; }
${column} #swRightColumnActionButtonIcon, ${column} #swRightColumnActionButtonRhythmIcon, ${column} #swRightColumnActionButtonPrice, ${column} #swRightColumnActionButtonRhythmPrice { float: none; margin: 0; }
${column} #swRightColumnActionButtonIcon, ${column} #swRightColumnActionButtonRhythmIcon { height: 18px; }
${column} #swRightColumActionButtonMainContainer:hover { background: var(--${P}-accentHover); }
${column} #swRightColumnActionButtonText { font-weight: 700; }
${column} .swRightColumnActionButton { transform: none; right: 0; width: 46px; background: rgba(0, 0, 0, 0.18); border-left: 1px solid rgba(255, 255, 255, 0.15); opacity: 1; }
${column} .swRightColumnActionButton:hover { background: rgba(0, 0, 0, 0.4); }
${column} .swRightColumnActionButton > i { left: 50%; transform: translate(-50%, -50%); }
${column} #swRightColumnBonusContainer { margin: 0 12px; padding: 4px 8px; border: 1px solid var(--${P}-border); border-radius: 8px; background: var(--${P}-panel); }
${column} .swRightColumnBonusCategory { margin: 0; width: auto; background: transparent; color: var(--${P}-muted); font-size: 12px; font-weight: 700; }
${column} #swRightColumnExtraInfoContainer { height: auto; margin: 8px 12px 0; border: none; font-size: 13px; }
${column} #swRightColumnExtraInfoContainerInner { display: flex; gap: 6px; width: 100%; }
${column} .swRightColumnExtraInfoOuter, ${column} .swRightColumnExtraInfoOuter:first-child, ${column} .swRightColumnExtraInfoOuter:nth-child(4) { float: none; flex: 1; width: auto; height: 26px; margin: 0; transform: none; border: 1px solid var(--${P}-border); border-radius: 8px; background: var(--${P}-panel); }
${column} .swRightColumnExtraInfoOuter > * { transform: none; }
${column} .swRightColumnExtraInfoInner { display: flex; align-items: center; height: 100%; padding: 0 6px; }
${column} .swRightColumnExtraInfoInner > i { margin: 0 5px 0 0; }
${column} #swRightColumnLoreContainer { height: auto; margin: 8px 12px 0; padding: 8px 10px; border: 1px solid var(--${P}-border); border-radius: 8px; background: var(--${P}-panel); }
${column} #swRightColumnLoreHeader { float: none; width: auto; margin: 0 0 4px; background: transparent; color: var(--${P}-muted); font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; }
${column} #swRightColumnLoreHeaderInner { margin: 0; }
${column} #swLoreText { text-indent: 0; margin: 0; font-size: 13px; }
`;
    }

    // gacha overlay: a full-screen effect with no AMQ equivalent, colors come from CONFIG.tierColors
    function gachaCss() {
        return `
#${P}-gacha { position: absolute; inset: 0; z-index: 60; overflow: hidden; display: flex; align-items: center; justify-content: center; color: #fff; --${P}-glow: #66abff; }
.${P}-gachaBackdrop { position: absolute; inset: 0; background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--${P}-glow) 22%, #0b0b14) 0%, #050509 70%); animation: ${P}-fadeIn 0.4s ease-out; transition: background 0.6s; }
.${P}-gachaRings { position: absolute; width: min(70vh, 70vw); aspect-ratio: 1; pointer-events: none; }
.${P}-ring { position: absolute; inset: 0; border-radius: 50%; border: 2px dashed color-mix(in srgb, var(--${P}-glow) 70%, transparent); animation: ${P}-spin 9s linear infinite; transition: border-color 0.6s; }
.${P}-ring:nth-child(2) { inset: 9%; border-style: dotted; border-width: 3px; animation-duration: 6s; animation-direction: reverse; }
.${P}-ring:nth-child(3) { inset: 20%; border-style: solid; border-width: 1px; box-shadow: 0 0 40px var(--${P}-glow), inset 0 0 40px var(--${P}-glow); animation-duration: 14s; }
.${P}-phase-charging .${P}-ring { animation-duration: 2.5s; }
.${P}-phase-charging .${P}-ring:nth-child(2) { animation-duration: 1.6s; }
.${P}-gachaParticles { position: absolute; inset: 0; pointer-events: none; }
.${P}-particle { position: absolute; left: var(--x); bottom: -10px; width: var(--size); height: var(--size); border-radius: 50%; background: var(--${P}-glow); box-shadow: 0 0 10px var(--${P}-glow); opacity: 0; animation: ${P}-rise var(--duration) linear var(--delay) infinite; }
.${P}-gachaCore { position: relative; width: min(26vh, 26vw); aspect-ratio: 1; display: flex; align-items: center; justify-content: center; border-radius: 50%; filter: drop-shadow(0 0 25px var(--${P}-glow)); animation: ${P}-pulse 1.1s ease-in-out infinite; z-index: 2; }
.${P}-gachaCore > img { width: 85%; animation: ${P}-wobble 0.5s ease-in-out infinite; }
.${P}-phase-omen .${P}-gachaCore > img { animation: ${P}-float 2s ease-in-out infinite; }
.${P}-phase-omen.${P}-high .${P}-gachaCore { animation: ${P}-pulse 0.6s ease-in-out infinite, ${P}-shake 0.4s linear infinite; }
.${P}-gachaRays { position: absolute; width: 180vmax; aspect-ratio: 1; opacity: 0; transition: opacity 0.6s; pointer-events: none; background: repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--${P}-glow) 35%, transparent) 0deg 6deg, transparent 6deg 18deg); mask-image: radial-gradient(circle, #000 0%, transparent 55%); animation: ${P}-spin 30s linear infinite; }
.${P}-phase-omen.${P}-high .${P}-gachaRays, .${P}-phase-reveal .${P}-gachaRays, .${P}-phase-cards.${P}-legendary .${P}-gachaRays { opacity: 1; }
.${P}-gachaPrompt { position: absolute; bottom: 14%; font-size: 26px; letter-spacing: 4px; text-transform: uppercase; text-shadow: 0 0 12px var(--${P}-glow); animation: ${P}-blink 1.4s ease-in-out infinite; z-index: 2; }
.${P}-gachaFlash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; z-index: 20; }
.${P}-phase-flash .${P}-gachaFlash { animation: ${P}-flash 0.9s ease-out forwards; }
.${P}-phase-flash .${P}-gachaCore { animation: ${P}-burst 0.45s ease-in forwards; }
.${P}-phase-reveal .${P}-gachaCore, .${P}-phase-cards .${P}-gachaCore, .${P}-phase-done .${P}-gachaCore,
.${P}-phase-reveal .${P}-gachaPrompt, .${P}-phase-cards .${P}-gachaPrompt, .${P}-phase-done .${P}-gachaPrompt,
.${P}-phase-flash .${P}-gachaPrompt { display: none; }
.${P}-phase-cards .${P}-gachaRings, .${P}-phase-done .${P}-gachaRings { opacity: 0.25; }
.${P}-gachaSkip { position: absolute; top: 16px; right: 16px; z-index: 30; }
.${P}-phase-done .${P}-gachaSkip { display: none; }
.${P}-gachaStage { position: absolute; inset: 0 0 150px; display: flex; align-items: center; justify-content: center; z-index: 5; pointer-events: none; }
.${P}-gachaStage > * { pointer-events: auto; }
.${P}-gachaFooter { position: absolute; left: 0; right: 0; bottom: 0; display: none; flex-direction: column; align-items: center; gap: 10px; padding: 14px 20px 22px; z-index: 10; background: linear-gradient(to top, rgba(0, 0, 0, 0.85), transparent); animation: ${P}-slideUp 0.5s ease-out; }
.${P}-phase-done .${P}-gachaFooter { display: flex; }
.${P}-gachaTotals { display: flex; gap: 16px; align-items: center; font-size: 18px; }
.${P}-wishTotal { font-size: 15px; animation: ${P}-pulse 1.2s ease-in-out infinite; }
.${P}-gachaResonance { width: min(460px, 90%); text-align: center; display: flex; flex-direction: column; gap: 5px; }
.${P}-gachaResonance .${P}-bar { height: 8px; }
.${P}-gachaButtons { display: flex; gap: 10px; }
.${P}-gachaButtons .${P}-btn { min-width: 110px; }

.${P}-pullGrid { display: grid; grid-template-columns: repeat(5, min(15vw, 19vh)); gap: 16px; perspective: 1400px; }
.${P}-pullCard { aspect-ratio: 2 / 3; opacity: 0; animation: ${P}-dealIn 0.45s ease-out calc(var(--i) * 0.06s) forwards; }
.${P}-pullCardInner { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; transition: transform 0.6s cubic-bezier(0.3, 1.4, 0.5, 1); }
.${P}-flipped .${P}-pullCardInner { transform: rotateY(180deg); }
.${P}-pullFace { position: absolute; inset: 0; backface-visibility: hidden; border-radius: 8px; overflow: hidden; }
.${P}-pullBack { display: flex; align-items: center; justify-content: center; background: radial-gradient(circle, color-mix(in srgb, var(--${P}-card-glow) 35%, #15151f), #0b0b12); border: 2px solid color-mix(in srgb, var(--${P}-card-glow) 60%, transparent); box-shadow: 0 0 18px var(--${P}-card-glow); animation: ${P}-cardHint 1.2s ease-in-out infinite; }
.${P}-pullBack > img { width: 70%; }
.${P}-pullFront { transform: rotateY(180deg); background: #111; border: 2px solid var(--${P}-card-glow); box-shadow: 0 0 22px var(--${P}-card-glow); }
.${P}-pullFront .${P}-art { position: absolute; inset: 0; aspect-ratio: auto; }
.${P}-pullTier3.${P}-flipped .${P}-pullFront, .${P}-pullTier4.${P}-flipped .${P}-pullFront, .${P}-wishedDrop.${P}-flipped .${P}-pullFront { animation: ${P}-highFlip 0.9s ease-out; }
.${P}-pullTier4.${P}-flipped .${P}-pullFront::after { content: ""; position: absolute; inset: 0; background: linear-gradient(115deg, transparent 35%, rgba(255, 255, 255, 0.55) 50%, transparent 65%); background-size: 250% 100%; animation: ${P}-shine 2.2s ease-in-out infinite; }
.${P}-pullStars { position: absolute; top: 6px; left: 0; right: 0; text-align: center; color: var(--${P}-card-glow); text-shadow: 0 0 6px #000; z-index: 2; }
.${P}-pullName { position: absolute; left: 0; right: 0; bottom: 0; padding: 18px 6px 6px; text-align: center; font-weight: bold; background: linear-gradient(to top, rgba(0, 0, 0, 0.9), transparent); z-index: 2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #fff; }
.${P}-pullName small { display: block; font-weight: normal; opacity: 0.8; }
.${P}-flipped .${P}-pullStars .fa { animation: ${P}-starPop 0.35s ease-out calc(0.35s + var(--i) * 0.12s) both; }
.${P}-newBadge, .${P}-dupe { display: inline-flex; align-items: center; gap: 3px; padding: 1px 7px; border-radius: 10px; font-weight: bold; font-size: 12px; }
.${P}-newBadge { background: #d9534f; color: #fff; }
.${P}-dupe { background: rgba(0, 0, 0, 0.6); color: #fff; }
.${P}-pullFront .${P}-newBadge, .${P}-pullFront .${P}-dupe { position: absolute; top: 26px; right: 6px; z-index: 2; }
.${P}-pullFront .${P}-wishRibbon { position: absolute; top: 48px; right: 6px; z-index: 2; }
.${P}-emoteArt { display: flex; align-items: center; justify-content: center; height: 100%; }
.${P}-emoteArt > img { width: 60%; }

.${P}-bigCard { position: relative; display: flex; align-items: center; gap: 40px; animation: ${P}-revealIn 0.7s cubic-bezier(0.2, 1.3, 0.4, 1); }
.${P}-bigRays { position: absolute; left: 50%; top: 50%; width: 900px; aspect-ratio: 1; transform: translate(-50%, -50%); background: radial-gradient(circle, color-mix(in srgb, var(--${P}-card-glow) 55%, transparent) 0%, transparent 60%); z-index: -1; animation: ${P}-pulse 2s ease-in-out infinite; }
.${P}-bigArt { width: min(36vh, 28vw); aspect-ratio: 2 / 3; border: 3px solid var(--${P}-card-glow); box-shadow: 0 0 40px var(--${P}-card-glow); border-radius: 10px; overflow: hidden; }
.${P}-bigArt .${P}-art { height: 100%; aspect-ratio: auto; }
.${P}-bigInfo { max-width: 340px; animation: ${P}-slideIn 0.6s ease-out 0.25s both; }
.${P}-bigInfo h2 { margin: 6px 0; font-size: 36px; text-shadow: 0 0 14px var(--${P}-card-glow); }
.${P}-bigStars { font-size: 30px; color: var(--${P}-card-glow); text-shadow: 0 0 10px var(--${P}-card-glow); }
.${P}-bigStars .fa { animation: ${P}-starPop 0.4s ease-out calc(0.4s + var(--i) * 0.15s) both; }
.${P}-bigTier { text-transform: uppercase; letter-spacing: 5px; color: var(--${P}-card-glow); text-shadow: 0 0 8px #000; }
.${P}-bigInfo .${P}-newBadge, .${P}-bigInfo .${P}-dupe, .${P}-bigInfo .${P}-wishRibbon { margin: 10px 6px 0 0; font-size: 16px; }
.${P}-spotlight { position: absolute; inset: 0; z-index: 25; display: flex; align-items: center; justify-content: center; background: rgba(0, 0, 0, 0.8); animation: ${P}-fadeIn 0.25s ease-out; }

@keyframes ${P}-spin { to { transform: rotate(360deg); } }
@keyframes ${P}-fadeIn { from { opacity: 0; } }
@keyframes ${P}-pulse { 50% { transform: scale(1.06); } }
@keyframes ${P}-wobble { 25% { transform: rotate(-6deg); } 75% { transform: rotate(6deg); } }
@keyframes ${P}-float { 50% { transform: translateY(-10px); } }
@keyframes ${P}-shake { 25% { translate: -3px 2px; } 50% { translate: 3px -2px; } 75% { translate: -2px -3px; } }
@keyframes ${P}-rise { 0% { opacity: 0; transform: translateY(0); } 15% { opacity: 0.9; } 100% { opacity: 0; transform: translateY(-105vh); } }
@keyframes ${P}-blink { 50% { opacity: 0.35; } }
@keyframes ${P}-flash { 0% { opacity: 0; } 35% { opacity: 1; } 100% { opacity: 0; } }
@keyframes ${P}-burst { to { transform: scale(2.6); opacity: 0; } }
@keyframes ${P}-dealIn { from { opacity: 0; transform: translateY(40px) scale(0.8); } to { opacity: 1; transform: none; } }
@keyframes ${P}-cardHint { 50% { box-shadow: 0 0 30px var(--${P}-card-glow); } }
@keyframes ${P}-highFlip { 0% { filter: brightness(3); } 100% { filter: none; } }
@keyframes ${P}-shine { 0% { background-position: 150% 0; } 100% { background-position: -50% 0; } }
@keyframes ${P}-starPop { from { opacity: 0; transform: scale(2.5); } to { opacity: 1; transform: none; } }
@keyframes ${P}-revealIn { from { opacity: 0; transform: scale(0.6); } }
@keyframes ${P}-slideIn { from { opacity: 0; transform: translateX(40px); } }
@keyframes ${P}-slideUp { from { opacity: 0; transform: translateY(30px); } }
`;
    }

    // the login payload is the only place AMQ sends its recent rewards as data, and it arrives after userscripts load
    function captureLoginRewards() {
        const listener = new Listener("login complete", (payload) => {
            state.amqRecentRewards = payload?.recentTicketRewards || null;
            log("login rewards captured:", state.amqRecentRewards?.length);
            listener.unbindListener();
        });
        listener.bindListener();
    }

    captureLoginRewards();
    const loadCheck = setInterval(() => {
        if (!document.querySelector("#loadingScreen.hidden")) return;
        clearInterval(loadCheck);
        safely(init);
    }, 500);
})();
