/**
 * Copyright 2026 Jonathan Herrmann-Engel
 * SPDX-License-Identifier: GPL-3.0-only
 */
"use strict";
import { deepFreeze } from "./js_objects.js";
//Placeholders are set by build-script, type error is therefore intentional
const APP_DATA = {
    version: {
        // @ts-ignore
        major: 11,
        // @ts-ignore
        minor: 0,
        // @ts-ignore
        patch: 4,
        // @ts-ignore
        beta: 0,
        date: {
            // @ts-ignore
            year: 2026,
            // @ts-ignore
            month: 12,
            // @ts-ignore
            day: 19
        }
    },
    platform: "oc",
    // @ts-ignore
    debug: false
};
deepFreeze(APP_DATA);
export { APP_DATA };
//LOCAL APP DATA COPY
export function getLocalAppDataCopy() {
    return JSON.parse(window.localStorage.getItem("morowayAppData") || "null");
}
export function setLocalAppDataCopy() {
    window.localStorage.setItem("morowayAppData", JSON.stringify(APP_DATA));
}
