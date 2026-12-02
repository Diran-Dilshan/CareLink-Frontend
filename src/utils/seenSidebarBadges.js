/**
 * Persists seen sidebar item IDs per dashboard tab so sidebar badges
 * clear after viewing and reappear only when new items arrive.
 */
export const loadSeenBadges = (storageKey) => {
    try {
        const raw = localStorage.getItem(storageKey);
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
};

export const saveSeenBadges = (storageKey, state) => {
    try {
        localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
        // Ignore storage quota / private mode errors
    }
};

export const markTabItemsSeen = (prevState, tabId, itemIds) => {
    const cleanIds = Array.from(new Set((itemIds || []).map((id) => String(id))));
    const prevList = Array.isArray(prevState?.[tabId]) ? prevState[tabId] : [];
    const merged = Array.from(new Set([...prevList, ...cleanIds]));
    if (merged.length === prevList.length) return prevState;
    return { ...(prevState || {}), [tabId]: merged };
};

export const countUnseenItems = (seenState, tabId, itemIds) => {
    const seenSet = new Set(Array.isArray(seenState?.[tabId]) ? seenState[tabId] : []);
    return (itemIds || []).filter((id) => !seenSet.has(String(id))).length;
};

export const countUnseenAlertGroups = (seenState, tabId, groups, statusPredicate) => {
    const seenSet = new Set(Array.isArray(seenState?.[tabId]) ? seenState[tabId] : []);
    return (groups || []).filter((group) =>
        (group.alerts || []).some((alert) => statusPredicate(alert) && !seenSet.has(String(alert.id)))
    ).length;
};
