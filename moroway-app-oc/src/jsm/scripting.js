/**
 * Copyright 2026 Jonathan Herrmann-Engel
 * SPDX-License-Identifier: GPL-3.0-only
 */
"use strict";
/*******************************************
 *                 Imports                 *
 ******************************************/
import { GLTFLoader } from "../lib/open_code/jsm/three.js/GLTFLoader.js";
import * as THREE from "../lib/open_code/jsm/three.js/three.module.js";
import { APP_DATA, getLocalAppDataCopy, setLocalAppDataCopy } from "./common/app_data.js";
import { copy } from "./common/copy_paste.js";
import { getGuiState, setGuiState, ThreeCameraModes } from "./common/gui_state.js";
import { copyJSObject } from "./common/js_objects.js";
import { NotificationChannel, NotificationPriority, notify } from "./common/notify.js";
import { getVersionCode, removeSavedGame, updateSavedGame } from "./common/saved_game.js";
import { getSetting } from "./common/settings.js";
import { formatJSString, getString, setHTMLStrings } from "./common/string_tools.js";
import { SYSTEM_TOOLS } from "./common/system_tools.js";
import { initTooltip, initTooltips } from "./common/tooltip.js";
import { followLink, getQueryStringValue, getServerLink, getShareLink, LinkStates, Protocols } from "./common/web_tools.js";
export var Modes;
(function (Modes) {
    Modes["SINGLEPLAYER"] = "singleplayer";
    Modes["MULTIPLAYER"] = "multiplayer";
    Modes["DEMO"] = "demo";
})(Modes || (Modes = {}));
/*******************************************
 *             Helper functions            *
 ******************************************/
function measureViewSpace() {
    client.isSmall = window.innerHeight < 290 || window.innerWidth < 750;
    client.isTiny = window.innerHeight < 250 || window.innerWidth < 600;
    client.devicePixelRatio = window.devicePixelRatio;
    client.width = window.innerWidth;
    client.height = window.innerHeight;
    // Edges hidden by the device (cutouts, system bars) in CSS pixels, from the safe-area insets
    // general.css copies into custom properties; at the top also the title bar of an installed
    // desktop app drawing into it (Window Controls Overlay): the larger of both counts
    client.unsafeArea = {};
    ["top", "right", "bottom", "left"].forEach(function (side) {
        client.unsafeArea[side] = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--unsafe-area-" + side)) || 0;
    });
    if ("windowControlsOverlay" in navigator) {
        const windowControlsOverlayRect = navigator.windowControlsOverlay.getTitlebarAreaRect();
        //TODO: Remove cast once TS is ready
        if (windowControlsOverlayRect.top === 0) {
            client.unsafeArea.top = Math.max(client.unsafeArea.top, windowControlsOverlayRect.height);
        }
    }
    // The board keeps clear of the edges the Android app passes for it (its system bars, but not
    // the camera cutout, as a small hole over the board does no harm), elsewhere of all hidden edges
    client.boardUnsafeArea = {};
    ["top", "right", "bottom", "left"].forEach(function (side) {
        const boardUnsafeArea = getComputedStyle(document.documentElement).getPropertyValue("--board-unsafe-area-" + side);
        client.boardUnsafeArea[side] = boardUnsafeArea === "" ? client.unsafeArea[side] : parseFloat(boardUnsafeArea) || 0;
    });
    // Opposite edges leaving no room between them are ignored: the board would get no size
    [client.unsafeArea, client.boardUnsafeArea].forEach(function (unsafeArea) {
        if (unsafeArea.top + unsafeArea.bottom >= client.height) {
            unsafeArea.top = unsafeArea.bottom = 0;
        }
        if (unsafeArea.left + unsafeArea.right >= client.width) {
            unsafeArea.left = unsafeArea.right = 0;
        }
    });
    // The same edges for the stylesheets
    ["top", "right", "bottom", "left"].forEach(function (side) {
        document.documentElement.style.setProperty("--client-unsafe-area-" + side, client.unsafeArea[side] + "px");
    });
    canvasMargins.style.width = canvasForeground.style.width = canvasSemiForeground.style.width = canvasBackground.style.width = canvasGesture.style.width = canvas2.style.width = canvas.style.width = client.width + "px";
    canvasMargins.style.height = canvasForeground.style.height = canvasSemiForeground.style.height = canvasBackground.style.height = canvasGesture.style.height = canvas2.style.height = canvas.style.height = client.height + "px";
    canvasMargins.width = canvasForeground.width = canvasSemiForeground.width = canvasBackground.width = canvasGesture.width = canvas2.width = canvas.width = client.width * client.devicePixelRatio;
    canvasMargins.height = canvasForeground.height = canvasSemiForeground.height = canvasBackground.height = canvasGesture.height = canvas2.height = canvas.height = client.height * client.devicePixelRatio;
    canvasAquarium.style.width = 606 + "px";
    canvasAquarium.style.height = 90 + "px";
    canvasAquarium.width = 606;
    canvasAquarium.height = 90;
    canvasBurningBuilding.style.width = 300 + "px";
    canvasBurningBuilding.style.height = 300 + "px";
    canvasBurningBuilding.width = 300;
    canvasBurningBuilding.height = 300;
}
function drawImage(pic, x, y, width, height, cxt = context, sx = undefined, sy = undefined, sWidth = undefined, sHeight = undefined) {
    function floorIfBigEnough(num) {
        if (client.isTiny) {
            return num;
        }
        return Math.floor(num);
    }
    if (sx === undefined || sy === undefined || sWidth === undefined || sHeight === undefined) {
        cxt.drawImage(pic, floorIfBigEnough(x), floorIfBigEnough(y), floorIfBigEnough(width), floorIfBigEnough(height));
    }
    else {
        cxt.drawImage(pic, floorIfBigEnough(sx), floorIfBigEnough(sy), floorIfBigEnough(sWidth), floorIfBigEnough(sHeight), floorIfBigEnough(x), floorIfBigEnough(y), floorIfBigEnough(width), floorIfBigEnough(height));
    }
}
function resetAll() {
    resetGestures();
    resetScale();
    resetTilt();
    resetRotation();
}
function resetGestures() {
    hardware.mouse.isHold = hardware.mouse.isWheelHold = hardware.mouse.isDrag = controlCenter.mouse.hold = three.followCamControls.dragging = false;
}
function resetScale() {
    client.zoomAndTilt.realScale = 1;
    client.zoomAndTilt.pinchScale = 1;
    client.zoomAndTilt.pinchScaleOld = 1;
    client.zoomAndTilt.offsetX = 0;
    client.zoomAndTilt.offsetY = 0;
    three.camera.position.set(0, 0, 1);
    three.camera.zoom = three.zoom;
    three.camera.updateProjectionMatrix();
}
function resetTilt() {
    client.zoomAndTilt.tiltX = client.width / 2;
    client.zoomAndTilt.tiltY = client.height / 2;
    three.scene.rotation.x = 0;
    three.scene.rotation.y = 0;
}
function resetRotation() {
    client.zoomAndTilt.rotation = 0;
    three.scene.rotation.z = 0;
    three.scene.scale.setScalar(1);
    three.scene.position.set(0, 0, 0);
}
function measureFontSize(text, fontFamily, fontSize, wantedTextWidth, approximation, tolerance, recursion = 0) {
    context.save();
    var font = fontSize + "px " + fontFamily;
    context.font = font;
    var textWidth = context.measureText(text).width;
    context.restore();
    if (textWidth != wantedTextWidth && Math.abs(textWidth - wantedTextWidth) > tolerance && recursion < 100) {
        fontSize *= textWidth > wantedTextWidth ? 1 - approximation / 100 : 1 + approximation / 100;
        return measureFontSize(text, fontFamily, fontSize, wantedTextWidth, approximation, tolerance, ++recursion);
    }
    else {
        return font;
    }
}
function getFontSize(font, unit) {
    return parseInt(font.replace(unit, ""), 10);
}
// Height free for a notification at the bottom left: below the board, or all of it with the 3D
// follow cameras, which fill the screen
function getNotificationSpace() {
    return gui.three && three.cameraMode != ThreeCameraModes.BIRDS_EYE ? client.height : client.y - client.boardUnsafeArea.top + menus.outerContainer.height;
}
// Height of a 3D model as loaded: its clones only differ in scale and in turns that keep the height
function getModelHeight3D(src) {
    return new THREE.Box3().setFromObject(objects3D[src]).getSize(new THREE.Vector3()).z;
}
function getAngleDifference(from, to) {
    // within ±π, as atan2 jumps from π to -π
    return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}
/*******************************************
 *             Mode functions              *
 ******************************************/
function showConfirmDialogLeaveMultiplayerMode() {
    resetConfirmDialog();
    const confirmDialog = document.querySelector("#confirm-dialog");
    if (confirmDialog) {
        const confirmDialogTitle = confirmDialog.querySelector("#confirm-dialog-title");
        const confirmDialogText = confirmDialog.querySelector("#confirm-dialog-text");
        if (confirmDialogTitle && confirmDialogText) {
            confirmDialogTitle.textContent = getString("appScreenTeamplayLeaveDialogTitle");
            confirmDialogText.style.display = "none";
        }
        const confirmDialogYes = document.querySelector("#confirm-dialog #confirm-dialog-yes");
        if (confirmDialogYes) {
            confirmDialogYes.onclick = function () {
                closeConfirmDialog();
                switchMode(Modes.SINGLEPLAYER, { id: "", key: "" });
            };
        }
        const confirmDialogNo = document.querySelector("#confirm-dialog #confirm-dialog-no");
        if (confirmDialogNo) {
            confirmDialogNo.onclick = closeConfirmDialog;
        }
        if (currentMode == Modes.MULTIPLAYER) {
            confirmDialog.style.display = "block";
        }
    }
}
function showConfirmDialogEnterDemoMode() {
    resetConfirmDialog();
    const confirmDialog = document.querySelector("#confirm-dialog");
    if (confirmDialog) {
        const confirmDialogTitle = confirmDialog.querySelector("#confirm-dialog-title");
        const confirmDialogText = confirmDialog.querySelector("#confirm-dialog-text");
        const confirmDialogParams = confirmDialog.querySelector("#confirm-dialog-params");
        if (confirmDialogTitle && confirmDialogText && confirmDialogParams) {
            confirmDialogTitle.textContent = getString("generalStartGameDemoMode", "?");
            confirmDialogText.textContent = getString("appScreenDemoModeEnterDialogText");
            confirmDialogParams.style.display = "block";
            const confirmDialogRandomId = "confirm-dialog-params-demo-random";
            const confirmDialogRandomContainer = document.createElement("div");
            const confirmDialogRandom = document.createElement("input");
            confirmDialogRandom.id = confirmDialogRandomId;
            confirmDialogRandom.type = "checkbox";
            confirmDialogRandom.onchange = function () {
                const param3DRotationSpeedElem = confirmDialog.querySelector("#confirm-dialog-params-3d-rotation-speed-container");
                if (param3DRotationSpeedElem) {
                    param3DRotationSpeedElem.style.display = confirmDialogRandom.checked ? "none" : "";
                }
            };
            confirmDialogRandom.checked = getGuiState("demo-random");
            const confirmDialogRandomLabel = document.createElement("label");
            confirmDialogRandomLabel.htmlFor = confirmDialogRandomId;
            confirmDialogRandomLabel.textContent = getString("generalStartDemoModeRandom");
            confirmDialogRandomContainer.appendChild(confirmDialogRandom);
            confirmDialogRandomContainer.appendChild(confirmDialogRandomLabel);
            confirmDialogParams.appendChild(confirmDialogRandomContainer);
            const confirmDialogExitTimeoutId = "confirm-dialog-params-exit-timeout";
            const confirmDialogExitTimeoutContainer = document.createElement("div");
            const confirmDialogExitTimeout = document.createElement("input");
            confirmDialogExitTimeout.id = confirmDialogExitTimeoutId;
            confirmDialogExitTimeout.type = "number";
            confirmDialogExitTimeout.step = "1";
            confirmDialogExitTimeout.pattern = "d+";
            confirmDialogExitTimeout.min = "1";
            confirmDialogExitTimeout.value = "";
            const confirmDialogExitTimeoutLabel = document.createElement("label");
            confirmDialogExitTimeoutLabel.htmlFor = confirmDialogExitTimeoutId;
            confirmDialogExitTimeoutLabel.textContent = getString("generalStartDemoModeExitTimeout");
            confirmDialogExitTimeoutContainer.appendChild(confirmDialogExitTimeout);
            confirmDialogExitTimeoutContainer.appendChild(confirmDialogExitTimeoutLabel);
            if (!SYSTEM_TOOLS.canExitApp()) {
                confirmDialogExitTimeoutContainer.style.display = "none";
            }
            confirmDialogParams.appendChild(confirmDialogExitTimeoutContainer);
            if (gui.three && (three.cameraMode == undefined || three.cameraMode == ThreeCameraModes.BIRDS_EYE)) {
                const elemDiv = document.createElement("div");
                elemDiv.id = "confirm-dialog-params-3d-rotation-speed-container";
                elemDiv.style.display = confirmDialogRandom.checked ? "none" : "";
                const elementSpan = document.createElement("span");
                elementSpan.textContent = getString("generalStartDemoMode3DRotationSpeed");
                elemDiv.appendChild(elementSpan);
                const elementBr = document.createElement("br");
                elemDiv.appendChild(elementBr);
                const elementInput = document.createElement("input");
                elementInput.id = "confirm-dialog-params-3d-rotation-speed-input";
                elementInput.type = "range";
                elementInput.min = "0";
                elementInput.max = "100";
                elementInput.value = getGuiState("3d-rotation-speed");
                elemDiv.appendChild(elementInput);
                confirmDialogParams.appendChild(elemDiv);
            }
            const confirmDialogYes = document.querySelector("#confirm-dialog #confirm-dialog-yes");
            if (confirmDialogYes) {
                confirmDialogYes.onclick = function () {
                    closeConfirmDialog();
                    const param3DRotationSpeedElem = confirmDialog.querySelector("#confirm-dialog-params-3d-rotation-speed-input");
                    if (param3DRotationSpeedElem) {
                        setGuiState("3d-rotation-speed", parseInt(param3DRotationSpeedElem.value, 10));
                    }
                    setGuiState("demo-random", confirmDialogRandom.checked);
                    const switchDemoModeAdditionalParams = {};
                    if (confirmDialogExitTimeout.value !== "") {
                        switchDemoModeAdditionalParams["exit-timeout"] = confirmDialogExitTimeout.value;
                    }
                    switchMode(Modes.DEMO, switchDemoModeAdditionalParams);
                };
            }
            const confirmDialogNo = document.querySelector("#confirm-dialog #confirm-dialog-no");
            if (confirmDialogNo) {
                confirmDialogNo.onclick = closeConfirmDialog;
            }
            if (currentMode != Modes.DEMO) {
                confirmDialog.style.display = "block";
            }
        }
    }
}
function closeConfirmDialog() {
    const confirmDialog = document.querySelector("#confirm-dialog");
    if (confirmDialog) {
        confirmDialog.style.display = "";
    }
}
function resetConfirmDialog() {
    const confirmDialog = document.querySelector("#confirm-dialog");
    if (confirmDialog) {
        const confirmDialogTitle = confirmDialog.querySelector("#confirm-dialog-title");
        const confirmDialogText = confirmDialog.querySelector("#confirm-dialog-text");
        const confirmDialogParams = confirmDialog.querySelector("#confirm-dialog-params");
        if (confirmDialogTitle && confirmDialogText && confirmDialogParams) {
            confirmDialogTitle.textContent = "";
            confirmDialogText.textContent = "";
            confirmDialogText.style.display = "";
            confirmDialogParams.innerHTML = "";
            confirmDialogParams.style.display = "";
        }
    }
}
function switchMode(mode = Modes.SINGLEPLAYER, additionalParameters = {}) {
    function requestModeSwitch() {
        if (modeSwitchingTimeout !== undefined && modeSwitchingTimeout !== null) {
            clearTimeout(modeSwitchingTimeout);
        }
        if (drawing || resized) {
            modeSwitchingTimeout = setTimeout(requestModeSwitch, 10);
        }
        else {
            //Update URL
            if (SYSTEM_TOOLS.forceModeSwitchHandling(currentMode != mode) == "navigate") {
                followLink(url, "_self", LinkStates.InternalHtml);
            }
            else if (SYSTEM_TOOLS.forceModeSwitchHandling(currentMode != mode) == "historyReplace") {
                history.replaceState(null, "", url);
            }
            else if (history.state?.mode == mode) {
                history.replaceState({ mode: mode }, "", url);
            }
            else {
                history.pushState({ mode: mode }, "", url);
            }
            //Reload app
            prepareInit(mode);
            animateWorker.postMessage({ k: "ready", state: "reload", online: currentMode == Modes.MULTIPLAYER, onlineInterval: multiplayerMode.animateInterval, demo: currentMode == Modes.DEMO });
        }
    }
    if (modeSwitching) {
        return;
    }
    modeSwitching = true;
    const lastUrlParams = new URLSearchParams(location.search);
    const urlParams = Object.assign(Object.fromEntries(lastUrlParams.entries()), additionalParameters);
    urlParams.mode = mode;
    if (urlParams.mode == Modes.SINGLEPLAYER || urlParams.mode.length == 0) {
        delete urlParams.mode;
    }
    const urlParamsString = new URLSearchParams(urlParams).toString();
    const url = "?" + urlParamsString;
    modeSwitchingReloadTimeout = setTimeout(function () {
        location.reload();
    }, 5000);
    requestModeSwitch();
}
export function getMode() {
    return currentMode;
}
/*******************************************
 *      Background and menus functions     *
 ******************************************/
function getKonamiGradient() {
    const bgGradient = contextMargins.createRadialGradient(0, canvasMargins.height / 2, canvasMargins.height / 2, canvasMargins.width + canvasMargins.height / 2, canvasMargins.height / 2, canvasMargins.height / 2);
    bgGradient.addColorStop(0, "red");
    bgGradient.addColorStop(0.2, "orange");
    bgGradient.addColorStop(0.4, "yellow");
    bgGradient.addColorStop(0.6, "lightgreen");
    bgGradient.addColorStop(0.8, "blue");
    bgGradient.addColorStop(1, "violet");
    return bgGradient;
}
function drawBackground() {
    /////DRAW/BACKGROUND/Layer-1/////
    contextBackground.clearRect(0, 0, canvasBackground.width, canvasBackground.height);
    contextBackground.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasBackground.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasBackground.height) / 2 + client.zoomAndTilt.offsetY);
    var pic = pics[background.src];
    drawImage(pic, background.x, background.y, background.width, background.height, contextBackground);
    /////BACKGROUND/Layer-2/////
    contextSemiForeground.clearRect(0, 0, canvasSemiForeground.width, canvasSemiForeground.height);
    contextSemiForeground.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasSemiForeground.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasSemiForeground.height) / 2 + client.zoomAndTilt.offsetY);
    drawImage(pics[background.secondLayer], background.x, background.y, background.width, background.height, contextSemiForeground);
    /////BACKGROUND/Margins////
    contextMargins.clearRect(0, 0, canvasMargins.width, canvasMargins.height);
    contextMargins.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasMargins.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasMargins.height) / 2 + client.zoomAndTilt.offsetY);
    // The margins around the board and its menu, as whole pixels so the parts tile without overlap
    const marginTop = Math.round(background.y);
    const marginBottom = Math.round(background.y + background.height + menus.outerContainer.height * client.devicePixelRatio);
    const marginLeft = Math.round(background.x);
    const marginRight = Math.round(background.x + background.width);
    contextMargins.save();
    if (konamiState < 0) {
        contextMargins.fillStyle = getKonamiGradient();
    }
    else if (client.zoomAndTilt.realScale == 1) {
        var width = pic.height / pic.width - canvasMargins.height / canvasMargins.width < 0 ? canvasMargins.height * (pic.width / pic.height) : canvasMargins.width;
        var height = pic.height / pic.width - canvasMargins.height / canvasMargins.width < 0 ? canvasMargins.height : canvasMargins.width * (pic.height / pic.width);
        // Draws the part of the picture, scaled to cover the canvas, that lies in the given margin
        function drawMargin(x, y, marginWidth, marginHeight) {
            drawImage(pic, x, y, marginWidth, marginHeight, contextMargins, (((width - canvasMargins.width) / 2 + x) * pic.width) / width, (((height - canvasMargins.height) / 2 + y) * pic.height) / height, (marginWidth * pic.width) / width, (marginHeight * pic.height) / height);
        }
        drawMargin(0, 0, canvasMargins.width, marginTop);
        drawMargin(0, marginBottom, canvasMargins.width, canvasMargins.height - marginBottom);
        drawMargin(0, marginTop, marginLeft, marginBottom - marginTop);
        drawMargin(marginRight, marginTop, canvasMargins.width - marginRight, marginBottom - marginTop);
        var bgGradient = contextMargins.createLinearGradient(0, 0, canvasMargins.width, canvasMargins.height / 2);
        bgGradient.addColorStop(0, "rgba(0,0,0,1)");
        bgGradient.addColorStop(0.2, "rgba(0,0,0,0.95)");
        bgGradient.addColorStop(0.4, "rgba(0,0,0,0.85)");
        bgGradient.addColorStop(0.6, "rgba(0,0,0,0.85)");
        bgGradient.addColorStop(0.8, "rgba(0,0,0,0.95)");
        bgGradient.addColorStop(1, "rgba(0,0,0,0.9)");
        contextMargins.fillStyle = bgGradient;
    }
    else {
        contextMargins.fillStyle = "black";
    }
    contextMargins.fillRect(0, 0, canvasMargins.width, marginTop);
    contextMargins.fillRect(0, marginBottom, canvasMargins.width, canvasMargins.height - marginBottom);
    contextMargins.fillRect(0, marginTop, marginLeft, marginBottom - marginTop);
    contextMargins.fillRect(marginRight, marginTop, canvasMargins.width - marginRight, marginBottom - marginTop);
    contextMargins.restore();
    /////DRAW/BACKGROUND/Konami/////
    if (konamiState < 0) {
        /////DRAW/BACKGROUND/Layer-1/////
        var imgData = contextBackground.getImageData(0, 0, canvasBackground.width, canvasBackground.height);
        var data = imgData.data;
        for (var i = 0; i < data.length; i += 4) {
            data[i] = Math.min(255, data[i] < 120 ? data[i] / 1.2 : data[i] * 1.1);
            data[i + 1] = Math.min(255, data[i + 1] < 120 ? data[i + 1] / 1.2 : data[i + 1] * 1.1);
            data[i + 2] = Math.min(255, data[i + 2] < 120 ? data[i + 2] / 1.2 : data[i + 2] * 1.1);
        }
        contextBackground.putImageData(imgData, 0, 0);
        /////DRAW/BACKGROUND/Layer-2/////
        imgData = contextSemiForeground.getImageData(0, 0, canvasSemiForeground.width, canvasSemiForeground.height);
        data = imgData.data;
        for (i = 0; i < data.length; i += 4) {
            data[i] = Math.min(255, data[i] < 120 ? data[i] / 1.2 : data[i] * 1.1);
            data[i + 1] = Math.min(255, data[i + 1] < 120 ? data[i + 1] / 1.2 : data[i + 1] * 1.1);
            data[i + 2] = Math.min(255, data[i + 2] < 120 ? data[i + 2] / 1.2 : data[i + 2] * 1.1);
        }
        contextSemiForeground.putImageData(imgData, 0, 0);
    }
}
function drawMenu(state) {
    function drawMenuIcons(menu, state) {
        var menusInnerWidth = menus.innerWidth;
        if (menus.innerWidthRelativeToItemLength) {
            menusInnerWidth *= menu.items.length;
            if (menusInnerWidth > menus.outerContainer.width) {
                menusInnerWidth = menus.outerContainer.width;
            }
        }
        menu.container.elementInner.style.width = menusInnerWidth + "px";
        menu.container.elementInner.style.height = menus.outerContainer.element.style.height;
        switch (state) {
            case "hide-outer":
                menus.outerContainer.element.style.display = "none";
            case "hide":
                menu.container.elementInner.style.display = "";
                break;
            case "show":
                menu.container.elementInner.style.display = "inline-flex";
                menus.outerContainer.element.style.display = "";
                break;
            case "invisible":
                menu.container.elementInner.style.visibility = "hidden";
                break;
            case "visible":
                menus.outerContainer.element.style.visibility = menu.container.elementInner.style.visibility = "";
                break;
        }
        var itemSize = Math.min(menus.itemDefaultSize, (menus.itemDefaultSize * menusInnerWidth) / (menus.itemDefaultSize * menu.items.length));
        if (menus.floating) {
            itemSize = Math.min(itemSize, 55);
        }
        for (var i = 0; i < menu.items.length; i++) {
            menu.items[i].style.display = "";
            const textItem = menu.items[i].querySelector("i") ? menu.items[i].querySelector("i") : menu.items[i];
            menu.items[i].style.width = menu.items[i].style.height = textItem.style.fontSize = textItem.style.lineHeight = itemSize + "px";
            if (gui.three) {
                menu.items[i].style.textShadow = "-1px 0 black, 0 1px black, 1px 0 black, 0 -1px black";
            }
            else {
                menu.items[i].style.textShadow = "";
            }
        }
    }
    function drawInfoOverlayMenu(state) {
        if (menus.infoOverlay.textTimeout != undefined && menus.infoOverlay.textTimeout != null) {
            clearTimeout(menus.infoOverlay.textTimeout);
            delete menus.infoOverlay.focus;
            menus.infoOverlay.overlayText.style.display = menus.infoOverlay.overlayText.style.fontSize = menus.infoOverlay.overlayText.style.height = "";
        }
        if (menus.infoOverlay.scaleInterval != undefined && menus.infoOverlay.scaleInterval != null) {
            clearInterval(menus.infoOverlay.scaleInterval);
        }
        menus.infoOverlay.scaleFac = 1;
        menus.infoOverlay.scaleFacGrow = true;
        const infoNumbers = [1, 2];
        if (getSetting("burnTheTaxOffice")) {
            infoNumbers[infoNumbers.length] = 3;
        }
        if (getSetting("classicUI") && !gui.controlCenter) {
            infoNumbers[infoNumbers.length] = 4;
            if (classicUI.trainSwitch.selectedTrainDisplay.visible) {
                infoNumbers[infoNumbers.length] = 5;
            }
            infoNumbers[infoNumbers.length] = 6;
            if (classicUI.transformer.directionInput.visible) {
                infoNumbers[infoNumbers.length] = 7;
            }
        }
        infoNumbers[infoNumbers.length] = 8;
        if (gui.controlCenter && !controlCenter.showCarCenter) {
            infoNumbers[infoNumbers.length] = 9;
            infoNumbers[infoNumbers.length] = 10;
            infoNumbers[infoNumbers.length] = 11;
        }
        var infoExit = document.querySelector("#canvas-info-exit");
        if (menus.infoOverlay.container.elementInner != null) {
            menus.infoOverlay.container.elementInner.innerHTML = "";
        }
        for (var i = 0; i < infoNumbers.length; i++) {
            var element = document.createElement("button");
            element.className = "canvas-info-button";
            element.textContent = String(infoNumbers[i]);
            element.dataset.tooltip = getString(["appScreenGraphicalInfoList", infoNumbers[i] - 1]);
            initTooltip(element);
            element.onclick = function (event) {
                const target = event.target;
                if (menus.infoOverlay.textTimeout != undefined && menus.infoOverlay.textTimeout != null) {
                    clearTimeout(menus.infoOverlay.textTimeout);
                }
                if (menus.infoOverlay.scaleInterval != undefined && menus.infoOverlay.scaleInterval != null) {
                    clearInterval(menus.infoOverlay.scaleInterval);
                }
                menus.infoOverlay.scaleFac = 1;
                menus.infoOverlay.scaleFacGrow = true;
                menus.infoOverlay.overlayText.style.display = menus.infoOverlay.overlayText.style.fontSize = menus.infoOverlay.overlayText.style.height = "";
                if (menus.infoOverlay.focus == Number(target.textContent)) {
                    delete menus.infoOverlay.focus;
                }
                else {
                    menus.infoOverlay.focus = Number(target.textContent);
                    menus.infoOverlay.overlayText.textContent = getString(["appScreenGraphicalInfoList", parseInt(target.textContent, 10) - 1]);
                    menus.infoOverlay.overlayText.style.display = "flex";
                    var fontSizeRun = 0;
                    while (menus.infoOverlay.overlayText.offsetWidth < menus.infoOverlay.overlayText.scrollWidth && fontSizeRun < 100) {
                        menus.infoOverlay.overlayText.style.fontSize =
                            0.9 *
                                parseFloat(getComputedStyle(menus.infoOverlay.overlayText)
                                    .getPropertyValue("font-size")
                                    .replaceAll(/[^0-9.]/g, "")) +
                                "px";
                        fontSizeRun++;
                    }
                    var overlayTextHeight = menus.infoOverlay.overlayText.offsetHeight;
                    menus.infoOverlay.overlayText.style.height =
                        Math.max(client.y -
                            parseFloat(getComputedStyle(menus.infoOverlay.overlayText)
                                .getPropertyValue("padding-top")
                                .replaceAll(/[^0-9.]/g, "")) -
                            parseFloat(getComputedStyle(menus.infoOverlay.overlayText)
                                .getPropertyValue("padding-bottom")
                                .replaceAll(/[^0-9.]/g, "")) -
                            parseFloat(getComputedStyle(menus.infoOverlay.overlayText)
                                .getPropertyValue("border-top-width")
                                .replaceAll(/[^0-9.]/g, "")) -
                            parseFloat(getComputedStyle(menus.infoOverlay.overlayText)
                                .getPropertyValue("border-bottom-width")
                                .replaceAll(/[^0-9.]/g, "")), overlayTextHeight) + "px";
                    menus.infoOverlay.textTimeout = setTimeout(function () {
                        if (menus.infoOverlay.scaleInterval != undefined && menus.infoOverlay.scaleInterval != null) {
                            clearInterval(menus.infoOverlay.scaleInterval);
                        }
                        menus.infoOverlay.scaleFac = 1;
                        menus.infoOverlay.scaleFacGrow = true;
                        menus.infoOverlay.overlayText.style.display = menus.infoOverlay.overlayText.style.fontSize = menus.infoOverlay.overlayText.style.height = "";
                        delete menus.infoOverlay.focus;
                    }, 4000);
                    menus.infoOverlay.scaleInterval = setInterval(function () {
                        var scaleGrow = 1.002;
                        if (menus.infoOverlay.scaleFacGrow) {
                            menus.infoOverlay.scaleFac *= scaleGrow;
                        }
                        else {
                            menus.infoOverlay.scaleFac /= scaleGrow;
                        }
                        if (menus.infoOverlay.scaleFac < 1) {
                            menus.infoOverlay.scaleFacGrow = true;
                        }
                        else if (menus.infoOverlay.scaleFac > 1.075) {
                            menus.infoOverlay.scaleFacGrow = false;
                        }
                    }, drawInterval);
                }
            };
            menus.infoOverlay.container.elementInner.appendChild(element);
        }
        menus.infoOverlay.container.elementInner.appendChild(infoExit);
        menus.infoOverlay.items = menus.infoOverlay.container.elementInner.querySelectorAll("*:not(.hidden):not(.settings-hidden):not(.gui-hidden)");
        if (menus.options.items.length > 0 && menus.infoOverlay.items.length > 0) {
            drawMenuIcons(menus.infoOverlay, state);
        }
    }
    function drawOptionsMenu(state) {
        menus.options.items = document.querySelectorAll("#canvas-options-inner > *:not(.hidden):not(.settings-hidden):not(.gui-hidden)");
        if (menus.options.items.length > 0) {
            drawMenuIcons(menus.options, state);
        }
    }
    if (currentMode == Modes.DEMO) {
        drawOptionsMenu("hide");
        drawInfoOverlayMenu("hide");
    }
    else if (state == "menu-switch") {
        if (gui.infoOverlay) {
            drawOptionsMenu("hide");
            drawInfoOverlayMenu("show");
        }
        else {
            drawOptionsMenu("show");
            drawInfoOverlayMenu("hide");
        }
    }
    else if (gui.infoOverlay) {
        drawInfoOverlayMenu(state);
    }
    else {
        drawOptionsMenu(state);
    }
}
function beforeOptionsMenuChange() {
    closeConfirmDialog();
}
function calcMenusAndBackground(state) {
    function calcBackground(simulate = false) {
        // The board fits into the canvas without its hidden edges and without the menu below the
        // board
        const availableWidth = canvasBackground.width - (client.boardUnsafeArea.left + client.boardUnsafeArea.right) * client.devicePixelRatio;
        const availableHeight = canvasBackground.height - (client.boardUnsafeArea.top + client.boardUnsafeArea.bottom) * client.devicePixelRatio - (simulate ? 0 : menus.outerContainer.height * client.devicePixelRatio);
        if (availableWidth / availableHeight < pics[background.src].width / pics[background.src].height) {
            client.normalRatio = true;
            background.width = availableWidth;
            background.height = pics[background.src].height * (availableWidth / pics[background.src].width);
            background.x = client.boardUnsafeArea.left * client.devicePixelRatio;
            background.y = client.boardUnsafeArea.top * client.devicePixelRatio + (availableHeight - background.height) / 2;
        }
        else {
            client.normalRatio = false;
            background.width = pics[background.src].width * (availableHeight / pics[background.src].height);
            background.height = availableHeight;
            background.x = client.boardUnsafeArea.left * client.devicePixelRatio + (availableWidth - background.width) / 2;
            background.y = client.boardUnsafeArea.top * client.devicePixelRatio;
        }
        if (APP_DATA.debug && debug.showHidden) {
            background.x = 0;
            background.y = canvasBackground.height - background.height;
            background.width /= 2;
            background.height /= 2;
        }
        client.x = background.x / client.devicePixelRatio;
        client.y = background.y / client.devicePixelRatio;
        if (!simulate) {
            drawBackground();
        }
    }
    function setMediaItems() {
        if (audio.active) {
            menus.options.elements.soundToggle.querySelector("i").textContent = "volume_up";
            menus.options.elements.soundToggle.dataset.tooltip = formatJSString(getString("generalXAreY"), getString("appScreenSound"), getString("generalOn"));
        }
        else {
            menus.options.elements.soundToggle.querySelector("i").textContent = "volume_off";
            menus.options.elements.soundToggle.dataset.tooltip = formatJSString(getString("generalXAreY"), getString("appScreenSound"), getString("generalOff"));
        }
    }
    function set3DItems() {
        if (gui.three) {
            menus.options.elements.infoToggle.classList.add("gui-hidden");
            menus.options.elements.view3DNightToggle.classList.remove("gui-hidden");
            menus.options.elements.view3DToggle.querySelector("i").textContent = "2d";
            menus.options.elements.view3DToggle.dataset.tooltip = formatJSString(getString("generalXIsY"), getString("general3DView"), getString("generalOn"));
            menus.options.elements.view3DCameraSwitcherBackwards.classList.remove("gui-hidden");
            menus.options.elements.view3DCameraSwitcherForwards.classList.remove("gui-hidden");
        }
        else {
            menus.options.elements.infoToggle.classList.remove("gui-hidden");
            menus.options.elements.view3DNightToggle.classList.add("gui-hidden");
            menus.options.elements.view3DToggle.querySelector("i").textContent = "view_in_ar";
            menus.options.elements.view3DToggle.dataset.tooltip = formatJSString(getString("generalXIsY"), getString("general3DView"), getString("generalOff"));
            menus.options.elements.view3DCameraSwitcherBackwards.classList.add("gui-hidden");
            menus.options.elements.view3DCameraSwitcherForwards.classList.add("gui-hidden");
        }
    }
    if (getSetting("reduceOptMenuHideGraphicalInfoToggle")) {
        menus.options.elements.infoToggle.classList.add("settings-hidden");
        if (gui.infoOverlay) {
            gui.infoOverlay = false;
            drawMenu("menu-switch");
        }
    }
    else {
        menus.options.elements.infoToggle.classList.remove("settings-hidden");
    }
    if (getSetting("reduceOptMenuHideTrainControlCenter")) {
        menus.options.elements.controlCenterTrains.classList.add("settings-hidden");
    }
    else {
        menus.options.elements.controlCenterTrains.classList.remove("settings-hidden");
    }
    if (getSetting("reduceOptMenuHideCarControlCenter")) {
        menus.options.elements.controlCenterCars.classList.add("settings-hidden");
    }
    else {
        menus.options.elements.controlCenterCars.classList.remove("settings-hidden");
    }
    if (getSetting("reduceOptMenuHideAudioToggle")) {
        menus.options.elements.soundToggle.classList.add("settings-hidden");
        if (!getSetting("autoplayAudio")) {
            audioControl.setActivation(false);
            setMediaItems();
        }
    }
    else {
        menus.options.elements.soundToggle.classList.remove("settings-hidden");
    }
    if (getSetting("reduceOptMenuHideDemoMode")) {
        menus.options.elements.modeDemo.classList.add("settings-hidden");
    }
    else {
        menus.options.elements.modeDemo.classList.remove("settings-hidden");
    }
    if (getSetting("reduceOptMenuHide3DViewToggle")) {
        menus.options.elements.view3DToggle.classList.add("settings-hidden");
    }
    else {
        menus.options.elements.view3DToggle.classList.remove("settings-hidden");
    }
    if (getSetting("reduceOptMenuHide3DViewNightToggle")) {
        menus.options.elements.view3DNightToggle.classList.add("settings-hidden");
    }
    else {
        menus.options.elements.view3DNightToggle.classList.remove("settings-hidden");
    }
    if (getSetting("reduceOptMenuHide3DViewCameraSwitcher")) {
        menus.options.elements.view3DCameraSwitcherBackwards.classList.add("settings-hidden");
        menus.options.elements.view3DCameraSwitcherForwards.classList.add("settings-hidden");
    }
    else {
        menus.options.elements.view3DCameraSwitcherBackwards.classList.remove("settings-hidden");
        menus.options.elements.view3DCameraSwitcherForwards.classList.remove("settings-hidden");
    }
    if (state == "load") {
        menus.outerContainer.element.onwheel = function (event) {
            event.preventDefault();
        };
        menus.options.elements.modeDemo.onclick = function () {
            beforeOptionsMenuChange();
            showConfirmDialogEnterDemoMode();
        };
        menus.options.elements.soundToggle.onclick = function () {
            beforeOptionsMenuChange();
            audioControl.setActivation(!audio.active);
            setMediaItems();
        };
        menus.options.elements.modeSingleplayer.onclick = function () {
            beforeOptionsMenuChange();
            showConfirmDialogLeaveMultiplayerMode();
        };
        menus.options.elements.multiplayerChat.onclick = function () {
            beforeOptionsMenuChange();
            document.querySelector("#chat").openChat();
        };
        menus.options.elements.modeMultiplayer.onclick = function () {
            beforeOptionsMenuChange();
            switchMode(Modes.MULTIPLAYER);
        };
        const settingsElem = document.querySelector("#settings");
        const settingsElemApply = settingsElem.querySelector("#settings-apply");
        menus.options.elements.settings.onclick = function () {
            beforeOptionsMenuChange();
            gui.settings = gui.sidebarRight = true;
            settingsElem.style.display = "block";
            drawMenu("invisible");
        };
        settingsElemApply.onclick = function () {
            gui.settings = gui.sidebarRight = false;
            settingsElem.scrollTo(0, 0);
            settingsElem.style.display = "";
            calcMenusAndBackground("settings-change");
            drawMenu("visible");
            if (getSetting("saveGame") && currentMode == Modes.SINGLEPLAYER) {
                animateWorker.postMessage({ k: "enable-save-game" });
            }
        };
        menus.options.elements.help.onclick = function () {
            beforeOptionsMenuChange();
            followLink("help", "_blank", LinkStates.InternalHtml);
        };
        menus.options.elements.infoToggle.onclick = function () {
            beforeOptionsMenuChange();
            gui.infoOverlay = true;
            drawMenu("menu-switch");
        };
        const infoExit = document.querySelector("#canvas-info-exit");
        infoExit.onclick = function () {
            gui.infoOverlay = false;
            drawMenu("menu-switch");
        };
        menus.options.elements.controlCenterTrains.onclick = function () {
            beforeOptionsMenuChange();
            gui.controlCenter = (!gui.controlCenter || controlCenter.showCarCenter) && !gui.konamiOverlay && !onlineConnection.stop;
            controlCenter.showCarCenter = false;
            if (gui.infoOverlay) {
                drawMenu("items-change");
            }
        };
        menus.options.elements.controlCenterCars.onclick = function () {
            beforeOptionsMenuChange();
            gui.controlCenter = (!gui.controlCenter || !controlCenter.showCarCenter) && !gui.konamiOverlay && !onlineConnection.stop;
            controlCenter.showCarCenter = true;
            if (gui.infoOverlay) {
                drawMenu("items-change");
            }
        };
        menus.options.elements.view3DToggle.onclick = function () {
            beforeOptionsMenuChange();
            gui.three = !gui.three;
            setGuiState("3d", gui.three);
            resetAll();
            set3DItems();
            calcMenusAndBackground("items-change");
            if (getSetting("classicUI") && !classicUI.trainSwitch.selectedTrainDisplay.visible && !gui.three) {
                notify("#canvas-notifier", formatJSString(getString("appScreenTrainSelected", "."), getString(["appScreenTrainNames", trainParams.selected])), NotificationPriority.High, 1250, null, null, getNotificationSpace());
            }
        };
        menus.options.elements.view3DNightToggle.onclick = function () {
            beforeOptionsMenuChange();
            three.night = !three.night;
            background3D.animateBehind(true);
            setGuiState("3d-night", three.night);
        };
        menus.options.elements.view3DCameraSwitcherBackwards.onclick = function () {
            beforeOptionsMenuChange();
            three.switchCamera(false);
        };
        menus.options.elements.view3DCameraSwitcherForwards.onclick = function () {
            beforeOptionsMenuChange();
            three.switchCamera(true);
        };
    }
    if (state == "load" || state == "reload") {
        setMediaItems();
        set3DItems();
        if (currentMode == Modes.MULTIPLAYER) {
            menus.options.elements.modeDemo.classList.add("mode-hidden");
            menus.options.elements.modeMultiplayer.classList.add("mode-hidden");
            menus.options.elements.modeSingleplayer.classList.remove("mode-hidden");
            menus.options.elements.multiplayerChat.classList.remove("mode-hidden");
        }
        else {
            menus.options.elements.modeDemo.classList.remove("mode-hidden");
            menus.options.elements.modeMultiplayer.classList.remove("mode-hidden");
            menus.options.elements.modeSingleplayer.classList.add("mode-hidden");
            menus.options.elements.multiplayerChat.classList.add("mode-hidden");
        }
    }
    menus.floating = false;
    menus.options.items = document.querySelectorAll("#canvas-options-inner > *:not(.hidden):not(.settings-hidden):not(.gui-hidden)");
    if (currentMode != Modes.DEMO && menus.options.items.length > 0) {
        menus.small = !client.isSmall;
        menus.outerContainer.height = menus.small ? Math.max(40, Math.ceil(client.height / 25)) : Math.max(70, Math.ceil(client.height / 15));
        menus.outerContainer.element.style.display = "";
        calcBackground(true);
        if (menus.small && client.y - client.boardUnsafeArea.top >= menus.outerContainer.height) {
            menus.floating = true;
            menus.outerContainer.height = 0;
        }
        else if (menus.outerContainer.height >= (client.height - client.boardUnsafeArea.top - client.boardUnsafeArea.bottom) / 2) {
            menus.small = true;
            menus.outerContainer.height = 0;
            menus.outerContainer.element.style.display = "none";
        }
    }
    else {
        menus.small = true;
        menus.outerContainer.height = 0;
        menus.outerContainer.element.style.display = "none";
    }
    calcBackground();
    // The menu follows the board, but as a control keeps clear of all hidden side edges
    const menuLeft = Math.max(client.x, client.unsafeArea.left);
    menus.outerContainer.width = Math.min(client.x + background.width / client.devicePixelRatio, client.width - client.unsafeArea.right) - menuLeft;
    menus.innerWidthRelativeToItemLength = false;
    menus.innerWidth = ((getSetting("classicUI") && !gui.three) || menus.floating ? 0.5 : 1) * menus.outerContainer.width;
    var availableHeight = menus.floating ? client.y - client.boardUnsafeArea.top : menus.outerContainer.height;
    menus.itemDefaultSize = availableHeight * 0.5;
    if (menus.small && (!menus.floating || client.width * 0.75 >= client.height)) {
        menus.innerWidthRelativeToItemLength = true;
        menus.innerWidth = menus.itemDefaultSize + background.width / client.devicePixelRatio / 90;
        menus.outerContainer.element.style.justifyContent = "flex-end";
    }
    else {
        menus.outerContainer.element.style.justifyContent = "";
    }
    menus.outerContainer.element.style.width = menus.outerContainer.width + "px";
    if (!gui.three || three.cameraMode == ThreeCameraModes.BIRDS_EYE) {
        menus.outerContainer.element.style.height = availableHeight + "px";
    }
    else {
        menus.outerContainer.element.style.height = menus.itemDefaultSize + "px";
        menus.outerContainer.height = menus.itemDefaultSize;
    }
    if (menus.floating) {
        menus.outerContainer.element.style.background = "transparent";
    }
    else {
        menus.outerContainer.element.style.background = gui.three ? "transparent" : "";
    }
    if (!gui.three || three.cameraMode == ThreeCameraModes.BIRDS_EYE) {
        menus.outerContainer.element.style.top = client.y + background.height / client.devicePixelRatio + "px";
        menus.outerContainer.element.style.bottom = "unset";
        menus.outerContainer.element.style.left = menuLeft + "px";
        menus.outerContainer.element.style.right = "unset";
    }
    else {
        menus.outerContainer.element.style.top = "unset";
        menus.outerContainer.element.style.bottom = client.unsafeArea.bottom + "px";
        menus.outerContainer.element.style.left = "unset";
        menus.outerContainer.element.style.right = client.unsafeArea.right + "px";
    }
    if (state == "load") {
        const event = new CustomEvent("moroway-app-after-calc-options-menu-load");
        document.dispatchEvent(event);
    }
    else {
        drawMenu(state);
        // While zoomed the outer menu stays hidden, as the frame loop hides it when zooming
        if (client.zoomAndTilt.realScale != 1) {
            drawMenu("hide-outer");
        }
    }
}
export function optionsMenuEditorAdd(id, title, icon, onClickFunction) {
    const itemToAdd = document.createElement("button");
    const itemToAddChild = document.createElement("i");
    itemToAdd.classList.add("canvas-options-button");
    itemToAdd.id = id;
    itemToAdd.dataset.tooltip = title;
    initTooltip(itemToAdd);
    itemToAddChild.textContent = icon;
    itemToAddChild.classList.add("material-icons");
    itemToAdd.onclick = function () {
        beforeOptionsMenuChange();
        onClickFunction();
    };
    itemToAdd.appendChild(itemToAddChild);
    menus.options.container.elementInner.appendChild(itemToAdd);
    calcMenusAndBackground("items-change");
}
export function optionsMenuEditorHide(id) {
    for (var i = 0; i < menus.options.items.length; i++) {
        if (menus.options.items[i].id == id) {
            menus.options.items[i].classList.add("hidden");
        }
    }
    calcMenusAndBackground("items-change");
}
/*******************************************
 *     Mouse, touch and key functions      *
 ******************************************/
function getGesture(gesture) {
    if (!gui.controlCenter && !resized && (!gui.three || three.cameraMode == undefined || three.cameraMode == ThreeCameraModes.BIRDS_EYE)) {
        switch (gesture.type) {
            case "doubletap":
                if (client.zoomAndTilt.realScale != 1) {
                    client.zoomAndTilt.realScale = 1;
                }
                else {
                    client.zoomAndTilt.pinchScaleOld = client.zoomAndTilt.realScale = client.zoomAndTilt.maxScale / 2;
                    client.zoomAndTilt.pinchX = gesture.deltaX;
                    client.zoomAndTilt.pinchY = gesture.deltaY;
                }
                break;
            case "pinch":
                client.zoomAndTilt.pinchScale = gesture.scale;
                client.zoomAndTilt.realScale = Math.max(Math.min(client.zoomAndTilt.pinchScaleOld * client.zoomAndTilt.pinchScale, client.zoomAndTilt.maxScale), 1);
                client.zoomAndTilt.pinchX = gesture.deltaX;
                client.zoomAndTilt.pinchY = gesture.deltaY;
                break;
            case "pinchinit":
                client.zoomAndTilt.pinchX = gesture.deltaX;
                client.zoomAndTilt.pinchY = gesture.deltaY;
                client.zoomAndTilt.pinchHypot = gesture.pinchOHypot;
                break;
            case "pinchoffset":
                client.zoomAndTilt.offsetX += canvasGesture.width / 2 - gesture.deltaX;
                client.zoomAndTilt.offsetY += canvasGesture.height / 2 - gesture.deltaY;
                client.zoomAndTilt.pinchX = canvasGesture.width / 2 - client.zoomAndTilt.offsetX / client.zoomAndTilt.realScale;
                client.zoomAndTilt.pinchY = canvasGesture.height / 2 - client.zoomAndTilt.offsetY / client.zoomAndTilt.realScale;
                client.zoomAndTilt.pinchHypot = gesture.pinchOHypot;
                break;
            case "pinchend":
                client.zoomAndTilt.pinchScaleOld = client.zoomAndTilt.realScale;
                client.zoomAndTilt.pinchScale = 1;
                break;
            case "pinchreset":
                delete client.zoomAndTilt.pinchHypot;
                break;
            case "swipe":
                client.zoomAndTilt.pinchX -= gesture.deltaX / client.zoomAndTilt.realScale;
                client.zoomAndTilt.pinchY -= gesture.deltaY / client.zoomAndTilt.realScale;
                break;
            case "tilt":
                if (gui.three) {
                    client.zoomAndTilt.tiltX -= gesture.deltaX;
                    client.zoomAndTilt.tiltY -= gesture.deltaY;
                }
                break;
            case "rotate":
                if (gui.three) {
                    client.zoomAndTilt.rotation += gesture.angle;
                }
                break;
        }
        client.zoomAndTilt.offsetX = (canvasGesture.width / 2 - client.zoomAndTilt.pinchX) * client.zoomAndTilt.realScale;
        client.zoomAndTilt.offsetY = (canvasGesture.height / 2 - client.zoomAndTilt.pinchY) * client.zoomAndTilt.realScale;
    }
    applyZoomAndTilt();
}
// Limits zoom and tilt and applies them with the rotation to the 3D view: after a gesture, after
// a resize and when the Konami mode ends
function applyZoomAndTilt() {
    var xMaxOffset = (client.zoomAndTilt.realScale - 1) * (canvasGesture.width / 2 - background.x);
    var yMaxOffset = (client.zoomAndTilt.realScale - 1) * (canvasGesture.height / 2 - background.y);
    if (client.zoomAndTilt.offsetX > xMaxOffset) {
        client.zoomAndTilt.offsetX = xMaxOffset;
    }
    if (client.zoomAndTilt.offsetX < -xMaxOffset) {
        client.zoomAndTilt.offsetX = -xMaxOffset;
    }
    if (client.zoomAndTilt.offsetY > yMaxOffset) {
        client.zoomAndTilt.offsetY = yMaxOffset;
    }
    if (client.zoomAndTilt.offsetY < -yMaxOffset) {
        client.zoomAndTilt.offsetY = -yMaxOffset;
    }
    // In 3D the rotated board is scaled to fit the area the background is fitted into; the zoom
    // centre stays within the board, so its limits change by the board's size difference to the
    // background
    const [cos, sin] = [Math.abs(Math.cos(client.zoomAndTilt.rotation)), Math.abs(Math.sin(client.zoomAndTilt.rotation))];
    const availableHeight = canvasBackground.height - menus.outerContainer.height * client.devicePixelRatio;
    const rotatedWidth = background.width * cos + background.height * sin;
    const rotatedHeight = background.width * sin + background.height * cos;
    const fit = Math.min(1, canvasBackground.width / rotatedWidth, availableHeight / rotatedHeight);
    const extraX = (fit * rotatedWidth - background.width) / 2;
    const extraY = (fit * rotatedHeight - background.height) / 2;
    var xMinPinch = background.x - extraX;
    var xMaxPinch = canvasGesture.width - background.x + extraX;
    var yMinPinch = background.y - extraY;
    var yMaxPinch = canvasGesture.height - background.y + extraY;
    if (client.zoomAndTilt.pinchX > xMaxPinch) {
        client.zoomAndTilt.pinchX = xMaxPinch;
    }
    if (client.zoomAndTilt.pinchX < xMinPinch) {
        client.zoomAndTilt.pinchX = xMinPinch;
    }
    if (client.zoomAndTilt.pinchY > yMaxPinch) {
        client.zoomAndTilt.pinchY = yMaxPinch;
    }
    if (client.zoomAndTilt.pinchY < yMinPinch) {
        client.zoomAndTilt.pinchY = yMinPinch;
    }
    // The konami mode lets the board tilt over without limits
    if (konamiState >= 0) {
        // The tilt counts within half a turn, where it looks the same, as the Konami mode can tilt
        // the board further
        client.zoomAndTilt.tiltX = client.width / 2 + getAngleDifference(0, (client.zoomAndTilt.tiltX - client.width / 2) / client.width) * client.width;
        client.zoomAndTilt.tiltY = client.height / 2 + getAngleDifference(0, (client.zoomAndTilt.tiltY - client.height / 2) / client.height) * client.height;
        var xMinTilt = -client.width / 2;
        var xMaxTilt = client.width * 1.5;
        var yMinTilt = -client.height / 2;
        var yMaxTilt = client.height * 1.5;
        if (client.zoomAndTilt.tiltX > xMaxTilt) {
            client.zoomAndTilt.tiltX = xMaxTilt;
        }
        if (client.zoomAndTilt.tiltX < xMinTilt) {
            client.zoomAndTilt.tiltX = xMinTilt;
        }
        if (client.zoomAndTilt.tiltY > yMaxTilt) {
            client.zoomAndTilt.tiltY = yMaxTilt;
        }
        if (client.zoomAndTilt.tiltY < yMinTilt) {
            client.zoomAndTilt.tiltY = yMinTilt;
        }
    }
    const scale = three.calcScale();
    three.camera.position.set(scale * ((client.zoomAndTilt.pinchX / client.devicePixelRatio - client.width / 2) / client.width), scale * (-(client.zoomAndTilt.pinchY / client.devicePixelRatio - client.height / 2) / client.width), 1);
    three.scene.rotation.x = (client.zoomAndTilt.tiltY - client.height / 2) / client.height;
    three.scene.rotation.y = (client.zoomAndTilt.tiltX - client.width / 2) / client.width;
    three.scene.rotation.z = client.zoomAndTilt.rotation;
    // The board is scaled to fit and turned around its own centre instead of the window centre
    const positionX = three.calcPositionX();
    const positionY = three.calcPositionY();
    const pivotX = positionX - fit * (positionX * Math.cos(client.zoomAndTilt.rotation) - positionY * Math.sin(client.zoomAndTilt.rotation));
    const pivotY = positionY - fit * (positionX * Math.sin(client.zoomAndTilt.rotation) + positionY * Math.cos(client.zoomAndTilt.rotation));
    const pivot = new THREE.Vector3(pivotX, pivotY, 0);
    const tilt = new THREE.Euler(three.scene.rotation.x, three.scene.rotation.y, 0);
    three.scene.scale.setScalar(fit);
    three.scene.position.copy(pivot.applyEuler(tilt));
    three.camera.zoom = three.zoom + (client.zoomAndTilt.realScale - 1);
    three.camera.updateProjectionMatrix();
    if (client.zoomAndTilt.realScale < client.zoomAndTilt.minScale) {
        resetScale();
    }
}
function onMouseMove(event) {
    client.chosenInputMethod = "mouse";
    hardware.mouse.isMoving = true;
    if (movingTimeOut !== undefined && movingTimeOut !== null) {
        clearTimeout(movingTimeOut);
    }
    movingTimeOut = setTimeout(function () {
        hardware.mouse.isMoving = false;
    }, 5000);
    if (client.zoomAndTilt.realScale > 1 && ((!classicUI.pointInTransformerInput(event.clientX * client.devicePixelRatio, event.clientY * client.devicePixelRatio) && hardware.mouse.isHold) || hardware.mouse.isDrag)) {
        var deltaX = -5 * (hardware.mouse.moveX - event.clientX * client.devicePixelRatio);
        var deltaY = -5 * (hardware.mouse.moveY - event.clientY * client.devicePixelRatio);
        if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) > Math.min(canvasGesture.width, canvasGesture.height) / 30) {
            getGesture({ type: "swipe", deltaX: deltaX / 4, deltaY: deltaY / 4 });
            hardware.mouse.isDrag = true;
            hardware.mouse.isHold = false;
        }
    }
    else if (gui.three && hardware.mouse.isWheelHold && event.shiftKey) {
        // A drag across the whole width turns by a full turn, to the right clockwise
        var deltaX = hardware.mouse.moveX - event.clientX * client.devicePixelRatio;
        getGesture({ type: "rotate", angle: (deltaX / canvasGesture.width) * 2 * Math.PI });
    }
    else if (gui.three && hardware.mouse.isWheelHold) {
        var deltaX = 5 * (hardware.mouse.moveX - event.clientX * client.devicePixelRatio);
        var deltaY = 5 * (hardware.mouse.moveY - event.clientY * client.devicePixelRatio);
        getGesture({ type: "tilt", deltaX: deltaX, deltaY: deltaY });
    }
    hardware.mouse.moveX = event.clientX * client.devicePixelRatio;
    hardware.mouse.moveY = event.clientY * client.devicePixelRatio;
}
function onMouseDown(event) {
    event.preventDefault();
    client.chosenInputMethod = "mouse";
    hardware.lastInputMouse = hardware.mouse.downTime = Date.now();
    hardware.mouse.isHold = event.button == 0 && !gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop;
    controlCenter.mouse.hold = event.button == 0 && gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop;
    hardware.mouse.isWheelHold = event.button == 1 && !gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop;
    hardware.mouse.moveX = hardware.mouse.downX = event.clientX * client.devicePixelRatio;
    hardware.mouse.moveY = hardware.mouse.downY = event.clientY * client.devicePixelRatio;
}
function onMouseUp(event) {
    event.preventDefault();
    resetGestures();
    client.chosenInputMethod = "mouse";
    hardware.mouse.upX = event.clientX * client.devicePixelRatio;
    hardware.mouse.upY = event.clientY * client.devicePixelRatio;
    hardware.mouse.upTime = Date.now();
    controlCenter.mouse.clickEvent = event.button == 0 && gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop;
}
function onMouseEnter(_event) {
    client.chosenInputMethod = "mouse";
    hardware.mouse.out = false;
}
function onMouseOut(event) {
    event.preventDefault();
    resetGestures();
    client.chosenInputMethod = null;
    hardware.mouse.out = true;
    hardware.keyboard.keysHold = [];
}
function onMouseWheel(event) {
    event.preventDefault();
    client.chosenInputMethod = "mouse";
    if (event.ctrlKey && event.deltaY != 0) {
        if (client.zoomAndTilt.realScale < client.zoomAndTilt.maxScale || event.deltaY > 0) {
            var hypot = client.zoomAndTilt.realScale;
            if (typeof client.zoomAndTilt.pinchHypot == "undefined") {
                var deltaX = hardware.mouse.moveX;
                var deltaY = hardware.mouse.moveY;
                if (client.zoomAndTilt.realScale == 1) {
                    getGesture({ type: "pinchinit", deltaX: deltaX, deltaY: deltaY, pinchOHypot: hypot });
                }
                else {
                    getGesture({ type: "pinchoffset", deltaX: deltaX, deltaY: deltaY, pinchOHypot: hypot });
                }
            }
            if (event.deltaY < 0) {
                hypot *= client.zoomAndTilt.minScale;
            }
            else {
                hypot /= client.zoomAndTilt.minScale;
            }
            getGesture({ type: "pinch", scale: hypot / client.zoomAndTilt.pinchHypot, deltaX: client.zoomAndTilt.pinchX, deltaY: client.zoomAndTilt.pinchY });
        }
    }
    else {
        resetGestures();
        hardware.mouse.wheelScrolls = !gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop;
        controlCenter.mouse.wheelScrolls = gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop;
        hardware.mouse.wheelX = event.clientX * client.devicePixelRatio;
        hardware.mouse.wheelY = event.clientY * client.devicePixelRatio;
        hardware.mouse.wheelScrollX = event.deltaX;
        hardware.mouse.wheelScrollY = event.deltaY;
        hardware.mouse.wheelScrollZ = event.deltaZ;
    }
}
function onMouseRight(event) {
    event.preventDefault();
    client.chosenInputMethod = "mouse";
    if (!controlCenter.showCarCenter && gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop && (client.zoomAndTilt.realScale == 1 || gui.three)) {
        controlCenter.showCarCenter = true;
        notify("#canvas-notifier", getString("appScreenCarControlCenterTitle"), NotificationPriority.Low, 1000, null, null, getNotificationSpace());
    }
    else {
        gui.controlCenter = !gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop && (client.zoomAndTilt.realScale == 1 || gui.three);
        if (gui.controlCenter) {
            notify("#canvas-notifier", getString("appScreenControlCenterTitle"), NotificationPriority.Low, 1000, null, null, getNotificationSpace());
        }
        controlCenter.mouse.clickEvent = false;
        controlCenter.mouse.wheelScrolls = false;
    }
    if (gui.infoOverlay) {
        drawMenu("items-change");
    }
}
function preventEvent(event) {
    event.preventDefault();
}
function getFingersDistance(touches) {
    return Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
}
function getFingersAngle(touches) {
    return Math.atan2(touches[1].clientY - touches[0].clientY, touches[1].clientX - touches[0].clientX);
}
function getFingersCentre(touches) {
    return { x: (touches[0].clientX + touches[1].clientX) / 2, y: (touches[0].clientY + touches[1].clientY) / 2 };
}
function getTouchMove(event) {
    event.preventDefault();
    client.chosenInputMethod = "touch";
    if (event.touches.length == 1 && client.zoomAndTilt.twoFingerGesture == undefined) {
        var deltaX = -5 * (hardware.mouse.moveX - event.touches[0].clientX * client.devicePixelRatio);
        var deltaY = -5 * (hardware.mouse.moveY - event.touches[0].clientY * client.devicePixelRatio);
        if (client.zoomAndTilt.realScale > 1 && Math.max(Math.abs(deltaX), Math.abs(deltaY)) > Math.min(canvasGesture.width, canvasGesture.height) / 30 && !classicUI.pointInTransformerInput(event.touches[0].clientX * client.devicePixelRatio, event.touches[0].clientY * client.devicePixelRatio)) {
            resetGestures();
            getGesture({ type: "swipe", deltaX: deltaX / 4, deltaY: deltaY / 4 });
            if (clickTimeOut !== undefined && clickTimeOut !== null) {
                clearTimeout(clickTimeOut);
                clickTimeOut = null;
            }
            hardware.mouse.isDrag = true;
        }
        hardware.mouse.moveX = event.touches[0].clientX * client.devicePixelRatio;
        hardware.mouse.moveY = event.touches[0].clientY * client.devicePixelRatio;
    }
    else if (event.touches.length == 2) {
        resetGestures();
        if (clickTimeOut !== undefined && clickTimeOut !== null) {
            clearTimeout(clickTimeOut);
            clickTimeOut = null;
        }
        var hypot = getFingersDistance(event.touches);
        const fingersAngle = getFingersAngle(event.touches);
        const fingersTurn = getAngleDifference(client.zoomAndTilt.fingersAngleDown, fingersAngle);
        // In 3D, turning the fingers by more than 10° rotates the board (along with pinching)
        const twisted = gui.three && Math.abs(fingersTurn) > Math.PI / 18;
        const centre = getFingersCentre(event.touches);
        const centreShift = Math.hypot(centre.x - client.zoomAndTilt.fingersCentreDown.x, centre.y - client.zoomAndTilt.fingersCentreDown.y);
        // Two-finger gestures: "tilt" tilts the view and excludes the others until the fingers are
        // lifted; "pinch" zooms and is also started by a twist, because zoom and rotation work
        // together like in map apps: the rotation (twoFingerRotation) joins the pinch once the
        // fingers turn far enough, even if it started as a plain pinch
        if (client.zoomAndTilt.twoFingerGesture == undefined) {
            // The first of the gestures to pass its own threshold decides: a twist, a pinch (finger
            // distance) or a two-finger move (tilt), which hardly turns the fingers, unlike a twist
            // around one finger that moves their centre as far as it turns them
            const pinched = Math.abs(hypot - client.zoomAndTilt.fingersDistanceDown) * client.devicePixelRatio > background.width / 30;
            const turning = gui.three && hypot * Math.abs(fingersTurn) > centreShift;
            const moved = centreShift * client.devicePixelRatio > background.width / 20 && !turning;
            if (twisted || pinched) {
                if (client.zoomAndTilt.realScale == 1) {
                    getGesture({ type: "pinchinit", deltaX: centre.x * client.devicePixelRatio, deltaY: centre.y * client.devicePixelRatio, pinchOHypot: hypot });
                }
                else {
                    getGesture({ type: "pinchoffset", deltaX: centre.x * client.devicePixelRatio, deltaY: centre.y * client.devicePixelRatio, pinchOHypot: hypot });
                }
                hardware.mouse.isDrag = false;
                client.zoomAndTilt.twoFingerGesture = "pinch";
            }
            else if (moved) {
                client.zoomAndTilt.tiltXOld = centre.x * client.devicePixelRatio;
                client.zoomAndTilt.tiltYOld = centre.y * client.devicePixelRatio;
                client.zoomAndTilt.twoFingerGesture = "tilt";
                hardware.mouse.isDrag = true;
            }
        }
        if (client.zoomAndTilt.twoFingerGesture == "tilt") {
            var tiltXNew = centre.x * client.devicePixelRatio;
            var tiltYNew = centre.y * client.devicePixelRatio;
            var deltaX = 3 * (client.zoomAndTilt.tiltXOld - tiltXNew);
            var deltaY = 3 * (client.zoomAndTilt.tiltYOld - tiltYNew);
            getGesture({ type: "tilt", deltaX: deltaX, deltaY: deltaY });
            client.zoomAndTilt.tiltXOld = tiltXNew;
            client.zoomAndTilt.tiltYOld = tiltYNew;
        }
        else if (client.zoomAndTilt.twoFingerGesture == "pinch") {
            getGesture({ type: "pinch", scale: hypot / client.zoomAndTilt.pinchHypot, deltaX: client.zoomAndTilt.pinchX, deltaY: client.zoomAndTilt.pinchY });
            if (twisted && !client.zoomAndTilt.twoFingerRotation) {
                // The rotation starts from here, so the board does not jump by the threshold
                client.zoomAndTilt.twoFingerRotation = true;
                client.zoomAndTilt.fingersAngleOld = fingersAngle;
            }
            if (client.zoomAndTilt.twoFingerRotation) {
                // Screen y points down, so turning the fingers clockwise lowers the angle
                const turn = getAngleDifference(fingersAngle, client.zoomAndTilt.fingersAngleOld);
                getGesture({ type: "rotate", angle: turn });
                client.zoomAndTilt.fingersAngleOld = fingersAngle;
            }
        }
    }
    else {
        resetGestures();
        if (clickTimeOut !== undefined && clickTimeOut !== null) {
            clearTimeout(clickTimeOut);
            clickTimeOut = null;
        }
    }
}
function getTouchStart(event) {
    event.preventDefault();
    client.chosenInputMethod = "touch";
    var xTS = event.changedTouches[0].clientX * client.devicePixelRatio;
    var yTS = event.changedTouches[0].clientY * client.devicePixelRatio;
    if (event.touches.length == 1 && Math.max(hardware.mouse.moveX, xTS) < 1.1 * Math.min(hardware.mouse.moveX, xTS) && Math.max(hardware.mouse.moveY, yTS) < 1.1 * Math.min(hardware.mouse.moveY, yTS) && Date.now() - hardware.mouse.downTime < doubleTouchTime && Date.now() - hardware.mouse.upTime < doubleTouchTime && !classicUI.pointInTrainSwitchInput(xTS, yTS) && !classicUI.pointInTransformerInput(xTS, yTS)) {
        resetGestures();
        if (clickTimeOut !== undefined && clickTimeOut !== null) {
            clearTimeout(clickTimeOut);
            clickTimeOut = null;
        }
        getGesture({ type: "doubletap", deltaX: xTS, deltaY: yTS });
    }
    else if (event.touches.length == 3) {
        resetGestures();
        if (clickTimeOut !== undefined && clickTimeOut !== null) {
            clearTimeout(clickTimeOut);
            clickTimeOut = null;
        }
        controlCenter.mouse.prepare = true;
    }
    else {
        resetGestures();
        if (event.touches.length > 1 && clickTimeOut !== undefined && clickTimeOut !== null) {
            clearTimeout(clickTimeOut);
            clickTimeOut = null;
        }
        if (event.touches.length == 2) {
            client.zoomAndTilt.fingersDistanceDown = getFingersDistance(event.touches);
            client.zoomAndTilt.fingersAngleDown = getFingersAngle(event.touches);
            client.zoomAndTilt.fingersCentreDown = getFingersCentre(event.touches);
            client.zoomAndTilt.twoFingerRotation = false;
        }
        hardware.lastInputTouch = hardware.mouse.downTime = Date.now();
        hardware.mouse.moveX = hardware.mouse.downX = xTS;
        hardware.mouse.moveY = hardware.mouse.downY = yTS;
        hardware.mouse.isHold = event.touches.length == 1 && !gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop;
        controlCenter.mouse.hold = event.touches.length == 1 && gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop;
    }
}
function getTouchEnd(event) {
    event.preventDefault();
    resetGestures();
    client.chosenInputMethod = "touch";
    if (event.touches.length == 1) {
        getGesture({ type: "pinchend" });
    }
    else if (event.touches.length == 0) {
        client.zoomAndTilt.twoFingerGesture = undefined;
        client.zoomAndTilt.twoFingerRotation = false;
        getGesture({ type: "pinchreset" });
    }
    hardware.mouse.upX = event.changedTouches[0].clientX * client.devicePixelRatio;
    hardware.mouse.upY = event.changedTouches[0].clientY * client.devicePixelRatio;
    hardware.mouse.upTime = Date.now();
    controlCenter.mouse.clickEvent = gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop;
    if (controlCenter.mouse.prepare && event.touches.length == 0) {
        if (!controlCenter.showCarCenter && gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop && (client.zoomAndTilt.realScale == 1 || gui.three)) {
            controlCenter.showCarCenter = true;
            notify("#canvas-notifier", getString("appScreenCarControlCenterTitle"), NotificationPriority.Low, 1000, null, null, getNotificationSpace());
            controlCenter.mouse.clickEvent = controlCenter.mouse.hold = controlCenter.mouse.prepare = false;
        }
        else {
            gui.controlCenter = !gui.controlCenter && !gui.konamiOverlay && !onlineConnection.stop && (client.zoomAndTilt.realScale == 1 || gui.three);
            if (gui.controlCenter) {
                notify("#canvas-notifier", getString("appScreenControlCenterTitle"), NotificationPriority.Low, 1000, null, null, getNotificationSpace());
            }
            controlCenter.mouse.clickEvent = controlCenter.mouse.hold = controlCenter.mouse.prepare = false;
        }
        if (gui.infoOverlay) {
            drawMenu("items-change");
        }
    }
}
function getTouchCancel(_event) {
    resetGestures();
    client.chosenInputMethod = "touch";
    hardware.keyboard.keysHold = [];
}
function onKeyDown(event) {
    if (!client.hidden && !hardware.mouse.out) {
        if (!hardware.keyboard.keysHold[event.key]) {
            hardware.keyboard.keysHold[event.key] = {};
        }
        hardware.keyboard.keysHold[event.key].active = true;
        hardware.keyboard.keysHold[event.key].ctrlKey = event.ctrlKey;
        hardware.keyboard.keysHold[event.key].shiftKey = event.shiftKey;
    }
    if (event.key == "Tab" || event.key == "Enter") {
        event.preventDefault();
    }
    if (event.ctrlKey) {
        if (event.key == "0" && client.zoomAndTilt.realScale > 1) {
            event.preventDefault();
            getGesture({ type: "doubletap", deltaX: client.zoomAndTilt.pinchX, deltaY: client.zoomAndTilt.pinchY });
        }
        else if (event.key == "+" || event.key == "-") {
            event.preventDefault();
            if (client.zoomAndTilt.realScale < client.zoomAndTilt.maxScale || event.key == "-") {
                if (typeof client.zoomAndTilt.pinchHypot == "undefined") {
                    var deltaX = hardware.mouse.moveX;
                    var deltaY = hardware.mouse.moveY;
                    if (client.zoomAndTilt.realScale == 1) {
                        getGesture({ type: "pinchinit", deltaX: deltaX, deltaY: deltaY, pinchOHypot: client.zoomAndTilt.realScale });
                    }
                    else {
                        getGesture({ type: "pinchoffset", deltaX: deltaX, deltaY: deltaY, pinchOHypot: client.zoomAndTilt.realScale });
                    }
                }
                var hypot = client.zoomAndTilt.realScale;
                if (event.key == "+") {
                    hypot *= client.zoomAndTilt.minScale;
                }
                else {
                    hypot /= client.zoomAndTilt.minScale;
                }
                getGesture({ type: "pinch", scale: hypot / client.zoomAndTilt.pinchHypot, deltaX: client.zoomAndTilt.pinchX, deltaY: client.zoomAndTilt.pinchY });
            }
        }
    }
    else if (event.target.tagName != "INPUT" && event.target.tagName != "TEXTAREA") {
        if (event.key == "/" && !gui.sidebarRight && !gui.textControl && !gui.konamiOverlay) {
            event.preventDefault();
            gui.textControl = true;
            drawMenu("hide-outer");
            textControl.elements.output.textContent = textControl.execute();
            textControl.elements.root.style.display = "block";
            textControl.elements.input.focus();
        }
        else if (event.key == " " && !gui.konamiOverlay) {
            event.preventDefault();
            menus.options?.elements?.view3DToggle?.click();
        }
        else if (event.key == "-" && !gui.konamiOverlay) {
            event.preventDefault();
            menus.options?.elements?.controlCenterTrains?.click();
        }
        else if (event.key == "_" && !gui.konamiOverlay) {
            event.preventDefault();
            menus.options?.elements?.controlCenterCars?.click();
        }
        else if (event.key == "c" && gui.three && !gui.konamiOverlay) {
            event.preventDefault();
            menus.options?.elements?.view3DCameraSwitcherForwards?.click();
        }
        else if (event.key == "C" && gui.three && !gui.konamiOverlay) {
            event.preventDefault();
            menus.options?.elements?.view3DCameraSwitcherBackwards?.click();
        }
        else if ((event.key == "ArrowUp" && (konamiState === 0 || konamiState == 1)) || (event.key == "ArrowDown" && (konamiState == 2 || konamiState == 3)) || (event.key == "ArrowLeft" && (konamiState == 4 || konamiState == 6)) || (event.key == "ArrowRight" && (konamiState == 5 || konamiState == 7)) || (event.key == "b" && konamiState == 8)) {
            if (konamiTimeOut !== undefined && konamiTimeOut !== null) {
                clearTimeout(konamiTimeOut);
            }
            konamiState++;
            konamiTimeOut = setTimeout(function () {
                konamiState = 0;
            }, 500);
        }
        else if (event.key == "a" && konamiState == 9) {
            if (konamiTimeOut !== undefined && konamiTimeOut !== null) {
                clearTimeout(konamiTimeOut);
            }
            konamiState = -1;
            gui.konamiOverlay = true;
            drawBackground();
            background3D.animateBehind(true);
        }
        else if (konamiState < 0 && (event.key == "Enter" || event.key == "a" || event.key == "b")) {
            konamiState = konamiState > -2 ? --konamiState : 0;
            gui.konamiOverlay = false;
            if (konamiState == 0) {
                drawBackground();
                background3D.animateBehind(true);
                // The tilt returns within its limits, which hold again
                applyZoomAndTilt();
            }
        }
        else if (konamiState > 0) {
            if (konamiTimeOut !== undefined && konamiTimeOut !== null) {
                clearTimeout(konamiTimeOut);
            }
            konamiState = 0;
        }
    }
}
function onKeyUp(event) {
    if (event.key == "Control") {
        getGesture({ type: "pinchend" });
        getGesture({ type: "pinchreset" });
    }
    if (!hardware.keyboard.keysHold[event.key]) {
        hardware.keyboard.keysHold[event.key] = {};
    }
    hardware.keyboard.keysHold[event.key].active = false;
    hardware.keyboard.keysHold[event.key].ctrlKey = false;
    hardware.keyboard.keysHold[event.key].shiftKey = false;
}
function preventKeyZoomDuringLoad(event) {
    if (event.key == "Escape" || (event.ctrlKey && (event.key == "+" || event.key == "-" || event.key == "0"))) {
        event.preventDefault();
    }
}
/*******************************************
 *               Classic UI                *
 ******************************************/
function calcClassicUIElements() {
    function realWidth(angle, width, height) {
        return Math.abs(Math.sin(angle)) * height + Math.abs(Math.cos(angle)) * width;
    }
    function realHeight(angle, width, height) {
        return Math.abs(Math.sin(angle)) * width + Math.abs(Math.cos(angle)) * height;
    }
    var fac = menus.small ? 0.042 : 0.059;
    classicUI.trainSwitch.width = fac * background.width;
    classicUI.trainSwitch.height = fac * (pics[classicUI.trainSwitch.src].height * (background.width / pics[classicUI.trainSwitch.src].width));
    if (menus.small) {
        fac = 0.07;
        classicUI.transformer.width = fac * background.width;
        classicUI.transformer.height = fac * (pics[classicUI.transformer.src].height * (background.width / pics[classicUI.transformer.src].width));
    }
    else {
        classicUI.transformer.height = Math.max(3 * menus.outerContainer.height * client.devicePixelRatio, background.height / 5);
        classicUI.transformer.width = (classicUI.transformer.height / pics[classicUI.transformer.src].height) * pics[classicUI.transformer.src].width;
        var i = 0;
        while (i < 100 && (realHeight(classicUI.transformer.angle, classicUI.transformer.width, classicUI.transformer.height) - menus.outerContainer.height * client.devicePixelRatio > background.height / 5 || realWidth(classicUI.transformer.angle, classicUI.transformer.width, classicUI.transformer.height) > background.width / 5)) {
            classicUI.transformer.height *= 0.9;
            classicUI.transformer.width = (classicUI.transformer.height / pics[classicUI.transformer.src].height) * pics[classicUI.transformer.src].width;
            i++;
        }
    }
    fac = 0.7;
    classicUI.transformer.wheelInput.width = classicUI.transformer.wheelInput.height = fac * classicUI.transformer.width;
    fac = 0.17;
    classicUI.transformer.directionInput.width = fac * classicUI.transformer.width;
    classicUI.transformer.directionInput.height = fac * (pics[classicUI.transformer.directionInput.srcStandardDirection].height * (classicUI.transformer.width / pics[classicUI.transformer.directionInput.srcStandardDirection].width));
    if (menus.small) {
        classicUI.trainSwitch.angle = 0;
        classicUI.trainSwitch.x = background.x + background.width / 99;
        classicUI.trainSwitch.y = background.y + background.height / 1.175;
        classicUI.transformer.x = background.x + background.width / 1.1;
        classicUI.transformer.y = background.y + background.height / 1.4;
    }
    else {
        classicUI.trainSwitch.angle = -classicUI.transformer.angle;
        classicUI.trainSwitch.x = background.x + (realWidth(classicUI.trainSwitch.angle, classicUI.trainSwitch.width, classicUI.trainSwitch.height) - classicUI.trainSwitch.width) / 2;
        classicUI.trainSwitch.y = background.y + background.height / 1.1;
        classicUI.transformer.x = background.x + background.width - classicUI.transformer.width - (realWidth(classicUI.transformer.angle, classicUI.transformer.width, classicUI.transformer.height) - classicUI.transformer.width) / 2;
        classicUI.transformer.y = background.y + background.height + menus.outerContainer.height * client.devicePixelRatio - classicUI.transformer.height - (realHeight(classicUI.transformer.angle, classicUI.transformer.width, classicUI.transformer.height) - classicUI.transformer.height) / 2;
        if (classicUI.transformer.y > background.y + background.height) {
            classicUI.transformer.y = background.y + background.height;
        }
    }
    classicUI.transformer.wheelInput.diffY = classicUI.transformer.height / 6;
    classicUI.transformer.directionInput.diffX = classicUI.transformer.width * 0.46 - classicUI.transformer.directionInput.width;
    classicUI.transformer.directionInput.diffY = classicUI.transformer.height * 0.46 - classicUI.transformer.directionInput.height;
    context.textBaseline = "middle";
    var longestName = 0;
    for (var i = 1; i < trains.length; i++) {
        if (getString(["appScreenTrainNames", i]).length > getString(["appScreenTrainNames", longestName]).length) {
            longestName = i;
        }
    }
    var heightMultiply = 1.6;
    var widthMultiply = 1.2;
    var wantedWidth = ((menus.small ? 0.35 : 0.9) * background.width) / 4 / widthMultiply;
    var tempFont = measureFontSize(getString(["appScreenTrainNames", longestName]), classicUI.trainSwitch.selectedTrainDisplay.fontFamily, wantedWidth / getString(["appScreenTrainNames", longestName]).length, wantedWidth, 3, background.width * 0.004);
    var tempFontSize = menus.small ? getFontSize(tempFont, "px") : Math.min((0.9 * menus.outerContainer.height * client.devicePixelRatio) / heightMultiply, getFontSize(tempFont, "px"));
    var currentSelectedTrainDisplayVisible = getSetting("alwaysShowSelectedTrain") && tempFontSize >= 7;
    if (classicUI.trainSwitch.selectedTrainDisplay.visible != currentSelectedTrainDisplayVisible) {
        classicUI.trainSwitch.selectedTrainDisplay.visible = currentSelectedTrainDisplayVisible;
        if (gui.infoOverlay) {
            drawMenu("items-change");
        }
    }
    classicUI.trainSwitch.selectedTrainDisplay.font = tempFontSize + "px " + classicUI.trainSwitch.selectedTrainDisplay.fontFamily;
    context.font = classicUI.trainSwitch.selectedTrainDisplay.font;
    classicUI.trainSwitch.selectedTrainDisplay.width = widthMultiply * context.measureText(getString(["appScreenTrainNames", longestName])).width;
    classicUI.trainSwitch.selectedTrainDisplay.height = heightMultiply * getFontSize(classicUI.trainSwitch.selectedTrainDisplay.font, "px");
    classicUI.trainSwitch.selectedTrainDisplay.x = (menus.small ? classicUI.trainSwitch.width : 0) + classicUI.trainSwitch.x;
    classicUI.trainSwitch.selectedTrainDisplay.y = menus.small ? classicUI.trainSwitch.y + classicUI.trainSwitch.height - classicUI.trainSwitch.selectedTrainDisplay.height * 1.3 : background.y + background.height + (menus.outerContainer.height * client.devicePixelRatio - classicUI.trainSwitch.selectedTrainDisplay.height) / 2;
    if (!menus.small && classicUI.trainSwitch.selectedTrainDisplay.visible) {
        classicUI.trainSwitch.y = classicUI.trainSwitch.selectedTrainDisplay.y - classicUI.trainSwitch.height * 0.9;
        var i = 0;
        while (i < 100 && classicUI.trainSwitch.height - (classicUI.trainSwitch.height - (background.y + background.height - classicUI.trainSwitch.y)) < background.height / 8) {
            classicUI.trainSwitch.height *= 1.1;
            classicUI.trainSwitch.width *= 1.1;
            classicUI.trainSwitch.y = classicUI.trainSwitch.selectedTrainDisplay.y - classicUI.trainSwitch.height * 0.9;
            i++;
        }
    }
    else if (!menus.small) {
        classicUI.trainSwitch.height = classicUI.transformer.height;
        classicUI.trainSwitch.width = pics[classicUI.trainSwitch.src].width * (classicUI.trainSwitch.height / pics[classicUI.trainSwitch.src].height);
        classicUI.trainSwitch.y = classicUI.transformer.y;
    }
}
/*******************************************
 *             Control Center              *
 ******************************************/
function calcControlCenter() {
    controlCenter.translateOffset = background.width / 100;
    controlCenter.maxTextWidth = (background.width - 2 * controlCenter.translateOffset) / 2;
    controlCenter.maxTextHeight = background.height - 2 * controlCenter.translateOffset;
    if (controlCenter.fontSizes == undefined) {
        controlCenter.fontSizes = {};
    }
    if (controlCenter.fontSizes.trainSizes == undefined) {
        controlCenter.fontSizes.trainSizes = {};
    }
    if (controlCenter.fontSizes.trainSizes.trainNames == undefined) {
        controlCenter.fontSizes.trainSizes.trainNames = [];
    }
    if (controlCenter.fontSizes.trainSizes.trainNamesLength == undefined) {
        controlCenter.fontSizes.trainSizes.trainNamesLength = [];
    }
    contextForeground.save();
    controlCenter.fontSizes.closeTextHeight = Math.min(controlCenter.maxTextWidth / 12, getFontSize(measureFontSize(getString("generalClose", "", "upper"), controlCenter.fontFamily, controlCenter.maxTextWidth / 12, controlCenter.maxTextHeight, 5, 1.2), "px"));
    controlCenter.fontSizes.trainSizes.speedTextHeight = Math.min((0.5 * controlCenter.maxTextHeight) / trains.length, getFontSize(measureFontSize(getString("appScreenControlCenterSpeedOff"), controlCenter.fontFamily, (0.5 * (controlCenter.maxTextWidth * 0.5)) / getString("appScreenControlCenterSpeedOff").length, 0.5 * (controlCenter.maxTextWidth * 0.5), 5, 1.2), "px"));
    var cText;
    for (var cTrain = 0; cTrain < trains.length; cTrain++) {
        cText = getString(["appScreenTrainNames", cTrain]);
        controlCenter.fontSizes.trainSizes.trainNames[cTrain] = Math.min((0.625 * controlCenter.maxTextHeight) / trains.length, getFontSize(measureFontSize(cText, controlCenter.fontFamily, (0.625 * controlCenter.maxTextWidth) / cText.length, 0.625 * controlCenter.maxTextWidth, 5, 1.2), "px"));
        contextForeground.font = controlCenter.fontSizes.trainSizes.trainNames[cTrain] + "px " + controlCenter.fontFamily;
        controlCenter.fontSizes.trainSizes.trainNamesLength[cTrain] = contextForeground.measureText(cText).width;
    }
    if (controlCenter.fontSizes.carSizes == undefined) {
        controlCenter.fontSizes.carSizes = {};
    }
    if (controlCenter.fontSizes.carSizes.init == undefined) {
        controlCenter.fontSizes.carSizes.init = {};
    }
    if (controlCenter.fontSizes.carSizes.init.carNames == undefined) {
        controlCenter.fontSizes.carSizes.init.carNames = [];
    }
    if (controlCenter.fontSizes.carSizes.init.carNamesLength == undefined) {
        controlCenter.fontSizes.carSizes.init.carNamesLength = [];
    }
    if (controlCenter.fontSizes.carSizes.manual == undefined) {
        controlCenter.fontSizes.carSizes.manual = {};
    }
    if (controlCenter.fontSizes.carSizes.manual.carNames == undefined) {
        controlCenter.fontSizes.carSizes.manual.carNames = [];
    }
    if (controlCenter.fontSizes.carSizes.manual.carNamesLength == undefined) {
        controlCenter.fontSizes.carSizes.manual.carNamesLength = [];
    }
    if (controlCenter.fontSizes.carSizes.auto == undefined) {
        controlCenter.fontSizes.carSizes.auto = {};
    }
    cText = getString("appScreenCarControlCenterAutoModeActivate");
    controlCenter.fontSizes.carSizes.init.autoModeActivate = Math.min((0.5 * controlCenter.maxTextHeight) / cars.length, getFontSize(measureFontSize(cText, controlCenter.fontFamily, (1.5 * controlCenter.maxTextWidth) / cText.length, 1.5 * controlCenter.maxTextWidth, 5, 1.2), "px"));
    contextForeground.font = controlCenter.fontSizes.carSizes.init.autoModeActivate + "px " + controlCenter.fontFamily;
    controlCenter.fontSizes.carSizes.init.autoModeActivateLength = contextForeground.measureText(cText).width;
    for (var cCar = 0; cCar < cars.length; cCar++) {
        cText = formatJSString(getString("appScreenCarControlCenterStartCar"), getString(["appScreenCarNames", cCar]));
        controlCenter.fontSizes.carSizes.init.carNames[cCar] = Math.min((0.5 * controlCenter.maxTextHeight) / cars.length, getFontSize(measureFontSize(cText, controlCenter.fontFamily, (1.5 * controlCenter.maxTextWidth) / cText.length, 1.5 * controlCenter.maxTextWidth, 5, 1.2), "px"));
        contextForeground.font = controlCenter.fontSizes.carSizes.init.carNames[cCar] + "px " + controlCenter.fontFamily;
        controlCenter.fontSizes.carSizes.init.carNamesLength[cCar] = contextForeground.measureText(cText).width;
        cText = formatJSString(getString(["appScreenCarNames", cCar]));
        controlCenter.fontSizes.carSizes.manual.carNames[cCar] = Math.min((0.625 * controlCenter.maxTextHeight) / cars.length, getFontSize(measureFontSize(cText, controlCenter.fontFamily, (0.625 * controlCenter.maxTextWidth) / cText.length, 0.625 * controlCenter.maxTextWidth, 5, 1.2), "px"));
        contextForeground.font = controlCenter.fontSizes.carSizes.manual.carNames[cCar] + "px " + controlCenter.fontFamily;
        controlCenter.fontSizes.carSizes.manual.carNamesLength[cCar] = contextForeground.measureText(cText).width;
    }
    cText = getString("appScreenCarControlCenterAutoModePause");
    controlCenter.fontSizes.carSizes.auto.pause = Math.min((0.625 * controlCenter.maxTextHeight) / 2, getFontSize(measureFontSize(cText, controlCenter.fontFamily, (0.625 * controlCenter.maxTextWidth) / cText.length, 0.625 * controlCenter.maxTextWidth, 5, 1.2), "px"));
    contextForeground.font = controlCenter.fontSizes.carSizes.auto.pause + "px " + controlCenter.fontFamily;
    controlCenter.fontSizes.carSizes.auto.pauseLength = contextForeground.measureText(cText).width;
    cText = getString("appScreenCarControlCenterAutoModeResume");
    controlCenter.fontSizes.carSizes.auto.resume = Math.min((0.625 * controlCenter.maxTextHeight) / 2, getFontSize(measureFontSize(cText, controlCenter.fontFamily, (0.625 * controlCenter.maxTextWidth) / cText.length, 0.625 * controlCenter.maxTextWidth, 5, 1.2), "px"));
    contextForeground.font = controlCenter.fontSizes.carSizes.auto.resume + "px " + controlCenter.fontFamily;
    controlCenter.fontSizes.carSizes.auto.resumeLength = contextForeground.measureText(cText).width;
    cText = getString("appScreenCarControlCenterAutoModeBackToRoot");
    controlCenter.fontSizes.carSizes.auto.backToRoot = Math.min((0.625 * controlCenter.maxTextHeight) / 2, getFontSize(measureFontSize(cText, controlCenter.fontFamily, (0.625 * controlCenter.maxTextWidth) / cText.length, 0.625 * controlCenter.maxTextWidth, 5, 1.2), "px"));
    contextForeground.font = controlCenter.fontSizes.carSizes.auto.backToRoot + "px " + controlCenter.fontFamily;
    controlCenter.fontSizes.carSizes.auto.backToRootLength = contextForeground.measureText(cText).width;
    contextForeground.restore();
}
/*******************************************
 *                  Resize                 *
 ******************************************/
function resizeCars(oldBg) {
    cars.forEach(function (car) {
        car.speed *= background.width / oldBg.width;
        car.width *= background.width / oldBg.width;
        car.height *= background.height / oldBg.height;
        car.x *= background.width / oldBg.width;
        car.y *= background.height / oldBg.height;
    });
}
function requestResize() {
    function resize() {
        if (modeSwitching) {
            return;
        }
        resized = true;
        if (currentMode == Modes.MULTIPLAYER) {
            if (multiplayerMode.resizedTimeout != undefined && multiplayerMode.resizedTimeout != null) {
                clearTimeout(multiplayerMode.resizedTimeout);
            }
            onlineConnection.resized = true;
        }
        // Zoom, rotation and tilt are kept
        resetGestures();
        oldBackground = copyJSObject(background);
        measureViewSpace();
        // The tilt follows from its angles, which fit any size
        client.zoomAndTilt.tiltX = (three.scene.rotation.y + 0.5) * client.width;
        client.zoomAndTilt.tiltY = (three.scene.rotation.x + 0.5) * client.height;
        calcMenusAndBackground("resize");
        three.renderer.setPixelRatio(client.devicePixelRatio);
        three.renderer.setSize(client.width, client.height);
        three.renderer.domElement.style.left = "0px";
        three.renderer.domElement.style.top = "0px";
        three.camera.aspect = client.width / client.height;
        three.camera.updateProjectionMatrix();
        three.soundCamera.aspect = client.width / client.height;
        three.soundCamera.updateProjectionMatrix();
        three.followCamera.aspect = client.width / client.height;
        three.followCamera.fov = Math.min(45, 45 / (client.width / client.height / 2));
        three.followCamera.updateProjectionMatrix();
        // The zoom stays on the same spot of the board
        client.zoomAndTilt.pinchX = background.x + (client.zoomAndTilt.pinchX - oldBackground.x) * (background.width / oldBackground.width);
        client.zoomAndTilt.pinchY = background.y + (client.zoomAndTilt.pinchY - oldBackground.y) * (background.height / oldBackground.height);
        client.zoomAndTilt.offsetX = (canvasGesture.width / 2 - client.zoomAndTilt.pinchX) * client.zoomAndTilt.realScale;
        client.zoomAndTilt.offsetY = (canvasGesture.height / 2 - client.zoomAndTilt.pinchY) * client.zoomAndTilt.realScale;
        applyZoomAndTilt();
        background3D.behind.width = client.width * client.devicePixelRatio;
        background3D.behind.height = client.height * client.devicePixelRatio;
        background3D.behind.style.width = client.width + "px";
        background3D.behind.style.height = client.height + "px";
        background3D.behind.style.left = "0px";
        background3D.behind.style.top = "0px";
        background3D.animateBehind(true);
        animateWorker.postMessage({ k: "resize", background: background, oldBackground: oldBackground });
        switchParams.set();
        carWays.forEach(function (way) {
            Object.keys(way).forEach(function (cType) {
                way[cType].forEach(function (point) {
                    point.x *= background.width / oldBackground.width;
                    point.y *= background.height / oldBackground.height;
                });
            });
        });
        resizeCars(oldBackground);
        taxOffice.params.fire.x *= background.width / oldBackground.width;
        taxOffice.params.fire.y *= background.height / oldBackground.height;
        taxOffice.params.fire.size *= background.width / oldBackground.width;
        taxOffice.params.smoke.x *= background.width / oldBackground.width;
        taxOffice.params.smoke.y *= background.height / oldBackground.height;
        taxOffice.params.smoke.size *= background.width / oldBackground.width;
        for (var i = 0; i < taxOffice.params.number; i++) {
            taxOffice.fire[i].x *= background.width / oldBackground.width;
            taxOffice.fire[i].y *= background.height / oldBackground.height;
            taxOffice.fire[i].size *= background.width / oldBackground.width;
            taxOffice.smoke[i].x *= background.width / oldBackground.width;
            taxOffice.smoke[i].y *= background.height / oldBackground.height;
            taxOffice.smoke[i].size *= background.width / oldBackground.width;
        }
        taxOffice.params.blueLights.cars.forEach(function (car) {
            car.x[0] *= background.width / oldBackground.width;
            car.x[1] *= background.width / oldBackground.width;
            car.y[0] *= background.height / oldBackground.height;
            car.y[1] *= background.height / oldBackground.height;
            car.size *= background.width / oldBackground.width;
        });
        calcClassicUIElements();
        calcControlCenter();
        three.followCamControls.recalc();
        if (background3D.flat?.resize)
            background3D.flat.resize();
        if (background3D.flatBehind?.resize)
            background3D.flatBehind.resize();
        if (background3D.three?.resize)
            background3D.three.resize();
        if (background3D.aquarium?.resize)
            background3D.aquarium.resize();
        if (background3D.burningBuilding?.resize)
            background3D.burningBuilding.resize();
        cars3D.forEach(function (car) {
            if (car.resize) {
                car.resize();
            }
        });
    }
    if (modeSwitching) {
        return;
    }
    if (resizeTimeout !== undefined && resizeTimeout !== null) {
        clearTimeout(resizeTimeout);
    }
    if (resized) {
        resizeTimeout = setTimeout(requestResize, 10);
    }
    else {
        resize();
        resizeTimeout = setTimeout(resize, 50);
    }
}
/*******************************************
 *             Draw  functions             *
 ******************************************/
function carCollisionCourse(input1, sendNotification, fixFac = undefined) {
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    var collision = false;
    var currentObject;
    var fac;
    if ((!carParams.autoModeOff && carParams.isBackToRoot) || (carParams.autoModeOff && (cars[input1].backToInit || cars[input1].backwardsState > 0))) {
        fac = -1;
    }
    else {
        fac = 1;
    }
    if (fixFac && Math.abs(fixFac) == 1) {
        fac = fixFac;
    }
    currentObject = cars[input1];
    var x1 = currentObject.x + (fac * Math.sin(Math.PI / 2 - currentObject.displayAngle) * currentObject.width) / 2 + (Math.cos(-Math.PI / 2 - currentObject.displayAngle) * currentObject.height) / 2;
    var x2 = currentObject.x + (fac * Math.sin(Math.PI / 2 - currentObject.displayAngle) * currentObject.width) / 2 - (Math.cos(-Math.PI / 2 - currentObject.displayAngle) * currentObject.height) / 2;
    var x3 = currentObject.x + (fac * Math.sin(Math.PI / 2 - currentObject.displayAngle) * currentObject.width) / 2;
    var y1 = currentObject.y + (fac * Math.cos(Math.PI / 2 - currentObject.displayAngle) * currentObject.width) / 2 - (Math.sin(-Math.PI / 2 - currentObject.displayAngle) * currentObject.height) / 2;
    var y2 = currentObject.y + (fac * Math.cos(Math.PI / 2 - currentObject.displayAngle) * currentObject.width) / 2 + (Math.sin(-Math.PI / 2 - currentObject.displayAngle) * currentObject.height) / 2;
    var y3 = currentObject.y + (fac * Math.cos(Math.PI / 2 - currentObject.displayAngle) * currentObject.width) / 2;
    if (APP_DATA.debug && debug.paint) {
        context.save();
        context.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvas.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvas.height) / 2 + client.zoomAndTilt.offsetY);
        context.fillRect(background.x + x1 - 3, background.y + y1 - 3, 6, 6);
        context.fillRect(background.x + x2 - 3, background.y + y2 - 3, 6, 6);
        context.fillRect(background.x + x3 - 3, background.y + y3 - 3, 6, 6);
        context.restore();
    }
    for (var i = 0; i < cars.length; i++) {
        if (input1 != i) {
            currentObject = cars[i];
            context.save();
            context.translate(currentObject.x, currentObject.y);
            context.rotate(currentObject.displayAngle);
            context.beginPath();
            context.rect(-currentObject.width / 2, -currentObject.height / 2, currentObject.width, currentObject.height);
            if (context.isPointInPath(x1, y1) || context.isPointInPath(x2, y2) || context.isPointInPath(x3, y3)) {
                if (sendNotification && cars[input1].move) {
                    notify("#canvas-notifier", formatJSString(getString("appScreenObjectHasCrashed", "."), getString(["appScreenCarNames", input1]), getString(["appScreenCarNames", i])), NotificationPriority.Default, 2000, null, null, getNotificationSpace());
                }
                collision = true;
                cars[input1].move = cars[input1].backToInit = false;
                cars[input1].backwardsState = 0;
            }
            context.restore();
        }
    }
    context.restore();
    return collision;
}
function setTaxOfficeParticles(i) {
    function randomAlphaColor(color) {
        return "rgba(" + color.red + "," + color.green + "," + color.blue + "," + color.alpha * Math.random() + ")";
    }
    taxOffice.fire[i] = {
        color: randomAlphaColor(Math.random() >= taxOffice.params.fire.color.probability ? taxOffice.params.fire.color.yellow : taxOffice.params.fire.color.red),
        x: Math.random() * taxOffice.params.fire.x,
        y: Math.random() * taxOffice.params.fire.y,
        size: Math.random() * taxOffice.params.fire.size
    };
    taxOffice.smoke[i] = {
        color: randomAlphaColor(taxOffice.params.smoke.color),
        x: Math.random() * taxOffice.params.smoke.x,
        y: Math.random() * taxOffice.params.smoke.y,
        size: Math.random() * taxOffice.params.smoke.size
    };
}
function drawObjects() {
    function setMaterialTransparent(mesh, opacity) {
        if (mesh.material && opacity && opacity >= 0 && opacity <= 1) {
            if (!mesh.material.opacityOriginal) {
                mesh.material.opacityOriginal = mesh.material.opacity;
            }
            const transparentOriginal = mesh.material.transparent;
            mesh.material.opacity = mesh.material.opacityOriginal * opacity;
            mesh.material.transparent = mesh.material.opacity < 1;
            mesh.material.needsUpdate = mesh.material.transparent != transparentOriginal;
        }
        if (mesh.children) {
            mesh.children.forEach(function (child) {
                setMaterialTransparent(child, opacity);
            });
        }
    }
    function drawTrains(input1) {
        function drawTrain(i) {
            const currentObject = i < 0 ? trains[input1] : trains[input1].cars[i];
            const currentContext = currentObject.front.z > 0 && currentObject.back.z > 0 ? context2 : context;
            const flickerDuration = 3;
            const flickerZoom = 1.01;
            if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 6 && !trains[input1].move && Math.random() > 0.7 && (i < 0 || i == trains[input1].cars.length - 1)) {
                currentContext.save();
                currentContext.translate(currentObject.x, currentObject.y);
                currentContext.rotate(currentObject.displayAngle);
                currentContext.strokeStyle = "rgba(255,255,224," + (client.isSmall ? 1 : 0.5) + ")";
                currentContext.lineWidth = client.isTiny ? 1 : 3;
                if (i == -1 && trains[input1].standardDirection) {
                    if (trains[input1].flickerFacFront == undefined) {
                        trains[input1].flickerFacFront = trainParams.flickerFac;
                    }
                    if (trains[input1].flickerFacFrontOffset == undefined) {
                        trains[input1].flickerFacFrontOffset = trainParams.flickerFacOffset;
                    }
                    currentContext.beginPath();
                    currentContext.moveTo(currentObject.width / trains[input1].flickerFacFront + background.width / 500, -currentObject.height / trains[input1].flickerFacFrontOffset);
                    currentContext.lineTo(currentObject.width / trains[input1].flickerFacFront, -currentObject.height / 4);
                    currentContext.moveTo(currentObject.width / trains[input1].flickerFacFront + background.width / 500, currentObject.height / trains[input1].flickerFacFrontOffset);
                    currentContext.lineTo(currentObject.width / trains[input1].flickerFacFront, currentObject.height / 4);
                    currentContext.stroke();
                    currentContext.closePath();
                }
                if (i == trains[input1].cars.length - 1 && !trains[input1].standardDirection) {
                    if (trains[input1].flickerFacBack == undefined) {
                        trains[input1].flickerFacBack = trainParams.flickerFac;
                    }
                    if (trains[input1].flickerFacBackOffset == undefined) {
                        trains[input1].flickerFacBackOffset = trainParams.flickerFacOffset;
                    }
                    currentContext.beginPath();
                    currentContext.moveTo(-currentObject.width / trains[input1].flickerFacBack - background.width / 500, -currentObject.height / trains[input1].flickerFacBackOffset);
                    currentContext.lineTo(-currentObject.width / trains[input1].flickerFacBack, -currentObject.height / 4);
                    currentContext.moveTo(-currentObject.width / trains[input1].flickerFacBack - background.width / 500, currentObject.height / trains[input1].flickerFacBackOffset);
                    currentContext.lineTo(-currentObject.width / trains[input1].flickerFacBack, currentObject.height / 4);
                    currentContext.stroke();
                    currentContext.closePath();
                }
                currentContext.restore();
            }
            if (currentObject.wheels?.front?.src2d && konamiState >= 0) {
                const wheelWidthFront = currentObject.width * (pics[currentObject.wheels.front.src2d].width / pics[currentObject.src].width);
                const wheelHeightFront = currentObject.height * (pics[currentObject.wheels.front.src2d].height / pics[currentObject.src].height);
                currentContext.save();
                currentContext.translate(currentObject.wheels.front.leftX, currentObject.wheels.front.leftY);
                if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 3 && (frameNo <= trains[input1].lastDirectionChange + flickerDuration || frameNo > trains[input1].lastDirectionChange + flickerDuration * 2)) {
                    var xMove = currentObject.wheels.moveX * (flickerZoom - 1);
                    var yMove = currentObject.wheels.moveY * (flickerZoom - 1);
                    currentContext.translate(xMove * Math.sin(Math.PI / 2 - currentObject.displayAngle) - yMove * Math.cos(-Math.PI / 2 - currentObject.displayAngle), xMove * Math.cos(Math.PI / 2 - currentObject.displayAngle) + yMove * Math.sin(-Math.PI / 2 - currentObject.displayAngle));
                }
                currentContext.rotate(currentObject.front.angle);
                if (currentObject.assetFlip) {
                    currentContext.scale(-1, 1);
                }
                if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 3 && (frameNo <= trains[input1].lastDirectionChange + flickerDuration || frameNo > trains[input1].lastDirectionChange + flickerDuration * 2)) {
                    currentContext.scale(flickerZoom, flickerZoom);
                }
                drawImage(pics[currentObject.wheels.front.src2d], -wheelWidthFront / 2, -wheelHeightFront / 2, wheelWidthFront, wheelHeightFront, currentContext);
                currentContext.restore();
                currentContext.save();
                currentContext.translate(currentObject.wheels.front.rightX, currentObject.wheels.front.rightY);
                if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 3 && (frameNo <= trains[input1].lastDirectionChange + flickerDuration || frameNo > trains[input1].lastDirectionChange + flickerDuration * 2)) {
                    var xMove = currentObject.wheels.moveX * (flickerZoom - 1);
                    var yMove = -currentObject.wheels.moveY * (flickerZoom - 1);
                    currentContext.translate(xMove * Math.sin(Math.PI / 2 - currentObject.displayAngle) - yMove * Math.cos(-Math.PI / 2 - currentObject.displayAngle), xMove * Math.cos(Math.PI / 2 - currentObject.displayAngle) + yMove * Math.sin(-Math.PI / 2 - currentObject.displayAngle));
                }
                currentContext.rotate(currentObject.front.angle);
                if (currentObject.assetFlip) {
                    currentContext.scale(-1, 1);
                }
                currentContext.scale(1, -1);
                if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 3 && (frameNo <= trains[input1].lastDirectionChange + flickerDuration || frameNo > trains[input1].lastDirectionChange + flickerDuration * 2)) {
                    currentContext.scale(flickerZoom, flickerZoom);
                }
                drawImage(pics[currentObject.wheels.front.src2d], -wheelWidthFront / 2, 0, wheelWidthFront, wheelHeightFront, currentContext);
                currentContext.restore();
            }
            if (currentObject.wheels?.back?.src2d && konamiState >= 0) {
                const wheelWidthBack = currentObject.width * (pics[currentObject.wheels.back.src2d].width / pics[currentObject.src].width);
                const wheelHeightBack = currentObject.height * (pics[currentObject.wheels.back.src2d].height / pics[currentObject.src].height);
                currentContext.save();
                currentContext.translate(currentObject.wheels.back.leftX, currentObject.wheels.back.leftY);
                if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 3 && (frameNo <= trains[input1].lastDirectionChange + flickerDuration || frameNo > trains[input1].lastDirectionChange + flickerDuration * 2)) {
                    var xMove = -currentObject.wheels.moveX * (flickerZoom - 1);
                    var yMove = currentObject.wheels.moveY * (flickerZoom - 1);
                    currentContext.translate(xMove * Math.sin(Math.PI / 2 - currentObject.displayAngle) - yMove * Math.cos(-Math.PI / 2 - currentObject.displayAngle), xMove * Math.cos(Math.PI / 2 - currentObject.displayAngle) + yMove * Math.sin(-Math.PI / 2 - currentObject.displayAngle));
                }
                currentContext.rotate(currentObject.back.angle);
                if (currentObject.assetFlip) {
                    currentContext.scale(-1, 1);
                }
                if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 3 && (frameNo <= trains[input1].lastDirectionChange + flickerDuration || frameNo > trains[input1].lastDirectionChange + flickerDuration * 2)) {
                    currentContext.scale(flickerZoom, flickerZoom);
                }
                drawImage(pics[currentObject.wheels.back.src2d], -wheelWidthBack / 2, -wheelHeightBack / 2, wheelWidthBack, wheelHeightBack, currentContext);
                currentContext.restore();
                currentContext.save();
                currentContext.translate(currentObject.wheels.back.rightX, currentObject.wheels.back.rightY);
                if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 3 && (frameNo <= trains[input1].lastDirectionChange + flickerDuration || frameNo > trains[input1].lastDirectionChange + flickerDuration * 2)) {
                    var xMove = -currentObject.wheels.moveX * (flickerZoom - 1);
                    var yMove = -currentObject.wheels.moveY * (flickerZoom - 1);
                    currentContext.translate(xMove * Math.sin(Math.PI / 2 - currentObject.displayAngle) - yMove * Math.cos(-Math.PI / 2 - currentObject.displayAngle), xMove * Math.cos(Math.PI / 2 - currentObject.displayAngle) + yMove * Math.sin(-Math.PI / 2 - currentObject.displayAngle));
                }
                currentContext.rotate(currentObject.back.angle);
                if (currentObject.assetFlip) {
                    currentContext.scale(-1, 1);
                }
                currentContext.scale(1, -1);
                if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 3 && (frameNo <= trains[input1].lastDirectionChange + flickerDuration || frameNo > trains[input1].lastDirectionChange + flickerDuration * 2)) {
                    currentContext.scale(flickerZoom, flickerZoom);
                }
                drawImage(pics[currentObject.wheels.back.src2d], -wheelWidthBack / 2, 0, wheelWidthBack, wheelHeightBack, currentContext);
                currentContext.restore();
            }
            currentContext.save();
            currentContext.translate(currentObject.x, currentObject.y);
            currentContext.rotate(currentObject.displayAngle);
            currentContext.save();
            if (currentObject.assetFlip) {
                currentContext.scale(-1, 1);
            }
            if (konamiState < 0) {
                currentContext.scale(-1, 1);
                currentContext.textAlign = "center";
                var icon = i == -1 || ("konamiUseTrainIcon" in currentObject && currentObject.konamiUseTrainIcon) ? getString(["appScreenTrainIcons", input1]) : getString("appScreenTrainCarIcon");
                currentContext.font = measureFontSize(icon, "sans-serif", 100, currentObject.width, 5, currentObject.width / 100);
                currentContext.fillStyle = "white";
                currentContext.scale(1, currentObject.height / getFontSize(currentContext.font, "px"));
                currentContext.fillText(icon, 0, 0);
            }
            else {
                if (frameNo <= trains[input1].lastDirectionChange + flickerDuration * 3 && (frameNo <= trains[input1].lastDirectionChange + flickerDuration || frameNo > trains[input1].lastDirectionChange + flickerDuration * 2)) {
                    currentContext.scale(flickerZoom, flickerZoom);
                }
                drawImage(pics[currentObject.src], -currentObject.width / 2, -currentObject.height / 2, currentObject.width, currentObject.height, currentContext);
            }
            currentContext.restore();
            if (gui.infoOverlay && i == -1 && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 1)) {
                contextForeground.save();
                contextForeground.translate(currentObject.x, currentObject.y);
                var textWidth = background.width / 100;
                contextForeground.beginPath();
                contextForeground.fillStyle = "#42bb20";
                contextForeground.strokeStyle = "darkgreen";
                contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                contextForeground.fill();
                contextForeground.stroke();
                contextForeground.font = measureFontSize("1", "monospace", 100, textWidth, 5, textWidth / 10);
                contextForeground.fillStyle = "black";
                contextForeground.textAlign = "center";
                contextForeground.textBaseline = "middle";
                var metrics = contextForeground.measureText("1");
                if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                    contextForeground.fillText("1", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                }
                else {
                    contextForeground.fillText("1", 0, 0);
                }
                contextForeground.restore();
            }
            currentContext.beginPath();
            currentContext.rect(-currentObject.width / 2, -currentObject.height / 2, currentObject.width, currentObject.height);
            if (currentContext.isPointInPath(hardware.mouse.moveX, hardware.mouse.moveY) && !hardware.mouse.isDrag) {
                hardware.mouse.cursor = "pointer";
            }
            if (currentContext.isPointInPath(hardware.mouse.moveX, hardware.mouse.moveY) && hardware.mouse.isHold) {
                inTrain = true;
                if (hardware.lastInputTouch < hardware.lastInputMouse) {
                    hardware.mouse.isHold = false;
                }
                if ((hardware.lastInputTouch < hardware.lastInputMouse && hardware.mouse.downTime - hardware.mouse.upTime > 0 && currentContext.isPointInPath(hardware.mouse.upX, hardware.mouse.upY) && currentContext.isPointInPath(hardware.mouse.downX, hardware.mouse.downY) && hardware.mouse.downTime - hardware.mouse.upTime < doubleClickTime && !hardware.mouse.lastClickDoubleClick) || (hardware.lastInputTouch > hardware.lastInputMouse && currentContext.isPointInPath(hardware.mouse.downX, hardware.mouse.downY) && Date.now() - hardware.mouse.downTime > longTouchTime)) {
                    if (clickTimeOut !== undefined && clickTimeOut !== null) {
                        clearTimeout(clickTimeOut);
                        clickTimeOut = null;
                    }
                    if (hardware.lastInputTouch > hardware.lastInputMouse) {
                        hardware.mouse.isHold = false;
                    }
                    else {
                        hardware.mouse.lastClickDoubleClick = true;
                    }
                    if (trains[input1].accelerationSpeed <= 0 && Math.abs(trains[input1].accelerationSpeed) < 0.2) {
                        trainActions.changeDirection(input1, true);
                    }
                }
                else {
                    if (clickTimeOut !== undefined && clickTimeOut !== null) {
                        clearTimeout(clickTimeOut);
                        clickTimeOut = null;
                    }
                    clickTimeOut = setTimeout(function () {
                        clickTimeOut = null;
                        if (hardware.lastInputTouch > hardware.lastInputMouse) {
                            hardware.mouse.isHold = false;
                        }
                        if (!trains[input1].crash) {
                            if (trains[input1].move && trains[input1].accelerationSpeed > 0) {
                                trainActions.stop(input1);
                            }
                            else {
                                trainActions.start(input1, 50);
                            }
                        }
                    }, hardware.lastInputTouch > hardware.lastInputMouse ? longTouchWaitTime : doubleClickWaitTime);
                }
            }
            currentContext.restore();
        }
        for (var i = -1; i < trains[input1].cars.length; i++) {
            drawTrain(i);
        }
    }
    function trainInTrackElement(state, isOnPart = (_bogie) => true) {
        // A track element (or the part of it isOnPart accepts) is shown while a train on it is partly hidden
        for (let i = 0; i < trains.length; i++) {
            const objects = [trains[i], ...trains[i].cars];
            if (objects.some((object) => [object.front, object.back].some((bogie) => bogie.state == state && isOnPart(bogie))) && objects.some((object) => object.opacity < 1)) {
                return true;
            }
        }
        return false;
    }
    function drawContinueTrackElement(group, points) {
        // Two rails along the track's points (background px, height z), each offset by half the track width perpendicular to the track:
        // a narrow strip, and a 1 px line along its middle that keeps the rail continuous where the strip is narrower than a pixel (far away or tilted)
        const halfTrackWidth = (trainParams.trackWidth / 2) * background.width;
        const halfRailWidth = (0.0009 * background.width) / 2;
        const normals = points.map(function (_point, k) {
            const before = points[Math.max(k - 1, 0)];
            const after = points[Math.min(k + 1, points.length - 1)];
            const length = Math.hypot(after.x - before.x, after.y - before.y);
            return { x: -(after.y - before.y) / length, y: (after.x - before.x) / length };
        });
        function toScene(point, k, offset) {
            const x = point.x + offset * normals[k].x;
            const y = point.y + offset * normals[k].y;
            return new THREE.Vector3(three.calcScale() * ((x - background.width / 2) / background.width) + three.calcPositionX(), three.calcScale() * (-(y - background.height / 2) / background.width) + three.calcPositionY(), (three.calcScale() * point.z) / background.width - background.width / 1000000);
        }
        for (const side of [-1, 1]) {
            const stripVertices = [];
            const lineVertices = [];
            points.forEach(function (point, k) {
                stripVertices.push(toScene(point, k, side * halfTrackWidth - halfRailWidth), toScene(point, k, side * halfTrackWidth + halfRailWidth));
                lineVertices.push(toScene(point, k, side * halfTrackWidth));
            });
            const indices = [];
            for (let k = 0; k < points.length - 1; k++) {
                indices.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
            }
            const stripGeometry = new THREE.BufferGeometry().setFromPoints(stripVertices);
            stripGeometry.setIndex(indices);
            group.add(new THREE.Mesh(stripGeometry, continueTrack3D.stripMaterial));
            group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lineVertices), continueTrack3D.lineMaterial));
        }
    }
    function drawContinueTrackLine(group, line) {
        drawContinueTrackElement(group, [new THREE.Vector3(line.x[0], line.y[0], line.z ? line.z[0] : 0), new THREE.Vector3(line.x[1], line.y[1], line.z ? line.z[1] : 0)]);
    }
    function drawContinueTrackCurve(group, curve) {
        const bezier = new THREE.CubicBezierCurve3(new THREE.Vector3(curve.x[0], curve.y[0], curve.z ? curve.z[0] : 0), new THREE.Vector3(curve.x[1], curve.y[1], curve.z ? curve.z[1] : 0), new THREE.Vector3(curve.x[2], curve.y[2], curve.z ? curve.z[2] : 0), new THREE.Vector3(curve.x[3], curve.y[3], curve.z ? curve.z[3] : 0));
        drawContinueTrackElement(group, bezier.getPoints(20));
    }
    function calcCars() {
        function calcCarsAutoMode() {
            function carAutoModeIsFutureCollision(i, k, stop = -1, j = 0) {
                context.save();
                context.setTransform(1, 0, 0, 1, 0, 0);
                var coll = false;
                var jmax = false;
                var m = j;
                var n = j;
                if (m >= points.angle[i].length - 1 || n >= points.angle[k].length - 1) {
                    m = n = j = points.angle[i].length - 1;
                    jmax = true;
                }
                if (stop > -1) {
                    m = stop == i ? 0 : m;
                    n = stop == k ? 0 : n;
                }
                else {
                    n = cCars[k].collStop ? 0 : n;
                }
                var sizeNo = 1.06;
                var x1 = points.x[i][m] + ((carParams.isBackToRoot ? -1 : 1) * Math.sin(Math.PI / 2 - points.angle[i][m]) * cCars[i].width) / 2 + (Math.cos(-Math.PI / 2 - points.angle[i][m]) * cCars[i].height) / 2;
                var x2 = points.x[i][m] + ((carParams.isBackToRoot ? -1 : 1) * Math.sin(Math.PI / 2 - points.angle[i][m]) * cCars[i].width) / 2 - (Math.cos(-Math.PI / 2 - points.angle[i][m]) * cCars[i].height) / 2;
                var x3 = points.x[i][m] + ((carParams.isBackToRoot ? -1 : 1) * Math.sin(Math.PI / 2 - points.angle[i][m]) * cCars[i].width) / 2;
                var y1 = points.y[i][m] + ((carParams.isBackToRoot ? -1 : 1) * Math.cos(Math.PI / 2 - points.angle[i][m]) * cCars[i].width) / 2 - (Math.sin(-Math.PI / 2 - points.angle[i][m]) * cCars[i].height) / 2;
                var y2 = points.y[i][m] + ((carParams.isBackToRoot ? -1 : 1) * Math.cos(Math.PI / 2 - points.angle[i][m]) * cCars[i].width) / 2 + (Math.sin(-Math.PI / 2 - points.angle[i][m]) * cCars[i].height) / 2;
                var y3 = points.y[i][m] + ((carParams.isBackToRoot ? -1 : 1) * Math.cos(Math.PI / 2 - points.angle[i][m]) * cCars[i].width) / 2;
                context.translate(points.x[k][n], points.y[k][n]);
                context.rotate(points.angle[k][n]);
                context.beginPath();
                context.rect((-sizeNo * cCars[k].width) / 2, (-sizeNo * cCars[carParams.thickestCar].height) / 2, sizeNo * cCars[k].width, sizeNo * cCars[carParams.thickestCar].height);
                if (context.isPointInPath(x1, y1) || context.isPointInPath(x2, y2) || context.isPointInPath(x3, y3)) {
                    coll = true;
                }
                context.restore();
                return coll ? j : jmax ? -1 : carAutoModeIsFutureCollision(i, k, stop, ++j);
            }
            if (carParams.autoModeInit) {
                for (var i = 0; i < cars.length; i++) {
                    cars[i].parking = false;
                }
                carParams.autoModeInit = false;
            }
            const points = { x: [], y: [], angle: [] };
            const arrLen = carParams.wayNo * 23;
            const abstrNo = Math.ceil(arrLen * 0.05);
            const cCars = copyJSObject(cars);
            for (var i = 0; i < cCars.length; i++) {
                cCars[i].move = false;
                cCars[i].backwardsState = 0;
                cCars[i].collStop = false;
                var counter = cCars[i].counter;
                var cAbstrNo = Math.round((cCars[i].speed / cCars[carParams.lowestSpeedNo].speed) * abstrNo);
                var countJ = 0;
                points.x[i] = [];
                points.y[i] = [];
                points.angle[i] = [];
                if (APP_DATA.debug && debug.paint) {
                    context.save();
                    context.beginPath();
                    context.strokeStyle = "rgb(" + Math.floor((i / carWays.length) * 255) + ",0,0)";
                    context.lineWidth = 1;
                    context.moveTo(background.x + carWays[i][cCars[i].cType][counter].x, background.y + carWays[i][cCars[i].cType][counter].y);
                }
                if (carParams.isBackToRoot) {
                    for (var j = arrLen - 1; j >= 0; j -= cAbstrNo) {
                        points.x[i][countJ] = carWays[i][cCars[i].cType][counter].x;
                        points.y[i][countJ] = carWays[i][cCars[i].cType][counter].y;
                        points.angle[i][countJ] = carWays[i][cCars[i].cType][counter].angle;
                        if (APP_DATA.debug && debug.paint) {
                            context.lineTo(background.x + points.x[i][countJ], background.y + points.y[i][countJ]);
                        }
                        countJ++;
                        if (cCars[i].cType == "normal" && counter - cAbstrNo < 0) {
                            cCars[i].cType = "start";
                        }
                        else if (cCars[i].cType == "start" && counter - cAbstrNo < cCars[i].startFrame) {
                            counter = cCars[i].startFrame;
                        }
                        counter = counter - cAbstrNo < 0 ? carWays[i][cCars[i].cType].length - 1 + (counter - cAbstrNo) : counter - cAbstrNo;
                    }
                }
                else {
                    for (var j = 0; j < arrLen; j += cAbstrNo) {
                        points.x[i][countJ] = carWays[i][cCars[i].cType][counter].x;
                        points.y[i][countJ] = carWays[i][cCars[i].cType][counter].y;
                        points.angle[i][countJ] = carWays[i][cCars[i].cType][counter].angle;
                        if (APP_DATA.debug && debug.paint) {
                            context.lineTo(background.x + points.x[i][countJ], background.y + points.y[i][countJ]);
                        }
                        countJ++;
                        if (cCars[i].cType == "start" && counter + cAbstrNo > carWays[i][cCars[i].cType].length - 1) {
                            cCars[i].cType = "normal";
                            counter = 0;
                        }
                        counter = counter + cAbstrNo > carWays[i][cCars[i].cType].length - 1 ? counter + cAbstrNo - (carWays[i][cCars[i].cType].length - 1) : counter + cAbstrNo;
                    }
                }
                if (APP_DATA.debug && debug.paint) {
                    context.stroke();
                    context.restore();
                }
                cCars[i].cType = cars[i].cType;
            }
            var change;
            var changeNum = 0;
            do {
                change = false;
                changeNum++;
                for (var i = 0; i < cCars.length; i++) {
                    for (var k = 0; k < cCars.length; k++) {
                        if (i != k && !cCars[i].collStop && !cCars[i].parking) {
                            cCars[i].collStopNo[k] = carAutoModeIsFutureCollision(i, k);
                        }
                    }
                }
                for (var i = 0; i < cCars.length; i++) {
                    for (var k = 0; k < cCars.length; k++) {
                        if (i != k && !cCars[i].collStop) {
                            var a = cCars[i].collStopNo[k] / cCars[i].speed;
                            var b = cCars[i].collStopNo[k] / cCars[k].speed;
                            var isA;
                            if (cars[i].collStopNo[k] == -2) {
                                isA = true;
                            }
                            else if (cars[k].collStopNo[i] == -2) {
                                isA = false;
                            }
                            else {
                                isA = a < b;
                            }
                            if (isA) {
                                if (carAutoModeIsFutureCollision(i, k, i) > -1) {
                                    isA = false;
                                }
                            }
                            else {
                                if (carAutoModeIsFutureCollision(k, i, k) > -1) {
                                    isA = true;
                                }
                            }
                            if (isA && cCars[k].collStopNo[i] > -2 && cCars[i].collStopNo[k] > -1) {
                                cCars[i].collStop = !cCars[k].parking;
                                cCars[i].collStopNo[k] = -2;
                                change = true;
                            }
                            else if (!isA && cCars[i].collStopNo[k] > -2 && cCars[k].collStopNo[i] > -1) {
                                cCars[k].collStop = !cCars[i].parking;
                                cCars[k].collStopNo[i] = -2;
                                change = true;
                            }
                        }
                    }
                }
            } while (change && changeNum < Math.pow(cCars.length, cCars.length));
            cars = cCars;
            for (var i = 0; i < cCars.length; i++) {
                for (var k = 0; k < cCars.length; k++) {
                    if (i != k && carCollisionCourse(i, false) && carCollisionCourse(k, false)) {
                        if (currentMode == Modes.DEMO) {
                            sessionStorage.removeItem("demoCars");
                            sessionStorage.removeItem("demoCarParams");
                            sessionStorage.removeItem("demoBg");
                        }
                        else {
                            notify("#canvas-notifier", getString("appScreenCarAutoModeCrash", "."), NotificationPriority.High, 5000, null, null, client.height);
                        }
                        carParams.autoModeOff = true;
                        carParams.autoModeRuns = false;
                    }
                }
            }
            var collStopQuantity = 0;
            cars.forEach(function (car) {
                if (car.collStop && car.cType == "normal") {
                    collStopQuantity++;
                }
            });
            if (collStopQuantity == cars.length) {
                if (currentMode == Modes.DEMO) {
                    sessionStorage.removeItem("demoCars");
                    sessionStorage.removeItem("demoCarParams");
                    sessionStorage.removeItem("demoBg");
                }
                else {
                    notify("#canvas-notifier", getString("appScreenCarAutoModeCrash", "."), NotificationPriority.High, 5000, null, null, client.height);
                }
                carParams.autoModeOff = true;
                carParams.autoModeRuns = false;
            }
        }
        function calcCar(input1) {
            var currentObject = cars[input1];
            carCollisionCourse(input1, true);
            if (carParams.autoModeRuns) {
                var counter = carParams.isBackToRoot ? (currentObject.counter - 1 < 0 ? carWays[input1][currentObject.cType].length - 1 : currentObject.counter - 1) : currentObject.counter + 1 > carWays[input1][currentObject.cType].length - 1 ? 0 : currentObject.counter + 1;
                if (!carParams.isBackToRoot && counter === 0 && currentObject.cType == "start") {
                    currentObject.cType = "normal";
                }
                else if (carParams.isBackToRoot && currentObject.cType == "normal" && (counter === 0 || carWays[input1][currentObject.cType][counter].shortcutToParking)) {
                    currentObject.counter = counter = carWays[input1].start.length - 1;
                    currentObject.cType = "start";
                }
                else if (carParams.isBackToRoot && counter <= currentObject.startFrame && currentObject.cType == "start") {
                    currentObject.parking = true;
                    currentObject.counter = counter = currentObject.startFrame;
                    var allParking = true;
                    Object.keys(cars).forEach(function (cCar) {
                        if (!cars[cCar].parking || cars[cCar].counter != cars[cCar].startFrame) {
                            allParking = false;
                        }
                    });
                    carParams.autoModeOff = carParams.init = allParking;
                    carParams.autoModeRuns = carParams.isBackToRoot = !allParking;
                }
                currentObject.counter = currentObject.collStop || currentObject.parking ? currentObject.counter : counter;
                currentObject.x = carWays[input1][currentObject.cType][currentObject.counter].x;
                currentObject.y = carWays[input1][currentObject.cType][currentObject.counter].y;
                currentObject.displayAngle = carWays[input1][currentObject.cType][currentObject.counter].angle;
            }
            else if (currentObject.move) {
                if (currentObject.cType == "start") {
                    currentObject.counter = currentObject.backToInit || currentObject.backwardsState > 0 ? (--currentObject.counter < cars[input1].startFrame ? cars[input1].startFrame : currentObject.counter) : ++currentObject.counter > carWays[input1].start.length - 1 ? 0 : currentObject.counter;
                    if (currentObject.counter === 0) {
                        currentObject.cType = "normal";
                    }
                    else if (currentObject.counter == currentObject.startFrame) {
                        currentObject.parking = true;
                        currentObject.backToInit = false;
                        currentObject.backwardsState = 0;
                        currentObject.move = false;
                        if (!carParams.autoModeInit) {
                            var allParking = true;
                            Object.keys(cars).forEach(function (cCar) {
                                if (!cars[cCar].parking || cars[cCar].counter != cars[cCar].startFrame) {
                                    allParking = false;
                                }
                            });
                            carParams.init = allParking;
                        }
                    }
                }
                else if (currentObject.cType == "normal") {
                    currentObject.counter = currentObject.backToInit || currentObject.backwardsState > 0 ? (--currentObject.counter < 0 ? carWays[input1].normal.length - 1 : currentObject.counter) : ++currentObject.counter > carWays[input1].normal.length - 1 ? 0 : currentObject.counter;
                    if (currentObject.backToInit && (currentObject.counter === 0 || carWays[input1][currentObject.cType][currentObject.counter].shortcutToParking)) {
                        currentObject.counter = carWays[input1].start.length - 1;
                        currentObject.cType = "start";
                    }
                }
                currentObject.backwardsState *= 1 - (currentObject.speed / background.width) * 100;
                if (currentObject.backwardsState <= 0.1 && currentObject.backwardsState > 0) {
                    currentObject.backwardsState = 0;
                    currentObject.move = false;
                }
                currentObject.x = carWays[input1][currentObject.cType][currentObject.counter].x;
                currentObject.y = carWays[input1][currentObject.cType][currentObject.counter].y;
                currentObject.displayAngle = carWays[input1][currentObject.cType][currentObject.counter].angle;
            }
            const isFront = (!carParams.autoModeOff && !carParams.isBackToRoot) || (carParams.autoModeOff && !currentObject.backToInit && (currentObject.backwardsState === undefined || currentObject.backwardsState === 0));
            currentObject.outerX = currentObject.x + Math.cos(currentObject.displayAngle) * ((currentObject.width * 1.05) / 2) * (isFront ? 1 : -1);
            currentObject.outerY = currentObject.y + Math.sin(currentObject.displayAngle) * ((currentObject.width * 1.05) / 2) * (isFront ? 1 : -1);
        }
        if ((carParams.autoModeRuns && frameNo % carParams.wayNo === 0) || carParams.autoModeInit) {
            calcCarsAutoMode();
        }
        for (var i = 0; i < cars.length; i++) {
            calcCar(i);
        }
    }
    function drawCar(input1) {
        var currentObject = cars[input1];
        context.save();
        context.translate(background.x, background.y);
        context.translate(currentObject.x, currentObject.y);
        context.rotate(currentObject.displayAngle);
        const flickerDuration = 4;
        if (konamiState < 0) {
            context.scale(-1, 1);
            context.textAlign = "center";
            var icon = getString(["appScreenCarIcons", input1]);
            context.font = measureFontSize(icon, "sans-serif", 100, currentObject.width, 5, currentObject.width / 100);
            context.fillStyle = "white";
            context.scale(1, currentObject.height / getFontSize(context.font, "px"));
            context.fillText(icon, 0, 0);
        }
        else if (frameNo <= currentObject.lastDirectionChange + flickerDuration * 3 && (frameNo <= currentObject.lastDirectionChange + flickerDuration || frameNo > currentObject.lastDirectionChange + flickerDuration * 2)) {
            drawImage(pics[currentObject.src], (-currentObject.width * 1.03) / 2, (-currentObject.height * 1.03) / 2, currentObject.width * 1.03, currentObject.height * 1.03);
        }
        else {
            drawImage(pics[currentObject.src], -currentObject.width / 2, -currentObject.height / 2, currentObject.width, currentObject.height);
        }
        context.beginPath();
        context.rect(-currentObject.width / 2, -currentObject.height / 2, currentObject.width, currentObject.height);
        if (context.isPointInPath(hardware.mouse.moveX, hardware.mouse.moveY) && !hardware.mouse.isDrag) {
            hardware.mouse.cursor = "pointer";
        }
        if (context.isPointInPath(hardware.mouse.moveX, hardware.mouse.moveY) && hardware.mouse.isHold) {
            if (hardware.lastInputTouch < hardware.lastInputMouse) {
                hardware.mouse.isHold = false;
            }
            if ((hardware.lastInputTouch < hardware.lastInputMouse && hardware.mouse.downTime - hardware.mouse.upTime > 0 && context.isPointInPath(hardware.mouse.upX, hardware.mouse.upY) && context.isPointInPath(hardware.mouse.downX, hardware.mouse.downY) && hardware.mouse.downTime - hardware.mouse.upTime < doubleClickTime && !hardware.mouse.lastClickDoubleClick) || (hardware.lastInputTouch > hardware.lastInputMouse && context.isPointInPath(hardware.mouse.downX, hardware.mouse.downY) && Date.now() - hardware.mouse.downTime > longTouchTime)) {
                if (clickTimeOut !== undefined && clickTimeOut !== null) {
                    clearTimeout(clickTimeOut);
                    clickTimeOut = null;
                }
                if (hardware.lastInputTouch > hardware.lastInputMouse) {
                    hardware.mouse.isHold = false;
                }
                else {
                    hardware.mouse.lastClickDoubleClick = true;
                }
                if (carParams.init) {
                    carActions.auto.start();
                }
                else if (carParams.autoModeOff && !currentObject.move && currentObject.backwardsState === 0) {
                    carActions.manual.backwards(input1);
                }
            }
            else {
                if (clickTimeOut !== undefined && clickTimeOut !== null) {
                    clearTimeout(clickTimeOut);
                    clickTimeOut = null;
                }
                clickTimeOut = setTimeout(function () {
                    clickTimeOut = null;
                    if (hardware.lastInputTouch > hardware.lastInputMouse) {
                        hardware.mouse.isHold = false;
                    }
                    if (!carCollisionCourse(input1, false)) {
                        if (carParams.autoModeRuns) {
                            carActions.auto.pause();
                        }
                        else if (carParams.init || carParams.autoModeOff) {
                            if (currentObject.move) {
                                carActions.manual.stop(input1);
                            }
                            else {
                                carActions.manual.start(input1);
                            }
                        }
                        else {
                            carActions.auto.resume();
                        }
                    }
                }, hardware.lastInputTouch > hardware.lastInputMouse ? longTouchWaitTime : doubleClickWaitTime);
            }
        }
        context.restore();
        if (!currentObject.parking && !currentObject.move && !carParams.autoModeRuns && !carParams.isBackToRoot && !carCollisionCourse(input1, false, -1)) {
            context.save();
            context.translate(background.x + carWays[input1].start[currentObject.startFrame].x, background.y + carWays[input1].start[currentObject.startFrame].y);
            context.rotate(carWays[input1].start[currentObject.startFrame].angle);
            context.beginPath();
            context.rect(-currentObject.width / 2, -currentObject.height / 2, currentObject.width, currentObject.height);
            if (context.isPointInPath(hardware.mouse.moveX, hardware.mouse.moveY) && !hardware.mouse.isDrag) {
                hardware.mouse.cursor = "pointer";
                if (hardware.mouse.isHold) {
                    if (clickTimeOut !== undefined && clickTimeOut !== null) {
                        clearTimeout(clickTimeOut);
                        clickTimeOut = null;
                    }
                    clickTimeOut = setTimeout(function () {
                        clickTimeOut = null;
                        hardware.mouse.isHold = false;
                        if (carParams.autoModeOff) {
                            carActions.manual.park(input1);
                        }
                        else {
                            carActions.auto.end();
                        }
                    }, hardware.lastInputTouch > hardware.lastInputMouse ? doubleTouchWaitTime : 0);
                }
            }
        }
        context.restore();
        if (APP_DATA.debug && debug.paint) {
            context.save();
            context.translate(background.x + currentObject.x, background.y + currentObject.y);
            context.rotate(currentObject.displayAngle);
            context.strokeRect(-currentObject.width / 2, -currentObject.height / 2, currentObject.width, currentObject.height);
            context.restore();
        }
        if (APP_DATA.debug && debug.paint && !carParams.autoModeRuns) {
            context.save();
            context.beginPath();
            context.strokeStyle = "rgb(" + Math.floor((input1 / carWays.length) * 255) + ",0,0)";
            context.lineWidth = 1;
            context.moveTo(background.x + carWays[input1][currentObject.cType][0].x, background.y + carWays[input1][currentObject.cType][0].y);
            for (var i = 1; i < carWays[input1][currentObject.cType].length; i += 10) {
                context.lineTo(background.x + carWays[input1][currentObject.cType][i].x, background.y + carWays[input1][currentObject.cType][i].y);
            }
            if (currentObject.cType == "normal") {
                context.lineTo(background.x + carWays[input1][currentObject.cType][0].x, background.y + carWays[input1][currentObject.cType][0].y);
            }
            context.stroke();
            context.restore();
        }
        if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 2)) {
            contextForeground.save();
            contextForeground.translate(background.x + currentObject.x, background.y + currentObject.y);
            var textWidth = background.width / 200;
            contextForeground.beginPath();
            contextForeground.fillStyle = "#42bb20";
            contextForeground.strokeStyle = "darkgreen";
            contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
            contextForeground.fill();
            contextForeground.stroke();
            contextForeground.font = measureFontSize("2", "monospace", 100, textWidth, 5, textWidth / 10);
            contextForeground.fillStyle = "black";
            contextForeground.textAlign = "center";
            contextForeground.textBaseline = "middle";
            var metrics = contextForeground.measureText("2");
            if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                contextForeground.fillText("2", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
            }
            else {
                contextForeground.fillText("2", 0, 0);
            }
            contextForeground.restore();
        }
    }
    function switchesLocate(angle, radius, style) {
        contextForeground.save();
        contextForeground.rotate(angle);
        contextForeground.beginPath();
        contextForeground.moveTo(0, 0);
        contextForeground.lineTo(radius + (konamiState < 0 ? Math.random() * 0.3 * radius : 0), radius + (konamiState < 0 ? Math.random() * 0.3 * radius : 0));
        contextForeground.lineWidth = background.width / 333;
        contextForeground.strokeStyle = style;
        contextForeground.stroke();
        contextForeground.restore();
    }
    function drawAquarium3D() {
        function avoidFishCollision() {
            var collision = true;
            while (collision) {
                collision = false;
                aquarium3D.fish.forEach((tFish) => {
                    aquarium3D.fish.forEach((oFish) => {
                        if ((tFish.x > oFish.x && tFish.x < oFish.x + oFish.width && tFish.y > oFish.y && tFish.y < oFish.y + oFish.height) || (tFish.x + tFish.width > oFish.x && tFish.x + tFish.width < oFish.x + oFish.width && tFish.y > oFish.y && tFish.y < oFish.y + oFish.height) || (tFish.x > oFish.x && tFish.x < oFish.x + oFish.width && tFish.y + tFish.height > oFish.y && tFish.y + tFish.height < oFish.y + oFish.height) || (tFish.x + tFish.width > oFish.x && tFish.x + tFish.width < oFish.x + oFish.width && tFish.y + tFish.height > oFish.y && tFish.y + tFish.height < oFish.y + oFish.height)) {
                            collision = true;
                            var newMove;
                            if (tFish.x > oFish.x) {
                                newMove = oFish.width + (Math.random() * tFish.width) / 200;
                                tFish.x += newMove;
                                tFish.speed += (newMove - tFish.speed) / 16;
                            }
                            else {
                                newMove = tFish.width + (Math.random() * oFish.width) / 200;
                                oFish.x += newMove;
                                oFish.speed += (newMove - oFish.speed) / 16;
                            }
                        }
                    });
                });
            }
        }
        contextAquarium.clearRect(0, 0, canvasAquarium.width, canvasAquarium.height);
        contextAquarium.setTransform(1, 0, 0, 1, 0, 0);
        if (pics[aquarium3D.backSrc].height / pics[aquarium3D.backSrc].width > canvasAquarium.height / canvasAquarium.width) {
            drawImage(pics[aquarium3D.backSrc], 0, (canvasAquarium.height - canvasAquarium.width * (pics[aquarium3D.backSrc].height / pics[aquarium3D.backSrc].width)) / 2, canvasAquarium.width, canvasAquarium.width * (pics[aquarium3D.backSrc].height / pics[aquarium3D.backSrc].width), contextAquarium);
        }
        else {
            drawImage(pics[aquarium3D.backSrc], (canvasAquarium.width - canvasAquarium.height * (pics[aquarium3D.backSrc].width / pics[aquarium3D.backSrc].height)) / 2, 0, canvasAquarium.height * (pics[aquarium3D.backSrc].width / pics[aquarium3D.backSrc].height), canvasAquarium.height, contextAquarium);
        }
        for (var i = 0; i < aquarium3D.fish.length; i++) {
            if (aquarium3D.fish[i].width == 0) {
                aquarium3D.fish[i].speed = canvasAquarium.width / 400 + (canvasAquarium.width * Math.random()) / 200;
                aquarium3D.fish[i].width = canvasAquarium.width * 0.06 + canvasAquarium.width * 0.02 * Math.random();
                aquarium3D.fish[i].height = aquarium3D.fish[i].width * (pics[aquarium3D.fish[i].src].height / pics[aquarium3D.fish[i].src].width);
                aquarium3D.fish[i].x = -aquarium3D.fish[i].width;
                aquarium3D.fish[i].y = (canvasAquarium.height - aquarium3D.fish[i].height) * Math.random();
            }
            else if (aquarium3D.fish[i].x >= canvasAquarium.width) {
                aquarium3D.fish[i].width = 0;
            }
            else {
                aquarium3D.fish[i].x += aquarium3D.fish[i].speed + (canvasAquarium.width * Math.random()) / 400;
            }
        }
        avoidFishCollision();
        for (var i = 0; i < aquarium3D.fish.length; i++) {
            drawImage(pics[aquarium3D.fish[i].src], aquarium3D.fish[i].x, aquarium3D.fish[i].y, aquarium3D.fish[i].width, aquarium3D.fish[i].height, contextAquarium);
        }
        return true;
    }
    function drawBurningBuilding3D() {
        var update = false;
        contextBurningBuilding.clearRect(0, 0, canvasBurningBuilding.width, canvasBurningBuilding.height);
        contextBurningBuilding.save();
        if (!burningBuilding3D.colorRedPosition || frameNo % 10 === 0) {
            update = true;
            burningBuilding3D.colorRedPosition = Math.random();
            contextBurningBuilding.rotate(Math.random() * Math.PI);
        }
        const gradient = contextBurningBuilding.createLinearGradient(0, 0, canvasBurningBuilding.width, canvasBurningBuilding.height);
        gradient.addColorStop(0, "black");
        gradient.addColorStop(burningBuilding3D.colorRedPosition, "darkRed");
        gradient.addColorStop(1, "black");
        contextBurningBuilding.fillStyle = gradient;
        contextBurningBuilding.fillRect(0, 0, canvasBurningBuilding.width, canvasBurningBuilding.height);
        contextBurningBuilding.restore();
        return update;
    }
    function adjustScaleX(x) {
        return ((canvasGesture.width * client.zoomAndTilt.realScale) / 2 - canvasGesture.width / 2) / client.zoomAndTilt.realScale + x / client.zoomAndTilt.realScale - client.zoomAndTilt.offsetX / client.zoomAndTilt.realScale;
    }
    function adjustScaleY(y) {
        return ((canvasGesture.height * client.zoomAndTilt.realScale) / 2 - canvasGesture.height / 2) / client.zoomAndTilt.realScale + y / client.zoomAndTilt.realScale - client.zoomAndTilt.offsetY / client.zoomAndTilt.realScale;
    }
    /////GENERAL/////
    if (modeSwitching) {
        return;
    }
    var startTime = Date.now();
    drawing = true;
    var lastClickDoubleClick = hardware.mouse.lastClickDoubleClick;
    var wasHold = hardware.mouse.isHold;
    frameNo++;
    if (frameNo % 1000000 === 0) {
        notify("#canvas-notifier", formatJSString(getString("appScreenAMillionFrames", "."), frameNo / 1000000), NotificationPriority.Default, 10000, null, null, getNotificationSpace());
    }
    if (client.zoomAndTilt.realScale != client.zoomAndTilt.realScaleOld || client.zoomAndTilt.offsetX != client.zoomAndTilt.offsetXOld || client.zoomAndTilt.offsetY != client.zoomAndTilt.offsetYOld) {
        client.zoomAndTilt.realScaleOld = client.zoomAndTilt.realScale;
        client.zoomAndTilt.offsetXOld = client.zoomAndTilt.offsetX;
        client.zoomAndTilt.offsetYOld = client.zoomAndTilt.offsetY;
        drawBackground();
        if (client.zoomAndTilt.realScale != 1) {
            drawMenu("hide-outer");
        }
        else if (!gui.textControl) {
            drawMenu("show");
        }
    }
    hardware.mouse.cursor = hardware.mouse.isDrag ? "move" : "default";
    canvasAquarium.style.display = "none";
    canvasBurningBuilding.style.display = "none";
    if (gui.three) {
        /////THREE.JS/////
        canvasGesture.style.display = "none";
        canvasBackground.style.display = "none";
        canvas.style.display = "none";
        canvas2.style.display = "none";
        canvasSemiForeground.style.display = "none";
        canvasMargins.style.display = "none";
        background3D.behind.style.display = "block";
        if (background3D.behindClone) {
            background3D.behindClone.style.display = "block";
        }
        three.renderer.domElement.style.display = "block";
        contextForeground.clearRect(0, 0, canvasForeground.width, canvasForeground.height);
        contextForeground.setTransform(1, 0, 0, 1, 0, 0);
        /////THREE.JS/Background/////
        if (three.cameraMode == ThreeCameraModes.BIRDS_EYE) {
            background3D.animateBehind();
        }
        if (getSetting("burnTheTaxOffice")) {
            if (background3D.aquarium?.canvas)
                background3D.aquarium.canvas.needsUpdate = drawAquarium3D();
            if (background3D.aquarium?.mesh)
                background3D.aquarium.mesh.visible = true;
            if (background3D.burningBuilding?.canvas)
                background3D.burningBuilding.canvas.needsUpdate = drawBurningBuilding3D();
            if (background3D.burningBuilding?.mesh)
                background3D.burningBuilding.mesh.visible = true;
        }
        else {
            if (background3D.aquarium?.mesh)
                background3D.aquarium.mesh.visible = false;
            if (background3D.burningBuilding?.mesh)
                background3D.burningBuilding.mesh.visible = false;
        }
    }
    else {
        canvasGesture.style.display = "";
        canvasBackground.style.display = "";
        canvas.style.display = "";
        canvas2.style.display = "";
        canvasSemiForeground.style.display = "";
        canvasMargins.style.display = APP_DATA.debug && debug.showHidden ? "none" : "";
        background3D.behind.style.display = "none";
        if (background3D.behindClone) {
            background3D.behindClone.style.display = "none";
        }
        three.renderer.domElement.style.display = "none";
        contextForeground.clearRect(0, 0, canvasForeground.width, canvasForeground.height);
        contextForeground.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasForeground.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasForeground.height) / 2 + client.zoomAndTilt.offsetY);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvas.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvas.height) / 2 + client.zoomAndTilt.offsetY);
        context2.clearRect(0, 0, canvas2.width, canvas2.height);
        context2.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvas2.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvas2.height) / 2 + client.zoomAndTilt.offsetY);
    }
    var deltaDiv = 80;
    if (client.zoomAndTilt.realScale > 1) {
        var deltaX = 0;
        var deltaY = 0;
        if (hardware.keyboard.keysHold["ArrowLeft"] && hardware.keyboard.keysHold["ArrowLeft"].active && !hardware.keyboard.keysHold["ArrowLeft"].ctrlKey && !hardware.keyboard.keysHold["ArrowLeft"].shiftKey) {
            deltaX += (canvasGesture.width * client.zoomAndTilt.realScale) / deltaDiv;
        }
        if (hardware.keyboard.keysHold["ArrowUp"] && hardware.keyboard.keysHold["ArrowUp"].active && !hardware.keyboard.keysHold["ArrowUp"].ctrlKey && !hardware.keyboard.keysHold["ArrowUp"].shiftKey) {
            deltaY += (canvasGesture.height * client.zoomAndTilt.realScale) / deltaDiv;
        }
        if (hardware.keyboard.keysHold["ArrowRight"] && hardware.keyboard.keysHold["ArrowRight"].active && !hardware.keyboard.keysHold["ArrowRight"].ctrlKey && !hardware.keyboard.keysHold["ArrowRight"].shiftKey) {
            deltaX -= (canvasGesture.width * client.zoomAndTilt.realScale) / deltaDiv;
        }
        if (hardware.keyboard.keysHold["ArrowDown"] && hardware.keyboard.keysHold["ArrowDown"].active && !hardware.keyboard.keysHold["ArrowDown"].ctrlKey && !hardware.keyboard.keysHold["ArrowDown"].shiftKey) {
            deltaY -= (canvasGesture.height * client.zoomAndTilt.realScale) / deltaDiv;
        }
        if (deltaX != 0 || deltaY != 0) {
            getGesture({ type: "swipe", deltaX: deltaX, deltaY: deltaY });
        }
    }
    var deltaX = 0;
    var deltaY = 0;
    if (hardware.keyboard.keysHold["ArrowLeft"] && hardware.keyboard.keysHold["ArrowLeft"].active && hardware.keyboard.keysHold["ArrowLeft"].ctrlKey && !hardware.keyboard.keysHold["ArrowLeft"].shiftKey) {
        deltaX += canvasGesture.width / deltaDiv;
    }
    if (hardware.keyboard.keysHold["ArrowUp"] && hardware.keyboard.keysHold["ArrowUp"].active && hardware.keyboard.keysHold["ArrowUp"].ctrlKey && !hardware.keyboard.keysHold["ArrowUp"].shiftKey) {
        deltaY += canvasGesture.height / deltaDiv;
    }
    if (hardware.keyboard.keysHold["ArrowRight"] && hardware.keyboard.keysHold["ArrowRight"].active && hardware.keyboard.keysHold["ArrowRight"].ctrlKey && !hardware.keyboard.keysHold["ArrowRight"].shiftKey) {
        deltaX -= canvasGesture.width / deltaDiv;
    }
    if (hardware.keyboard.keysHold["ArrowDown"] && hardware.keyboard.keysHold["ArrowDown"].active && hardware.keyboard.keysHold["ArrowDown"].ctrlKey && !hardware.keyboard.keysHold["ArrowDown"].shiftKey) {
        deltaY -= canvasGesture.height / deltaDiv;
    }
    if (deltaX != 0 || deltaY != 0) {
        getGesture({ type: "tilt", deltaX: deltaX, deltaY: deltaY });
    }
    var deltaAngle = 0;
    if (hardware.keyboard.keysHold["ArrowLeft"] && hardware.keyboard.keysHold["ArrowLeft"].active && hardware.keyboard.keysHold["ArrowLeft"].shiftKey) {
        deltaAngle += 1 / deltaDiv;
    }
    if (hardware.keyboard.keysHold["ArrowRight"] && hardware.keyboard.keysHold["ArrowRight"].active && hardware.keyboard.keysHold["ArrowRight"].shiftKey) {
        deltaAngle -= 1 / deltaDiv;
    }
    if (deltaAngle != 0) {
        getGesture({ type: "rotate", angle: deltaAngle });
    }
    /////CARS/////
    if (!onlineConnection.stop) {
        calcCars();
    }
    if (gui.three) {
        /////THREE.JS/////
        var raycasterActive = true;
        trains.forEach(function (train, i) {
            const flickerDuration = 3;
            if (trains3D[i] && trains3D[i].mesh) {
                const trainFrontHeight = (three.calcScale() * train.front.z) / background.width;
                const trainBackHeight = (three.calcScale() * train.back.z) / background.width;
                trains3D[i].mesh.position.set((three.calcScale() * (train.x - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(train.y - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].positionZ + (trainFrontHeight + trainBackHeight) / 2);
                if (trains3D[i].meshFront) {
                    trains3D[i].meshFront.left.position.set((three.calcScale() * (train.wheels.front.leftX - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(train.wheels.front.leftY - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].positionZ + trainFrontHeight);
                    trains3D[i].meshFront.right.position.set((three.calcScale() * (train.wheels.front.rightX - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(train.wheels.front.rightY - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].positionZ + trainFrontHeight);
                }
                if (trains3D[i].meshBack) {
                    trains3D[i].meshBack.left.position.set((three.calcScale() * (train.wheels.back.leftX - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(train.wheels.back.leftY - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].positionZ + trainBackHeight);
                    trains3D[i].meshBack.right.position.set((three.calcScale() * (train.wheels.back.rightX - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(train.wheels.back.rightY - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].positionZ + trainBackHeight);
                }
                if (frameNo <= train.lastDirectionChange + flickerDuration * 3) {
                    const flickerRandom = (trains3D[i].positionZ / 5) * Math.random();
                    if (frameNo <= train.lastDirectionChange + flickerDuration || frameNo > train.lastDirectionChange + flickerDuration * 2) {
                        trains3D[i].mesh.position.z += flickerRandom;
                        if (trains3D[i].meshFront) {
                            trains3D[i].meshFront.left.position.z += flickerRandom;
                            trains3D[i].meshFront.right.position.z += flickerRandom;
                        }
                        if (trains3D[i].meshBack) {
                            trains3D[i].meshBack.left.position.z += flickerRandom;
                            trains3D[i].meshBack.right.position.z += flickerRandom;
                        }
                    }
                    else {
                        trains3D[i].mesh.position.z -= flickerRandom;
                        if (trains3D[i].meshFront) {
                            trains3D[i].meshFront.left.position.z -= flickerRandom;
                            trains3D[i].meshFront.right.position.z -= flickerRandom;
                        }
                        if (trains3D[i].meshBack) {
                            trains3D[i].meshBack.left.position.z -= flickerRandom;
                            trains3D[i].meshBack.right.position.z -= flickerRandom;
                        }
                    }
                }
                /* UPDATE: v9.1.5 */
                trains3D[i].mesh.visible = true;
                /* END UPDATE: v9.1.5 */
                setMaterialTransparent(trains3D[i].mesh, train.opacity);
                trains3D[i].mesh.rotation.z = -train.displayAngle;
                // Tilt on gradients: rotate about the object's transverse axis after its direction
                trains3D[i].mesh.rotation.order = "ZYX";
                trains3D[i].mesh.rotation.y = -Math.atan2((train.front.z - train.back.z) / background.width, Math.hypot(train.front.x - train.back.x, train.front.y - train.back.y) / background.width);
                if (trains3D[i].meshFront) {
                    setMaterialTransparent(trains3D[i].meshFront.left, train.opacity);
                    setMaterialTransparent(trains3D[i].meshFront.right, train.opacity);
                    trains3D[i].meshFront.left.rotation.z = -train.front.angle;
                    trains3D[i].meshFront.right.rotation.z = -train.front.angle;
                }
                if (trains3D[i].meshBack) {
                    setMaterialTransparent(trains3D[i].meshBack.left, train.opacity);
                    setMaterialTransparent(trains3D[i].meshBack.right, train.opacity);
                    trains3D[i].meshBack.left.rotation.z = -train.back.angle;
                    trains3D[i].meshBack.right.rotation.z = -train.back.angle;
                }
            }
            train.cars.forEach(function (car, j) {
                if (trains3D[i].cars[j] && trains3D[i].cars[j].mesh) {
                    const carFrontHeight = (three.calcScale() * car.front.z) / background.width;
                    const carBackHeight = (three.calcScale() * car.back.z) / background.width;
                    trains3D[i].cars[j].mesh.position.set(three.calcScale() * ((car.x - background.x - background.width / 2) / background.width) + three.calcPositionX(), three.calcScale() * (-(car.y - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].cars[j].positionZ + (carFrontHeight + carBackHeight) / 2);
                    if (trains3D[i].cars[j].meshFront) {
                        trains3D[i].cars[j].meshFront.left.position.set((three.calcScale() * (car.wheels.front.leftX - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(car.wheels.front.leftY - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].cars[j].positionZ + carFrontHeight);
                        trains3D[i].cars[j].meshFront.right.position.set((three.calcScale() * (car.wheels.front.rightX - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(car.wheels.front.rightY - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].cars[j].positionZ + carFrontHeight);
                    }
                    if (trains3D[i].cars[j].meshBack) {
                        trains3D[i].cars[j].meshBack.left.position.set((three.calcScale() * (car.wheels.back.leftX - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(car.wheels.back.leftY - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].cars[j].positionZ + carBackHeight);
                        trains3D[i].cars[j].meshBack.right.position.set((three.calcScale() * (car.wheels.back.rightX - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(car.wheels.back.rightY - background.y - background.height / 2) / background.width) + three.calcPositionY(), trains3D[i].cars[j].positionZ + carBackHeight);
                    }
                    if (frameNo <= train.lastDirectionChange + flickerDuration * 3) {
                        const flickerRandom = (trains3D[i].cars[j].positionZ / 5) * Math.random();
                        if (frameNo <= train.lastDirectionChange + flickerDuration || frameNo > train.lastDirectionChange + flickerDuration * 2) {
                            trains3D[i].cars[j].mesh.position.z += flickerRandom;
                            if (trains3D[i].cars[j].meshFront) {
                                trains3D[i].cars[j].meshFront.left.position.z += flickerRandom;
                                trains3D[i].cars[j].meshFront.right.position.z += flickerRandom;
                            }
                            if (trains3D[i].cars[j].meshBack) {
                                trains3D[i].cars[j].meshBack.left.position.z += flickerRandom;
                                trains3D[i].cars[j].meshBack.right.position.z += flickerRandom;
                            }
                        }
                        else {
                            trains3D[i].cars[j].mesh.position.z -= flickerRandom;
                            if (trains3D[i].cars[j].meshFront) {
                                trains3D[i].cars[j].meshFront.left.position.z -= flickerRandom;
                                trains3D[i].cars[j].meshFront.right.position.z -= flickerRandom;
                            }
                            if (trains3D[i].cars[j].meshBack) {
                                trains3D[i].cars[j].meshBack.left.position.z -= flickerRandom;
                                trains3D[i].cars[j].meshBack.right.position.z -= flickerRandom;
                            }
                        }
                    }
                    /* UPDATE: v9.1.5 */
                    trains3D[i].cars[j].mesh.visible = true;
                    /* END UPDATE: v9.1.5 */
                    setMaterialTransparent(trains3D[i].cars[j].mesh, car.opacity);
                    trains3D[i].cars[j].mesh.rotation.z = -car.displayAngle;
                    trains3D[i].cars[j].mesh.rotation.order = "ZYX";
                    trains3D[i].cars[j].mesh.rotation.y = -Math.atan2((car.front.z - car.back.z) / background.width, Math.hypot(car.front.x - car.back.x, car.front.y - car.back.y) / background.width);
                    if (trains3D[i].cars[j].meshFront) {
                        setMaterialTransparent(trains3D[i].cars[j].meshFront.left, car.opacity);
                        setMaterialTransparent(trains3D[i].cars[j].meshFront.right, car.opacity);
                        trains3D[i].cars[j].meshFront.left.rotation.z = -car.front.angle;
                        trains3D[i].cars[j].meshFront.right.rotation.z = -car.front.angle;
                    }
                    if (trains3D[i].cars[j].meshBack) {
                        setMaterialTransparent(trains3D[i].cars[j].meshBack.left, car.opacity);
                        setMaterialTransparent(trains3D[i].cars[j].meshBack.right, car.opacity);
                        trains3D[i].cars[j].meshBack.left.rotation.z = -car.back.angle;
                        trains3D[i].cars[j].meshBack.right.rotation.z = -car.back.angle;
                    }
                }
            });
        });
        cars.forEach(function (car, i) {
            if (cars3D[i] && cars3D[i].mesh) {
                cars3D[i].mesh.position.set(three.calcScale() * ((car.x - background.width / 2) / background.width) + three.calcPositionX(), three.calcScale() * (-(car.y - background.height / 2) / background.width) + three.calcPositionY(), cars3D[i].positionZ);
                cars3D[i].mesh.rotation.z = -car.displayAngle;
            }
            if (currentMode != Modes.DEMO && cars3D[i] && cars3D[i].meshParkingLot) {
                cars3D[i].meshParkingLot.visible = !carParams.init && ((carParams.autoModeOff && cars[i].cType == "normal" && !cars[i].move) || (!carParams.autoModeOff && !carParams.autoModeRuns && !carParams.isBackToRoot));
                cars3D[i].meshParkingLot.material.color.setHex(carParams.autoModeOff ? cars[i].hexColor : "0xffeeef");
            }
        });
        if (three.cameraMode == ThreeCameraModes.FOLLOW_CAR) {
            if (typeof three.followObject != "number" || !Number.isInteger(three.followObject) || three.followObject < 0 || three.followObject > cars.length - 1) {
                three.followObject = currentMode == Modes.DEMO ? Math.floor(Math.random() * cars.length) : 0;
            }
            if ((!carParams.autoModeOff && carParams.isBackToRoot) || (carParams.autoModeOff && (cars[three.followObject].backToInit || cars[three.followObject].backwardsState > 0))) {
                background3D.animateBehind(false, (cars[three.followObject].displayAngle - Math.PI) / (2 * Math.PI));
            }
            else {
                background3D.animateBehind(false, cars[three.followObject].displayAngle / (2 * Math.PI));
            }
            three.followCamera.position.set(three.calcScale() * ((cars[three.followObject].outerX - background.width / 2) / background.width) + three.calcPositionX(), three.calcScale() * (-(cars[three.followObject].outerY - background.height / 2) / background.width) + three.calcPositionY(), cars3D[three.followObject].positionZ == undefined ? 0 : cars3D[three.followObject].positionZ);
            three.followCamera.rotation.set(0, 0, 0);
            three.followCamera.rotation.z = -cars[three.followObject].displayAngle;
            if ((!carParams.autoModeOff && carParams.isBackToRoot) || (carParams.autoModeOff && (cars[three.followObject].backToInit || cars[three.followObject].backwardsState > 0))) {
                three.followCamera.rotation.z += Math.PI;
            }
            var axis = new THREE.Vector3(0, 0, 1);
            var rad = -Math.PI / 2;
            three.followCamera.rotateOnAxis(axis, rad);
            var axis = new THREE.Vector3(1, 0, 0);
            var rad = Math.PI / 2;
            three.followCamera.rotateOnAxis(axis, rad);
            three.renderer.render(three.scene, three.followCamera);
            if (currentMode != Modes.DEMO && !gui.controlCenter && !gui.konamiOverlay && !multiplayerMode.waitingClock.visible) {
                contextForeground.save();
                contextForeground.translate(three.followCamControls.x, three.followCamControls.y + three.followCamControls.textSize);
                contextForeground.font = three.followCamControls.font;
                contextForeground.fillStyle = "white";
                if (carParams.init) {
                    contextForeground.fillText("motion_photos_auto", 0, 0);
                    contextForeground.fillText("power_settings_new", 0, three.followCamControls.padding + three.followCamControls.textSize);
                }
                else if (carParams.autoModeOff) {
                    contextForeground.fillText("power_settings_new", 0, 0);
                    if (!cars[three.followObject].move && !cars[three.followObject].parking) {
                        contextForeground.fillText("west", 0, three.followCamControls.padding + three.followCamControls.textSize);
                        contextForeground.fillText("cottage", 0, 2 * (three.followCamControls.padding + three.followCamControls.textSize));
                    }
                }
                else {
                    contextForeground.fillText("play_pause", 0, 0);
                    if (!carParams.isBackToRoot) {
                        contextForeground.fillText("cottage", 0, three.followCamControls.padding + three.followCamControls.textSize);
                    }
                }
                contextForeground.restore();
                if (hardware.mouse.moveX > three.followCamControls.x && hardware.mouse.moveY > three.followCamControls.y && hardware.mouse.moveX < three.followCamControls.x + three.followCamControls.width && hardware.mouse.moveY < three.followCamControls.y + three.followCamControls.textSize) {
                    raycasterActive = false;
                    hardware.mouse.cursor = "pointer";
                    if (hardware.mouse.isHold) {
                        if (carParams.init) {
                            carActions.auto.start();
                        }
                        else if (carParams.autoModeOff) {
                            if (cars[three.followObject].move) {
                                carActions.manual.stop(three.followObject);
                            }
                            else {
                                carActions.manual.start(three.followObject);
                            }
                        }
                        else {
                            if (carParams.autoModeRuns) {
                                carActions.auto.pause();
                            }
                            else {
                                carActions.auto.resume();
                            }
                        }
                        hardware.mouse.isHold = false;
                    }
                }
                else if (hardware.mouse.moveX > three.followCamControls.x && hardware.mouse.moveY > three.followCamControls.y + three.followCamControls.padding + three.followCamControls.textSize && hardware.mouse.moveX < three.followCamControls.x + three.followCamControls.width && hardware.mouse.moveY < three.followCamControls.y + three.followCamControls.padding + three.followCamControls.textSize * 2) {
                    if (carParams.init) {
                        raycasterActive = false;
                        hardware.mouse.cursor = "pointer";
                        if (hardware.mouse.isHold) {
                            carActions.manual.start(three.followObject);
                            hardware.mouse.isHold = false;
                        }
                    }
                    else if (carParams.autoModeOff) {
                        if (!cars[three.followObject].move && !cars[three.followObject].parking) {
                            raycasterActive = false;
                            hardware.mouse.cursor = "pointer";
                            if (hardware.mouse.isHold) {
                                carActions.manual.backwards(three.followObject);
                                hardware.mouse.isHold = false;
                            }
                        }
                    }
                    else {
                        if (!carParams.isBackToRoot) {
                            raycasterActive = false;
                            hardware.mouse.cursor = "pointer";
                            if (hardware.mouse.isHold) {
                                carActions.auto.end();
                                hardware.mouse.isHold = false;
                            }
                        }
                    }
                }
                else if (hardware.mouse.moveX > three.followCamControls.x && hardware.mouse.moveY > three.followCamControls.y + three.followCamControls.padding * 2 + three.followCamControls.textSize * 2 && hardware.mouse.moveX < three.followCamControls.x + three.followCamControls.width && hardware.mouse.moveY < three.followCamControls.y + three.followCamControls.padding * 2 + three.followCamControls.textSize * 3) {
                    if (!carParams.init && carParams.autoModeOff && !cars[three.followObject].move && !cars[three.followObject].parking) {
                        raycasterActive = false;
                        hardware.mouse.cursor = "pointer";
                        if (hardware.mouse.isHold) {
                            carActions.manual.park(three.followObject);
                            hardware.mouse.isHold = false;
                        }
                    }
                }
            }
        }
        else if (three.cameraMode == ThreeCameraModes.FOLLOW_TRAIN) {
            if (typeof three.followObject != "number" || !Number.isInteger(three.followObject) || three.followObject < 0 || three.followObject > trains.length - 1) {
                three.followObject = currentMode == Modes.DEMO ? Math.floor(Math.random() * trains.length) : 0;
            }
            const object = trains[three.followObject].standardDirection || trains[three.followObject].cars.length == 0 ? trains[three.followObject] : trains[three.followObject].cars[trains[three.followObject].cars.length - 1];
            const object3D = trains[three.followObject].standardDirection || trains3D[three.followObject].cars.length == 0 ? trains3D[three.followObject] : trains3D[three.followObject].cars[trains3D[three.followObject].cars.length - 1];
            background3D.animateBehind(false, (trains[three.followObject].standardDirection ? object.displayAngle : object.displayAngle - Math.PI) / (2 * Math.PI));
            // The camera sits at the train's outer end; on gradients its height follows the slope from the middle of the object to there
            const gradientSign = trains[three.followObject].standardDirection ? 1 : -1;
            const gradient = (object.front.z - object.back.z) / Math.hypot(object.front.x - object.back.x, object.front.y - object.back.y);
            const cameraZ = (object.front.z + object.back.z) / 2 + gradientSign * gradient * Math.hypot(trains[three.followObject].outerX - object.x, trains[three.followObject].outerY - object.y);
            three.followCamera.position.set((three.calcScale() * (trains[three.followObject].outerX - background.x - background.width / 2)) / background.width + three.calcPositionX(), three.calcScale() * (-(trains[three.followObject].outerY - background.y - background.height / 2) / background.width) + three.calcPositionY(), (object3D.positionZ == undefined ? 0 : object3D.positionZ) + (three.calcScale() * cameraZ) / background.width);
            three.followCamera.rotation.set(0, 0, 0);
            three.followCamera.rotation.z = -object.displayAngle;
            if (!trains[three.followObject].standardDirection) {
                three.followCamera.rotation.z += Math.PI;
            }
            var axis = new THREE.Vector3(0, 0, 1);
            var rad = -Math.PI / 2;
            three.followCamera.rotateOnAxis(axis, rad);
            var axis = new THREE.Vector3(1, 0, 0);
            var rad = Math.PI / 2;
            three.followCamera.rotateOnAxis(axis, rad);
            // Tilt with the train on gradients, looking up when the viewing direction climbs
            var axis = new THREE.Vector3(1, 0, 0);
            var rad = gradientSign * Math.atan(gradient);
            three.followCamera.rotateOnAxis(axis, rad);
            if (currentMode != Modes.DEMO && !gui.controlCenter && !gui.konamiOverlay && !multiplayerMode.waitingClock.visible) {
                contextForeground.save();
                contextForeground.translate(three.followCamControls.x, three.followCamControls.y);
                contextForeground.beginPath();
                if (contextForeground.roundRect) {
                    contextForeground.roundRect(0, 0, three.followCamControls.width, three.followCamControls.draggingAreaHeight, three.followCamControls.draggingAreaRadius);
                }
                else {
                    contextForeground.rect(0, 0, three.followCamControls.width, three.followCamControls.draggingAreaHeight);
                }
                contextForeground.fillStyle = trains[three.followObject].crash ? "rgba(255,150,150,0.2)" : "rgba(255,255,255,0.2)";
                contextForeground.fill();
                contextForeground.strokeStyle = "white";
                contextForeground.lineWidth = three.followCamControls.padding / 10;
                contextForeground.stroke();
                contextForeground.restore();
                contextForeground.save();
                contextForeground.translate(three.followCamControls.x, three.followCamControls.y);
                contextForeground.beginPath();
                const currentSpeed = (trains[three.followObject].currentSpeedInPercent == undefined || !trains[three.followObject].move || trains[three.followObject].accelerationSpeed < 0 ? 0 : Math.round(trains[three.followObject].currentSpeedInPercent)) / 100;
                if (contextForeground.roundRect) {
                    contextForeground.roundRect(0, three.followCamControls.draggingAreaHeight * (1 - currentSpeed), three.followCamControls.width, three.followCamControls.draggingAreaHeight * currentSpeed, [Math.max(0, three.followCamControls.draggingAreaHeight * currentSpeed - (three.followCamControls.draggingAreaHeight - three.followCamControls.draggingAreaRadius)), Math.max(0, three.followCamControls.draggingAreaHeight * currentSpeed - (three.followCamControls.draggingAreaHeight - three.followCamControls.draggingAreaRadius)), three.followCamControls.draggingAreaRadius, three.followCamControls.draggingAreaRadius]);
                }
                else {
                    contextForeground.rect(0, three.followCamControls.draggingAreaHeight * (1 - currentSpeed), three.followCamControls.width, three.followCamControls.draggingAreaHeight * currentSpeed);
                }
                contextForeground.fillStyle = "rgba(255,255,255,0.3)";
                contextForeground.fill();
                contextForeground.restore();
                contextForeground.save();
                contextForeground.font = three.followCamControls.font;
                contextForeground.fillStyle = "white";
                contextForeground.fillText("speed", three.followCamControls.x, three.followCamControls.y + three.followCamControls.textSize);
                if (trains[three.followObject].accelerationSpeed > 0) {
                    contextForeground.save();
                    const controlSpeedText = Math.round(trains[three.followObject].speedInPercent) + "%";
                    contextForeground.font = measureFontSize(controlSpeedText, defaultFont, 20, three.followCamControls.width * 0.7, 5, 1.2);
                    const controlSpeedTextMetrics = contextForeground.measureText(controlSpeedText);
                    if (three.followCamControls.draggingAreaHeight - three.followCamControls.padding - three.followCamControls.textSize > parseInt(contextForeground.font.replace(/^([0-9.]+)px.*$/, "$1"), 10)) {
                        contextForeground.fillText(controlSpeedText, three.followCamControls.x + (three.followCamControls.width - controlSpeedTextMetrics.width) / 2, three.followCamControls.y + three.followCamControls.draggingAreaHeight - three.followCamControls.padding);
                    }
                    contextForeground.restore();
                }
                if (trains[three.followObject].accelerationSpeed <= 0 && Math.abs(trains[three.followObject].accelerationSpeed) < 0.2) {
                    contextForeground.fillText("sync_alt", three.followCamControls.x, three.followCamControls.y + three.followCamControls.draggingAreaHeight + three.followCamControls.padding + three.followCamControls.textSize);
                }
                contextForeground.restore();
                if (hardware.mouse.moveX > three.followCamControls.x && hardware.mouse.moveY > three.followCamControls.y && hardware.mouse.moveX < three.followCamControls.x + three.followCamControls.width && hardware.mouse.moveY < three.followCamControls.y + three.followCamControls.draggingAreaHeight) {
                    raycasterActive = false;
                    hardware.mouse.cursor = three.followCamControls.dragging ? "grabbing" : trains[three.followObject].crash ? "default" : "pointer";
                    if (hardware.mouse.isHold || three.followCamControls.dragging) {
                        if (!trains[three.followObject].crash) {
                            three.followCamControls.dragging = true;
                            var newSpeedByUser = Math.round((1 - (hardware.mouse.moveY - three.followCamControls.y) / three.followCamControls.draggingAreaHeight) * 100);
                            if (newSpeedByUser > 95) {
                                newSpeedByUser = 100;
                            }
                            trainActions.setSpeed(three.followObject, newSpeedByUser, true);
                        }
                        else {
                            three.followCamControls.dragging = false;
                        }
                        hardware.mouse.isHold = false;
                    }
                    else if (hardware.mouse.wheelScrolls && hardware.mouse.wheelScrollY != 0 && hardware.mouse.wheelX > three.followCamControls.x && hardware.mouse.wheelY > three.followCamControls.y && hardware.mouse.wheelX < three.followCamControls.x + three.followCamControls.width && hardware.mouse.wheelY < three.followCamControls.y + three.followCamControls.draggingAreaHeight) {
                        if (trains[three.followObject].speedInPercent == undefined || trains[three.followObject].speedInPercent < trainParams.minSpeed) {
                            newSpeedByUser = trainParams.minSpeed;
                        }
                        else {
                            newSpeedByUser = Math.round(trains[three.followObject].speedInPercent * (hardware.mouse.wheelScrollY < 0 ? 1.1 : 0.9));
                        }
                        if (newSpeedByUser > 95) {
                            newSpeedByUser = 100;
                        }
                        trainActions.setSpeed(three.followObject, newSpeedByUser, true);
                        hardware.mouse.wheelScrolls = false;
                    }
                }
                else {
                    three.followCamControls.dragging = false;
                }
                if (trains[three.followObject].accelerationSpeed <= 0 && Math.abs(trains[three.followObject].accelerationSpeed) < 0.2 && hardware.mouse.moveX > three.followCamControls.x && hardware.mouse.moveY > three.followCamControls.y + three.followCamControls.draggingAreaHeight + three.followCamControls.padding && hardware.mouse.moveX < three.followCamControls.x + three.followCamControls.width && hardware.mouse.moveY < three.followCamControls.y + three.followCamControls.y + three.followCamControls.draggingAreaHeight + three.followCamControls.padding + three.followCamControls.textSize) {
                    raycasterActive = false;
                    hardware.mouse.cursor = "pointer";
                    if (hardware.mouse.isHold) {
                        trainActions.changeDirection(three.followObject, true);
                        hardware.mouse.isHold = false;
                    }
                }
            }
        }
        else if (currentMode == Modes.DEMO) {
            var rotation = (Math.random() / 500) * (three.demoRotationSpeedFac / 100);
            three.scene.rotation.x += three.demoRotationFacX * rotation;
            three.scene.rotation.y += three.demoRotationFacY * rotation;
        }
        if (currentMode != Modes.DEMO) {
            Object.keys(switches).forEach(function (key) {
                Object.keys(switches[key]).forEach(function (currentKey) {
                    function getFadeColor(fadeProgress, maxColor = 255) {
                        var hex = Math.round(fadeProgress * maxColor).toString(16);
                        if (hex.length == 1) {
                            return "0" + hex;
                        }
                        return hex;
                    }
                    function getAngle(fadeProgress, newAngle, oldAngle) {
                        return fadeProgress * newAngle + (1 - fadeProgress) * oldAngle;
                    }
                    var hex = switches[key][currentKey].turned ? "0x00ff00" : "0xff0000";
                    var hexSquare = switches[key][currentKey].turned ? "0x005500" : "0x550000";
                    var angle = switches[key][currentKey].turned ? switches[key][currentKey].angles.turned : switches[key][currentKey].angles.normal;
                    var transparent = true;
                    if (switches[key][currentKey].lastStateChange != undefined && frameNo - switches[key][currentKey].lastStateChange < switchParams.showDuration) {
                        var fadeProgress = (frameNo - switches[key][currentKey].lastStateChange) / switchParams.showDuration;
                        if (switches[key][currentKey].turned) {
                            hex = "0x" + getFadeColor(1 - fadeProgress) + getFadeColor(fadeProgress) + "00";
                            hexSquare = "0x" + getFadeColor(1 - fadeProgress, 85) + getFadeColor(fadeProgress, 85) + "00";
                            angle = getAngle(fadeProgress, switches[key][currentKey].angles.turned, switches[key][currentKey].angles.normal);
                        }
                        else {
                            hex = "0x" + getFadeColor(fadeProgress) + getFadeColor(1 - fadeProgress) + "00";
                            hexSquare = "0x" + getFadeColor(fadeProgress, 85) + getFadeColor(1 - fadeProgress, 85) + "00";
                            angle = getAngle(fadeProgress, switches[key][currentKey].angles.normal, switches[key][currentKey].angles.turned);
                        }
                    }
                    if (switches[key][currentKey].lastStateChange != undefined && frameNo - switches[key][currentKey].lastStateChange < switchParams.showDuration) {
                        transparent = false;
                    }
                    switches3D[key][currentKey].circleMesh.material.color.setHex(hex);
                    switches3D[key][currentKey].circleMesh.material.transparent = transparent;
                    switches3D[key][currentKey].circleMeshSmall.material.color.setHex(hexSquare);
                    const scale = three.calcScale();
                    switches3D[key][currentKey].squareMeshHighlight.material.color.setHex(hexSquare);
                    switches3D[key][currentKey].squareMeshHighlight.rotation.y = -angle - Math.PI / 4;
                    switches3D[key][currentKey].squareMeshHighlight.position.set(scale * ((switches[key][currentKey].x - background.width / 2) / background.width + (switches3D[key][currentKey].squareMeshHighlight.geometry.parameters.width / 2) * Math.cos(switches3D[key][currentKey].squareMeshHighlight.rotation.y)) + three.calcPositionX(), scale * (-(switches[key][currentKey].y - background.height / 2) / background.width + (switches3D[key][currentKey].squareMeshHighlight.geometry.parameters.width / 2) * Math.sin(switches3D[key][currentKey].squareMeshHighlight.rotation.y)) + three.calcPositionY(), scale * (switches3D[key][currentKey].squareMeshHighlight.geometry.parameters.depth / 2));
                    switches3D[key][currentKey].squareMeshNormal.rotation.y = -switches[key][currentKey].angles.normal - Math.PI / 4;
                    switches3D[key][currentKey].squareMeshNormal.position.set(scale * ((switches[key][currentKey].x - background.width / 2) / background.width + (switches3D[key][currentKey].squareMeshNormal.geometry.parameters.width / 2) * Math.cos(switches3D[key][currentKey].squareMeshNormal.rotation.y)) + three.calcPositionX(), scale * (-(switches[key][currentKey].y - background.height / 2) / background.width + (switches3D[key][currentKey].squareMeshNormal.geometry.parameters.width / 2) * Math.sin(switches3D[key][currentKey].squareMeshNormal.rotation.y)) + three.calcPositionY(), scale * (switches3D[key][currentKey].squareMeshNormal.geometry.parameters.depth / 2));
                    switches3D[key][currentKey].squareMeshTurned.rotation.y = -switches[key][currentKey].angles.turned - Math.PI / 4;
                    switches3D[key][currentKey].squareMeshTurned.position.set(scale * ((switches[key][currentKey].x - background.width / 2) / background.width + (switches3D[key][currentKey].squareMeshTurned.geometry.parameters.width / 2) * Math.cos(switches3D[key][currentKey].squareMeshTurned.rotation.y)) + three.calcPositionX(), scale * (-(switches[key][currentKey].y - background.height / 2) / background.width + (switches3D[key][currentKey].squareMeshTurned.geometry.parameters.width / 2) * Math.sin(switches3D[key][currentKey].squareMeshTurned.rotation.y)) + three.calcPositionY(), scale * (switches3D[key][currentKey].squareMeshTurned.geometry.parameters.depth / 2));
                });
            });
            if (!gui.controlCenter && raycasterActive) {
                var raycasterMove = new THREE.Raycaster();
                var mouseMove = new THREE.Vector2();
                mouseMove.x = (hardware.mouse.moveX / client.devicePixelRatio / three.renderer.domElement.clientWidth) * 2 - 1;
                mouseMove.y = (-hardware.mouse.moveY / client.devicePixelRatio / three.renderer.domElement.clientHeight) * 2 + 1;
                raycasterMove.setFromCamera(mouseMove, three.activeCamera);
                var raycasterDown = new THREE.Raycaster();
                var mouseDown = new THREE.Vector2();
                mouseDown.x = (hardware.mouse.downX / client.devicePixelRatio / three.renderer.domElement.clientWidth) * 2 - 1;
                mouseDown.y = (-hardware.mouse.downY / client.devicePixelRatio / three.renderer.domElement.clientHeight) * 2 + 1;
                raycasterDown.setFromCamera(mouseDown, three.activeCamera);
                var raycasterUp = new THREE.Raycaster();
                var mouseUp = new THREE.Vector2();
                mouseUp.x = (hardware.mouse.upX / client.devicePixelRatio / three.renderer.domElement.clientWidth) * 2 - 1;
                mouseUp.y = (-hardware.mouse.upY / client.devicePixelRatio / three.renderer.domElement.clientHeight) * 2 + 1;
                raycasterUp.setFromCamera(mouseUp, three.activeCamera);
                var intersects = raycasterMove.intersectObjects(three.mainGroup.children);
                if (intersects.length > 0) {
                    var parent = intersects[0].object;
                    while (parent.parent.name != "main_group") {
                        parent = parent.parent;
                    }
                    if (parent && parent.visible && parent.callback) {
                        if (hardware.mouse.isHold) {
                            parent.callback(raycasterDown.intersectObject(parent).length > 0, raycasterUp.intersectObject(parent).length > 0);
                        }
                        if (!hardware.mouse.isDrag) {
                            hardware.mouse.cursor = "pointer";
                        }
                    }
                }
                else if (hardware.mouse.isHold && raycasterDown.intersectObjects(three.mainGroup.children).length == 0 && ((hardware.lastInputTouch < hardware.lastInputMouse && hardware.mouse.downTime - hardware.mouse.upTime > 0 && hardware.mouse.downTime - hardware.mouse.upTime < doubleClickTime && !hardware.mouse.lastClickDoubleClick && raycasterUp.intersectObjects(three.mainGroup.children).length == 0) || (hardware.lastInputTouch > hardware.lastInputMouse && Date.now() - hardware.mouse.downTime > longTouchTime))) {
                    if (clickTimeOut !== undefined && clickTimeOut !== null) {
                        clearTimeout(clickTimeOut);
                        clickTimeOut = null;
                    }
                    hardware.mouse.isHold = false;
                    if (hardware.lastInputTouch < hardware.lastInputMouse) {
                        hardware.mouse.lastClickDoubleClick = true;
                    }
                    resetTilt();
                    resetRotation();
                }
            }
        }
        // The hidden tracks' rails, each shown while a train on it is partly hidden; built once per
        // scene and again after a resize
        if (continueTrack3D.group?.parent != three.scene) {
            const passing = rotationPoints.outer.rightSidingPassing;
            continueTrack3D.elements = [
                // rightSiding's left leg and bottom straight are shown whole while a train is on them
                // beyond the passing track's junction
                { state: 212, line: rotationPoints.outer.rightSiding.end, isOnPart: (bogie) => bogie.y - background.y < passing.diverge.y[0] },
                { state: 213, curve: rotationPoints.outer.rightSiding.continueCurve0 },
                { state: 214, line: rotationPoints.outer.rightSiding.continueLine0 },
                { state: 215, curve: rotationPoints.outer.rightSiding.continueCurve1 },
                { state: 216, line: rotationPoints.outer.rightSiding.continueLine1 },
                { state: 217, curve: rotationPoints.outer.rightSiding.continueCurve2 },
                { state: 218, line: rotationPoints.outer.rightSiding.rejoin, isOnPart: (bogie) => bogie.x - background.x > passing.merge.x[3] },
                { state: 220, curve: passing.diverge },
                { state: 221, curve: passing.curve0 },
                { state: 222, line: passing.line0 },
                { state: 223, curve: passing.curve1 },
                { state: 224, line: passing.line1 },
                { state: 225, curve: passing.curve2 },
                { state: 226, line: passing.line2 },
                { state: 227, curve: passing.merge }
            ];
            continueTrack3D.group = new THREE.Group();
            continueTrack3D.elements.forEach(function (element) {
                const elementGroup = new THREE.Group();
                if (element.line) {
                    drawContinueTrackLine(elementGroup, element.line);
                }
                else {
                    drawContinueTrackCurve(elementGroup, element.curve);
                }
                continueTrack3D.group.add(elementGroup);
            });
            three.scene.add(continueTrack3D.group);
        }
        continueTrack3D.elements.forEach(function (element, k) {
            continueTrack3D.group.children[k].visible = trainInTrackElement(element.state, element.isOnPart);
        });
        continueTrack3D.stripMaterial.color.setHex(three.night ? 0x541e03 : 0x963c0e);
        continueTrack3D.lineMaterial.color.copy(continueTrack3D.stripMaterial.color);
        three.animateLights();
        three.renderer.render(three.scene, three.activeCamera);
    }
    else {
        /////CLASSIC UI/////
        var classicUISavedMouseHold;
        var classicUISavedMouseDrag;
        var classicUISavedWheelScroll;
        if (classicUI.ready()) {
            contextGesture.save();
            contextGesture.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.height) / 2 + client.zoomAndTilt.offsetY);
            contextGesture.beginPath();
            contextGesture.rect(background.x, background.y, background.width, background.height);
            var moveInPath = contextGesture.isPointInPath(hardware.mouse.moveX, hardware.mouse.moveY);
            var wheelInPath = contextGesture.isPointInPath(hardware.mouse.wheelX, hardware.mouse.wheelY);
            contextGesture.restore();
            if (!moveInPath || classicUI.pointInTransformerImage(hardware.mouse.moveX, hardware.mouse.moveY)) {
                classicUISavedMouseHold = hardware.mouse.isHold;
                classicUISavedMouseDrag = hardware.mouse.isDrag;
                hardware.mouse.isHold = false;
                hardware.mouse.isDrag = false;
            }
            if (!wheelInPath || classicUI.pointInTransformerImage(hardware.mouse.wheelX, hardware.mouse.wheelY)) {
                classicUISavedWheelScroll = hardware.mouse.wheelScrolls;
                hardware.mouse.wheelScrolls = false;
            }
        }
        /////TRAINS/////
        var inTrain = false;
        if (!resized) {
            for (var i = 0; i < trains.length; i++) {
                drawTrains(i);
            }
        }
        /////CARS/////
        for (var i = 0; i < cars.length; i++) {
            drawCar(i);
        }
        /////KONAMI/Animals/////
        if (konamiState < 0) {
            var animalPos = [
                { x: background.x + background.width * 0.88, y: background.y + background.height * 0.57 },
                { x: background.x + background.width * 0.055, y: background.y + background.height * 0.07 }
            ];
            var animals = [];
            var animal = 0;
            while (getString(["appScreenKonamiAnimals", animal]) != "undefined" && animal < animalPos.length) {
                animals[animal] = getString(["appScreenKonamiAnimals", animal]);
                animal++;
            }
            animals.forEach(function (animal, i) {
                context.save();
                context.translate(animalPos[i].x, animalPos[i].y);
                context.font = measureFontSize(animal, "sans-serif", 100, background.width * 0.001, 5, background.width * 0.012);
                context.fillStyle = "white";
                context.textAlign = "center";
                context.fillText(animal, 0, 0);
                context.restore();
            });
        }
        /////TAX OFFICE/////
        if (getSetting("burnTheTaxOffice") && !multiplayerMode.waitingClock.visible) {
            //General (BEGIN)
            contextForeground.save();
            contextForeground.translate(background.x, background.y);
            contextForeground.translate(background.width / 7.4 - background.width * 0.07, background.height / 3.1 - background.height * 0.06);
            if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 3)) {
                contextForeground.save();
                var textWidth = background.width / 100;
                contextForeground.beginPath();
                contextForeground.fillStyle = "#bbbb20";
                contextForeground.strokeStyle = "orange";
                contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                contextForeground.fill();
                contextForeground.stroke();
                contextForeground.font = measureFontSize("3", "monospace", 100, textWidth, 5, textWidth / 10);
                contextForeground.fillStyle = "black";
                contextForeground.textAlign = "center";
                contextForeground.textBaseline = "middle";
                var metrics = contextForeground.measureText("3");
                if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                    contextForeground.fillText("3", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                }
                else {
                    contextForeground.fillText("3", 0, 0);
                }
                contextForeground.restore();
            }
            //Smoke and Fire
            for (var i = 0; i < taxOffice.params.number; i++) {
                if (frameNo % taxOffice.params.frameNo === 0) {
                    if (Math.random() > taxOffice.params.frameProbability) {
                        setTaxOfficeParticles(i);
                    }
                }
                contextForeground.fillStyle = taxOffice.fire[i].color;
                contextForeground.save();
                contextForeground.translate(taxOffice.fire[i].x, taxOffice.fire[i].y);
                contextForeground.beginPath();
                contextForeground.arc(0, 0, taxOffice.fire[i].size, 0, 2 * Math.PI);
                contextForeground.fill();
                contextForeground.restore();
                contextForeground.save();
                contextForeground.fillStyle = taxOffice.smoke[i].color;
                contextForeground.translate(taxOffice.smoke[i].x, taxOffice.smoke[i].y);
                contextForeground.beginPath();
                contextForeground.arc(0, 0, taxOffice.smoke[i].size, 0, 2 * Math.PI);
                contextForeground.fill();
                contextForeground.restore();
            }
            //Blue lights
            for (var i = 0; i < taxOffice.params.blueLights.cars.length; i++) {
                if ((frameNo + taxOffice.params.blueLights.cars[i].frameNo) % taxOffice.params.blueLights.frameNo < 4) {
                    contextForeground.fillStyle = "rgba(0, 0,255,1)";
                }
                else if ((frameNo + taxOffice.params.blueLights.cars[i].frameNo) % taxOffice.params.blueLights.frameNo < 6 || (frameNo + taxOffice.params.blueLights.cars[i].frameNo) % taxOffice.params.blueLights.frameNo > taxOffice.params.blueLights.frameNo - 3) {
                    contextForeground.fillStyle = "rgba(0, 0,255,0.5)";
                }
                else {
                    contextForeground.fillStyle = "rgba(0, 0,255,0.2)";
                }
                contextForeground.save();
                contextForeground.translate(taxOffice.params.blueLights.cars[i].x[0], taxOffice.params.blueLights.cars[i].y[0]);
                contextForeground.beginPath();
                contextForeground.arc(0, 0, taxOffice.params.blueLights.cars[i].size, 0, 2 * Math.PI);
                contextForeground.closePath();
                contextForeground.fill();
                contextForeground.translate(taxOffice.params.blueLights.cars[i].x[1], taxOffice.params.blueLights.cars[i].y[1]);
                contextForeground.beginPath();
                contextForeground.arc(0, 0, taxOffice.params.blueLights.cars[i].size, 0, 2 * Math.PI);
                contextForeground.closePath();
                contextForeground.fill();
                contextForeground.restore();
            }
            //General (END)
            contextForeground.restore();
        }
        /////CLASSIC UI/////
        if (classicUI.ready(true)) {
            if (classicUISavedMouseHold != undefined && classicUISavedMouseDrag != undefined) {
                hardware.mouse.isHold = classicUISavedMouseHold;
                hardware.mouse.isDrag = classicUISavedMouseDrag;
                hardware.mouse.cursor = hardware.mouse.isDrag ? "move" : "default";
            }
            if (classicUISavedWheelScroll != undefined) {
                hardware.mouse.wheelScrolls = classicUISavedWheelScroll;
            }
            if (gui.settings) {
                calcClassicUIElements();
            }
            var step = Math.PI / 30;
            if (trains[trainParams.selected].accelerationSpeed > 0) {
                if (classicUI.transformer.wheelInput.angle < (trains[trainParams.selected].speedInPercent / 100) * classicUI.transformer.wheelInput.maxAngle) {
                    classicUI.transformer.wheelInput.angle += step;
                    if (classicUI.transformer.wheelInput.angle >= (trains[trainParams.selected].speedInPercent / 100) * classicUI.transformer.wheelInput.maxAngle) {
                        classicUI.transformer.wheelInput.angle = (trains[trainParams.selected].speedInPercent / 100) * classicUI.transformer.wheelInput.maxAngle;
                    }
                }
                else {
                    classicUI.transformer.wheelInput.angle -= step;
                    if (classicUI.transformer.wheelInput.angle <= (trains[trainParams.selected].speedInPercent / 100) * classicUI.transformer.wheelInput.maxAngle) {
                        classicUI.transformer.wheelInput.angle = (trains[trainParams.selected].speedInPercent / 100) * classicUI.transformer.wheelInput.maxAngle;
                    }
                }
            }
            else {
                if (classicUI.transformer.wheelInput.angle > 0) {
                    classicUI.transformer.wheelInput.angle -= step;
                    if (classicUI.transformer.wheelInput.angle < 0) {
                        classicUI.transformer.wheelInput.angle = 0;
                    }
                }
            }
            var wasInSwitchPath = false;
            if (classicUI.trainSwitch.selectedTrainDisplay.visible) {
                contextForeground.save();
                if (((classicUI.pointInTrainSwitchInputText(hardware.mouse.wheelX, hardware.mouse.wheelY) && hardware.mouse.wheelScrollY !== 0 && hardware.mouse.wheelScrolls) || classicUI.pointInTrainSwitchInputText(hardware.mouse.moveX, hardware.mouse.moveY)) && !hardware.mouse.isDrag) {
                    wasInSwitchPath = true;
                }
                contextForeground.font = classicUI.trainSwitch.selectedTrainDisplay.font;
                contextForeground.fillStyle = "#000";
                contextForeground.strokeStyle = "#eee";
                contextForeground.fillRect(classicUI.trainSwitch.selectedTrainDisplay.x, classicUI.trainSwitch.selectedTrainDisplay.y, classicUI.trainSwitch.selectedTrainDisplay.width, classicUI.trainSwitch.selectedTrainDisplay.height);
                contextForeground.strokeRect(classicUI.trainSwitch.selectedTrainDisplay.x, classicUI.trainSwitch.selectedTrainDisplay.y, classicUI.trainSwitch.selectedTrainDisplay.width, classicUI.trainSwitch.selectedTrainDisplay.height);
                contextForeground.fillStyle = "#eee";
                contextForeground.translate(classicUI.trainSwitch.selectedTrainDisplay.x + classicUI.trainSwitch.selectedTrainDisplay.width / 2, 0);
                contextForeground.textBaseline = "middle";
                contextForeground.fillText(getString(["appScreenTrainNames", trainParams.selected]), -contextForeground.measureText(getString(["appScreenTrainNames", trainParams.selected])).width / 2, classicUI.trainSwitch.selectedTrainDisplay.y + classicUI.trainSwitch.selectedTrainDisplay.height / 2);
                if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 5)) {
                    contextForeground.save();
                    contextForeground.translate(classicUI.trainSwitch.selectedTrainDisplay.width / 2, classicUI.trainSwitch.selectedTrainDisplay.y);
                    var textWidth = background.width / (menus.small ? 100 : 50);
                    contextForeground.beginPath();
                    contextForeground.fillStyle = "#dfbbff";
                    contextForeground.strokeStyle = "violet";
                    contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                    contextForeground.fill();
                    contextForeground.stroke();
                    contextForeground.font = measureFontSize("5", "monospace", 100, textWidth, 5, textWidth / 10);
                    contextForeground.fillStyle = "black";
                    contextForeground.textAlign = "center";
                    contextForeground.textBaseline = "middle";
                    var metrics = contextForeground.measureText("5");
                    if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                        contextForeground.fillText("5", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                    }
                    else {
                        contextForeground.fillText("5", 0, 0);
                    }
                    contextForeground.restore();
                }
                contextForeground.restore();
            }
            contextForeground.save();
            contextForeground.translate(classicUI.trainSwitch.x + classicUI.trainSwitch.width / 2, classicUI.trainSwitch.y + classicUI.trainSwitch.height / 2);
            contextForeground.rotate(classicUI.trainSwitch.angle);
            drawImage(pics[classicUI.trainSwitch.src], -classicUI.trainSwitch.width / 2, -classicUI.trainSwitch.height / 2, classicUI.trainSwitch.width, classicUI.trainSwitch.height, contextForeground);
            contextForeground.save();
            var alpha = 0;
            var alphaFramesMax = 55;
            if (trainParams.selectedLastChange != undefined && frameNo - trainParams.selectedLastChange < alphaFramesMax) {
                alpha = 1;
            }
            else if (trainParams.selectedLastChange != undefined && frameNo - alphaFramesMax - trainParams.selectedLastChange < alphaFramesMax) {
                alpha = 1 - (frameNo - alphaFramesMax - trainParams.selectedLastChange) / alphaFramesMax;
            }
            contextForeground.globalAlpha = 1 - alpha;
            if (contextForeground.globalAlpha > 0) {
                drawImage(pics[classicUI.trainSwitch.srcFill], -classicUI.trainSwitch.width / 2, -classicUI.trainSwitch.height / 2, classicUI.trainSwitch.width, classicUI.trainSwitch.height, contextForeground);
            }
            contextForeground.globalAlpha = alpha;
            if (contextForeground.globalAlpha > 0) {
                drawImage(pics[trains[trainParams.selected].trainSwitchSrc], -classicUI.trainSwitch.width / 2, -classicUI.trainSwitch.height / 2, classicUI.trainSwitch.width, classicUI.trainSwitch.height, contextForeground);
            }
            contextForeground.restore();
            if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 4)) {
                contextForeground.save();
                contextForeground.translate(classicUI.trainSwitch.width * 0.25, -classicUI.trainSwitch.height * 0.25);
                contextForeground.rotate(-classicUI.trainSwitch.angle);
                var textWidth = background.width / (menus.small ? 100 : 50);
                contextForeground.beginPath();
                contextForeground.fillStyle = "#dfbbff";
                contextForeground.strokeStyle = "violet";
                contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                contextForeground.fill();
                contextForeground.stroke();
                contextForeground.font = measureFontSize("4", "monospace", 100, textWidth, 5, textWidth / 10);
                contextForeground.fillStyle = "black";
                contextForeground.textAlign = "center";
                contextForeground.textBaseline = "middle";
                var metrics = contextForeground.measureText("4");
                if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                    contextForeground.fillText("4", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                }
                else {
                    contextForeground.fillText("4", 0, 0);
                }
                contextForeground.restore();
            }
            contextForeground.restore();
            if ((wasInSwitchPath || (classicUI.pointInTrainSwitchInputImage(hardware.mouse.wheelX, hardware.mouse.wheelY) && hardware.mouse.wheelScrollY !== 0 && hardware.mouse.wheelScrolls) || classicUI.pointInTrainSwitchInputImage(hardware.mouse.moveX, hardware.mouse.moveY)) && !hardware.mouse.isDrag) {
                hardware.mouse.cursor = "pointer";
                if (movingTimeOut !== undefined && movingTimeOut !== null) {
                    clearTimeout(movingTimeOut);
                }
                if ((hardware.mouse.wheelScrollY !== 0 && hardware.mouse.wheelScrolls) || hardware.mouse.isHold) {
                    if (hardware.mouse.wheelScrollY !== 0 && hardware.mouse.wheelScrolls) {
                        trainParams.selected += hardware.mouse.wheelScrollY < 0 ? 1 : -1;
                    }
                    else {
                        trainParams.selected++;
                        hardware.mouse.isHold = false;
                    }
                    if (trainParams.selected >= trains.length) {
                        trainParams.selected = 0;
                    }
                    else if (trainParams.selected < 0) {
                        trainParams.selected = trains.length - 1;
                    }
                    trainParams.selectedLastChange = frameNo;
                    if (!classicUI.trainSwitch.selectedTrainDisplay.visible) {
                        notify("#canvas-notifier", formatJSString(getString("appScreenTrainSelected", "."), getString(["appScreenTrainNames", trainParams.selected])), NotificationPriority.High, 1250, null, null, client.height, NotificationChannel.ClassicUiTrainSwitch);
                    }
                }
            }
            contextForeground.save();
            contextForeground.translate(classicUI.transformer.x + classicUI.transformer.width / 2, classicUI.transformer.y + classicUI.transformer.height / 2);
            contextForeground.rotate(classicUI.transformer.angle);
            drawImage(pics[classicUI.transformer.src], -classicUI.transformer.width / 2, -classicUI.transformer.height / 2, classicUI.transformer.width, classicUI.transformer.height, contextForeground);
            if (!trains[trainParams.selected].crash) {
                drawImage(pics[classicUI.transformer.readySrc], -classicUI.transformer.width / 2, -classicUI.transformer.height / 2, classicUI.transformer.width, classicUI.transformer.height, contextForeground);
            }
            if (trains[trainParams.selected].accelerationSpeed > 0) {
                drawImage(pics[classicUI.transformer.onSrc], -classicUI.transformer.width / 2, -classicUI.transformer.height / 2, classicUI.transformer.width, classicUI.transformer.height, contextForeground);
            }
            if (!client.isTiny || !(typeof client.zoomAndTilt.realScale == "undefined" || client.zoomAndTilt.realScale <= Math.max(1, client.zoomAndTilt.maxScale / 3))) {
                if (!classicUI.transformer.directionInput.visible) {
                    classicUI.transformer.directionInput.visible = true;
                    if (gui.infoOverlay) {
                        drawMenu("items-change");
                    }
                }
                contextForeground.save();
                contextForeground.translate(classicUI.transformer.directionInput.diffX, classicUI.transformer.directionInput.diffY);
                if (trains[trainParams.selected].move) {
                    contextForeground.globalAlpha = 0.5;
                }
                if (trains[trainParams.selected].standardDirection) {
                    drawImage(pics[classicUI.transformer.directionInput.srcStandardDirection], -classicUI.transformer.directionInput.width / 2, -classicUI.transformer.directionInput.height / 2, classicUI.transformer.directionInput.width, classicUI.transformer.directionInput.height, contextForeground);
                }
                else {
                    drawImage(pics[classicUI.transformer.directionInput.srcNotStandardDirection], -classicUI.transformer.directionInput.width / 2, -classicUI.transformer.directionInput.height / 2, classicUI.transformer.directionInput.width, classicUI.transformer.directionInput.height, contextForeground);
                }
                if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 7)) {
                    contextForeground.save();
                    contextForeground.translate(-classicUI.transformer.directionInput.width, -classicUI.transformer.directionInput.height);
                    contextForeground.rotate(-classicUI.transformer.angle);
                    var textWidth = background.width / (menus.small ? 125 : 75);
                    contextForeground.beginPath();
                    contextForeground.fillStyle = "#dfbbff";
                    contextForeground.strokeStyle = "violet";
                    contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                    contextForeground.fill();
                    contextForeground.stroke();
                    contextForeground.font = measureFontSize("7", "monospace", 100, textWidth, 5, textWidth / 10);
                    contextForeground.fillStyle = "black";
                    contextForeground.textAlign = "center";
                    contextForeground.textBaseline = "middle";
                    var metrics = contextForeground.measureText("7");
                    if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                        contextForeground.fillText("7", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                    }
                    else {
                        contextForeground.fillText("7", 0, 0);
                    }
                    contextForeground.restore();
                }
                if (classicUI.pointInTransformerDirectionInput(hardware.mouse.moveX, hardware.mouse.moveY) && !trains[trainParams.selected].move && !hardware.mouse.isDrag) {
                    if (movingTimeOut !== undefined && movingTimeOut !== null) {
                        clearTimeout(movingTimeOut);
                    }
                    hardware.mouse.cursor = "pointer";
                    if (hardware.mouse.isHold) {
                        hardware.mouse.isHold = false;
                        trainActions.changeDirection(trainParams.selected);
                    }
                }
                contextForeground.restore();
            }
            else {
                if (classicUI.transformer.directionInput.visible) {
                    classicUI.transformer.directionInput.visible = false;
                    if (gui.infoOverlay) {
                        drawMenu("items-change");
                    }
                }
            }
            contextForeground.save();
            contextForeground.translate(0, -classicUI.transformer.wheelInput.diffY);
            contextForeground.rotate(classicUI.transformer.wheelInput.angle);
            drawImage(pics[classicUI.transformer.wheelInput.src], -classicUI.transformer.wheelInput.width / 2, -classicUI.transformer.wheelInput.height / 2, classicUI.transformer.wheelInput.width, classicUI.transformer.wheelInput.height, contextForeground);
            if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 6)) {
                contextForeground.save();
                if (trains[trainParams.selected].crash) {
                    contextForeground.globalAlpha = 0.5;
                }
                contextForeground.rotate(-classicUI.transformer.angle);
                contextForeground.rotate(-classicUI.transformer.wheelInput.angle);
                var textWidth = background.width / (menus.small ? 100 : 50);
                contextForeground.beginPath();
                contextForeground.fillStyle = "#dfbbff";
                contextForeground.strokeStyle = "violet";
                contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                contextForeground.fill();
                contextForeground.stroke();
                contextForeground.font = measureFontSize("6", "monospace", 100, textWidth, 5, textWidth / 10);
                contextForeground.fillStyle = "black";
                contextForeground.textAlign = "center";
                contextForeground.textBaseline = "middle";
                var metrics = contextForeground.measureText("6");
                if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                    contextForeground.fillText("6", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                }
                else {
                    contextForeground.fillText("6", 0, 0);
                }
                contextForeground.restore();
            }
            if (APP_DATA.debug && debug.paint) {
                contextForeground.fillRect(-classicUI.transformer.wheelInput.width / 2, classicUI.transformer.wheelInput.height / 2, 6, 6);
                contextForeground.fillRect(-3, -3, 6, 6);
            }
            const isMouseMoveInWheelInput = classicUI.pointInTransformerWheelInput(hardware.mouse.moveX, hardware.mouse.moveY);
            const isMouseWheelInWheelInput = classicUI.pointInTransformerWheelInput(hardware.mouse.wheelX, hardware.mouse.wheelY);
            if (isMouseMoveInWheelInput && !trains[trainParams.selected].crash && !hardware.mouse.isDrag) {
                hardware.mouse.cursor = "pointer";
            }
            contextForeground.restore();
            contextForeground.restore();
            if ((isMouseMoveInWheelInput && hardware.mouse.isHold) || (isMouseWheelInWheelInput && hardware.mouse.wheelScrollY !== 0 && hardware.mouse.wheelScrolls)) {
                if (movingTimeOut !== undefined && movingTimeOut !== null) {
                    clearTimeout(movingTimeOut);
                }
                var x = classicUI.transformer.x + classicUI.transformer.width / 2 + classicUI.transformer.wheelInput.diffY * Math.sin(classicUI.transformer.angle);
                var y = classicUI.transformer.y + classicUI.transformer.height / 2 - classicUI.transformer.wheelInput.diffY * Math.cos(classicUI.transformer.angle);
                if (!trains[trainParams.selected].crash) {
                    if (client.isTiny && (typeof client.zoomAndTilt.realScale == "undefined" || client.zoomAndTilt.realScale <= Math.max(1, client.zoomAndTilt.maxScale / 3))) {
                        if (hardware.mouse.isHold) {
                            hardware.mouse.isHold = false;
                            if (trains[trainParams.selected].move && trains[trainParams.selected].accelerationSpeed > 0) {
                                trainActions.stop(trainParams.selected);
                            }
                            else {
                                trainActions.start(trainParams.selected, 50);
                            }
                        }
                    }
                    else if ((hardware.mouse.wheelScrollY !== 0 && hardware.mouse.wheelScrolls && !(adjustScaleY(hardware.mouse.wheelY) > y && adjustScaleX(hardware.mouse.wheelX) < x)) || !(adjustScaleY(hardware.mouse.moveY) > y && adjustScaleX(hardware.mouse.moveX) < x)) {
                        var angle;
                        if (hardware.mouse.wheelScrollY !== 0 && hardware.mouse.wheelScrolls && !(adjustScaleY(hardware.mouse.wheelY) > y && adjustScaleX(hardware.mouse.wheelX) < x)) {
                            angle = classicUI.transformer.wheelInput.angle * (hardware.mouse.wheelScrollY < 0 ? 1.1 : 0.9);
                        }
                        else {
                            if (adjustScaleY(hardware.mouse.moveY) > y) {
                                angle = Math.PI + Math.abs(Math.atan((adjustScaleY(hardware.mouse.moveY) - y) / (adjustScaleX(hardware.mouse.moveX) - x)));
                            }
                            else if (adjustScaleY(hardware.mouse.moveY) < y && adjustScaleX(hardware.mouse.moveX) > x) {
                                angle = Math.PI - Math.abs(Math.atan((adjustScaleY(hardware.mouse.moveY) - y) / (adjustScaleX(hardware.mouse.moveX) - x)));
                            }
                            else {
                                angle = Math.abs(Math.atan((adjustScaleY(hardware.mouse.moveY) - y) / (adjustScaleX(hardware.mouse.moveX) - x)));
                            }
                        }
                        classicUI.transformer.wheelInput.angle = angle >= 0 ? (angle <= classicUI.transformer.wheelInput.maxAngle ? angle : classicUI.transformer.wheelInput.maxAngle) : 0;
                        var cSpeedPercent = (classicUI.transformer.wheelInput.angle / classicUI.transformer.wheelInput.maxAngle) * 100;
                        if (hardware.mouse.wheelScrollY < 0 && hardware.mouse.wheelScrolls && !(adjustScaleY(hardware.mouse.wheelY) > y && adjustScaleX(hardware.mouse.wheelX) < x) && cSpeedPercent < trainParams.minSpeed) {
                            cSpeedPercent = trainParams.minSpeed;
                            classicUI.transformer.wheelInput.angle = (cSpeedPercent * classicUI.transformer.wheelInput.maxAngle) / 100;
                        }
                        trainActions.setSpeed(trainParams.selected, cSpeedPercent);
                        if (cSpeedPercent == 0) {
                            hardware.mouse.isHold = false;
                        }
                    }
                    else {
                        hardware.mouse.isHold = false;
                    }
                }
                else {
                    classicUI.transformer.wheelInput.angle = 0;
                    trains[trainParams.selected].speedInPercent = 0;
                    trains[trainParams.selected].move = false;
                    hardware.mouse.isHold = false;
                }
                if (classicUI.transformer.wheelInput.angle > 0 && classicUI.transformer.wheelInput.angle < classicUI.transformer.wheelInput.maxAngle && !hardware.mouse.isDrag) {
                    hardware.mouse.cursor = "grabbing";
                }
            }
            if (APP_DATA.debug && debug.paint) {
                contextForeground.save();
                var x = classicUI.transformer.x + classicUI.transformer.width / 2 + classicUI.transformer.wheelInput.diffY * Math.sin(classicUI.transformer.angle);
                var y = classicUI.transformer.y + classicUI.transformer.height / 2 - classicUI.transformer.wheelInput.diffY * Math.cos(classicUI.transformer.angle);
                contextForeground.fillStyle = "red";
                contextForeground.fillRect(x - 2, y - 2, 4, 4);
                var a = -(classicUI.transformer.wheelInput.diffY - classicUI.transformer.wheelInput.height / 2);
                var b = classicUI.transformer.width / 2 - (classicUI.transformer.width / 2 - classicUI.transformer.wheelInput.width / 2);
                var c = classicUI.transformer.wheelInput.diffY + classicUI.transformer.wheelInput.height / 2;
                var d = b;
                var x1 = classicUI.transformer.x + classicUI.transformer.width / 2;
                var y1 = classicUI.transformer.y + classicUI.transformer.height / 2;
                var xArr = [x1 + c * Math.sin(classicUI.transformer.angle) - d * Math.cos(classicUI.transformer.angle), x1 + c * Math.sin(classicUI.transformer.angle), x1 + c * Math.sin(classicUI.transformer.angle) + d * Math.cos(classicUI.transformer.angle), x1 - (a + b) * Math.cos(classicUI.transformer.angle), x1 - a * Math.cos(classicUI.transformer.angle), x1 - (a - b) * Math.cos(classicUI.transformer.angle)];
                var yArr = [y1 - c * Math.cos(classicUI.transformer.angle) - d * Math.sin(classicUI.transformer.angle), y1 - c * Math.cos(classicUI.transformer.angle), y1 - c * Math.cos(classicUI.transformer.angle) + d * Math.sin(classicUI.transformer.angle), y1 + (a - b) * Math.sin(classicUI.transformer.angle), y1 + a * Math.sin(classicUI.transformer.angle), y1 + (a + b) * Math.sin(classicUI.transformer.angle)];
                contextForeground.fillRect(xArr[0], yArr[0], 4, 4);
                contextForeground.fillRect(xArr[1], yArr[1], 4, 4);
                contextForeground.fillRect(xArr[2], yArr[2], 4, 4);
                contextForeground.fillRect(xArr[3], yArr[3], 4, 4);
                contextForeground.fillRect(xArr[4], yArr[4], 4, 4);
                contextForeground.fillRect(xArr[5], yArr[5], 4, 4);
                var x = x1 + classicUI.transformer.wheelInput.diffY * Math.sin(classicUI.transformer.angle);
                var y = y1 - classicUI.transformer.wheelInput.diffY * Math.cos(classicUI.transformer.angle);
                contextForeground.beginPath();
                contextForeground.strokeStyle = "black";
                contextForeground.arc(x, y, classicUI.transformer.wheelInput.width / 2, Math.PI, Math.PI + classicUI.transformer.wheelInput.maxAngle, false);
                contextForeground.stroke();
                contextForeground.beginPath();
                contextForeground.strokeStyle = "red";
                contextForeground.arc(x, y, classicUI.transformer.wheelInput.width / 2, Math.PI, Math.PI + (trainParams.minSpeed * classicUI.transformer.wheelInput.maxAngle) / 100, false);
                contextForeground.stroke();
                contextForeground.restore();
            }
        }
        /////SWITCHES/////
        var wasPointer = hardware.mouse.cursor != "default" || gui.controlCenter;
        Object.keys(switches).forEach(function (key) {
            Object.keys(switches[key]).forEach(function (side) {
                contextForeground.save();
                contextForeground.beginPath();
                contextForeground.arc(background.x + switches[key][side].x, background.y + switches[key][side].y, switchParams.radius, 0, 2 * Math.PI);
                if (!wasPointer && contextForeground.isPointInPath(hardware.mouse.moveX, hardware.mouse.moveY) && !hardware.mouse.isDrag) {
                    hardware.mouse.cursor = "pointer";
                }
                contextForeground.restore();
            });
        });
        Object.keys(switches).forEach(function (key) {
            Object.keys(switches[key]).forEach(function (side) {
                contextForeground.save();
                contextForeground.beginPath();
                contextForeground.arc(background.x + switches[key][side].x, background.y + switches[key][side].y, switchParams.radius, 0, 2 * Math.PI);
                if (hardware.mouse.isHold && contextForeground.isPointInPath(hardware.mouse.moveX, hardware.mouse.moveY) && !inTrain) {
                    if (clickTimeOut !== undefined && clickTimeOut !== null) {
                        clearTimeout(clickTimeOut);
                        clickTimeOut = null;
                    }
                    clickTimeOut = setTimeout(function () {
                        clickTimeOut = null;
                        hardware.mouse.isHold = false;
                        switchActions.turn(key, side);
                    }, hardware.lastInputTouch > hardware.lastInputMouse ? doubleTouchWaitTime : 0);
                    contextForeground.restore();
                }
                else if (!hardware.mouse.isHold && switches[key][side].lastStateChange != undefined && frameNo - switches[key][side].lastStateChange < switchParams.showDuration) {
                    contextForeground.fillStyle = switches[key][side].turned ? "rgba(144, 255, 144,1)" : "rgba(255,0,0,1)";
                    contextForeground.fill();
                    contextForeground.restore();
                }
                else if (!hardware.mouse.isHold && switches[key][side].lastStateChange != undefined && frameNo - switches[key][side].lastStateChange < switchParams.showDurationFade) {
                    contextForeground.restore();
                    contextForeground.save();
                    contextForeground.beginPath();
                    var fac = 1 - (frameNo - switchParams.showDuration - switches[key][side].lastStateChange) / (switchParams.showDurationFade - switchParams.showDuration);
                    contextForeground.fillStyle = switches[key][side].turned ? "rgba(144, 255, 144," + fac + ")" : "rgba(255,0,0," + fac + ")";
                    contextForeground.arc(background.x + switches[key][side].x, background.y + switches[key][side].y, fac * switchParams.radius, 0, 2 * Math.PI);
                    contextForeground.fill();
                    contextForeground.restore();
                }
                else if ((client.chosenInputMethod == "mouse" && !wasPointer && !hardware.mouse.isHold && (switches[key][side].lastStateChange == undefined || frameNo - switches[key][side].lastStateChange > switchParams.showDurationEnd) && contextForeground.isPointInPath(hardware.mouse.moveX, hardware.mouse.moveY)) || (hardware.mouse.isHold && hardware.mouse.cursor == "default" && (clickTimeOut === null || clickTimeOut === undefined))) {
                    contextForeground.restore();
                    contextForeground.save();
                    contextForeground.lineWidth = 5;
                    contextForeground.translate(background.x + switches[key][side].x, background.y + switches[key][side].y);
                    if (switches[key][side].turned) {
                        switchesLocate(switches[key][side].angles.normal, 0.9 * switchParams.radius, "rgba(255, 235, 235, 1)");
                        switchesLocate(switches[key][side].angles.turned, 1.25 * switchParams.radius, "rgba(170, 255, 170,1)");
                    }
                    else {
                        switchesLocate(switches[key][side].angles.turned, 0.9 * switchParams.radius, "rgba(235, 255, 235, 1)");
                        switchesLocate(switches[key][side].angles.normal, 1.25 * switchParams.radius, "rgba(255,40,40,1)");
                    }
                    contextForeground.save();
                    contextForeground.beginPath();
                    contextForeground.lineWidth = 5;
                    contextForeground.arc(0, 0, 0.2 * switchParams.radius + (konamiState < 0 ? Math.random() * 0.3 * switchParams.radius : 0), 0, 2 * Math.PI);
                    contextForeground.fillStyle = switches[key][side].turned ? "rgba(144, 238, 144,1)" : "rgba(255,0,0,1)";
                    contextForeground.fill();
                    contextForeground.restore();
                    contextForeground.restore();
                    if (APP_DATA.debug && debug.paint) {
                        contextForeground.save();
                        contextForeground.beginPath();
                        contextForeground.lineWidth = 1;
                        contextForeground.arc(background.x + switches[key][side].x, background.y + switches[key][side].y, switchParams.radius, 0, 2 * Math.PI);
                        contextForeground.closePath();
                        contextForeground.strokeStyle = switches[key][side].turned ? "rgba(144, 238, 144,1)" : "rgba(255,0,0,1)";
                        contextForeground.stroke();
                        contextForeground.restore();
                    }
                }
                else {
                    if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 8)) {
                        contextForeground.save();
                        var textWidth = background.width / 100;
                        contextForeground.translate(background.x + switches[key][side].x, background.y + switches[key][side].y);
                        contextForeground.beginPath();
                        contextForeground.fillStyle = "#bb4220";
                        contextForeground.strokeStyle = "darkred";
                        contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                        contextForeground.fill();
                        contextForeground.stroke();
                        contextForeground.font = measureFontSize("8", "monospace", 100, textWidth, 5, textWidth / 10);
                        contextForeground.fillStyle = "black";
                        contextForeground.textAlign = "center";
                        contextForeground.textBaseline = "middle";
                        var metrics = contextForeground.measureText("8");
                        if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                            contextForeground.fillText("8", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                        }
                        else {
                            contextForeground.fillText("8", 0, 0);
                        }
                        contextForeground.restore();
                    }
                    contextForeground.restore();
                }
            });
        });
        /////DEBUG/////
        if (APP_DATA.debug && debug.paint && debug.trainReady) {
            context.save();
            context.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvas.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvas.height) / 2 + client.zoomAndTilt.offsetY);
            debug.drawPoints.forEach(function (point) {
                var c = Math.max(Math.round(100 * (100 - 100 * point.weight)) / 100, 0);
                context.fillStyle = "rgb(" + c + "," + c + "," + c + ")";
                context.fillRect(point.x - 3, point.y - 3, 6, 6);
            });
            context.restore();
            if (client.zoomAndTilt.realScale > 1) {
                context.save();
                context.fillStyle = "violet";
                context.fillRect(client.zoomAndTilt.pinchX - 10, client.zoomAndTilt.pinchY - 10, 20, 20);
                context.restore();
            }
            context.save();
            context.lineWidth = 5;
            context.strokeStyle = "red";
            context.fillStyle = "blue";
            var debugPoints = [rotationPoints.inner.narrow, rotationPoints.inner.wide, rotationPoints.outer.narrow];
            for (var debugPoint in debugPoints) {
                context.save();
                for (var debugPointI in debugPoints[debugPoint].x) {
                    context.beginPath();
                    context.arc(debugPoints[debugPoint].x[debugPointI] + background.x, debugPoints[debugPoint].y[debugPointI] + background.y, background.width / 100, 0, 2 * Math.PI);
                    context.fill();
                }
                context.restore();
                context.save();
                context.beginPath();
                context.moveTo(debugPoints[debugPoint].x[0] + background.x, debugPoints[debugPoint].y[0] + background.y);
                context.lineTo(debugPoints[debugPoint].x[1] + background.x, debugPoints[debugPoint].y[1] + background.y);
                context.stroke();
                context.restore();
                context.save();
                context.beginPath();
                context.moveTo(debugPoints[debugPoint].x[2] + background.x, debugPoints[debugPoint].y[2] + background.y);
                context.lineTo(debugPoints[debugPoint].x[3] + background.x, debugPoints[debugPoint].y[3] + background.y);
                context.stroke();
                context.restore();
                context.save();
                context.beginPath();
                context.moveTo(debugPoints[debugPoint].x[1] + background.x, debugPoints[debugPoint].y[1] + background.y);
                context.bezierCurveTo(debugPoints[debugPoint].x[4] + background.x, debugPoints[debugPoint].y[4] + background.y, debugPoints[debugPoint].x[5] + background.x, debugPoints[debugPoint].y[5] + background.y, debugPoints[debugPoint].x[2] + background.x, debugPoints[debugPoint].y[2] + background.y);
                context.stroke();
                context.restore();
                context.save();
                context.beginPath();
                context.moveTo(debugPoints[debugPoint].x[3] + background.x, debugPoints[debugPoint].y[3] + background.y);
                context.bezierCurveTo(debugPoints[debugPoint].x[6] + background.x, debugPoints[debugPoint].y[6] + background.y, debugPoints[debugPoint].x[7] + background.x, debugPoints[debugPoint].y[7] + background.y, debugPoints[debugPoint].x[0] + background.x, debugPoints[debugPoint].y[0] + background.y);
                context.stroke();
                context.restore();
            }
            context.save();
            context.beginPath();
            context.moveTo(rotationPoints.outer.narrow.x[1] + background.x, rotationPoints.outer.narrow.y[1] + background.y);
            context.bezierCurveTo(rotationPoints.inner2outer.right.x[1] + background.x, rotationPoints.inner2outer.right.y[1] + background.y, rotationPoints.inner2outer.right.x[2] + background.x, rotationPoints.inner2outer.right.y[2] + background.y, rotationPoints.inner.narrow.x[2] + background.x, rotationPoints.inner.narrow.y[2] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.inner.narrow.x[3] + background.x, rotationPoints.inner.narrow.y[3] + background.y);
            context.bezierCurveTo(rotationPoints.inner2outer.left.x[1] + background.x, rotationPoints.inner2outer.left.y[1] + background.y, rotationPoints.inner2outer.left.x[2] + background.x, rotationPoints.inner2outer.left.y[2] + background.y, rotationPoints.outer.narrow.x[0] + background.x, rotationPoints.outer.narrow.y[0] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.altState3.left.x[1] + background.x, rotationPoints.outer.altState3.left.y[1] + background.y);
            context.lineTo(rotationPoints.outer.altState3.right.x[1] + background.x, rotationPoints.outer.altState3.right.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.altState3.left.x[0] + background.x, rotationPoints.outer.altState3.left.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.altState3.left.x[3] + background.x, rotationPoints.outer.altState3.left.y[3] + background.y, rotationPoints.outer.altState3.left.x[3] + background.x, rotationPoints.outer.altState3.left.y[3] + background.y, rotationPoints.outer.altState3.left.x[2] + background.x, rotationPoints.outer.altState3.left.y[2] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.altState3.left.x[2] + background.x, rotationPoints.outer.altState3.left.y[2] + background.y);
            context.bezierCurveTo(rotationPoints.outer.altState3.left.x[4] + background.x, rotationPoints.outer.altState3.left.y[4] + background.y, rotationPoints.outer.altState3.left.x[4] + background.x, rotationPoints.outer.altState3.left.y[4] + background.y, rotationPoints.outer.altState3.left.x[1] + background.x, rotationPoints.outer.altState3.left.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.altState3.right.x[0] + background.x, rotationPoints.outer.altState3.right.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.altState3.right.x[3] + background.x, rotationPoints.outer.altState3.right.y[3] + background.y, rotationPoints.outer.altState3.right.x[3] + background.x, rotationPoints.outer.altState3.right.y[3] + background.y, rotationPoints.outer.altState3.right.x[2] + background.x, rotationPoints.outer.altState3.right.y[2] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.altState3.right.x[2] + background.x, rotationPoints.outer.altState3.right.y[2] + background.y);
            context.bezierCurveTo(rotationPoints.outer.altState3.right.x[4] + background.x, rotationPoints.outer.altState3.right.y[4] + background.y, rotationPoints.outer.altState3.right.x[4] + background.x, rotationPoints.outer.altState3.right.y[4] + background.y, rotationPoints.outer.altState3.right.x[1] + background.x, rotationPoints.outer.altState3.right.y[1] + background.y);
            context.stroke();
            for (var debugPointI in rotationPoints.outer.altState3.left.x) {
                context.beginPath();
                context.arc(rotationPoints.outer.altState3.left.x[debugPointI] + background.x, rotationPoints.outer.altState3.left.y[debugPointI] + background.y, background.width / 100, 0, 2 * Math.PI);
                context.arc(rotationPoints.outer.altState3.right.x[debugPointI] + background.x, rotationPoints.outer.altState3.right.y[debugPointI] + background.y, background.width / 100, 0, 2 * Math.PI);
                context.fill();
            }
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSiding.enter.x[0] + background.x, rotationPoints.outer.rightSiding.enter.y[0] + background.y);
            context.lineTo(rotationPoints.outer.rightSiding.enter.x[1] + background.x, rotationPoints.outer.rightSiding.enter.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSiding.curve.x[0] + background.x, rotationPoints.outer.rightSiding.curve.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.rightSiding.curve.x[1] + background.x, rotationPoints.outer.rightSiding.curve.y[1] + background.y, rotationPoints.outer.rightSiding.curve.x[2] + background.x, rotationPoints.outer.rightSiding.curve.y[2] + background.y, rotationPoints.outer.rightSiding.curve.x[3] + background.x, rotationPoints.outer.rightSiding.curve.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.arc(rotationPoints.outer.rightSiding.curve.x[0] + background.x, rotationPoints.outer.rightSiding.curve.y[0] + background.y, background.width / 100, 0, 2 * Math.PI);
            context.arc(rotationPoints.outer.rightSiding.curve.x[1] + background.x, rotationPoints.outer.rightSiding.curve.y[1] + background.y, background.width / 100, 0, 2 * Math.PI);
            context.fill();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSiding.end.x[0] + background.x, rotationPoints.outer.rightSiding.end.y[0] + background.y);
            context.lineTo(rotationPoints.outer.rightSiding.end.x[1] + background.x, rotationPoints.outer.rightSiding.end.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSiding.continueCurve0.x[0] + background.x, rotationPoints.outer.rightSiding.continueCurve0.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.rightSiding.continueCurve0.x[1] + background.x, rotationPoints.outer.rightSiding.continueCurve0.y[1] + background.y, rotationPoints.outer.rightSiding.continueCurve0.x[2] + background.x, rotationPoints.outer.rightSiding.continueCurve0.y[2] + background.y, rotationPoints.outer.rightSiding.continueCurve0.x[3] + background.x, rotationPoints.outer.rightSiding.continueCurve0.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSiding.continueLine0.x[0] + background.x, rotationPoints.outer.rightSiding.continueLine0.y[0] + background.y);
            context.lineTo(rotationPoints.outer.rightSiding.continueLine0.x[1] + background.x, rotationPoints.outer.rightSiding.continueLine0.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSiding.continueCurve1.x[0] + background.x, rotationPoints.outer.rightSiding.continueCurve1.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.rightSiding.continueCurve1.x[1] + background.x, rotationPoints.outer.rightSiding.continueCurve1.y[1] + background.y, rotationPoints.outer.rightSiding.continueCurve1.x[2] + background.x, rotationPoints.outer.rightSiding.continueCurve1.y[2] + background.y, rotationPoints.outer.rightSiding.continueCurve1.x[3] + background.x, rotationPoints.outer.rightSiding.continueCurve1.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSiding.continueLine1.x[0] + background.x, rotationPoints.outer.rightSiding.continueLine1.y[0] + background.y);
            context.lineTo(rotationPoints.outer.rightSiding.continueLine1.x[1] + background.x, rotationPoints.outer.rightSiding.continueLine1.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSiding.continueCurve2.x[0] + background.x, rotationPoints.outer.rightSiding.continueCurve2.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.rightSiding.continueCurve2.x[1] + background.x, rotationPoints.outer.rightSiding.continueCurve2.y[1] + background.y, rotationPoints.outer.rightSiding.continueCurve2.x[2] + background.x, rotationPoints.outer.rightSiding.continueCurve2.y[2] + background.y, rotationPoints.outer.rightSiding.continueCurve2.x[3] + background.x, rotationPoints.outer.rightSiding.continueCurve2.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSiding.rejoin.x[0] + background.x, rotationPoints.outer.rightSiding.rejoin.y[0] + background.y);
            context.lineTo(rotationPoints.outer.rightSiding.rejoin.x[1] + background.x, rotationPoints.outer.rightSiding.rejoin.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSidingPassing.diverge.x[0] + background.x, rotationPoints.outer.rightSidingPassing.diverge.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.rightSidingPassing.diverge.x[1] + background.x, rotationPoints.outer.rightSidingPassing.diverge.y[1] + background.y, rotationPoints.outer.rightSidingPassing.diverge.x[2] + background.x, rotationPoints.outer.rightSidingPassing.diverge.y[2] + background.y, rotationPoints.outer.rightSidingPassing.diverge.x[3] + background.x, rotationPoints.outer.rightSidingPassing.diverge.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSidingPassing.curve0.x[0] + background.x, rotationPoints.outer.rightSidingPassing.curve0.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.rightSidingPassing.curve0.x[1] + background.x, rotationPoints.outer.rightSidingPassing.curve0.y[1] + background.y, rotationPoints.outer.rightSidingPassing.curve0.x[2] + background.x, rotationPoints.outer.rightSidingPassing.curve0.y[2] + background.y, rotationPoints.outer.rightSidingPassing.curve0.x[3] + background.x, rotationPoints.outer.rightSidingPassing.curve0.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSidingPassing.line0.x[0] + background.x, rotationPoints.outer.rightSidingPassing.line0.y[0] + background.y);
            context.lineTo(rotationPoints.outer.rightSidingPassing.line0.x[1] + background.x, rotationPoints.outer.rightSidingPassing.line0.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSidingPassing.curve1.x[0] + background.x, rotationPoints.outer.rightSidingPassing.curve1.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.rightSidingPassing.curve1.x[1] + background.x, rotationPoints.outer.rightSidingPassing.curve1.y[1] + background.y, rotationPoints.outer.rightSidingPassing.curve1.x[2] + background.x, rotationPoints.outer.rightSidingPassing.curve1.y[2] + background.y, rotationPoints.outer.rightSidingPassing.curve1.x[3] + background.x, rotationPoints.outer.rightSidingPassing.curve1.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSidingPassing.line1.x[0] + background.x, rotationPoints.outer.rightSidingPassing.line1.y[0] + background.y);
            context.lineTo(rotationPoints.outer.rightSidingPassing.line1.x[1] + background.x, rotationPoints.outer.rightSidingPassing.line1.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSidingPassing.curve2.x[0] + background.x, rotationPoints.outer.rightSidingPassing.curve2.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.rightSidingPassing.curve2.x[1] + background.x, rotationPoints.outer.rightSidingPassing.curve2.y[1] + background.y, rotationPoints.outer.rightSidingPassing.curve2.x[2] + background.x, rotationPoints.outer.rightSidingPassing.curve2.y[2] + background.y, rotationPoints.outer.rightSidingPassing.curve2.x[3] + background.x, rotationPoints.outer.rightSidingPassing.curve2.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSidingPassing.line2.x[0] + background.x, rotationPoints.outer.rightSidingPassing.line2.y[0] + background.y);
            context.lineTo(rotationPoints.outer.rightSidingPassing.line2.x[1] + background.x, rotationPoints.outer.rightSidingPassing.line2.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.rightSidingPassing.merge.x[0] + background.x, rotationPoints.outer.rightSidingPassing.merge.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.rightSidingPassing.merge.x[1] + background.x, rotationPoints.outer.rightSidingPassing.merge.y[1] + background.y, rotationPoints.outer.rightSidingPassing.merge.x[2] + background.x, rotationPoints.outer.rightSidingPassing.merge.y[2] + background.y, rotationPoints.outer.rightSidingPassing.merge.x[3] + background.x, rotationPoints.outer.rightSidingPassing.merge.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.sCurve0.x[0] + background.x, rotationPoints.outer.upperSiding.sCurve0.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.upperSiding.sCurve0.x[1] + background.x, rotationPoints.outer.upperSiding.sCurve0.y[1] + background.y, rotationPoints.outer.upperSiding.sCurve0.x[2] + background.x, rotationPoints.outer.upperSiding.sCurve0.y[2] + background.y, rotationPoints.outer.upperSiding.sCurve0.x[3] + background.x, rotationPoints.outer.upperSiding.sCurve0.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.sCurve1.x[0] + background.x, rotationPoints.outer.upperSiding.sCurve1.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.upperSiding.sCurve1.x[1] + background.x, rotationPoints.outer.upperSiding.sCurve1.y[1] + background.y, rotationPoints.outer.upperSiding.sCurve1.x[2] + background.x, rotationPoints.outer.upperSiding.sCurve1.y[2] + background.y, rotationPoints.outer.upperSiding.sCurve1.x[3] + background.x, rotationPoints.outer.upperSiding.sCurve1.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.parallel.x[0] + background.x, rotationPoints.outer.upperSiding.parallel.y[0] + background.y);
            context.lineTo(rotationPoints.outer.upperSiding.parallel.x[1] + background.x, rotationPoints.outer.upperSiding.parallel.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.loopCurve0.x[0] + background.x, rotationPoints.outer.upperSiding.loopCurve0.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.upperSiding.loopCurve0.x[1] + background.x, rotationPoints.outer.upperSiding.loopCurve0.y[1] + background.y, rotationPoints.outer.upperSiding.loopCurve0.x[2] + background.x, rotationPoints.outer.upperSiding.loopCurve0.y[2] + background.y, rotationPoints.outer.upperSiding.loopCurve0.x[3] + background.x, rotationPoints.outer.upperSiding.loopCurve0.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.pillar.x[0] + background.x, rotationPoints.outer.upperSiding.pillar.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.upperSiding.pillar.x[1] + background.x, rotationPoints.outer.upperSiding.pillar.y[1] + background.y, rotationPoints.outer.upperSiding.pillar.x[2] + background.x, rotationPoints.outer.upperSiding.pillar.y[2] + background.y, rotationPoints.outer.upperSiding.pillar.x[3] + background.x, rotationPoints.outer.upperSiding.pillar.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.loopCurve1.x[0] + background.x, rotationPoints.outer.upperSiding.loopCurve1.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.upperSiding.loopCurve1.x[1] + background.x, rotationPoints.outer.upperSiding.loopCurve1.y[1] + background.y, rotationPoints.outer.upperSiding.loopCurve1.x[2] + background.x, rotationPoints.outer.upperSiding.loopCurve1.y[2] + background.y, rotationPoints.outer.upperSiding.loopCurve1.x[3] + background.x, rotationPoints.outer.upperSiding.loopCurve1.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.loopCurve2.x[0] + background.x, rotationPoints.outer.upperSiding.loopCurve2.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.upperSiding.loopCurve2.x[1] + background.x, rotationPoints.outer.upperSiding.loopCurve2.y[1] + background.y, rotationPoints.outer.upperSiding.loopCurve2.x[2] + background.x, rotationPoints.outer.upperSiding.loopCurve2.y[2] + background.y, rotationPoints.outer.upperSiding.loopCurve2.x[3] + background.x, rotationPoints.outer.upperSiding.loopCurve2.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.loopLine0.x[0] + background.x, rotationPoints.outer.upperSiding.loopLine0.y[0] + background.y);
            context.lineTo(rotationPoints.outer.upperSiding.loopLine0.x[1] + background.x, rotationPoints.outer.upperSiding.loopLine0.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.loopCurve3.x[0] + background.x, rotationPoints.outer.upperSiding.loopCurve3.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.outer.upperSiding.loopCurve3.x[1] + background.x, rotationPoints.outer.upperSiding.loopCurve3.y[1] + background.y, rotationPoints.outer.upperSiding.loopCurve3.x[2] + background.x, rotationPoints.outer.upperSiding.loopCurve3.y[2] + background.y, rotationPoints.outer.upperSiding.loopCurve3.x[3] + background.x, rotationPoints.outer.upperSiding.loopCurve3.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.outer.upperSiding.loopLine1.x[0] + background.x, rotationPoints.outer.upperSiding.loopLine1.y[0] + background.y);
            context.lineTo(rotationPoints.outer.upperSiding.loopLine1.x[1] + background.x, rotationPoints.outer.upperSiding.loopLine1.y[1] + background.y);
            context.stroke();
            context.strokeStyle = "rgba(175,0,0," + (switches.sidings1.left.turned && switches.sidings2.left.turned ? "1" : "0.3") + ")";
            context.beginPath();
            context.moveTo(rotationPoints.inner.sidings.first.x[0] + background.x, rotationPoints.inner.sidings.first.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.inner.sidings.first.x[1] + background.x, rotationPoints.inner.sidings.first.y[1] + background.y, rotationPoints.inner.sidings.first.x[2] + background.x, rotationPoints.inner.sidings.first.y[2] + background.y, rotationPoints.inner.sidings.first.x[3] + background.x, rotationPoints.inner.sidings.first.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.inner.sidings.firstS1.x[0] + background.x, rotationPoints.inner.sidings.firstS1.y[0] + background.y);
            context.lineTo(rotationPoints.inner.sidings.firstS1.x[1] + background.x, rotationPoints.inner.sidings.firstS1.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.inner.sidings.firstS2.x[0] + background.x, rotationPoints.inner.sidings.firstS2.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.inner.sidings.firstS2.x[1] + background.x, rotationPoints.inner.sidings.firstS2.y[1] + background.y, rotationPoints.inner.sidings.firstS2.x[2] + background.x, rotationPoints.inner.sidings.firstS2.y[2] + background.y, rotationPoints.inner.sidings.firstS2.x[3] + background.x, rotationPoints.inner.sidings.firstS2.y[3] + background.y);
            context.stroke();
            context.strokeStyle = "rgba(150,0,0," + (switches.sidings1.left.turned && !switches.sidings2.left.turned && switches.sidings3.left.turned ? "1" : "0.3") + ")";
            context.beginPath();
            context.moveTo(rotationPoints.inner.sidings.second.x[0] + background.x, rotationPoints.inner.sidings.second.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.inner.sidings.second.x[1] + background.x, rotationPoints.inner.sidings.second.y[1] + background.y, rotationPoints.inner.sidings.second.x[2] + background.x, rotationPoints.inner.sidings.second.y[2] + background.y, rotationPoints.inner.sidings.second.x[3] + background.x, rotationPoints.inner.sidings.second.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.inner.sidings.secondS1.x[0] + background.x, rotationPoints.inner.sidings.secondS1.y[0] + background.y);
            context.lineTo(rotationPoints.inner.sidings.secondS1.x[1] + background.x, rotationPoints.inner.sidings.secondS1.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.inner.sidings.secondS2.x[0] + background.x, rotationPoints.inner.sidings.secondS2.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.inner.sidings.secondS2.x[1] + background.x, rotationPoints.inner.sidings.secondS2.y[1] + background.y, rotationPoints.inner.sidings.secondS2.x[2] + background.x, rotationPoints.inner.sidings.secondS2.y[2] + background.y, rotationPoints.inner.sidings.secondS2.x[3] + background.x, rotationPoints.inner.sidings.secondS2.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.strokeStyle = "rgba(125,0,0," + (switches.sidings1.left.turned && !switches.sidings2.left.turned && !switches.sidings3.left.turned ? "1" : "0.3") + ")";
            context.beginPath();
            context.moveTo(rotationPoints.inner.sidings.third.x[0] + background.x, rotationPoints.inner.sidings.third.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.inner.sidings.third.x[1] + background.x, rotationPoints.inner.sidings.third.y[1] + background.y, rotationPoints.inner.sidings.third.x[2] + background.x, rotationPoints.inner.sidings.third.y[2] + background.y, rotationPoints.inner.sidings.third.x[3] + background.x, rotationPoints.inner.sidings.third.y[3] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.inner.sidings.thirdS1.x[0] + background.x, rotationPoints.inner.sidings.thirdS1.y[0] + background.y);
            context.lineTo(rotationPoints.inner.sidings.thirdS1.x[1] + background.x, rotationPoints.inner.sidings.thirdS1.y[1] + background.y);
            context.stroke();
            context.beginPath();
            context.moveTo(rotationPoints.inner.sidings.thirdS2.x[0] + background.x, rotationPoints.inner.sidings.thirdS2.y[0] + background.y);
            context.bezierCurveTo(rotationPoints.inner.sidings.thirdS2.x[1] + background.x, rotationPoints.inner.sidings.thirdS2.y[1] + background.y, rotationPoints.inner.sidings.thirdS2.x[2] + background.x, rotationPoints.inner.sidings.thirdS2.y[2] + background.y, rotationPoints.inner.sidings.thirdS2.x[3] + background.x, rotationPoints.inner.sidings.thirdS2.y[3] + background.y);
            context.stroke();
            context.restore();
            context.save();
            context.fillStyle = "yellow";
            context.beginPath();
            context.arc(switches.outer2inner.right.x + background.x, switches.outer2inner.right.y / switchParams.beforeFac + background.y, background.width / 100, 0, 2 * Math.PI);
            context.fill();
            context.beginPath();
            context.arc(switches.outer2inner.left.x + background.x, switches.outer2inner.left.y / switchParams.beforeFac + background.y, background.width / 100, 0, 2 * Math.PI);
            context.fill();
            context.beginPath();
            context.arc(switches.innerWide.right.x + background.x, switches.innerWide.right.y * switchParams.beforeFac + background.y, background.width / 100, 0, 2 * Math.PI);
            context.fill();
            context.beginPath();
            context.arc(switches.innerWide.left.x + background.x, switches.innerWide.left.y * switchParams.beforeFac + background.y, background.width / 100, 0, 2 * Math.PI);
            context.fill();
            context.restore();
            if (switchParams.beforeAddSidings && switchParams.beforeAddSidings.length >= 2) {
                context.save();
                context.strokeStyle = "orange";
                context.lineWidth = 3;
                context.beginPath();
                context.moveTo(switches.sidings2.left.x + background.x - background.width / 20, switches.sidings2.left.y + background.y + switchParams.beforeAddSidings[0]);
                context.lineTo(switches.sidings2.left.x + background.x, switches.sidings2.left.y + background.y + switchParams.beforeAddSidings[0]);
                context.stroke();
                context.beginPath();
                context.moveTo(switches.sidings3.left.x + background.x - background.width / 20, switches.sidings3.left.y + background.y + switchParams.beforeAddSidings[1]);
                context.lineTo(switches.sidings3.left.x + background.x, switches.sidings3.left.y + background.y + switchParams.beforeAddSidings[1]);
                context.stroke();
                context.restore();
            }
            context.lineWidth = 2;
            context.fillStyle = "black";
            context.strokeStyle = "black";
            for (var debugTrain in trains) {
                context.save();
                context.translate(trains[debugTrain].x, trains[debugTrain].y);
                context.rotate(trains[debugTrain].displayAngle);
                context.strokeRect(-trains[debugTrain].width / 2, -trains[debugTrain].height / 2, trains[debugTrain].width, trains[debugTrain].height);
                context.restore();
                context.save();
                context.translate(trains[debugTrain].front.x, trains[debugTrain].front.y);
                context.rotate(trains[debugTrain].front.angle);
                context.beginPath();
                context.arc(0, -trains[debugTrain].height / 2, background.width / 200, 0, 2 * Math.PI);
                context.arc(0, 0, background.width / 200, 0, 2 * Math.PI);
                context.arc(0, trains[debugTrain].height / 2, background.width / 200, 0, 2 * Math.PI);
                context.fill();
                context.restore();
                context.save();
                context.translate(trains[debugTrain].back.x, trains[debugTrain].back.y);
                context.rotate(trains[debugTrain].back.angle);
                context.beginPath();
                context.arc(0, -trains[debugTrain].height / 2, background.width / 200, 0, 2 * Math.PI);
                context.arc(0, 0, background.width / 200, 0, 2 * Math.PI);
                context.arc(0, trains[debugTrain].height / 2, background.width / 200, 0, 2 * Math.PI);
                context.fill();
                context.restore();
                context.save();
                context.translate(trains[debugTrain].x, trains[debugTrain].y);
                context.rotate(trains[debugTrain].displayAngle);
                context.translate(trains[debugTrain].width / 2, 0);
                context.beginPath();
                context.moveTo(0, -(background.width * (trainParams.trackWidth / 2)));
                context.lineTo(0, background.width * (trainParams.trackWidth / 2));
                context.lineWidth = background.width / 150;
                context.strokeStyle = "orange";
                context.stroke();
                context.restore();
                if (trains[debugTrain].wheels?.front) {
                    context.save();
                    context.translate(trains[debugTrain].wheels.front.leftX, trains[debugTrain].wheels.front.leftY);
                    context.beginPath();
                    context.arc(0, 0, background.width / 400, 0, 2 * Math.PI);
                    context.fillStyle = "#ffff00";
                    context.fill();
                    context.restore();
                    context.save();
                    context.translate(trains[debugTrain].wheels.front.rightX, trains[debugTrain].wheels.front.rightY);
                    context.beginPath();
                    context.arc(0, 0, background.width / 400, 0, 2 * Math.PI);
                    context.fillStyle = "#dddd00";
                    context.fill();
                    context.restore();
                }
                if (trains[debugTrain].wheels?.back) {
                    context.save();
                    context.translate(trains[debugTrain].wheels.back.leftX, trains[debugTrain].wheels.back.leftY);
                    context.beginPath();
                    context.arc(0, 0, background.width / 400, 0, 2 * Math.PI);
                    context.fillStyle = "#bbbb00";
                    context.fill();
                    context.restore();
                    context.save();
                    context.translate(trains[debugTrain].wheels.back.rightX, trains[debugTrain].wheels.back.rightY);
                    context.beginPath();
                    context.arc(0, 0, background.width / 400, 0, 2 * Math.PI);
                    context.fillStyle = "#999900";
                    context.fill();
                    context.restore();
                }
                for (var debugTrainCar in trains[debugTrain].cars) {
                    context.save();
                    context.translate(trains[debugTrain].cars[debugTrainCar].x, trains[debugTrain].cars[debugTrainCar].y);
                    context.rotate(trains[debugTrain].cars[debugTrainCar].displayAngle);
                    context.strokeRect(-trains[debugTrain].cars[debugTrainCar].width / 2, -trains[debugTrain].cars[debugTrainCar].height / 2, trains[debugTrain].cars[debugTrainCar].width, trains[debugTrain].cars[debugTrainCar].height);
                    context.restore();
                    context.save();
                    context.translate(trains[debugTrain].cars[debugTrainCar].front.x, trains[debugTrain].cars[debugTrainCar].front.y);
                    context.rotate(trains[debugTrain].cars[debugTrainCar].front.angle);
                    context.beginPath();
                    context.arc(0, -trains[debugTrain].cars[debugTrainCar].height / 2, background.width / 200, 0, 2 * Math.PI);
                    context.arc(0, 0, background.width / 200, 0, 2 * Math.PI);
                    context.arc(0, trains[debugTrain].cars[debugTrainCar].height / 2, background.width / 200, 0, 2 * Math.PI);
                    context.fill();
                    context.restore();
                    context.save();
                    context.translate(trains[debugTrain].cars[debugTrainCar].back.x, trains[debugTrain].cars[debugTrainCar].back.y);
                    context.rotate(trains[debugTrain].cars[debugTrainCar].back.angle);
                    context.beginPath();
                    context.arc(0, -trains[debugTrain].cars[debugTrainCar].height / 2, background.width / 200, 0, 2 * Math.PI);
                    context.arc(0, 0, background.width / 200, 0, 2 * Math.PI);
                    context.arc(0, trains[debugTrain].cars[debugTrainCar].height / 2, background.width / 200, 0, 2 * Math.PI);
                    context.fill();
                    context.restore();
                    if (trains[debugTrain].cars[debugTrainCar].wheels?.front) {
                        context.save();
                        context.translate(trains[debugTrain].cars[debugTrainCar].wheels.front.leftX, trains[debugTrain].cars[debugTrainCar].wheels.front.leftY);
                        context.beginPath();
                        context.arc(0, 0, background.width / 400, 0, 2 * Math.PI);
                        context.fillStyle = "#ffff00";
                        context.fill();
                        context.restore();
                        context.save();
                        context.translate(trains[debugTrain].cars[debugTrainCar].wheels.front.rightX, trains[debugTrain].cars[debugTrainCar].wheels.front.rightY);
                        context.beginPath();
                        context.arc(0, 0, background.width / 400, 0, 2 * Math.PI);
                        context.fillStyle = "#dddd00";
                        context.fill();
                        context.restore();
                    }
                    if (trains[debugTrain].cars[debugTrainCar].wheels?.back) {
                        context.save();
                        context.translate(trains[debugTrain].cars[debugTrainCar].wheels.back.leftX, trains[debugTrain].cars[debugTrainCar].wheels.back.leftY);
                        context.beginPath();
                        context.arc(0, 0, background.width / 400, 0, 2 * Math.PI);
                        context.fillStyle = "#bbbb00";
                        context.fill();
                        context.restore();
                        context.save();
                        context.translate(trains[debugTrain].cars[debugTrainCar].wheels.back.rightX, trains[debugTrain].cars[debugTrainCar].wheels.back.rightY);
                        context.beginPath();
                        context.arc(0, 0, background.width / 400, 0, 2 * Math.PI);
                        context.fillStyle = "#999900";
                        context.fill();
                        context.restore();
                    }
                }
                context.save();
                context.translate(trains[debugTrain].outerX, trains[debugTrain].outerY);
                context.beginPath();
                context.arc(0, 0, background.width / 450, 0, 2 * Math.PI);
                context.fillStyle = "green";
                context.fill();
                context.restore();
            }
            debug.drawPointsCrash.forEach(function (point) {
                context.fillStyle = "rgb(" + Math.round(100 + Math.random() * 155) + "," + Math.round(100 + Math.random() * 155) + "," + Math.round(100 + Math.random() * 155) + ")";
                context.fillRect(point.x - 4, point.y - 4, 8, 8);
            });
            context.restore();
        }
    }
    /////CONTROL CENTER/////
    if ((client.zoomAndTilt.realScale == 1 || gui.three) && gui.controlCenter) {
        var colorLight = "floralwhite";
        var colorDark = "rgb(120,120,120)";
        var colorBorder = "rgba(255,255,255,0.7)";
        var contextClick = controlCenter.mouse.clickEvent && Math.abs(hardware.mouse.downX - hardware.mouse.upX) < canvasGesture.width / 100 && Math.abs(hardware.mouse.downY - hardware.mouse.upY) < canvasGesture.width / 100;
        controlCenter.mouse.clickEvent = false;
        hardware.mouse.cursor = "default";
        contextForeground.save();
        contextForeground.textBaseline = "middle";
        contextForeground.translate(background.x + controlCenter.translateOffset, background.y + controlCenter.translateOffset);
        contextForeground.fillStyle = "rgba(0,0,0,0.5)";
        contextForeground.fillRect(0, 0, background.width - 2 * controlCenter.translateOffset, background.height - 2 * controlCenter.translateOffset);
        if (hardware.mouse.moveX > background.x + controlCenter.translateOffset && hardware.mouse.moveY > background.y + controlCenter.translateOffset && hardware.mouse.moveX < background.x + controlCenter.translateOffset + controlCenter.maxTextWidth / 8 && hardware.mouse.moveY < background.y + controlCenter.translateOffset + controlCenter.maxTextHeight) {
            hardware.mouse.cursor = "pointer";
        }
        contextForeground.fillStyle = "rgb(255,120,120)";
        contextForeground.strokeStyle = colorBorder;
        contextForeground.strokeRect(0, 0, controlCenter.maxTextWidth / 8, controlCenter.maxTextHeight);
        contextForeground.save();
        contextForeground.translate(controlCenter.maxTextWidth / 16, controlCenter.maxTextHeight / 2);
        contextForeground.rotate(-Math.PI / 2);
        contextForeground.font = controlCenter.fontSizes.closeTextHeight + "px " + controlCenter.fontFamily;
        contextForeground.fillText(getString("generalClose", "", "upper"), -controlCenter.maxTextHeight / 2 + (controlCenter.maxTextHeight / 2 - contextForeground.measureText(getString("generalClose", "", "upper")).width / 2), controlCenter.fontSizes.closeTextHeight / 6);
        contextForeground.restore();
        if (contextClick && hardware.mouse.upX - background.x - controlCenter.translateOffset > 0 && hardware.mouse.upX - background.x - controlCenter.translateOffset < controlCenter.maxTextWidth / 8 && hardware.mouse.upY - background.y - controlCenter.translateOffset > 0 && hardware.mouse.upY - background.y - controlCenter.translateOffset < controlCenter.maxTextHeight * trains.length) {
            gui.controlCenter = false;
            controlCenter.mouse.wheelScrolls = false;
            if (gui.infoOverlay) {
                drawMenu("items-change");
            }
        }
        /////CONTROL CENTER/Cars/////
        if (controlCenter.showCarCenter) {
            if (carParams.init) {
                var maxTextHeight = controlCenter.maxTextHeight / (cars.length + 1);
                for (var cCar = -1; cCar < cars.length; cCar++) {
                    var cText, cTextHeight, cTextWidth;
                    if (cCar == -1) {
                        cText = getString("appScreenCarControlCenterAutoModeActivate");
                        cTextHeight = controlCenter.fontSizes.carSizes.init.autoModeActivate;
                        cTextWidth = controlCenter.fontSizes.carSizes.init.autoModeActivateLength;
                    }
                    else {
                        cText = formatJSString(getString("appScreenCarControlCenterStartCar"), getString(["appScreenCarNames", cCar]));
                        cTextHeight = controlCenter.fontSizes.carSizes.init.carNames[cCar];
                        cTextWidth = controlCenter.fontSizes.carSizes.init.carNamesLength[cCar];
                    }
                    contextForeground.font = cTextHeight + "px " + controlCenter.fontFamily;
                    contextForeground.fillStyle = colorLight;
                    contextForeground.fillText(cText, controlCenter.maxTextWidth / 8 + 0.9375 * controlCenter.maxTextWidth - cTextWidth / 2, maxTextHeight * (cCar + 1) + maxTextHeight / 2);
                    contextForeground.strokeStyle = colorLight;
                    contextForeground.strokeRect(controlCenter.maxTextWidth / 8, maxTextHeight * (cCar + 1), 1.875 * controlCenter.maxTextWidth, maxTextHeight);
                    if (hardware.mouse.moveX > background.x + controlCenter.translateOffset + controlCenter.maxTextWidth / 8 && hardware.mouse.moveY > background.y + controlCenter.translateOffset + maxTextHeight * (cCar + 1) && hardware.mouse.moveX < background.x + controlCenter.translateOffset + 2 * controlCenter.maxTextWidth && hardware.mouse.moveY < background.y + controlCenter.translateOffset + maxTextHeight * (cCar + 2)) {
                        hardware.mouse.cursor = "pointer";
                        if (contextClick && cCar == -1) {
                            carActions.auto.start();
                        }
                        else if (contextClick) {
                            carActions.manual.start(cCar);
                        }
                    }
                }
            }
            else if (carParams.autoModeOff) {
                var maxTextHeight = controlCenter.maxTextHeight / cars.length;
                for (var cCar = 0; cCar < cars.length; cCar++) {
                    var noCollisionCCar = !carCollisionCourse(cCar, false);
                    var noCollisionCCar2 = !carCollisionCourse(cCar, false, -1);
                    var cText = formatJSString(getString(["appScreenCarNames", cCar]));
                    contextForeground.font = controlCenter.fontSizes.carSizes.manual.carNames[cCar] + "px " + controlCenter.fontFamily;
                    contextForeground.fillStyle = colorLight;
                    contextForeground.fillText(cText, controlCenter.maxTextWidth / 8 + 0.5625 * controlCenter.maxTextWidth - controlCenter.fontSizes.carSizes.manual.carNamesLength[cCar] / 2, maxTextHeight * cCar + maxTextHeight / 2);
                    contextForeground.strokeStyle = colorLight;
                    contextForeground.strokeRect(controlCenter.maxTextWidth / 8, maxTextHeight * cCar, 1.125 * controlCenter.maxTextWidth, maxTextHeight);
                    var canMove = noCollisionCCar && (cars[cCar].backwardsState === undefined || cars[cCar].backwardsState === 0);
                    contextForeground.save();
                    contextForeground.translate(1.375 * controlCenter.maxTextWidth, maxTextHeight * cCar + maxTextHeight / 2);
                    contextForeground.strokeStyle = canMove ? (cars[cCar].move ? "rgb(255,180,180)" : "rgb(180,255,180)") : colorDark;
                    contextForeground.fillStyle = contextForeground.strokeStyle;
                    contextForeground.lineWidth = Math.ceil(maxTextHeight / 20);
                    contextForeground.beginPath();
                    contextForeground.moveTo(0, -maxTextHeight / 18);
                    contextForeground.lineTo(0, -maxTextHeight / 3);
                    contextForeground.stroke();
                    contextForeground.strokeStyle = canMove ? colorLight : colorDark;
                    contextForeground.beginPath();
                    contextForeground.rotate(-Math.PI / 2);
                    contextForeground.arc(0, 0, maxTextHeight / 3.5, 0.15 * Math.PI, 1.85 * Math.PI);
                    contextForeground.stroke();
                    contextForeground.restore();
                    contextForeground.strokeRect(1.25 * controlCenter.maxTextWidth, maxTextHeight * cCar, 0.25 * controlCenter.maxTextWidth, maxTextHeight);
                    if (canMove) {
                        if (hardware.mouse.moveX > background.x + controlCenter.translateOffset + controlCenter.maxTextWidth * 1.25 && hardware.mouse.moveY > background.y + controlCenter.translateOffset + maxTextHeight * cCar && hardware.mouse.moveX < background.x + controlCenter.translateOffset + 1.5 * controlCenter.maxTextWidth && hardware.mouse.moveY < background.y + controlCenter.translateOffset + maxTextHeight * (cCar + 1)) {
                            hardware.mouse.cursor = "pointer";
                            if (contextClick) {
                                if (cars[cCar].move) {
                                    carActions.manual.stop(cCar);
                                }
                                else {
                                    carActions.manual.start(cCar);
                                }
                            }
                        }
                    }
                    var canStepBack = !cars[cCar].move && cars[cCar].backwardsState === 0 && !(cars[cCar].cType == "start" && cars[cCar].counter == cars[cCar].startFrame) && noCollisionCCar2;
                    contextForeground.save();
                    contextForeground.translate(1.625 * controlCenter.maxTextWidth, maxTextHeight * cCar + maxTextHeight / 2);
                    contextForeground.rotate(Math.PI);
                    contextForeground.strokeStyle = canStepBack ? colorLight : colorDark;
                    contextForeground.fillStyle = contextForeground.strokeStyle;
                    contextForeground.lineWidth = Math.ceil(maxTextHeight / 5);
                    contextForeground.beginPath();
                    contextForeground.moveTo(-controlCenter.maxTextWidth * 0.075, 0);
                    contextForeground.lineTo(controlCenter.maxTextWidth * 0.051, 0);
                    contextForeground.stroke();
                    contextForeground.beginPath();
                    contextForeground.moveTo(controlCenter.maxTextWidth * 0.05, -0.25 * maxTextHeight);
                    contextForeground.lineTo(controlCenter.maxTextWidth * 0.05, 0.25 * maxTextHeight);
                    contextForeground.lineTo(controlCenter.maxTextWidth * 0.1, 0);
                    contextForeground.lineTo(controlCenter.maxTextWidth * 0.05, -0.25 * maxTextHeight);
                    contextForeground.fill();
                    contextForeground.restore();
                    contextForeground.strokeRect(1.5 * controlCenter.maxTextWidth, maxTextHeight * cCar, 0.25 * controlCenter.maxTextWidth, maxTextHeight);
                    if (canStepBack) {
                        if (hardware.mouse.moveX > background.x + controlCenter.translateOffset + controlCenter.maxTextWidth * 1.5 && hardware.mouse.moveY > background.y + controlCenter.translateOffset + maxTextHeight * cCar && hardware.mouse.moveX < background.x + controlCenter.translateOffset + 1.75 * controlCenter.maxTextWidth && hardware.mouse.moveY < background.y + controlCenter.translateOffset + maxTextHeight * (cCar + 1)) {
                            hardware.mouse.cursor = "pointer";
                            if (contextClick) {
                                carActions.manual.backwards(cCar);
                            }
                        }
                    }
                    var canBackToRoot = !cars[cCar].move && cars[cCar].backwardsState === 0 && !(cars[cCar].cType == "start" && cars[cCar].counter == cars[cCar].startFrame) && noCollisionCCar2;
                    contextForeground.save();
                    contextForeground.translate(1.75 * controlCenter.maxTextWidth, maxTextHeight * cCar);
                    contextForeground.strokeStyle = canBackToRoot ? "rgb(225,220,210)" : colorDark;
                    contextForeground.fillStyle = contextForeground.strokeStyle;
                    var maxHouseWidth = 4 * maxTextHeight;
                    contextForeground.translate((controlCenter.maxTextWidth / 4 - maxHouseWidth / 4) / 2, 0);
                    contextForeground.fillRect((5 * maxHouseWidth) / 64, maxHouseWidth / 8.1, (3 * maxHouseWidth) / 32, maxHouseWidth / 15.8);
                    contextForeground.fillStyle = canBackToRoot ? "rgb(255,180,180)" : colorDark;
                    contextForeground.fillRect(0.085 * maxHouseWidth, maxHouseWidth / 12, maxHouseWidth / 32, maxHouseWidth / 30);
                    contextForeground.beginPath();
                    contextForeground.moveTo((4.5 * maxHouseWidth) / 64, maxHouseWidth / 8);
                    contextForeground.lineTo((11.5 * maxHouseWidth) / 64, maxHouseWidth / 8);
                    contextForeground.lineTo(maxHouseWidth / 8, maxHouseWidth / 16);
                    contextForeground.lineTo((4.5 * maxHouseWidth) / 64, maxHouseWidth / 8);
                    contextForeground.fill();
                    contextForeground.closePath();
                    if (canBackToRoot) {
                        contextForeground.fillStyle = "rgb(70,121,70)";
                        contextForeground.fillRect((6 * maxHouseWidth) / 64, maxHouseWidth / 8.1 + maxHouseWidth / 31.6, maxHouseWidth / 32, maxHouseWidth / 31.6);
                        contextForeground.beginPath();
                        contextForeground.moveTo((6 * maxHouseWidth) / 64, maxHouseWidth / 8 + maxHouseWidth / 31.6);
                        contextForeground.arc((6 * maxHouseWidth) / 64 + maxHouseWidth / 63.2, maxHouseWidth / 8 + maxHouseWidth / 31.6, maxHouseWidth / 63.2, 0, Math.PI, true);
                        contextForeground.fill();
                    }
                    contextForeground.restore();
                    contextForeground.strokeRect(1.75 * controlCenter.maxTextWidth, maxTextHeight * cCar, 0.25 * controlCenter.maxTextWidth, maxTextHeight);
                    if (canBackToRoot) {
                        if (hardware.mouse.moveX > background.x + controlCenter.translateOffset + controlCenter.maxTextWidth * 1.75 && hardware.mouse.moveY > background.y + controlCenter.translateOffset + maxTextHeight * cCar && hardware.mouse.moveX < background.x + controlCenter.translateOffset + 2 * controlCenter.maxTextWidth && hardware.mouse.moveY < background.y + controlCenter.translateOffset + maxTextHeight * (cCar + 1)) {
                            hardware.mouse.cursor = "pointer";
                            if (contextClick) {
                                carActions.manual.park(cCar);
                            }
                        }
                    }
                }
            }
            else {
                var maxTextHeight = controlCenter.maxTextHeight / 2;
                for (var cCar = 0; cCar < 2; cCar++) {
                    var cText, cTextHeight, cTextWidth;
                    if (cCar == 0 && carParams.autoModeRuns) {
                        cText = getString("appScreenCarControlCenterAutoModePause");
                        cTextHeight = controlCenter.fontSizes.carSizes.auto.pause;
                        cTextWidth = controlCenter.fontSizes.carSizes.auto.pauseLength;
                    }
                    else if (cCar == 0) {
                        cText = getString("appScreenCarControlCenterAutoModeResume");
                        cTextHeight = controlCenter.fontSizes.carSizes.auto.resume;
                        cTextWidth = controlCenter.fontSizes.carSizes.auto.resumeLength;
                    }
                    else {
                        cText = getString("appScreenCarControlCenterAutoModeBackToRoot");
                        cTextHeight = controlCenter.fontSizes.carSizes.auto.backToRoot;
                        cTextWidth = controlCenter.fontSizes.carSizes.auto.backToRootLength;
                    }
                    contextForeground.font = cTextHeight + "px " + controlCenter.fontFamily;
                    contextForeground.fillStyle = colorLight;
                    if (hardware.mouse.moveX > background.x + controlCenter.translateOffset + controlCenter.maxTextWidth / 8 && hardware.mouse.moveY > background.y + controlCenter.translateOffset + maxTextHeight * cCar && hardware.mouse.moveX < background.x + controlCenter.translateOffset + 2 * controlCenter.maxTextWidth && hardware.mouse.moveY < background.y + controlCenter.translateOffset + maxTextHeight * (cCar + 1)) {
                        if (cCar == 0) {
                            hardware.mouse.cursor = "pointer";
                            if (contextClick && carParams.autoModeRuns) {
                                carActions.auto.pause();
                            }
                            else if (contextClick) {
                                carActions.auto.resume();
                            }
                        }
                        else if (cCar == 1) {
                            if (!carParams.autoModeRuns && !carParams.isBackToRoot) {
                                hardware.mouse.cursor = "pointer";
                                if (contextClick) {
                                    carActions.auto.end();
                                }
                            }
                        }
                    }
                    if (cCar == 1 && (carParams.autoModeRuns || carParams.isBackToRoot)) {
                        contextForeground.fillStyle = colorDark;
                    }
                    contextForeground.fillText(cText, controlCenter.maxTextWidth / 8 + 0.9375 * controlCenter.maxTextWidth - cTextWidth / 2, maxTextHeight * cCar + maxTextHeight / 2);
                    contextForeground.strokeStyle = colorLight;
                    contextForeground.strokeRect(controlCenter.maxTextWidth / 8, maxTextHeight * cCar, 1.875 * controlCenter.maxTextWidth, maxTextHeight);
                }
            }
            /////CONTROL CENTER/Trains/////
        }
        else {
            for (var cTrain = 0; cTrain < trains.length; cTrain++) {
                var maxTextHeight = controlCenter.maxTextHeight / trains.length;
                var noCollisionCTrain = !trains[cTrain].crash;
                if (noCollisionCTrain && hardware.mouse.moveX > background.x + controlCenter.translateOffset + controlCenter.maxTextWidth && hardware.mouse.moveY > background.y + controlCenter.translateOffset + maxTextHeight * cTrain && hardware.mouse.moveX < background.x + controlCenter.translateOffset + 1.75 * controlCenter.maxTextWidth && hardware.mouse.moveY < background.y + controlCenter.translateOffset + maxTextHeight * (cTrain + 1)) {
                    hardware.mouse.cursor = "pointer";
                }
                contextForeground.font = controlCenter.fontSizes.trainSizes.trainNames[cTrain] + "px " + controlCenter.fontFamily;
                contextForeground.fillStyle = colorLight;
                contextForeground.fillText(getString(["appScreenTrainNames", cTrain]), controlCenter.maxTextWidth / 8 + (0.875 * controlCenter.maxTextWidth) / 2 - controlCenter.fontSizes.trainSizes.trainNamesLength[cTrain] / 2, maxTextHeight * cTrain + maxTextHeight / 2);
                var cTrainPercent = trains[cTrain].speedInPercent == undefined || !trains[cTrain].move || trains[cTrain].accelerationSpeed < 0 ? 0 : Math.round(trains[cTrain].speedInPercent);
                contextForeground.fillStyle = contextForeground.strokeStyle = colorBorder;
                contextForeground.strokeRect(controlCenter.maxTextWidth / 8, maxTextHeight * cTrain, 0.875 * controlCenter.maxTextWidth, maxTextHeight);
                if (cTrainPercent == 0) {
                    contextForeground.fillStyle = noCollisionCTrain ? colorLight : colorDark;
                    contextForeground.font = controlCenter.fontSizes.trainSizes.speedTextHeight + "px " + controlCenter.fontFamily;
                    contextForeground.fillText(getString("appScreenControlCenterSpeedOff"), controlCenter.maxTextWidth + (controlCenter.maxTextWidth * 0.5) / 2 - contextForeground.measureText(getString("appScreenControlCenterSpeedOff")).width / 2, maxTextHeight * cTrain + maxTextHeight / 2);
                }
                contextForeground.fillRect(controlCenter.maxTextWidth, maxTextHeight * cTrain, (controlCenter.maxTextWidth * 0.5 * cTrainPercent) / 100, maxTextHeight);
                if (cTrainPercent > 0) {
                    contextForeground.fillStyle = colorDark;
                    contextForeground.font = controlCenter.fontSizes.trainSizes.speedTextHeight + "px " + controlCenter.fontFamily;
                    contextForeground.fillText(cTrainPercent + "%", controlCenter.maxTextWidth + (controlCenter.maxTextWidth * 0.5) / 2 - contextForeground.measureText(cTrainPercent + "%").width / 2, maxTextHeight * cTrain + maxTextHeight / 2);
                }
                var isClick = contextClick && hardware.mouse.upX - background.x - controlCenter.translateOffset > controlCenter.maxTextWidth && hardware.mouse.upX - background.x - controlCenter.translateOffset < controlCenter.maxTextWidth * 1.5 && hardware.mouse.upY - background.y - controlCenter.translateOffset > maxTextHeight * cTrain && hardware.mouse.upY - background.y - controlCenter.translateOffset < maxTextHeight * cTrain + maxTextHeight;
                var isHold = controlCenter.mouse.hold && hardware.mouse.downX - background.x - controlCenter.translateOffset > controlCenter.maxTextWidth && hardware.mouse.downX - background.x - controlCenter.translateOffset < controlCenter.maxTextWidth * 1.5 && hardware.mouse.downY - background.y - controlCenter.translateOffset > maxTextHeight * cTrain && hardware.mouse.downY - background.y - controlCenter.translateOffset < maxTextHeight * cTrain + maxTextHeight && hardware.mouse.moveX - background.x - controlCenter.translateOffset > controlCenter.maxTextWidth && hardware.mouse.moveX - background.x - controlCenter.translateOffset < controlCenter.maxTextWidth * 1.5 && hardware.mouse.moveY - background.y - controlCenter.translateOffset > maxTextHeight * cTrain && hardware.mouse.moveY - background.y - controlCenter.translateOffset < maxTextHeight * cTrain + maxTextHeight;
                if (noCollisionCTrain && (isClick || isHold || (controlCenter.mouse.wheelScrolls && hardware.mouse.wheelScrollY != 0 && hardware.mouse.wheelX - background.x - controlCenter.translateOffset > controlCenter.maxTextWidth && hardware.mouse.wheelX - background.x - controlCenter.translateOffset < controlCenter.maxTextWidth * 1.5 && hardware.mouse.wheelY - background.y - controlCenter.translateOffset > maxTextHeight * cTrain && hardware.mouse.wheelY - background.y - controlCenter.translateOffset < maxTextHeight * cTrain + maxTextHeight))) {
                    var newSpeed;
                    if (isClick || isHold) {
                        newSpeed = Math.round((((isClick ? hardware.mouse.upX : hardware.mouse.moveX) - background.x - controlCenter.translateOffset - controlCenter.maxTextWidth) / controlCenter.maxTextWidth / 0.5) * 100);
                        hardware.mouse.cursor = "grabbing";
                    }
                    else {
                        if (trains[cTrain].speedInPercent == undefined || trains[cTrain].speedInPercent < trainParams.minSpeed) {
                            newSpeed = trainParams.minSpeed;
                        }
                        else {
                            newSpeed = Math.round(trains[cTrain].speedInPercent * (hardware.mouse.wheelScrollY < 0 ? 1.1 : 0.9));
                        }
                    }
                    if (newSpeed > 95) {
                        newSpeed = 100;
                    }
                    trainActions.setSpeed(cTrain, newSpeed, true);
                }
                contextForeground.strokeRect(controlCenter.maxTextWidth, maxTextHeight * cTrain, controlCenter.maxTextWidth * 0.5, maxTextHeight);
                if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 9)) {
                    contextForeground.save();
                    var textWidth = background.width / 100;
                    contextForeground.translate(controlCenter.maxTextWidth + textWidth * 1.5, maxTextHeight * cTrain + textWidth * 1.5);
                    contextForeground.beginPath();
                    contextForeground.fillStyle = "#dfbbff";
                    contextForeground.strokeStyle = "violet";
                    contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                    contextForeground.fill();
                    contextForeground.stroke();
                    contextForeground.font = measureFontSize("9", "monospace", 100, textWidth, 5, textWidth / 10);
                    contextForeground.fillStyle = "black";
                    contextForeground.textAlign = "center";
                    contextForeground.textBaseline = "middle";
                    var metrics = contextForeground.measureText("9");
                    if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                        contextForeground.fillText("9", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                    }
                    else {
                        contextForeground.fillText("9", 0, 0);
                    }
                    contextForeground.restore();
                }
                if (noCollisionCTrain && contextClick && hardware.mouse.upX - background.x - controlCenter.translateOffset > controlCenter.maxTextWidth * 1.5 && hardware.mouse.upX - background.x - controlCenter.translateOffset < controlCenter.maxTextWidth * 1.75 && hardware.mouse.upY - background.y - controlCenter.translateOffset > maxTextHeight * cTrain && hardware.mouse.upY - background.y - controlCenter.translateOffset < maxTextHeight * cTrain + maxTextHeight) {
                    if (trains[cTrain].accelerationSpeed > 0) {
                        trainActions.stop(cTrain, true);
                    }
                    else {
                        trainActions.start(cTrain, 50, true);
                    }
                }
                contextForeground.save();
                contextForeground.translate(controlCenter.maxTextWidth * 1.625, maxTextHeight / 2 + maxTextHeight * cTrain);
                contextForeground.strokeStyle = noCollisionCTrain ? (trains[cTrain].move && trains[cTrain].accelerationSpeed > 0 ? "rgb(255,180,180)" : "rgb(180,255,180)") : colorDark;
                contextForeground.fillStyle = contextForeground.strokeStyle;
                contextForeground.lineWidth = Math.ceil(maxTextHeight / 20);
                contextForeground.beginPath();
                contextForeground.moveTo(0, -maxTextHeight / 18);
                contextForeground.lineTo(0, -maxTextHeight / 3);
                contextForeground.stroke();
                contextForeground.strokeStyle = noCollisionCTrain ? colorLight : colorDark;
                contextForeground.beginPath();
                contextForeground.rotate(-Math.PI / 2);
                contextForeground.arc(0, 0, maxTextHeight / 3.5, 0.15 * Math.PI, 1.85 * Math.PI);
                contextForeground.stroke();
                contextForeground.restore();
                contextForeground.strokeRect(controlCenter.maxTextWidth * 1.5, maxTextHeight * cTrain, controlCenter.maxTextWidth * 0.25, maxTextHeight);
                if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 10)) {
                    contextForeground.save();
                    var textWidth = background.width / 100;
                    contextForeground.translate(controlCenter.maxTextWidth * 1.5 + textWidth * 1.5, maxTextHeight * cTrain + textWidth * 1.5);
                    contextForeground.beginPath();
                    contextForeground.fillStyle = "#dfbbff";
                    contextForeground.strokeStyle = "violet";
                    contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                    contextForeground.fill();
                    contextForeground.stroke();
                    contextForeground.font = measureFontSize("10", "monospace", 100, textWidth, 5, textWidth / 10);
                    contextForeground.fillStyle = "black";
                    contextForeground.textAlign = "center";
                    contextForeground.textBaseline = "middle";
                    var metrics = contextForeground.measureText("10");
                    if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                        contextForeground.fillText("10", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                    }
                    else {
                        contextForeground.fillText("10", 0, 0);
                    }
                    contextForeground.restore();
                }
                if (contextClick && !trains[cTrain].move && hardware.mouse.upX - background.x - controlCenter.translateOffset > controlCenter.maxTextWidth * 1.7 && hardware.mouse.upX - background.x - controlCenter.translateOffset < controlCenter.maxTextWidth * 2 && hardware.mouse.upY - background.y - controlCenter.translateOffset > maxTextHeight * cTrain && hardware.mouse.upY - background.y - controlCenter.translateOffset < maxTextHeight * cTrain + maxTextHeight) {
                    trainActions.changeDirection(cTrain, false, true);
                }
                contextForeground.save();
                contextForeground.translate(controlCenter.maxTextWidth * 1.875, maxTextHeight / 2 + maxTextHeight * cTrain);
                if (!trains[cTrain].standardDirection) {
                    contextForeground.rotate(Math.PI);
                }
                if (trains[cTrain].move) {
                    contextForeground.strokeStyle = colorDark;
                }
                else {
                    contextForeground.strokeStyle = colorLight;
                    if (hardware.mouse.moveX > background.x + controlCenter.translateOffset + 1.75 * controlCenter.maxTextWidth && hardware.mouse.moveY > background.y + controlCenter.translateOffset + maxTextHeight * cTrain && hardware.mouse.moveX < background.x + controlCenter.translateOffset + 2 * controlCenter.maxTextWidth && hardware.mouse.moveY < background.y + controlCenter.translateOffset + maxTextHeight * cTrain + maxTextHeight) {
                        hardware.mouse.cursor = "pointer";
                    }
                }
                contextForeground.fillStyle = contextForeground.strokeStyle;
                contextForeground.lineWidth = Math.ceil(maxTextHeight / 5);
                contextForeground.beginPath();
                contextForeground.moveTo(-controlCenter.maxTextWidth * 0.075, 0);
                contextForeground.lineTo(controlCenter.maxTextWidth * 0.051, 0);
                contextForeground.stroke();
                contextForeground.beginPath();
                contextForeground.moveTo(controlCenter.maxTextWidth * 0.05, -0.25 * maxTextHeight);
                contextForeground.lineTo(controlCenter.maxTextWidth * 0.05, 0.25 * maxTextHeight);
                contextForeground.lineTo(controlCenter.maxTextWidth * 0.1, 0);
                contextForeground.lineTo(controlCenter.maxTextWidth * 0.05, -0.25 * maxTextHeight);
                contextForeground.fill();
                contextForeground.restore();
                contextForeground.strokeRect(controlCenter.maxTextWidth * 1.75, maxTextHeight * cTrain, controlCenter.maxTextWidth * 0.25, maxTextHeight);
                if (gui.infoOverlay && (menus.infoOverlay.focus == undefined || menus.infoOverlay.focus == 11)) {
                    contextForeground.save();
                    var textWidth = background.width / 100;
                    contextForeground.translate(controlCenter.maxTextWidth * 1.75 + textWidth * 1.5, maxTextHeight * cTrain + textWidth * 1.5);
                    contextForeground.beginPath();
                    contextForeground.fillStyle = "#dfbbff";
                    contextForeground.strokeStyle = "violet";
                    contextForeground.arc(0, 0, textWidth * 1.1 * menus.infoOverlay.scaleFac, 0, 2 * Math.PI);
                    contextForeground.fill();
                    contextForeground.stroke();
                    contextForeground.font = measureFontSize("11", "monospace", 100, textWidth, 5, textWidth / 10);
                    contextForeground.fillStyle = "black";
                    contextForeground.textAlign = "center";
                    contextForeground.textBaseline = "middle";
                    var metrics = contextForeground.measureText("11");
                    if (metrics.actualBoundingBoxAscent != undefined && metrics.actualBoundingBoxDescent != undefined) {
                        contextForeground.fillText("11", 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2);
                    }
                    else {
                        contextForeground.fillText("11", 0, 0);
                    }
                    contextForeground.restore();
                }
            }
        }
        contextForeground.restore();
        controlCenter.mouse.wheelScrolls = false;
    }
    else {
        controlCenter.showCarCenter = false;
        gui.controlCenter = false;
    }
    /////Multiplayer Mode/Waiting Animation/////
    if (onlineConnection.stop) {
        hardware.mouse.cursor = "default";
        multiplayerMode.waitingClock.draw();
    }
    /////Konami overlay////
    if (konamiState < 0 && gui.konamiOverlay) {
        hardware.mouse.cursor = "default";
        contextForeground.save();
        contextForeground.fillStyle = "black";
        contextForeground.fillRect(background.x, background.y, background.width, background.height);
        contextForeground.textAlign = "center";
        contextForeground.fillStyle = getKonamiGradient();
        var konamiText = getString("appScreenKonami", "!");
        contextForeground.font = measureFontSize(konamiText, "monospace", 100, background.width / 1.1, 5, background.width / 300);
        contextForeground.fillText(konamiText, background.x + background.width / 2, background.y + background.height / 2);
        contextForeground.fillText(getString("appScreenKonamiIconRow"), background.x + background.width / 2, background.y + background.height / 4);
        contextForeground.fillText(getString("appScreenKonamiIconRow"), background.x + background.width / 2, background.y + background.height / 2 + background.height / 4);
        contextForeground.restore();
    }
    /////CURSOR/////
    if (gui.three) {
        canvasForeground.style.cursor = client.chosenInputMethod != "mouse" || currentMode == Modes.DEMO ? "none" : hardware.mouse.cursor;
    }
    else {
        if (getSetting("cursorascircle") && client.chosenInputMethod == "mouse" && (hardware.mouse.isMoving || hardware.mouse.isHold || client.zoomAndTilt.realScale > 1)) {
            contextForeground.save();
            contextForeground.translate(adjustScaleX(hardware.mouse.moveX), adjustScaleY(hardware.mouse.moveY));
            contextForeground.fillStyle = hardware.mouse.cursor == "move" ? "rgba(155,155,69," + (Math.random() * 0.3 + 0.6) + ")" : hardware.mouse.cursor == "grabbing" ? "rgba(65,56,65," + (Math.random() * 0.3 + 0.6) + ")" : hardware.mouse.cursor == "pointer" ? "rgba(99,118,140," + (Math.random() * 0.3 + 0.6) + ")" : hardware.mouse.isHold ? "rgba(144,64,64," + (Math.random() * 0.3 + 0.6) + ")" : "rgba(255,250,240,0.5)";
            var rectSize = canvasForeground.width / 75;
            contextForeground.beginPath();
            contextForeground.arc(0, 0, rectSize / 2, 0, 2 * Math.PI);
            contextForeground.fill();
            contextForeground.fillStyle = hardware.mouse.cursor == "move" ? "rgba(220,220,71,1)" : hardware.mouse.cursor == "grabbing" ? "rgba(50,45,50,1)" : hardware.mouse.cursor == "pointer" ? "rgba(50,63,95,1)" : hardware.mouse.isHold ? "rgba(200,64,64,1)" : "rgba((255,250,240,0.5)";
            contextForeground.beginPath();
            contextForeground.arc(0, 0, rectSize / 4, 0, 2 * Math.PI);
            contextForeground.fill();
            contextForeground.restore();
        }
        canvasForeground.style.cursor = client.chosenInputMethod != "mouse" || getSetting("cursorascircle") || currentMode == Modes.DEMO ? "none" : hardware.mouse.cursor;
    }
    hardware.mouse.wheelScrolls = false;
    if (lastClickDoubleClick == hardware.mouse.lastClickDoubleClick && wasHold) {
        hardware.mouse.lastClickDoubleClick = false;
    }
    drawing = false;
    /////REPAINT/////
    if (drawTimeout !== undefined && drawTimeout !== null) {
        clearTimeout(drawTimeout);
    }
    if (!client.hidden) {
        var restTime = drawInterval - (Date.now() - startTime);
        if (restTime <= 0) {
            requestAnimationFrame(drawObjects);
        }
        else {
            drawTimeout = setTimeout(function () {
                requestAnimationFrame(drawObjects);
            }, restTime);
        }
    }
}
function actionSync(objectName, index = undefined, params = undefined, notification = undefined, notificationOnlyForOthers = false) {
    if (currentMode == Modes.MULTIPLAYER) {
        if (!onlineConnection.stop) {
            onlineConnection.send("action", JSON.stringify({
                objectName: objectName,
                index: index,
                params: params,
                notification: notification,
                notificationOnlyForOthers: notificationOnlyForOthers
            }));
        }
    }
    else {
        switch (objectName) {
            case "trains":
                animateWorker.postMessage({ k: "train", i: index, params: params });
                if (notification && !notificationOnlyForOthers) {
                    var notifyArr = [];
                    notification.forEach(function (elem) {
                        notifyArr.push(getString(...elem.getString));
                    });
                    var notifyStr = formatJSString(notifyArr[0], ...notifyArr.slice(1));
                    notify("#canvas-notifier", notifyStr, NotificationPriority.Default, 1000, null, null, getNotificationSpace());
                }
                break;
        }
    }
}
/*******************************************
 *                Constants                *
 ******************************************/
//Font
const defaultFont = "Roboto, sans-serif";
//Gesture Delays
const longTouchTime = 350;
const longTouchWaitTime = longTouchTime + 50;
const doubleTouchTime = 250;
const doubleTouchWaitTime = doubleTouchTime + 50;
const doubleClickTime = 200;
const doubleClickWaitTime = doubleClickTime + 50;
//Background
const background = { src: 9, secondLayer: 10 };
const background3D = { flat: { src: "background-flat" }, flatBehind: { src: "background-flat-behind" }, three: { src: "background-3d" }, aquarium: {}, burningBuilding: {} };
const continueTrack3D = {
    elements: [],
    stripMaterial: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    lineMaterial: new THREE.LineBasicMaterial(),
    resize() {
        // The rails are built again in the next frame, from the new rotation points and background
        if (continueTrack3D.group) {
            continueTrack3D.group.traverse((node) => node.geometry?.dispose());
            continueTrack3D.group.removeFromParent();
            delete continueTrack3D.group;
        }
    }
};
const aquarium3D = { backSrc: 40, fish: [41, 41, 41, 42, 42, 43].map((src) => ({ src: src, x: 0, y: 0, width: 0, height: 0, speed: 0 })) };
const burningBuilding3D = {};
//Loading animation
const loadingAnimation = {
    updateProgress(progress) {
        progress = Math.min(progress, 100);
        if (this.elementProgressText && this.elementProgressBar) {
            this.elementProgressText.textContent = progress + "%";
            this.elementProgressBar.style.left = -100 + progress + "%";
        }
    },
    init() {
        this.element = document.querySelector("#loading-anim");
        this.elementBranding = document.querySelector("#branding");
        this.elementBrandingImageAnimation = document.querySelector("#branding img");
        const element = this.elementBrandingImageAnimation;
        this.brandingImageAnimation = {
            start() {
                if (element) {
                    const filter = "blur(1px) saturate(5) sepia(1) hue-rotate({{0}}deg)";
                    element.style.transition = "filter 0.08s";
                    element.style.filter = formatJSString(filter, Math.random() * 260 + 100);
                    if (this.interval) {
                        clearInterval(this.interval);
                    }
                    this.interval = setInterval(function () {
                        element.style.filter = formatJSString(filter, Math.random() * 260 + 100);
                    }, 10);
                }
            },
            stop() {
                if (this.interval) {
                    clearInterval(this.interval);
                }
                if (element) {
                    element.style.filter = "unset";
                }
            }
        };
        this.elementProgress = document.querySelector("#percent");
        this.elementProgressText = document.querySelector("#percent #percent-text");
        this.elementProgressBar = document.querySelector("#percent #percent-progress");
        this.elementSnake = document.querySelector("#snake");
    },
    show(animate) {
        if (this.element) {
            this.element.classList.remove("hidden");
            this.element.style.transition = "unset";
            this.element.style.opacity = "unset";
        }
        this.elementBranding?.classList.remove("hidden");
        this.elementProgress?.classList.add("hidden");
        //Show progress bar if app loads slowly
        const element = this.elementProgress;
        const elementProgressHide = function () {
            element?.classList.remove("hidden");
        };
        this.showProgressTimeout = setTimeout(elementProgressHide, 2500);
        this.elementSnake?.classList.remove("hidden");
        if (animate) {
            this.brandingImageAnimation.start();
        }
    },
    hide() {
        this.brandingImageAnimation.stop();
        this.element?.classList.add("hidden");
    },
    fade(fadeOutFunction) {
        if (this.showProgressTimeout != undefined && this.showProgressTimeout != null) {
            clearTimeout(this.showProgressTimeout);
        }
        this.elementProgress?.classList.add("hidden");
        this.elementSnake?.classList.add("hidden");
        const fadeOutTime = 1.5;
        if (this.element) {
            this.element.style.transition = "opacity " + fadeOutTime + "s ease-in";
            this.element.style.opacity = "0";
            setTimeout(function () {
                loadingAnimation.hide();
                fadeOutFunction();
            }, fadeOutTime * 900);
        }
    }
};
//Text control
const textControl = {
    elements: {},
    validateSubcommand(command, args) {
        if (args.length - 1 < this.commands[command].subcommands[args[0]].args.min || args.length - 1 > this.commands[command].subcommands[args[0]].args.max) {
            return false;
        }
        for (var i = 1; i < args.length; i++) {
            if (typeof this.commands[command].subcommands[args[0]].args.patterns == "object") {
                var pattern = this.commands[command].subcommands[args[0]].args.patterns[i - 1];
                if (pattern instanceof RegExp) {
                    if (!pattern.test(args[i])) {
                        return false;
                    }
                }
            }
        }
        return true;
    },
    getSubcommandNames(command) {
        return Object.keys(this.commands[command].subcommands);
    },
    execute(command, args) {
        var commandNames = Object.keys(this.commands);
        if (!commandNames.includes(command)) {
            commandNames.shift();
            return formatJSString(getString("appScreenTextCommandsGeneralCommands"), "", commandNames.join(", "));
        }
        if (Array.isArray(args) && args.length > 0 && this.getSubcommandNames(command).includes(args[0])) {
            if (this.validateSubcommand(command, args)) {
                return this.commands[command].subcommands[args[0]].execute(args);
            }
            return formatJSString(getString("appScreenTextCommandsGeneralUsage"), [command, args[0], this.commands[command].subcommands[args[0]].usage].join(" "));
        }
        return formatJSString(getString("appScreenTextCommandsGeneralCommands"), getString(this.commands[command].nameIdentifier, "-"), textControl.getSubcommandNames(command).join(", "));
    },
    commands: {
        "/": {
            action() {
                return textControl.execute();
            }
        },
        trains: {
            subcommands: {
                list: {
                    args: { min: 0, max: 0 },
                    execute() {
                        var trainNames = [];
                        for (var i = 0; i < trains.length; i++) {
                            trainNames[i] = i + ": " + getString(["appScreenTrainNames", i]);
                        }
                        return trainNames.join(", ");
                    },
                    usage: ""
                },
                status: {
                    args: { min: 1, max: 1, patterns: [/^[0-9]+$/] },
                    execute(args) {
                        var train = parseInt(args[1], 10);
                        if (trainActions.checkRange(train)) {
                            var statusPrefix = getString(["appScreenTrainNames", train]);
                            var status = [];
                            status[status.length] = formatJSString(getString("appScreenTextCommandsTrainsMoving"), getString(trains[train].move ? "generalYes" : "generalNo"));
                            if (trains[train].move) {
                                status[status.length] = formatJSString(getString("appScreenTextCommandsTrainsStopping"), getString(trains[train].accelerationSpeed < 0 && trains[train].accelerationSpeed > -1 ? "generalYes" : "generalNo"));
                                status[status.length] = formatJSString(getString("appScreenTextCommandsTrainsStarting"), getString(trains[train].accelerationSpeed > 0 && trains[train].accelerationSpeed < 1 ? "generalYes" : "generalNo"));
                                status[status.length] = formatJSString(getString("appScreenTextCommandsTrainsSpeedInPercent"), Math.round(trains[train].speedInPercent));
                            }
                            else {
                                status[status.length] = formatJSString(getString("appScreenTextCommandsTrainsCrash"), getString(trains[train].crash ? "generalYes" : "generalNo"));
                            }
                            return formatJSString("{{0}}: {{1}}", statusPrefix, status.join(", "));
                        }
                        return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                    },
                    usage: "{number}"
                },
                start: {
                    args: { min: 1, max: 1, patterns: [/^[0-9]+$/] },
                    execute(args) {
                        var train = parseInt(args[1], 10);
                        if (trainActions.start(train, 50)) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                    },
                    usage: "{number}"
                },
                stop: {
                    args: { min: 1, max: 1, patterns: [/^([0-9]+|all)$/] },
                    execute(args) {
                        if (args[1] == "all") {
                            for (var i = 0; i < trains.length; i++) {
                                this.execute([args[0], String(i)]);
                            }
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        var train = parseInt(args[1], 10);
                        if (trainActions.stop(train)) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                    },
                    usage: "{number}|all"
                },
                turn: {
                    args: { min: 1, max: 1, patterns: [/^[0-9]+$/] },
                    execute(args) {
                        var train = parseInt(args[1], 10);
                        if (trainActions.changeDirection(train, true)) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                    },
                    usage: "{number}"
                },
                speed: {
                    args: { min: 1, max: 2, patterns: [/^[0-9]+$/, /^[+-]?[0-9]+$/] },
                    execute(args) {
                        var train = parseInt(args[1], 10);
                        if (!trainActions.checkRange(train)) {
                            return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                        }
                        if (args.length == 3) {
                            var speed;
                            if (args[2].match(/^[+][0-9]+$/)) {
                                if (trains[train].accelerationSpeed <= 0) {
                                    speed = parseInt(args[2], 10);
                                }
                                else {
                                    speed = trains[train].speedInPercent + parseInt(args[2].replace(/[^0-9]/g, ""), 10);
                                }
                            }
                            else if (args[2].match(/^[-][0-9]+$/)) {
                                if (trains[train].accelerationSpeed <= 0) {
                                    return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                                }
                                speed = trains[train].speedInPercent - parseInt(args[2].replace(/[^0-9]/g, ""), 10);
                            }
                            else if (args[2].match(/^[0-9]+$/)) {
                                speed = parseInt(args[2], 10);
                            }
                            else {
                                return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                            }
                            if (trainActions.setSpeed(train, speed)) {
                                return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                            }
                        }
                        else if (trains[train].accelerationSpeed > 0) {
                            return formatJSString(getString("appScreenTextCommandsTrainsSpeedInPercent"), Math.round(trains[train].speedInPercent));
                        }
                        return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                    },
                    usage: "{number} [[+/-]{speed}]"
                }
            },
            nameIdentifier: "appScreenTextCommandsTrainsName",
            action(args) {
                return textControl.execute("trains", args);
            }
        },
        cars: {
            subcommands: {
                list: {
                    args: { min: 0, max: 0 },
                    execute() {
                        var carNames = [];
                        for (var i = 0; i < cars.length; i++) {
                            carNames[i] = i + ": " + getString(["appScreenCarNames", i]);
                        }
                        return carNames.join(", ");
                    },
                    usage: ""
                },
                mode: {
                    args: { min: 0, max: 0 },
                    execute() {
                        if (carParams.init) {
                            return formatJSString(getString("appScreenTextCommandsCarsMode"), getString("appScreenTextCommandsCarsModeStop"));
                        }
                        else if (carParams.autoModeOff) {
                            return formatJSString(getString("appScreenTextCommandsCarsMode"), getString("appScreenTextCommandsCarsModeManual"));
                        }
                        return formatJSString(getString("appScreenTextCommandsCarsMode"), getString("appScreenTextCommandsCarsModeAuto"));
                    },
                    usage: ""
                },
                auto: {
                    args: { min: 1, max: 1, patterns: [/^(start|end|pause|resume)$/] },
                    execute(args) {
                        if (args[1] == "start" && carActions.auto.start()) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        else if (args[1] == "end" && carActions.auto.end()) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        else if (args[1] == "pause" && carActions.auto.pause()) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        else if (args[1] == "resume" && carActions.auto.resume()) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                    },
                    usage: "start|end|pause|resume"
                },
                manual: {
                    args: { min: 2, max: 2, patterns: [/^(start|stop|back|park)$/, /^[0-9]+$/] },
                    execute(args) {
                        var car = parseInt(args[2], 10);
                        if (args[1] == "start" && carActions.manual.start(car)) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        else if (args[1] == "stop" && carActions.manual.stop(car)) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        else if (args[1] == "back" && carActions.manual.backwards(car)) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        else if (args[1] == "park" && carActions.manual.park(car)) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                    },
                    usage: "start|stop|back|park {number}"
                }
            },
            nameIdentifier: "appScreenTextCommandsCarsName",
            action(args) {
                return textControl.execute("cars", args);
            }
        },
        switches: {
            subcommands: {
                list: {
                    args: { min: 0, max: 0 },
                    execute() {
                        return Object.entries(switches)
                            .map(([key, sides]) => key + " (" + Object.keys(sides).join(",") + ")")
                            .join(", ");
                    },
                    usage: ""
                },
                turn: {
                    args: { min: 2, max: 2 },
                    execute(args) {
                        if (switchActions.turn(args[1], args[2])) {
                            return getString("appScreenTextCommandsGeneralSuccess", "!", "upper");
                        }
                        return getString("appScreenTextCommandsGeneralFailure", "!", "upper");
                    },
                    usage: "{name} {side}"
                }
            },
            nameIdentifier: "appScreenTextCommandsSwitchesName",
            action(args) {
                return textControl.execute("switches", args);
            }
        },
        exit: {
            action() {
                textControl.elements.root.style.display = "";
                if (client.zoomAndTilt.realScale == 1) {
                    drawMenu("show");
                }
                gui.textControl = false;
                return "";
            }
        }
    }
};
//Control center
const controlCenter = { showCarCenter: false, fontFamily: defaultFont, mouse: { clickEvent: false, hold: false, prepare: false, wheelScrolls: false } };
//Demo mode
const demoMode = {
    leaveKeyUp(event) {
        if (event.key == "Escape") {
            switchMode(Modes.SINGLEPLAYER);
        }
    },
    leaveTimeMin: 1500,
    leaveTimeoutStart() {
        if (demoMode.leaveTimeout != undefined && demoMode.leaveTimeout != null) {
            clearTimeout(demoMode.leaveTimeout);
        }
        demoMode.leaveTimeout = setTimeout(function () {
            switchMode(Modes.SINGLEPLAYER);
        }, demoMode.leaveTimeMin);
    },
    leaveTimeoutEnd() {
        if (demoMode.leaveTimeout != undefined && demoMode.leaveTimeout != null) {
            clearTimeout(demoMode.leaveTimeout);
        }
    },
    reload() {
        switchMode(Modes.DEMO);
    }
};
//Media
const audio = {};
const audioControl = {
    init() {
        function createAudio(destinationName, destinationIndex, buffer, volume) {
            var gainNode = audio.context.createGain();
            gainNode.gain.value = volume;
            gainNode.connect(audio.context.destination);
            if (typeof destinationIndex == "number") {
                audio.gainNode[destinationName][destinationIndex] = gainNode;
                audio.buffer[destinationName][destinationIndex] = buffer;
            }
            else {
                audio.gainNode[destinationName] = gainNode;
                audio.buffer[destinationName] = buffer;
            }
        }
        function createTrainAudio(cTrainNumber) {
            try {
                fetch("./assets/audio_asset_" + cTrainNumber + "." + soundFileExtension)
                    .then((response) => {
                    if (response.ok) {
                        return response.arrayBuffer();
                    }
                    throw new Error("response not ok");
                })
                    .then((response) => {
                    audio.context.decodeAudioData(response, function (buffer) {
                        createAudio("train", cTrainNumber, buffer, 0);
                    });
                })
                    .catch((error) => {
                    if (APP_DATA.debug) {
                        console.error("Fetch-Error:", error);
                    }
                });
            }
            catch (e) {
                if (APP_DATA.debug) {
                    console.error(e);
                }
            }
        }
        const soundFileExtension = "ogg";
        if (audio.context) {
            audioControl.stopAll();
            audio.context.close();
        }
        if (trains) {
            audio.context = new AudioContext();
            audio.buffer = {};
            audio.buffer.train = [];
            audio.gainNode = {};
            audio.gainNode.train = [];
            audio.source = {};
            audio.source.train = [];
            try {
                fetch("./assets/audio_asset_crash." + soundFileExtension)
                    .then((response) => {
                    return response.arrayBuffer();
                })
                    .catch((error) => {
                    if (APP_DATA.debug) {
                        console.error("Fetch-Error:", error);
                    }
                })
                    .then((response) => {
                    audio.context.decodeAudioData(response, function (buffer) {
                        createAudio("trainCrash", null, buffer, 1);
                    });
                });
            }
            catch (e) {
                if (APP_DATA.debug) {
                    console.error(e);
                }
            }
            try {
                fetch("./assets/audio_asset_switch." + soundFileExtension)
                    .then((response) => {
                    return response.arrayBuffer();
                })
                    .catch((error) => {
                    if (APP_DATA.debug) {
                        console.error("Fetch-Error:", error);
                    }
                })
                    .then((response) => {
                    audio.context.decodeAudioData(response, function (buffer) {
                        createAudio("switch", null, buffer, 1);
                    });
                });
            }
            catch (e) {
                if (APP_DATA.debug) {
                    console.error(e);
                }
            }
            for (var i = 0; i < trains.length; i++) {
                createTrainAudio(trains[i].audioSrc);
            }
        }
    },
    setActivation(activate) {
        if (activate) {
            audioControl.init();
        }
        audio.active = activate;
        audioControl.playAndPauseAll();
    },
    playAndPauseAll() {
        if (typeof audio.context == "object") {
            const play = audioControl.mayPlay();
            if (play && audio.context.state == "suspended") {
                audio.context.resume();
            }
            else if (!play && audio.context.state == "running") {
                audio.context.suspend();
            }
            return true;
        }
        return false;
    },
    mayPlay() {
        return audio.active && !client.hidden && !(client.unfocused && SYSTEM_TOOLS.muteWhenUnfocused()) && !onlineConnection.paused;
    },
    existsObject(destinationName, destinationIndex = undefined) {
        if (typeof audio.context == "object") {
            if (typeof destinationIndex == "number") {
                if (typeof audio.source[destinationName][destinationIndex] == "object") {
                    return true;
                }
            }
            else {
                if (typeof audio.source[destinationName] == "object" && !Array.isArray(audio.source[destinationName])) {
                    return true;
                }
            }
        }
        return false;
    },
    startObject(destinationName, destinationIndex, loop) {
        if (audioControl.existsObject(destinationName, destinationIndex)) {
            return false;
        }
        if (typeof audio.context == "object") {
            var source = audio.context.createBufferSource();
            source.loop = loop;
            if (typeof destinationIndex == "number") {
                if (typeof audio.buffer[destinationName][destinationIndex] == "object" && typeof audio.gainNode[destinationName][destinationIndex] == "object") {
                    source.buffer = audio.buffer[destinationName][destinationIndex];
                    source.connect(audio.gainNode[destinationName][destinationIndex]);
                    audio.source[destinationName][destinationIndex] = source;
                }
                else {
                    return false;
                }
            }
            else {
                if (typeof audio.buffer[destinationName] == "object" && typeof audio.gainNode[destinationName] == "object" && !Array.isArray(audio.buffer[destinationName]) && !Array.isArray(audio.gainNode[destinationName])) {
                    source.buffer = audio.buffer[destinationName];
                    source.connect(audio.gainNode[destinationName]);
                    audio.source[destinationName] = source;
                }
                else {
                    return false;
                }
            }
            source.start();
            return true;
        }
        return false;
    },
    setObjectVolume(destinationName, destinationIndex, volume) {
        if (typeof audio.context == "object") {
            var gainNode;
            if (typeof destinationIndex == "number") {
                gainNode = audio.gainNode[destinationName][destinationIndex];
            }
            else {
                gainNode = audio.gainNode[destinationName];
            }
            if (typeof gainNode == "object" && !Array.isArray(gainNode) && volume != undefined) {
                gainNode.gain.value = Math.round(volume) / 100;
                return true;
            }
        }
        return false;
    },
    stopObject(destinationName, destinationIndex = undefined) {
        if (!audioControl.existsObject(destinationName, destinationIndex)) {
            return false;
        }
        if (typeof audio.context == "object") {
            if (typeof destinationIndex == "number") {
                if (typeof audio.source[destinationName][destinationIndex] == "object") {
                    audio.source[destinationName][destinationIndex].stop();
                    delete audio.source[destinationName][destinationIndex];
                    return true;
                }
            }
            else {
                if (typeof audio.source[destinationName] == "object") {
                    audio.source[destinationName].stop();
                    delete audio.source[destinationName];
                    return true;
                }
            }
        }
        return false;
    },
    stopAll() {
        if (audio.source) {
            Object.keys(audio.source).forEach((name) => {
                const value = audio.source[name];
                if (typeof value != "object") {
                    return;
                }
                if (Array.isArray(value)) {
                    value.forEach((_element, index) => {
                        audioControl.stopObject(name, index);
                    });
                }
                else {
                    audioControl.stopObject(name, undefined);
                }
            });
        }
    }
};
//3D view
const three = {
    calcScale() {
        return background.height / client.devicePixelRatio / client.height;
    },
    calcPositionX() {
        return (((background.x * 2 + background.width) / client.devicePixelRatio - client.width) / client.height) * (background.height / background.width / 2);
    },
    calcPositionY() {
        return ((client.height - (background.y * 2 + background.height) / client.devicePixelRatio) / client.height) * (background.height / background.width / 2);
    },
    cloneNode(src, cloneMaterial = false) {
        const target = src.clone();
        if (cloneMaterial) {
            target.traverse((node) => {
                if (node.isMesh) {
                    node.material = node.material.clone();
                }
            });
        }
        return target;
    },
    switchCamera(forwards = true) {
        if (forwards) {
            if (three.cameraMode == ThreeCameraModes.FOLLOW_CAR) {
                if (three.followObject < cars.length - 1) {
                    three.followObject++;
                }
                else {
                    three.cameraMode = ThreeCameraModes.BIRDS_EYE;
                    three.activeCamera = three.camera;
                }
            }
            else if (three.cameraMode == ThreeCameraModes.FOLLOW_TRAIN) {
                if (three.followObject < trains.length - 1) {
                    three.followObject++;
                }
                else {
                    if (cars.length == 0) {
                        //If car calc did not work
                        three.cameraMode = ThreeCameraModes.BIRDS_EYE;
                        three.activeCamera = three.camera;
                    }
                    else {
                        three.followObject = 0;
                        three.cameraMode = ThreeCameraModes.FOLLOW_CAR;
                        three.followCamControls.recalc();
                    }
                }
            }
            else {
                three.followObject = 0;
                three.cameraMode = ThreeCameraModes.FOLLOW_TRAIN;
                three.followCamControls.recalc();
                three.activeCamera = three.followCamera;
            }
        }
        else {
            if (three.cameraMode == ThreeCameraModes.FOLLOW_CAR) {
                if (three.followObject == 0) {
                    three.followObject = trains.length - 1;
                    three.cameraMode = ThreeCameraModes.FOLLOW_TRAIN;
                    three.followCamControls.recalc();
                }
                else {
                    three.followObject--;
                }
            }
            else if (three.cameraMode == ThreeCameraModes.FOLLOW_TRAIN) {
                if (three.followObject == 0) {
                    three.cameraMode = ThreeCameraModes.BIRDS_EYE;
                    three.activeCamera = three.camera;
                }
                else {
                    three.followObject--;
                }
            }
            else {
                if (cars.length == 0) {
                    //If car calc did not work
                    three.followObject = trains.length - 1;
                    three.cameraMode = ThreeCameraModes.FOLLOW_TRAIN;
                }
                else {
                    three.followObject = cars.length - 1;
                    three.cameraMode = ThreeCameraModes.FOLLOW_CAR;
                }
                three.followCamControls.recalc();
                three.activeCamera = three.followCamera;
            }
        }
        if (three.cameraMode == ThreeCameraModes.FOLLOW_CAR) {
            notify("#canvas-notifier", formatJSString(getString("appScreen3DViewCameraNotify", "."), getString(["appScreenCarNames", three.followObject])), NotificationPriority.Default, 2500, null, null, getNotificationSpace(), NotificationChannel.Camera3D);
        }
        else if (three.cameraMode == ThreeCameraModes.FOLLOW_TRAIN) {
            notify("#canvas-notifier", formatJSString(getString("appScreen3DViewCameraNotify", "."), getString(["appScreenTrainNames", three.followObject])), NotificationPriority.Default, 2500, null, null, getNotificationSpace(), NotificationChannel.Camera3D);
        }
        setGuiState("3d-cam-mode", three.cameraMode);
        setGuiState("3d-follow-object", three.followObject);
        resetAll();
        calcMenusAndBackground("resize");
    },
    zoom: 3,
    followCamControls: {
        recalc() {
            three.followCamControls.width = Math.min(50, client.width / 10) * client.devicePixelRatio;
            three.followCamControls.height = 0;
            three.followCamControls.padding = three.followCamControls.width / 3;
            three.followCamControls.font = measureFontSize("speed", "Material Icons", 20, three.followCamControls.width, 5, 1.2);
            three.followCamControls.textSize = parseFloat(three.followCamControls.font.replace(/^([0-9.]+)px.*$/, "$1"));
            three.followCamControls.x = (client.width - client.unsafeArea.right) * client.devicePixelRatio - three.followCamControls.width - three.followCamControls.padding;
            three.followCamControls.y = Math.min(three.followCamControls.padding, (client.height * client.devicePixelRatio) / 5);
            three.followCamControls.maxHeight = (client.height - menus.outerContainer.height - client.unsafeArea.top - client.unsafeArea.bottom) * client.devicePixelRatio - three.followCamControls.y * 2;
            three.followCamControls.y += client.unsafeArea.top * client.devicePixelRatio;
            if (three.cameraMode == ThreeCameraModes.FOLLOW_CAR) {
                const maxSymbolsInUse = 3;
                three.followCamControls.height = three.followCamControls.padding * (maxSymbolsInUse - 1) + three.followCamControls.textSize * maxSymbolsInUse;
                if (three.followCamControls.height > three.followCamControls.maxHeight) {
                    const controlWidthOld = three.followCamControls.width;
                    three.followCamControls.width *= 1 - (1 - three.followCamControls.maxHeight / three.followCamControls.height);
                    three.followCamControls.x += controlWidthOld - three.followCamControls.width;
                    three.followCamControls.padding *= 1 - (1 - three.followCamControls.maxHeight / three.followCamControls.height);
                    three.followCamControls.font = measureFontSize("speed", "Material Icons", 20, three.followCamControls.width, 5, 1.2);
                    three.followCamControls.textSize = parseFloat(three.followCamControls.font.replace(/^([0-9.]+)px.*$/, "$1"));
                }
            }
            else if (three.cameraMode == ThreeCameraModes.FOLLOW_TRAIN) {
                const maxSymbolsInUse = 1;
                three.followCamControls.draggingAreaHeight = Math.max(three.followCamControls.textSize, Math.min(three.followCamControls.width * 8, Math.min(250, (client.height - menus.outerContainer.height) / 2) * client.devicePixelRatio));
                three.followCamControls.height = three.followCamControls.draggingAreaHeight + three.followCamControls.padding * maxSymbolsInUse + three.followCamControls.textSize * maxSymbolsInUse;
                if (three.followCamControls.height > three.followCamControls.maxHeight) {
                    const controlWidthOld = three.followCamControls.width;
                    three.followCamControls.width *= 1 - (1 - three.followCamControls.maxHeight / three.followCamControls.height);
                    three.followCamControls.x += controlWidthOld - three.followCamControls.width;
                    three.followCamControls.draggingAreaHeight *= 1 - (1 - three.followCamControls.maxHeight / three.followCamControls.height);
                    three.followCamControls.padding *= 1 - (1 - three.followCamControls.maxHeight / three.followCamControls.height);
                    three.followCamControls.font = measureFontSize("speed", "Material Icons", 20, three.followCamControls.width, 5, 1.2);
                    three.followCamControls.textSize = parseFloat(three.followCamControls.font.replace(/^([0-9.]+)px.*$/, "$1"));
                }
                three.followCamControls.draggingAreaRadius = three.followCamControls.width / 4;
            }
        },
        dragging: false
    }
};
//Debug view
const debug = { paint: true };
//Client and input configuration
const hardware = { mouse: { moveX: 0, moveY: 0, downX: 0, downY: 0, downTime: 0, upX: 0, upY: 0, upTime: 0, isMoving: false, isHold: false, cursor: "default" }, keyboard: { keysHold: [] } };
const client = { devicePixelRatio: 1, zoomAndTilt: { maxScale: 6, minScale: 1.2, realScale: 1, pinchScale: 1, pinchScaleOld: 1, rotation: 0 } };
//Action definitions
const trainActions = {
    checkRange(i) {
        return i >= 0 && i < trains.length;
    },
    checkReady() {
        return currentMode != Modes.DEMO && !onlineConnection.stop;
    },
    checkAll(i) {
        return this.checkRange(i) && this.checkReady();
    },
    start(i, speed, notificationOnlyForOthers = false) {
        if (!this.checkAll(i) || trains[i].crash || trains[i].accelerationSpeed > 0 || speed <= 0 || speed > 100) {
            return false;
        }
        if (trains[i].move) {
            actionSync("trains", i, [{ accelerationSpeed: (trains[i].accelerationSpeed *= -1) }, { speedInPercent: speed }, { accelerationSpeedCustom: 1 }], [{ getString: ["appScreenObjectStarts", "."] }, { getString: [["appScreenTrainNames", i]] }], notificationOnlyForOthers);
        }
        else {
            actionSync("trains", i, [{ move: true }, { accelerationSpeed: 0 }, { speedInPercent: speed }, { accelerationSpeedCustom: 1 }], [{ getString: ["appScreenObjectStarts", "."] }, { getString: [["appScreenTrainNames", i]] }], notificationOnlyForOthers);
        }
        return true;
    },
    stop(i, notificationOnlyForOthers = false) {
        if (!this.checkAll(i) || trains[i].accelerationSpeed <= 0) {
            return false;
        }
        actionSync("trains", i, [{ accelerationSpeed: (trains[i].accelerationSpeed *= -1) }], [{ getString: ["appScreenObjectStops", "."] }, { getString: [["appScreenTrainNames", i]] }], notificationOnlyForOthers);
        return true;
    },
    changeDirection(i, highlight = false, notificationOnlyForOthers = false) {
        if (!this.checkAll(i) || trains[i].accelerationSpeed > 0 || Math.abs(trains[i].accelerationSpeed) >= 0.2) {
            return false;
        }
        if (highlight) {
            actionSync("trains", i, [{ move: false }, { standardDirection: !trains[i].standardDirection }, { lastDirectionChange: frameNo }], [{ getString: ["appScreenObjectChangesDirection", "."] }, { getString: [["appScreenTrainNames", i]] }], notificationOnlyForOthers);
        }
        else {
            actionSync("trains", i, [{ move: false }, { standardDirection: !trains[i].standardDirection }], [{ getString: ["appScreenObjectChangesDirection", "."] }, { getString: [["appScreenTrainNames", i]] }], notificationOnlyForOthers);
        }
        return true;
    },
    setSpeed(i, speed, notificationOnlyForOthers = false) {
        if (!this.checkAll(i) || speed < 0 || speed > 100) {
            return false;
        }
        if (speed < trainParams.minSpeed) {
            return this.stop(i, notificationOnlyForOthers);
        }
        if (trains[i].accelerationSpeed <= 0) {
            return this.start(i, speed, notificationOnlyForOthers);
        }
        if (trains[i].speedInPercent != speed) {
            const accSpeed = trains[i].currentSpeedInPercent / speed;
            actionSync("trains", i, [{ accelerationSpeedCustom: accSpeed }, { speedInPercent: speed }]);
        }
        return true;
    }
};
const switchActions = {
    checkExistence(key, side) {
        return Object.hasOwn(switches, key) && Object.hasOwn(switches[key], side);
    },
    turn(key, side) {
        if (!this.checkExistence(key, side)) {
            return false;
        }
        if (currentMode == Modes.MULTIPLAYER) {
            actionSync("switches", [key, side], [{ turned: !switches[key][side].turned }], [{ getString: ["appScreenSwitchTurns", "."] }]);
        }
        else {
            switches[key][side].turned = !switches[key][side].turned;
            switches[key][side].lastStateChange = frameNo;
            animateWorker.postMessage({ k: "switches", switches: switches });
            notify("#canvas-notifier", getString("appScreenSwitchTurns", "."), NotificationPriority.Default, 500, null, null, getNotificationSpace(), NotificationChannel.TrainSwitches);
        }
        if (audioControl.existsObject("switch")) {
            audioControl.stopObject("switch");
        }
        if (audioControl.mayPlay()) {
            audioControl.startObject("switch", null, false);
        }
        return true;
    }
};
const carActions = {
    auto: {
        checkReady() {
            return currentMode != Modes.DEMO && !onlineConnection.stop;
        },
        start() {
            if (this.checkReady() && carParams.init) {
                carParams.init = false;
                carParams.autoModeOff = false;
                carParams.autoModeRuns = true;
                carParams.autoModeInit = true;
                notify("#canvas-notifier", formatJSString(getString("appScreenCarAutoModeChange", "."), getString("appScreenCarAutoModeInit")), NotificationPriority.Default, 500, null, null, getNotificationSpace());
                return true;
            }
            return false;
        },
        end() {
            if (this.checkReady() && !carParams.autoModeOff && !carParams.isBackToRoot) {
                carParams.autoModeRuns = true;
                carParams.isBackToRoot = true;
                notify("#canvas-notifier", getString("appScreenCarAutoModeParking", "."), NotificationPriority.Default, 750, null, null, getNotificationSpace());
                return true;
            }
            return false;
        },
        pause() {
            if (!this.checkReady() || !carParams.autoModeRuns) {
                return false;
            }
            carParams.autoModeRuns = false;
            notify("#canvas-notifier", formatJSString(getString("appScreenCarAutoModeChange", "."), getString("appScreenCarAutoModePause")), NotificationPriority.Default, 500, null, null, getNotificationSpace());
            return true;
        },
        resume() {
            if (!this.checkReady() || carParams.autoModeRuns || carParams.autoModeOff) {
                return false;
            }
            carParams.autoModeRuns = true;
            carParams.autoModeInit = true;
            notify("#canvas-notifier", formatJSString(getString("appScreenCarAutoModeChange", "."), getString("appScreenCarAutoModeInit")), NotificationPriority.Default, 500, null, null, getNotificationSpace());
            return true;
        }
    },
    manual: {
        checkRange(car) {
            return car >= 0 && car < cars.length;
        },
        checkReady() {
            return currentMode != Modes.DEMO && !onlineConnection.stop;
        },
        checkAll(car) {
            return this.checkRange(car) && this.checkReady();
        },
        start(car) {
            if (!this.checkAll(car) || carCollisionCourse(car, false) || (!carParams.init && !carParams.autoModeOff) || cars[car].move) {
                return false;
            }
            cars[car].move = true;
            cars[car].parking = false;
            cars[car].backwardsState = 0;
            cars[car].backToInit = false;
            carParams.init = false;
            carParams.autoModeOff = true;
            notify("#canvas-notifier", formatJSString(getString("appScreenObjectStarts", "."), getString(["appScreenCarNames", car])), NotificationPriority.Default, 500, null, null, getNotificationSpace());
            return true;
        },
        stop(car) {
            if (!this.checkAll(car) || !carParams.autoModeOff || !cars[car].move) {
                return false;
            }
            cars[car].move = false;
            cars[car].parking = false;
            cars[car].backwardsState = 0;
            cars[car].backToInit = false;
            carParams.init = false;
            carParams.autoModeOff = true;
            notify("#canvas-notifier", formatJSString(getString("appScreenObjectStops", "."), getString(["appScreenCarNames", car])), NotificationPriority.Default, 500, null, null, getNotificationSpace());
            return true;
        },
        backwards(car) {
            if (!this.checkAll(car) || !carParams.autoModeOff || cars[car].move || cars[car].backwardsState !== 0 || cars[car].parking) {
                return false;
            }
            cars[car].lastDirectionChange = frameNo;
            cars[car].backwardsState = 1;
            cars[car].backToInit = false;
            if (carCollisionCourse(car, false)) {
                return false;
            }
            cars[car].move = true;
            notify("#canvas-notifier", formatJSString(getString("appScreenCarStepsBack", "."), getString(["appScreenCarNames", car])), NotificationPriority.Default, 750, null, null, getNotificationSpace());
            return true;
        },
        park(car) {
            if (!this.checkAll(car) || carCollisionCourse(car, false, -1) || !carParams.autoModeOff || cars[car].move || cars[car].parking) {
                return false;
            }
            cars[car].move = true;
            cars[car].backToInit = true;
            notify("#canvas-notifier", formatJSString(getString("appScreenCarParking", "."), getString(["appScreenCarNames", car])), NotificationPriority.Default, 500, null, null, getNotificationSpace());
            return true;
        }
    }
};
/*******************************************
 *                Variables                *
 ******************************************/
//Canvas and drawing
var canvas;
var canvas2;
var canvasGesture;
var canvasAquarium;
var canvasBurningBuilding;
var canvasBackground;
var canvasSemiForeground;
var canvasForeground;
var canvasMargins;
var context;
var context2;
var contextGesture;
var contextAquarium;
var contextBurningBuilding;
var contextBackground;
var contextSemiForeground;
var contextForeground;
var contextMargins;
var drawInterval;
var drawTimeout;
var drawing = false;
//Multithreading
var animateWorker;
//Animation Counter
var frameNo = 0;
//Media
var pics;
var objects3D;
//Resize
var resizeTimeout;
var resized = false;
//Modes
var currentMode;
var modeSwitchingTimeout;
var modeSwitchingReloadTimeout;
var modeSwitching = true;
//Background
var oldBackground;
//Trains
var trains;
var trains3D;
var rotationPoints;
var trainParams;
//Switches
var switches;
var switches3D;
var switchParams;
//Cars
var cars;
var cars3D;
var carWays;
var carParams;
//Tax office
var taxOffice;
//Classic UI
var classicUI;
//GUI configuration
var gui;
const menus = {
    small: false,
    floating: false,
    itemDefaultSize: 0,
    innerWidth: 0,
    innerWidthRelativeToItemLength: false,
    outerContainer: { element: document.querySelector("#canvas-menus"), height: 0, width: 0 },
    options: {
        container: { elementInner: document.querySelector("#canvas-options-inner") },
        items: [],
        elements: {
            modeSingleplayer: document.querySelector("#canvas-single"),
            modeMultiplayer: document.querySelector("#canvas-team"),
            modeDemo: document.querySelector("#canvas-demo-mode"),
            help: document.querySelector("#canvas-help"),
            settings: document.querySelector("#canvas-settings"),
            controlCenterTrains: document.querySelector("#canvas-control-center"),
            controlCenterCars: document.querySelector("#canvas-car-control-center"),
            infoToggle: document.querySelector("#canvas-info-toggle"),
            soundToggle: document.querySelector("#canvas-sound-toggle"),
            view3DToggle: document.querySelector("#canvas-3d-view-toggle"),
            view3DNightToggle: document.querySelector("#canvas-3d-view-day-night"),
            view3DCameraSwitcherBackwards: document.querySelector("#canvas-3d-view-camera-switcher-backwards"),
            view3DCameraSwitcherForwards: document.querySelector("#canvas-3d-view-camera-switcher-forwards"),
            multiplayerChat: document.querySelector("#canvas-chat-open")
        }
    },
    infoOverlay: {
        container: { elementInner: document.querySelector("#canvas-info-inner") },
        items: [],
        overlayText: document.querySelector("#info-overlay-text"),
        scaleFac: 1,
        scaleFacGrow: true
    }
};
var konamiState = 0;
var konamiTimeOut;
//Multiplayer mode
var multiplayerMode = {
    animateInterval: 40,
    syncInterval: 10000,
    excludeFromSync: { t: ["width", "height", "assetFlip", "lastDirectionChange", "crash", "src", "trainSwitchSrc", "audioSrc", "wheels", "flickerFacFront", "flickerFacFrontOffset", "flickerFacBack", "flickerFacBackOffset", "cars", "fac", "margin", "bogieDistance", "accelerationSpeedFac", "accelerationSpeedStartFac", "speed", "speedFac"], tc: ["width", "height", "assetFlip", "konamiUseTrainIcon", "src", "wheels", "fac", "bogieDistance"] },
    chatSticker: 7,
    serverURI: getServerLink(Protocols.WebSocket) + "/multiplay",
    waitingClock: {
        init() {
            const initialZoom = 0.45;
            multiplayerMode.waitingClock.initTime = Date.now();
            multiplayerMode.waitingClock.zoom = initialZoom;
            multiplayerMode.waitingClock.secondHandBackwards = false;
        },
        draw() {
            if (Date.now() - multiplayerMode.waitingClock.initTime < 5000) {
                return;
            }
            multiplayerMode.waitingClock.visible = onlineConnection.stop;
            //WAITING CLOCK/GLOBAL/SETUP/1
            contextForeground.save();
            contextForeground.translate(canvasForeground.width / 2, canvasForeground.height / 2);
            contextForeground.translate(0, (-menus.outerContainer.height * client.devicePixelRatio) / 2);
            const size = Math.min(background.width, background.height);
            const radius = size / 2.2;
            //WAITING CLOCK/STATIC/BACKGROUND
            contextForeground.save();
            const bgGradient = contextForeground.createRadialGradient(0, 0, radius * multiplayerMode.waitingClock.zoom, 0, 0, radius * 2);
            bgGradient.addColorStop(0, "rgba(239,224,227,1)");
            bgGradient.addColorStop(0.1, "rgba(239,224,227,0.3)");
            bgGradient.addColorStop(1, "rgba(100,92,130,0.3)");
            contextForeground.fillStyle = bgGradient;
            contextForeground.globalAlpha = 0.6;
            contextForeground.fillStyle = bgGradient;
            contextForeground.fillRect(-canvasForeground.width / 2, -canvasForeground.height / 2 + (menus.outerContainer.height * client.devicePixelRatio) / 2, canvasForeground.width, canvasForeground.height);
            contextForeground.restore();
            //WAITING CLOCK/GLOBAL/SCALE
            contextForeground.scale(multiplayerMode.waitingClock.zoom, multiplayerMode.waitingClock.zoom);
            //WAITING CLOCK/STATIC/CLOCK FACE
            const circleWidth = size / 20;
            contextForeground.beginPath();
            contextForeground.arc(0, 0, radius - circleWidth / 4, 0, Math.PI * 2);
            contextForeground.lineWidth = circleWidth / 2;
            contextForeground.strokeStyle = "rgba(0,0,0,0.7)";
            contextForeground.stroke();
            for (let i = 0; i < 60; i++) {
                var rectWidth = size / 70;
                var rectHeight = size / 25;
                if (i % 5 == 0) {
                    rectWidth *= 2;
                    rectHeight *= 2.5;
                }
                if (i % 15 == 0) {
                    rectHeight *= 1.2;
                }
                var angle = (Math.PI * 2 * i) / 60;
                contextForeground.save();
                contextForeground.fillStyle = "rgba(15,15,15,0.5)";
                contextForeground.translate(radius * Math.sin(angle), radius * Math.cos(angle));
                contextForeground.rotate(-angle);
                contextForeground.fillRect(-rectWidth / 2, -rectHeight - circleWidth / 1.5, rectWidth, rectHeight);
                contextForeground.restore();
            }
            //WAITING CLOCK/DYNAMIC/CLOCK HANDS
            const date = new Date();
            //WAITING CLOCK/DYNAMIC/CLOCK HAND/HOURS
            var hours = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
            if (hours > 12) {
                hours -= 12;
            }
            var rectWidth = size / 28;
            var rectHeight = size / 4;
            var angle = (Math.PI * 2 * hours) / 12;
            contextForeground.save();
            contextForeground.rotate(angle);
            contextForeground.save();
            contextForeground.globalCompositeOperation = "destination-out";
            contextForeground.fillStyle = "white";
            contextForeground.fillRect(-rectWidth / 2, -rectHeight, rectWidth, rectHeight);
            contextForeground.restore();
            contextForeground.fillStyle = "rgba(0,0,0,0.5)";
            contextForeground.fillRect(-rectWidth / 2, -rectHeight, rectWidth, rectHeight);
            contextForeground.restore();
            //WAITING CLOCK/DYNAMIC/CLOCK HAND/MINUTES
            var minutes = date.getMinutes();
            var rectWidth = size / 30;
            var rectHeight = size / 3;
            var angle = (Math.PI * 2 * minutes) / 60;
            contextForeground.save();
            contextForeground.rotate(angle);
            contextForeground.save();
            contextForeground.globalCompositeOperation = "destination-out";
            contextForeground.fillStyle = "white";
            contextForeground.fillRect(-rectWidth / 2, -rectHeight, rectWidth, rectHeight);
            contextForeground.restore();
            contextForeground.fillStyle = "rgba(0,0,0,0.5)";
            contextForeground.fillRect(-rectWidth / 2, -rectHeight, rectWidth, rectHeight);
            contextForeground.restore();
            //WAITING CLOCK/DYNAMIC/CLOCK HAND/SECONDS
            var seconds = date.getSeconds() + date.getMilliseconds() / 1000;
            var rectWidth = size / 100;
            var rectHeight = size / 2.95;
            var angle = Math.min(2 * Math.PI, (Math.PI * 2 * seconds) / 58);
            if (Math.round(angle * 100) % Math.round(Math.PI * 100) == 0) {
                multiplayerMode.waitingClock.secondHandBackwards = konamiState < 0;
            }
            if (multiplayerMode.waitingClock.secondHandBackwards) {
                angle = Math.PI * 2 - angle;
            }
            contextForeground.save();
            contextForeground.rotate(angle);
            contextForeground.save();
            contextForeground.globalCompositeOperation = "destination-out";
            contextForeground.fillStyle = "white";
            contextForeground.fillRect(-rectWidth / 2, -rectHeight, rectWidth, rectHeight);
            contextForeground.restore();
            contextForeground.fillStyle = "rgba(139,0,0,0.5)";
            contextForeground.fillRect(-rectWidth / 2, -rectHeight, rectWidth, rectHeight);
            contextForeground.restore();
            var rectWidth = size / 55;
            var rectHeight = size / 8;
            contextForeground.save();
            contextForeground.rotate(angle);
            contextForeground.save();
            contextForeground.globalCompositeOperation = "destination-out";
            contextForeground.fillStyle = "white";
            contextForeground.fillRect(-rectWidth / 2, 0, rectWidth, rectHeight);
            contextForeground.restore();
            contextForeground.fillStyle = "rgba(139,0,0,0.5)";
            contextForeground.fillRect(-rectWidth / 2, 0, rectWidth, rectHeight);
            contextForeground.restore();
            //WAITING CLOCK/STATIC/CLOCK HANDS
            contextForeground.save();
            contextForeground.globalCompositeOperation = "destination-out";
            contextForeground.beginPath();
            contextForeground.arc(0, 0, size / 30, 0, Math.PI * 2);
            contextForeground.fillStyle = "white";
            contextForeground.fill();
            contextForeground.restore();
            contextForeground.beginPath();
            contextForeground.arc(0, 0, size / 30, 0, Math.PI * 2);
            contextForeground.fillStyle = "rgba(0,0,0,0.5)";
            contextForeground.fill();
            contextForeground.beginPath();
            contextForeground.arc(0, 0, size / 60, 0, Math.PI * 2);
            contextForeground.fillStyle = "rgba(192,192,192,0.5)";
            contextForeground.fill();
            contextForeground.beginPath();
            contextForeground.arc(0, 0, size / 120, 0, Math.PI * 2);
            contextForeground.fillStyle = "rgba(0,0,0,0.5)";
            contextForeground.fill();
            //WAITING CLOCK/GLOBAL/SETUP/2
            contextForeground.restore();
            multiplayerMode.waitingClock.zoom *= 1.0375;
            if (multiplayerMode.waitingClock.zoom > 1) {
                multiplayerMode.waitingClock.zoom = 1;
            }
        }
    }
};
var onlineConnection = {};
//Client and input configuration
var movingTimeOut;
var clickTimeOut;
/*******************************************
 *            Event Listeners              *
 ******************************************/
function prepareInit(selectedMode) {
    function setMode() {
        if (selectedMode == undefined) {
            //Default mode
            currentMode = Modes.SINGLEPLAYER;
            //Demo by settings
            if (getSetting("startDemoMode")) {
                currentMode = Modes.DEMO;
            }
            //Determine mode
            const queryStringMode = getQueryStringValue("mode");
            if (Object.values(Modes).includes(queryStringMode)) {
                currentMode = queryStringMode;
            }
        }
        else {
            currentMode = selectedMode;
        }
        document.body.style.cursor = "";
        if (currentMode == Modes.MULTIPLAYER) {
            if (!("WebSocket" in window)) {
                notify("#canvas-notifier", getString("appScreenTeamplayNoWebsocket", "!", "upper"), NotificationPriority.High, 6000, null, null, getNotificationSpace());
                currentMode = Modes.SINGLEPLAYER;
            }
        }
        else if (currentMode == Modes.DEMO) {
            document.body.style.cursor = "none";
            demoMode.standalone = getQueryStringValue("demo-standalone") == "1";
        }
    }
    //Reset GUI
    gui = {};
    //Reconfigure mode
    setMode();
    //Show loading image
    loadingAnimation.init();
    loadingAnimation.show(currentMode != Modes.SINGLEPLAYER);
}
function init(state = "reload") {
    function defineCarWays() {
        function defineCarWay(cType, isFirst, i, j = 0, obj = [], currentObjectInput = undefined, stateNullAgain = false) {
            function curve_right(p) {
                if (p.x[0] != p.x[1]) {
                    p.x[1] = p.x[0];
                }
                var radius = Math.abs(p.y[0] - p.y[1]) / 2;
                var arc = Math.abs(currentObject.angle) * radius;
                arc += currentObject.speed;
                currentObject.angle = arc / radius;
                var chord = 2 * radius * Math.sin(currentObject.angle / 2);
                var gamma = Math.PI / 2 - (Math.PI - currentObject.angle) / 2;
                var x = Math.cos(gamma) * chord;
                var y = Math.sin(gamma) * chord;
                currentObject.x = p.y[1] < p.y[0] ? x + p.x[1] : x + p.x[0];
                currentObject.y = p.y[1] < p.y[0] ? y + p.y[1] : y + p.y[0];
                if (p.y[1] > p.y[0]) {
                    if (arc >= Math.PI * radius || currentObject.angle >= Math.PI) {
                        currentObject.x = p.x[1];
                        currentObject.y = p.y[1];
                        currentObject.angle = Math.PI;
                        testShortcutToParking();
                        currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                    }
                }
                else {
                    if (arc >= 2 * Math.PI * radius || currentObject.angle >= 2 * Math.PI) {
                        currentObject.x = p.x[1];
                        currentObject.y = p.y[1];
                        currentObject.angle = 0;
                        testShortcutToParking();
                        currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                    }
                }
                currentObject.displayAngle = currentObject.angle;
            }
            function curve_left(p) {
                if (p.x[0] != p.x[1]) {
                    p.x[1] = p.x[0];
                }
                var radius = Math.abs(p.y[0] - p.y[1]) / 2;
                var arc = Math.abs(currentObject.angle) * radius;
                arc += currentObject.speed;
                currentObject.angle = arc / radius;
                var chord = 2 * radius * Math.sin(currentObject.angle / 2);
                var gamma = Math.PI / 2 - (Math.PI - currentObject.angle) / 2;
                var x = Math.cos(gamma) * chord;
                var y = Math.sin(gamma) * chord;
                currentObject.x = p.y[1] < p.y[0] ? p.x[0] + x : p.x[1] + x;
                currentObject.y = p.y[1] < p.y[0] ? p.y[0] - y : p.y[1] - y;
                if (p.y[1] > p.y[0]) {
                    if (arc >= 2 * Math.PI * radius || currentObject.angle >= 2 * Math.PI) {
                        currentObject.x = p.x[1];
                        currentObject.y = p.y[1];
                        currentObject.angle = 0;
                        testShortcutToParking();
                        currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                    }
                }
                else {
                    if (arc >= Math.PI * radius || currentObject.angle >= Math.PI) {
                        currentObject.x = p.x[1];
                        currentObject.y = p.y[1];
                        currentObject.angle = Math.PI;
                        testShortcutToParking();
                        currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                    }
                }
                currentObject.displayAngle = -currentObject.angle;
            }
            function testShortcutToParking() {
                if (carPaths[i][cType][currentObject.state].x[1] == carPaths[i]["start"][carPaths[i]["start"].length - 1].x[1] && carPaths[i][cType][currentObject.state].y[1] == carPaths[i]["start"][carPaths[i]["start"].length - 1].y[1]) {
                    currentObject.shortcutToParking = true;
                }
            }
            var currentObject;
            if (typeof currentObjectInput == "undefined") {
                currentObject = copyJSObject(cars[i]);
                currentObject.speed = cars[i].speedFac * background.width;
                currentObject.state = 0;
                currentObject.angle = currentObject.displayAngle = cars[i].angles[cType];
                currentObject.x = carPaths[i][cType][0].x[0];
                currentObject.y = carPaths[i][cType][0].y[0];
            }
            else {
                currentObject = currentObjectInput;
            }
            while (currentObject.displayAngle < 0) {
                currentObject.displayAngle += Math.PI * 2;
            }
            while (currentObject.displayAngle >= Math.PI * 2) {
                currentObject.displayAngle -= Math.PI * 2;
            }
            obj[j] = { x: currentObject.x, y: currentObject.y, angle: currentObject.displayAngle };
            if (currentObject.shortcutToParking) {
                obj[j].shortcutToParking = true;
                currentObject.shortcutToParking = false;
            }
            switch (carPaths[i][cType][currentObject.state].type) {
                case "linear":
                    currentObject.angle = currentObject.angle < Math.PI / 2 ? 0 : Math.PI;
                    currentObject.x += currentObject.speed * (currentObject.angle < Math.PI / 2 ? 1 : -1);
                    if (currentObject.angle < Math.PI / 2) {
                        if (currentObject.x >= carPaths[i][cType][currentObject.state].x[1]) {
                            currentObject.x = carPaths[i][cType][currentObject.state].x[1];
                            testShortcutToParking();
                            currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                        }
                    }
                    else {
                        if (currentObject.x <= carPaths[i][cType][currentObject.state].x[1]) {
                            currentObject.x = carPaths[i][cType][currentObject.state].x[1];
                            testShortcutToParking();
                            currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                        }
                    }
                    currentObject.displayAngle = currentObject.angle;
                    break;
                case "linear_vertical":
                    currentObject.angle = currentObject.angle < Math.PI ? 0.5 * Math.PI : 1.5 * Math.PI;
                    currentObject.y += currentObject.speed * (currentObject.angle < Math.PI ? 1 : -1);
                    if (currentObject.angle < Math.PI) {
                        if (currentObject.y >= carPaths[i][cType][currentObject.state].y[1]) {
                            currentObject.y = carPaths[i][cType][currentObject.state].y[1];
                            testShortcutToParking();
                            currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                        }
                    }
                    else {
                        if (currentObject.y <= carPaths[i][cType][currentObject.state].y[1]) {
                            currentObject.y = carPaths[i][cType][currentObject.state].y[1];
                            testShortcutToParking();
                            currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                        }
                    }
                    currentObject.displayAngle = currentObject.angle;
                    break;
                case "curve_right":
                    curve_right(carPaths[i][cType][currentObject.state]);
                    break;
                case "curve_left":
                    curve_left(carPaths[i][cType][currentObject.state]);
                    break;
                case "curve_r2l":
                    var p = copyJSObject(carPaths[i][cType][currentObject.state]);
                    if (carPaths[i][cType][currentObject.state].y[0] < carPaths[i][cType][currentObject.state].y[1]) {
                        var dx = (carPaths[i][cType][currentObject.state].x[1] - carPaths[i][cType][currentObject.state].x[0]) / 2;
                        var dy = (carPaths[i][cType][currentObject.state].y[1] - carPaths[i][cType][currentObject.state].y[0]) / 2;
                        if (currentObject.angle <= Math.PI) {
                            p.y[1] = carPaths[i][cType][currentObject.state].y[0] + 2 * ((Math.pow(dy, 2) + Math.pow(dx, 2)) / (2 * dy));
                            curve_right(p);
                            if (currentObject.y >= carPaths[i][cType][currentObject.state].y[0] + (carPaths[i][cType][currentObject.state].y[1] - carPaths[i][cType][currentObject.state].y[0]) / 2) {
                                var diff = currentObject.angle - (Math.PI * 45) / 180;
                                currentObject.angle = (Math.PI * 315) / 180 - diff;
                                currentObject.x = carPaths[i][cType][currentObject.state].x[0] - (carPaths[i][cType][currentObject.state].x[0] - carPaths[i][cType][currentObject.state].x[1]) / 2;
                                currentObject.y = carPaths[i][cType][currentObject.state].y[0] + (carPaths[i][cType][currentObject.state].y[1] - carPaths[i][cType][currentObject.state].y[0]) / 2;
                            }
                        }
                        else {
                            p.x[0] = carPaths[i][cType][currentObject.state].x[1];
                            p.y[0] = carPaths[i][cType][currentObject.state].y[1] - 2 * ((Math.pow(dy, 2) + Math.pow(dx, 2)) / (2 * dy));
                            curve_left(p);
                        }
                    }
                    else {
                        var dx = (carPaths[i][cType][currentObject.state].x[0] - carPaths[i][cType][currentObject.state].x[1]) / 2;
                        var dy = (carPaths[i][cType][currentObject.state].y[0] - carPaths[i][cType][currentObject.state].y[1]) / 2;
                        if (currentObject.angle >= Math.PI) {
                            p.y[1] = carPaths[i][cType][currentObject.state].y[0] - 2 * ((Math.pow(dy, 2) + Math.pow(dx, 2)) / (2 * dy));
                            curve_right(p);
                            if (currentObject.y <= carPaths[i][cType][currentObject.state].y[0] - (carPaths[i][cType][currentObject.state].y[0] - carPaths[i][cType][currentObject.state].y[1]) / 2) {
                                var diff = currentObject.angle - (Math.PI * 225) / 180;
                                currentObject.angle = (Math.PI * 135) / 180 - diff;
                                currentObject.x = carPaths[i][cType][currentObject.state].x[0] + (carPaths[i][cType][currentObject.state].x[1] - carPaths[i][cType][currentObject.state].x[0]) / 2;
                                currentObject.y = carPaths[i][cType][currentObject.state].y[0] - (carPaths[i][cType][currentObject.state].y[0] - carPaths[i][cType][currentObject.state].y[1]) / 2;
                            }
                        }
                        else {
                            p.x[0] = carPaths[i][cType][currentObject.state].x[1];
                            p.y[0] = carPaths[i][cType][currentObject.state].y[1] + 2 * ((Math.pow(dy, 2) + Math.pow(dx, 2)) / (2 * dy));
                            curve_left(p);
                        }
                    }
                    break;
                case "curve_l2r":
                    if (carPaths[i][cType][currentObject.state].y[0] < carPaths[i][cType][currentObject.state].y[1]) {
                        var dx = (carPaths[i][cType][currentObject.state].x[0] - carPaths[i][cType][currentObject.state].x[1]) / 2;
                        var dy = (carPaths[i][cType][currentObject.state].y[1] - carPaths[i][cType][currentObject.state].y[0]) / 2;
                        var p = copyJSObject(carPaths[i][cType][currentObject.state]);
                        if (currentObject.angle >= Math.PI) {
                            p.y[1] = carPaths[i][cType][currentObject.state].y[0] + 2 * ((Math.pow(dy, 2) + Math.pow(dx, 2)) / (2 * dy));
                            curve_left(p);
                            if (currentObject.y >= carPaths[i][cType][currentObject.state].y[0] + (carPaths[i][cType][currentObject.state].y[1] - carPaths[i][cType][currentObject.state].y[0]) / 2) {
                                var diff = currentObject.angle - (Math.PI * 225) / 180;
                                currentObject.angle = (Math.PI * 135) / 180 - diff;
                                currentObject.x = carPaths[i][cType][currentObject.state].x[0] - (carPaths[i][cType][currentObject.state].x[0] - carPaths[i][cType][currentObject.state].x[1]) / 2;
                                currentObject.y = carPaths[i][cType][currentObject.state].y[0] + (carPaths[i][cType][currentObject.state].y[1] - carPaths[i][cType][currentObject.state].y[0]) / 2;
                            }
                        }
                        else {
                            p.x[0] = carPaths[i][cType][currentObject.state].x[1];
                            p.y[0] = carPaths[i][cType][currentObject.state].y[1] - 2 * ((Math.pow(dy, 2) + Math.pow(dx, 2)) / (2 * dy));
                            curve_right(p);
                        }
                    }
                    else {
                        var dx = (carPaths[i][cType][currentObject.state].x[1] - carPaths[i][cType][currentObject.state].x[0]) / 2;
                        var dy = (carPaths[i][cType][currentObject.state].y[0] - carPaths[i][cType][currentObject.state].y[1]) / 2;
                        var p = copyJSObject(carPaths[i][cType][currentObject.state]);
                        if (currentObject.angle <= Math.PI) {
                            p.y[1] = carPaths[i][cType][currentObject.state].y[0] - 2 * ((Math.pow(dy, 2) + Math.pow(dx, 2)) / (2 * dy));
                            curve_left(p);
                            if (currentObject.y <= carPaths[i][cType][currentObject.state].y[0] - (carPaths[i][cType][currentObject.state].y[0] - carPaths[i][cType][currentObject.state].y[1]) / 2) {
                                var diff = currentObject.angle - (Math.PI * 45) / 180;
                                currentObject.angle = (Math.PI * 315) / 180 - diff;
                                currentObject.x = carPaths[i][cType][currentObject.state].x[0] + (carPaths[i][cType][currentObject.state].x[1] - carPaths[i][cType][currentObject.state].x[0]) / 2;
                                currentObject.y = carPaths[i][cType][currentObject.state].y[0] - (carPaths[i][cType][currentObject.state].y[0] - carPaths[i][cType][currentObject.state].y[1]) / 2;
                            }
                        }
                        else {
                            p.x[0] = carPaths[i][cType][currentObject.state].x[1];
                            p.y[0] = carPaths[i][cType][currentObject.state].y[1] + 2 * ((Math.pow(dy, 2) + Math.pow(dx, 2)) / (2 * dy));
                            curve_right(p);
                        }
                    }
                    break;
                case "curve_hright":
                    var p = copyJSObject(carPaths[i][cType][currentObject.state]);
                    curve_right(p);
                    if (p.y[1] > p.y[0]) {
                        if (currentObject.angle >= 0.5 * Math.PI) {
                            currentObject.x = p.x[1] + (p.y[1] - p.y[0]) / 2;
                            currentObject.y = p.y[1] - (p.y[1] - p.y[0]) / 2;
                            currentObject.angle = currentObject.displayAngle = 0.5 * Math.PI;
                            testShortcutToParking();
                            currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                        }
                    }
                    else {
                        if (currentObject.angle >= 1.5 * Math.PI) {
                            currentObject.x = p.x[1] - (p.y[0] - p.y[1]) / 2;
                            currentObject.y = p.y[1] + (p.y[0] - p.y[1]) / 2;
                            currentObject.angle = currentObject.displayAngle = 1.5 * Math.PI;
                            testShortcutToParking();
                            currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                        }
                    }
                    break;
                case "curve_hleft":
                    var p = copyJSObject(carPaths[i][cType][currentObject.state]);
                    curve_left(p);
                    if (p.y[1] > p.y[0]) {
                        //TODO: Add definition
                    }
                    else {
                        if (currentObject.angle >= 0.5 * Math.PI) {
                            currentObject.x = p.x[1] + (p.y[0] - p.y[1]) / 2;
                            currentObject.y = p.y[1] + (p.y[0] - p.y[1]) / 2;
                            currentObject.angle = currentObject.displayAngle = 1.5 * Math.PI;
                            testShortcutToParking();
                            currentObject.state = ++currentObject.state >= carPaths[i][cType].length ? (carPaths[i][cType].length == 1 ? -1 : 0) : currentObject.state;
                        }
                    }
                    break;
                case "curve_hright2":
                    curve_right(carPaths[i][cType][currentObject.state]);
                    break;
                case "curve_hleft2":
                    if (currentObject.angle == 0.5 * Math.PI || currentObject.angle == 1.5 * Math.PI) {
                        currentObject.angle = 2 * Math.PI - currentObject.angle;
                    }
                    curve_left(carPaths[i][cType][currentObject.state]);
                    break;
            }
            if (!stateNullAgain && (currentObject.state > 0 || currentObject.state == -1)) {
                stateNullAgain = true;
                if (isFirst) {
                    cars[i].startFrame = cars[i].counter = Math.floor(cars[i].startFrameFac * j);
                }
            }
            return (currentObject.state === 0 || currentObject.state == -1) && stateNullAgain ? obj : defineCarWay(cType, isFirst, i, ++j, obj, currentObject, stateNullAgain);
        }
        const carPaths = [
            {
                start: [{ type: "curve_right", x: [0.29, 0.29], y: [0.38, 0.227] }],
                normal: [
                    { type: "curve_hright", x: [0.29, 0.29], y: [0.227, 0.347] },
                    { type: "linear_vertical", x: [0, 0], y: [0, 0] },
                    { type: "curve_hright2", x: [0, 0], y: [0.282, 0.402] },
                    { type: "curve_l2r", x: [0, 0.25], y: [0.402, 0.412] },
                    { type: "linear", x: [0.25, 0.225], y: [0.412, 0.412] },
                    { type: "curve_right", x: [0.225, 0.225], y: [0.412, 0.227] },
                    { type: "linear", x: [0.225, 0.29], y: [0.227, 0.227] }
                ]
            },
            {
                start: [
                    { type: "curve_left", x: [0.26, 0.26], y: [0.3, 0.198] },
                    { type: "curve_r2l", x: [0.26, 0.216], y: [0.198, 0.197] }
                ],
                normal: [
                    { type: "curve_left", x: [0.216, 0.216], y: [0.197, 0.419] },
                    { type: "linear", x: [0.216, 0.246], y: [0.419, 419] },
                    { type: "curve_r2l", x: [0.246, 0.286], y: [0.419, 0.43] },
                    { type: "linear", x: [0.286, 0.31], y: [0.43, 0.43] },
                    { type: "curve_hleft", x: [0.31, 0.31], y: [0.43, 0.33] },
                    { type: "linear_vertical", x: [0, 0], y: [0, 0] },
                    { type: "curve_hleft2", x: [0, 0], y: [0.347, 0.197] },
                    { type: "linear", x: [0, 0.216], y: [0.197, 0.197] },
                    { type: "curve_left", x: [0.216, 0.216], y: [0.197, 0.419] },
                    { type: "linear", x: [0.216, 0.246], y: [0.419, 419] },
                    { type: "curve_r2l", x: [0.246, 0.276], y: [0.419, 0.434] },
                    { type: "linear", x: [0.276, 0.38], y: [0.434, 434] },
                    { type: "curve_l2r", x: [0.38, 0.46], y: [0.434, 0.419] },
                    { type: "linear", x: [0.46, 0.631], y: [0.419, 0.419] },
                    { type: "curve_r2l", x: [0.631, 0.665], y: [0.419, 0.43] },
                    { type: "curve_left", x: [0.665, 0.665], y: [0.43, 0.322] },
                    { type: "curve_l2r", x: [0.665, 0.59], y: [0.322, 0.39] },
                    { type: "linear", x: [0.59, 0.339], y: [0.39, 0.39] },
                    { type: "curve_hright", x: [0.339, 0.339], y: [0.39, 0.32] },
                    { type: "linear_vertical", x: [0, 0], y: [0, 0] },
                    { type: "curve_hleft2", x: [0, 0], y: [0.347, 0.197] },
                    { type: "linear", x: [0, 0.216], y: [0.197, 0.197] }
                ]
            },
            {
                start: [
                    { type: "curve_right", x: [0.2773, 0.2773], y: [0.38, 0.227] },
                    { type: "linear", x: [0.2773, 0.29], y: [0.227, 0.227] }
                ],
                normal: [
                    { type: "curve_hright", x: [0.29, 0.29], y: [0.227, 0.347] },
                    { type: "linear_vertical", x: [0, 0], y: [0, 0] },
                    { type: "curve_hleft2", x: [0, 0], y: [0.299, 0.419] },
                    { type: "linear", x: [0, 0.631], y: [0.419, 0.419] },
                    { type: "curve_r2l", x: [0.631, 0.665], y: [0.419, 0.43] },
                    { type: "curve_left", x: [0.665, 0.665], y: [0.43, 0.322] },
                    { type: "curve_l2r", x: [0.665, 0.59], y: [0.322, 0.39] },
                    { type: "linear", x: [0.59, 0.339], y: [0.39, 0.39] },
                    { type: "curve_l2r", x: [0.339, 0.25], y: [0.39, 0.412] },
                    { type: "linear", x: [0.25, 0.225], y: [0.412, 0.412] },
                    { type: "curve_right", x: [0.225, 0.225], y: [0.412, 0.227] },
                    { type: "linear", x: [0.225, 0.29], y: [0.227, 0.227] }
                ]
            }
        ];
        cars.forEach(function (car) {
            car.collStop = true;
            car.collStopNo = [];
        });
        for (var i = 0; i < cars.length; i++) {
            for (const cType of ["start", "normal"]) {
                if (carPaths[i][cType] == undefined) {
                    continue;
                }
                carPaths[i][cType].forEach(function (cPoint) {
                    for (var k = 0; k < cPoint.x.length && k < cPoint.y.length; k++) {
                        cPoint.x[k] *= background.width;
                        cPoint.y[k] *= background.height;
                    }
                });
                for (var j = 0; j < carPaths[i][cType].length; j++) {
                    for (var k = 0; k < carPaths[i][cType][j].type.length; k++) {
                        switch (carPaths[i][cType][j].type) {
                            case "linear_vertical":
                                carPaths[i][cType][j].x[0] = carPaths[i][cType][j].x[1] = carPaths[i][cType][j - 1].x[1] + Math.abs((carPaths[i][cType][j - 1].y[1] - carPaths[i][cType][j - 1].y[0]) / 2) * (carPaths[i][cType][j - 1].type == "curve_hright" ? 1 : -1) * (carPaths[i][cType][j - 1].y[1] > carPaths[i][cType][j - 1].y[0] ? 1 : -1);
                                carPaths[i][cType][j].y[0] = carPaths[i][cType][j - 1].y[0] + (carPaths[i][cType][j - 1].y[1] - carPaths[i][cType][j - 1].y[0]) / 2;
                                carPaths[i][cType][j].y[1] = carPaths[i][cType][j + 1].y[1] + (carPaths[i][cType][j + 1].y[0] - carPaths[i][cType][j + 1].y[1]) / 2;
                                break;
                            case "curve_hright2":
                                var x0 = carPaths[i][cType][j - 1].x[0] - (carPaths[i][cType][j].y[1] - carPaths[i][cType][j].y[0]) / 2;
                                carPaths[i][cType][j].x = [x0, x0];
                                carPaths[i][cType][j + 1 >= carPaths[i][cType].length ? 0 : j + 1].x[0] = x0;
                                break;
                            case "curve_hleft2":
                                var x0 = carPaths[i][cType][j - 1].x[0] - (carPaths[i][cType][j].y[0] - carPaths[i][cType][j].y[1]) / 2;
                                carPaths[i][cType][j].x = [x0, x0];
                                carPaths[i][cType][j + 1 >= carPaths[i][cType].length ? 0 : j + 1].x[0] = x0;
                                break;
                        }
                    }
                }
                if (typeof carWays[i] == "undefined") {
                    carWays[i] = {};
                }
                try {
                    carWays[i][cType] = defineCarWay(cType, (typeof carPaths[i].start == "undefined" && cType == "normal") || cType == "start", i);
                }
                catch (e) {
                    carWays = cars = cars3D = [];
                    if (three.cameraMode == ThreeCameraModes.FOLLOW_CAR) {
                        three.cameraMode = ThreeCameraModes.BIRDS_EYE;
                    }
                    return false;
                }
            }
        }
        return true;
    }
    if (state == "reload") {
        //Reset multiplayer mode: leaving on purpose ends a game that has not started yet at once
        if (onlineConnection.socket?.readyState == WebSocket.OPEN) {
            onlineConnection.send("leave");
        }
        onlineConnection.socket?.close();
        //Reset timeouts
        if (drawTimeout !== undefined && drawTimeout !== null) {
            clearTimeout(drawTimeout);
        }
        if (resizeTimeout !== undefined && resizeTimeout !== null) {
            clearTimeout(resizeTimeout);
        }
        if (movingTimeOut !== undefined && movingTimeOut !== null) {
            clearTimeout(movingTimeOut);
        }
        if (clickTimeOut !== undefined && clickTimeOut !== null) {
            clearTimeout(clickTimeOut);
        }
        if (konamiTimeOut !== undefined && konamiTimeOut !== null) {
            clearTimeout(konamiTimeOut);
        }
        if (demoMode.leaveTimeout != undefined && demoMode.leaveTimeout != null) {
            clearTimeout(demoMode.leaveTimeout);
        }
        if (demoMode.reloadTimeout != undefined && demoMode.reloadTimeout != null) {
            clearTimeout(demoMode.reloadTimeout);
        }
        if (demoMode.reloadOnExitTimeout != undefined && demoMode.reloadOnExitTimeout != null) {
            clearTimeout(demoMode.reloadOnExitTimeout);
        }
        if (multiplayerMode.resizedTimeout !== undefined && multiplayerMode.resizedTimeout !== null) {
            clearTimeout(multiplayerMode.resizedTimeout);
        }
        if (multiplayerMode.syncRequestTimeout !== undefined && multiplayerMode.syncRequestTimeout !== null) {
            clearTimeout(multiplayerMode.syncRequestTimeout);
        }
        if (menus.infoOverlay.textTimeout != undefined && menus.infoOverlay.textTimeout != null) {
            clearTimeout(menus.infoOverlay.textTimeout);
        }
        //Reset all canvases
        canvas.style.display = "none";
        canvas2.style.display = "none";
        canvasGesture.style.display = "none";
        canvasBackground.style.display = "none";
        canvasSemiForeground.style.display = "none";
        canvasMargins.style.display = "none";
        background3D.behind.style.display = "none";
        if (background3D.behindClone) {
            background3D.behindClone.remove();
        }
        three.renderer.domElement.style.display = "none";
        //Reset three scene
        while (three.scene.children.length > 0) {
            three.scene.remove(three.scene.children[0]);
        }
        //Reset previous event listeners
        //Load
        document.removeEventListener("contextmenu", preventEvent);
        document.removeEventListener("wheel", preventEvent);
        document.removeEventListener("keydown", preventKeyZoomDuringLoad);
        document.removeEventListener("keyup", preventKeyZoomDuringLoad);
        window.removeEventListener("resize", requestResize);
        if ("windowControlsOverlay" in navigator) {
            //TODO: Remove cast once TS is ready
            navigator.windowControlsOverlay.removeEventListener("geometrychange", requestResize);
        }
        //Normal mode
        document.removeEventListener("keydown", onKeyDown);
        document.removeEventListener("keyup", onKeyUp);
        canvasForeground.removeEventListener("touchmove", getTouchMove);
        canvasForeground.removeEventListener("touchstart", getTouchStart);
        canvasForeground.removeEventListener("touchend", getTouchEnd);
        canvasForeground.removeEventListener("touchcancel", getTouchCancel);
        canvasForeground.removeEventListener("mousemove", onMouseMove);
        canvasForeground.removeEventListener("mousedown", onMouseDown);
        canvasForeground.removeEventListener("mouseup", onMouseUp);
        canvasForeground.removeEventListener("mouseout", onMouseOut);
        canvasForeground.removeEventListener("mouseenter", onMouseEnter);
        canvasForeground.removeEventListener("contextmenu", onMouseRight);
        canvasForeground.removeEventListener("wheel", onMouseWheel);
        //Demo mode
        document.removeEventListener("keyup", demoMode.leaveKeyUp);
        document.removeEventListener("touchstart", demoMode.leaveTimeoutStart);
        document.removeEventListener("touchend", demoMode.leaveTimeoutEnd);
        document.removeEventListener("touchcancel", demoMode.leaveTimeoutEnd);
        document.removeEventListener("mousedown", demoMode.leaveTimeoutStart);
        document.removeEventListener("mouseup", demoMode.leaveTimeoutEnd);
        document.removeEventListener("mouseout", demoMode.leaveTimeoutEnd);
        //Reset konami state
        konamiState = 0;
        //Reset gestures
        resetAll();
        //Reset resize
        resized = false;
    }
    //Default multiplayer mode
    onlineConnection = {
        escapePlayername(name) {
            return name.replace(/[^a-zA-Z0-9]/g, "");
        },
        send(mode, message) {
            if (onlineConnection.socket && onlineConnection.socket.readyState == WebSocket.OPEN) {
                onlineConnection.socket.send(JSON.stringify({
                    mode: mode,
                    data: message
                }));
            }
            else if (APP_DATA.debug) {
                console.error("Websocket: Error sending message");
            }
        }
    };
    trainParams.selected = Math.floor(Math.random() * trains.length);
    //Default switches
    const switchParamsDefault = {
        showDuration: 11,
        showDurationFade: 33,
        showDurationEnd: 44,
        set() {
            switchParams.radius = 0.02 * background.width;
        }
    };
    const switchesDefault = {
        inner2outer: { left: { turned: false, angles: { normal: 1.01 * Math.PI, turned: 0.941 * Math.PI } }, right: { turned: false, angles: { normal: 1.5 * Math.PI, turned: 1.56 * Math.PI } } },
        outer2inner: { left: { turned: false, angles: { normal: 0.25 * Math.PI, turned: 0.2 * Math.PI } }, right: { turned: false, angles: { normal: 0.27 * Math.PI, turned: 0.35 * Math.PI } } },
        innerWide: { left: { turned: false, angles: { normal: 1.44 * Math.PI, turned: 1.37 * Math.PI } }, right: { turned: false, angles: { normal: 1.02 * Math.PI, turned: 1.1 * Math.PI } } },
        outerAltState3: { left: { turned: true, angles: { normal: 1.75 * Math.PI, turned: 1.85 * Math.PI } }, right: { turned: true, angles: { normal: 0.75 * Math.PI, turned: 0.65 * Math.PI } } },
        sidings1: { left: { turned: false, angles: { normal: 1.75 * Math.PI, turned: 1.7 * Math.PI } } },
        sidings2: { left: { turned: false, angles: { normal: 1.65 * Math.PI, turned: 1.72 * Math.PI } } },
        sidings3: { left: { turned: false, angles: { normal: 1.65 * Math.PI, turned: 1.73 * Math.PI } } },
        outerRightSiding: { left: { turned: false, angles: { normal: 1.71 * Math.PI, turned: 1.76 * Math.PI } } },
        outerRightSidingTurn: { left: { turned: false, angles: { normal: 1.7 * Math.PI, turned: 1.75 * Math.PI } } },
        outerUpperSiding: { left: { turned: false, angles: { normal: 1.75 * Math.PI, turned: 1.71 * Math.PI } } }
    };
    switches = switchesDefault;
    switches3D = {};
    switchParams = switchParamsDefault;
    //Default cars
    const carParamsDefault = { init: true, wayNo: 6 };
    const carsDefault = [
        { src: 16, fac: 0.02, speedFac: 0.0008, startFrameFac: 0.65, angles: { start: Math.PI, normal: 0 }, hexColor: "0xff0000" },
        { src: 17, fac: 0.02, speedFac: 0.001, startFrameFac: 0.335, angles: { start: 0, normal: Math.PI }, hexColor: "0xffffff" },
        { src: 0, fac: 0.0202, speedFac: 0.00082, startFrameFac: 0.65, angles: { start: Math.PI, normal: 0 }, hexColor: "0xffee00" }
    ];
    carParams = carParamsDefault;
    carWays = [];
    cars = carsDefault;
    cars3D = [];
    //Default Classic UI
    const classicUIDefault = {
        trainSwitch: { src: 11, srcFill: 31, selectedTrainDisplay: { fontFamily: defaultFont } },
        transformer: { src: 12, onSrc: 13, readySrc: 23, angle: Math.PI / 5, wheelInput: { src: 14, angle: 0, maxAngle: 1.5 * Math.PI }, directionInput: { srcStandardDirection: 24, srcNotStandardDirection: 15 } },
        ready(displayOnly = false) {
            return getSetting("classicUI") && !(gui.controlCenter || gui.konamiOverlay || gui.three || currentMode == Modes.DEMO || multiplayerMode.waitingClock.visible || canvasGesture == undefined || contextGesture == undefined) && (displayOnly || !onlineConnection.stop);
        },
        pointInTransformerImage(x, y) {
            if (!classicUI.ready()) {
                return false;
            }
            if (classicUI.transformer.angle == undefined || classicUI.transformer.x == undefined || classicUI.transformer.y == undefined || classicUI.transformer.width == undefined || classicUI.transformer.height == undefined) {
                return false;
            }
            contextGesture.save();
            contextGesture.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.height) / 2 + client.zoomAndTilt.offsetY);
            contextGesture.translate(classicUI.transformer.x + classicUI.transformer.width / 2, classicUI.transformer.y + classicUI.transformer.height / 2);
            contextGesture.rotate(classicUI.transformer.angle);
            contextGesture.beginPath();
            contextGesture.rect(-classicUI.transformer.width / 2, -classicUI.transformer.height / 2, classicUI.transformer.width, classicUI.transformer.height);
            const isInPath = contextGesture.isPointInPath(x, y);
            contextGesture.restore();
            return isInPath;
        },
        pointInTransformerWheelInput(x, y) {
            if (!classicUI.pointInTransformerImage(x, y)) {
                return false;
            }
            if (classicUI.transformer.wheelInput.diffY == undefined || classicUI.transformer.wheelInput.angle == undefined || classicUI.transformer.wheelInput.width == undefined || classicUI.transformer.wheelInput.height == undefined) {
                return false;
            }
            contextGesture.save();
            contextGesture.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.height) / 2 + client.zoomAndTilt.offsetY);
            contextGesture.translate(classicUI.transformer.x + classicUI.transformer.width / 2, classicUI.transformer.y + classicUI.transformer.height / 2);
            contextGesture.rotate(classicUI.transformer.angle);
            contextGesture.translate(0, -classicUI.transformer.wheelInput.diffY);
            contextGesture.rotate(classicUI.transformer.wheelInput.angle);
            contextGesture.beginPath();
            contextGesture.rect(-classicUI.transformer.wheelInput.width / 2, -classicUI.transformer.wheelInput.height / 2, classicUI.transformer.wheelInput.width, classicUI.transformer.wheelInput.height);
            const isInPath = contextGesture.isPointInPath(x, y);
            contextGesture.restore();
            return isInPath;
        },
        pointInTransformerDirectionInput(x, y) {
            if (!classicUI.pointInTransformerImage(x, y)) {
                return false;
            }
            if (classicUI.transformer.directionInput.diffX == undefined || classicUI.transformer.directionInput.diffY == undefined || classicUI.transformer.directionInput.width == undefined || classicUI.transformer.directionInput.height == undefined) {
                return false;
            }
            contextGesture.save();
            contextGesture.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.height) / 2 + client.zoomAndTilt.offsetY);
            contextGesture.translate(classicUI.transformer.x + classicUI.transformer.width / 2, classicUI.transformer.y + classicUI.transformer.height / 2);
            contextGesture.rotate(classicUI.transformer.angle);
            contextGesture.translate(classicUI.transformer.directionInput.diffX, classicUI.transformer.directionInput.diffY);
            contextGesture.beginPath();
            contextGesture.rect(-classicUI.transformer.directionInput.width / 2, -classicUI.transformer.directionInput.height / 2, classicUI.transformer.directionInput.width, classicUI.transformer.directionInput.height);
            const isInPath = contextGesture.isPointInPath(x, y);
            contextGesture.restore();
            return isInPath;
        },
        pointInTransformerInput(x, y) {
            return classicUI.pointInTransformerWheelInput(x, y) || classicUI.pointInTransformerDirectionInput(x, y);
        },
        pointInTrainSwitchInputImage(x, y) {
            if (!classicUI.ready()) {
                return false;
            }
            if (classicUI.trainSwitch.angle == undefined || classicUI.trainSwitch.x == undefined || classicUI.trainSwitch.y == undefined || classicUI.trainSwitch.width == undefined || classicUI.trainSwitch.height == undefined) {
                return false;
            }
            contextGesture.save();
            contextGesture.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.height) / 2 + client.zoomAndTilt.offsetY);
            contextGesture.translate(classicUI.trainSwitch.x + classicUI.trainSwitch.width / 2, classicUI.trainSwitch.y + classicUI.trainSwitch.height / 2);
            contextGesture.rotate(classicUI.trainSwitch.angle);
            contextGesture.beginPath();
            contextGesture.rect(-classicUI.trainSwitch.width / 2, -classicUI.trainSwitch.height / 2, classicUI.trainSwitch.width, classicUI.trainSwitch.height);
            const isInPath = contextGesture.isPointInPath(x, y);
            contextGesture.restore();
            return isInPath;
        },
        pointInTrainSwitchInputText(x, y) {
            if (!classicUI.ready()) {
                return false;
            }
            if (!classicUI.trainSwitch.selectedTrainDisplay.visible) {
                return false;
            }
            if (classicUI.trainSwitch.selectedTrainDisplay.x == undefined || classicUI.trainSwitch.selectedTrainDisplay.y == undefined || classicUI.trainSwitch.selectedTrainDisplay.width == undefined || classicUI.trainSwitch.selectedTrainDisplay.height == undefined) {
                return false;
            }
            contextGesture.save();
            contextGesture.setTransform(client.zoomAndTilt.realScale, 0, 0, client.zoomAndTilt.realScale, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.width) / 2 + client.zoomAndTilt.offsetX, (-(client.zoomAndTilt.realScale - 1) * canvasGesture.height) / 2 + client.zoomAndTilt.offsetY);
            contextGesture.beginPath();
            contextGesture.rect(classicUI.trainSwitch.selectedTrainDisplay.x, classicUI.trainSwitch.selectedTrainDisplay.y, classicUI.trainSwitch.selectedTrainDisplay.width, classicUI.trainSwitch.selectedTrainDisplay.height);
            const isInPath = contextGesture.isPointInPath(x, y);
            contextGesture.restore();
            return isInPath;
        },
        pointInTrainSwitchInput(x, y) {
            return classicUI.pointInTrainSwitchInputImage(x, y) || classicUI.pointInTrainSwitchInputText(x, y);
        }
    };
    classicUI = classicUIDefault;
    //Default animations
    const taxOfficeDefault = {
        params: {
            number: 45,
            frameNo: 6,
            frameProbability: 0.6,
            fire: { x: 0.07, y: 0.06, size: 0.000833, color: { red: { red: 200, green: 0, blue: 0, alpha: 0.4 }, yellow: { red: 255, green: 160, blue: 0, alpha: 1 }, probability: 0.8 } },
            smoke: { x: 0.07, y: 0.06, size: 0.02, color: { red: 130, green: 120, blue: 130, alpha: 0.3 } },
            blueLights: {
                frameNo: 16,
                cars: [
                    { frameNo: 0, x: [-0.0105, -0.0026], y: [0.175, 0.0045], size: 0.0008 },
                    { frameNo: 3, x: [0.0275, -0.00275], y: [0.1472, 0.0092], size: 0.001 },
                    { frameNo: 5, x: [0.0568, 0.0008], y: [0.177, 0.0148], size: 0.001 }
                ]
            }
        },
        fire: [],
        smoke: []
    };
    taxOffice = taxOfficeDefault;
    //GUI State
    const queryString3D = getQueryStringValue("gui-3d");
    if (queryString3D == "0" || queryString3D == "1") {
        gui.three = getGuiState("3d", queryString3D == "1");
    }
    else {
        gui.three = getGuiState("3d");
    }
    const queryString3DNight = getQueryStringValue("gui-3d-night");
    if (queryString3DNight == "0" || queryString3DNight == "1") {
        three.night = getGuiState("3d-night", queryString3DNight == "1");
    }
    else {
        three.night = getGuiState("3d-night");
    }
    const queryString3DCamMode = getQueryStringValue("gui-3d-cam-mode");
    three.cameraMode = getGuiState("3d-cam-mode", queryString3DCamMode);
    const queryString3DFollowObject = getQueryStringValue("gui-3d-follow-object");
    three.followObject = currentMode == Modes.DEMO ? -1 : getGuiState("3d-follow-object", parseInt(queryString3DFollowObject, 10));
    three.demoRotationSpeedFac = getGuiState("3d-rotation-speed", parseInt(getQueryStringValue("gui-demo-3d-rotation-speed-percent"), 10));
    if (currentMode == Modes.DEMO) {
        const queryStringDemoRandom = getQueryStringValue("gui-demo-random");
        var randomDemoMode;
        if (queryStringDemoRandom == "0" || queryStringDemoRandom == "1") {
            randomDemoMode = getGuiState("demo-random", queryStringDemoRandom == "1");
        }
        else {
            randomDemoMode = getGuiState("demo-random");
        }
        if (randomDemoMode) {
            gui.three = Math.random() < 0.6;
            three.night = Math.random() < 0.5;
            const cameraModes = Object.values(ThreeCameraModes);
            three.cameraMode = cameraModes[Math.floor(Math.random() * cameraModes.length)];
            three.demoRotationSpeedFac = Math.floor(Math.random() * 101);
        }
        const queryStringDemoExitTimeout = parseInt(getQueryStringValue("exit-timeout"), 10);
        if (typeof queryStringDemoExitTimeout == "number" && Number.isInteger(queryStringDemoExitTimeout) && queryStringDemoExitTimeout > 0) {
            demoMode.exitAppDelay = queryStringDemoExitTimeout * 60000;
        }
    }
    //Input handling
    hardware.lastInputMouse = hardware.lastInputTouch = 0;
    document.addEventListener("contextmenu", preventEvent, { passive: false });
    document.addEventListener("wheel", preventEvent, { passive: false });
    document.addEventListener("keydown", preventKeyZoomDuringLoad, { passive: false });
    document.addEventListener("keyup", preventKeyZoomDuringLoad, { passive: false });
    //Prepare game
    if (currentMode != Modes.MULTIPLAYER) {
        var elements = document.querySelectorAll("#content > *:not(#game), #game > *:not(#game-gameplay)");
        for (var i = 0; i < elements.length; i++) {
            elements[i].style.display = "none";
        }
        elements = document.querySelectorAll("#content > #game, #game > #game-gameplay");
        for (i = 0; i < elements.length; i++) {
            elements[i].style.display = "block";
        }
    }
    if (getSetting("saveGame")) {
        updateSavedGame();
    }
    else {
        removeSavedGame();
    }
    //Audio context
    if (state == "load") {
        audioControl.setActivation(getSetting("autoplayAudio"));
    }
    else {
        audioControl.setActivation(audio.active);
    }
    measureViewSpace();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context2.clearRect(0, 0, canvas2.width, canvas2.height);
    calcMenusAndBackground(state);
    const savedGameBg = localStorage.getItem("morowayAppSavedGame_v-" + getVersionCode() + "_Bg");
    const savedGameTrains = localStorage.getItem("morowayAppSavedGame_v-" + getVersionCode() + "_Trains");
    const savedGameSwitches = localStorage.getItem("morowayAppSavedGame_v-" + getVersionCode() + "_Switches");
    const savedGameCars = localStorage.getItem("morowayAppSavedGame_v-" + getVersionCode() + "_Cars");
    const savedGameCarParams = localStorage.getItem("morowayAppSavedGame_v-" + getVersionCode() + "_CarParams");
    const savedGameBgSession = sessionStorage.getItem("demoBg");
    const savedGameCarsSession = sessionStorage.getItem("demoCars");
    const savedGameCarParamsSession = sessionStorage.getItem("demoCarParams");
    //Cars
    if (defineCarWays()) {
        if (getSetting("saveGame") && currentMode == Modes.SINGLEPLAYER && savedGameCars != null && savedGameCarParams != null && savedGameBg != null) {
            /* UPDATE: v9.0.0 */
            var carColors = [];
            for (var i = 0; i < cars.length; i++) {
                carColors[i] = cars[i].hexColor;
            }
            /* END UPDATE: v9.0.0 */
            cars = JSON.parse(savedGameCars);
            /* UPDATE: v9.0.0 */
            for (var i = 0; i < cars.length; i++) {
                cars[i].hexColor = carColors[i];
            }
            /* END UPDATE: v9.0.0 */
            carParams = JSON.parse(savedGameCarParams);
            resizeCars(JSON.parse(savedGameBg));
        }
        else if (currentMode == Modes.DEMO && savedGameCarsSession != null && savedGameCarParamsSession != null && savedGameBgSession != null) {
            cars = JSON.parse(savedGameCarsSession);
            carParams = JSON.parse(savedGameCarParamsSession);
            resizeCars(JSON.parse(savedGameBgSession));
        }
        else {
            cars.forEach(function (car, i) {
                car.speed = car.speedFac * background.width;
                car.width = car.fac * background.width;
                car.height = car.fac * (pics[car.src].height * (background.width / pics[car.src].width));
                car.cType = typeof carWays[i].start == "undefined" ? "normal" : "start";
                car.displayAngle = carWays[i][car.cType][car.counter].angle;
                car.x = carWays[i][car.cType][car.counter].x;
                car.y = carWays[i][car.cType][car.counter].y;
                car.backToInit = false;
                car.parking = true;
                if (i === 0) {
                    carParams.lowestSpeedNo = i;
                }
                else if (car.speed < cars[carParams.lowestSpeedNo].speed) {
                    carParams.lowestSpeedNo = i;
                }
                if (i === 0) {
                    carParams.thickestCar = i;
                }
                else if (car.height > cars[carParams.thickestCar].height) {
                    carParams.thickestCar = i;
                }
            });
            if (currentMode == Modes.DEMO) {
                carParams.init = false;
                carParams.autoModeOff = false;
                carParams.autoModeRuns = true;
                carParams.autoModeInit = true;
            }
        }
    }
    //TAX OFFICE
    taxOffice.params.fire.x *= background.width;
    taxOffice.params.fire.y *= background.height;
    taxOffice.params.fire.size *= background.width;
    taxOffice.params.smoke.x *= background.width;
    taxOffice.params.smoke.y *= background.height;
    taxOffice.params.smoke.size *= background.width;
    for (var i = 0; i < taxOffice.params.number; i++) {
        setTaxOfficeParticles(i);
    }
    for (var i = 0; i < taxOffice.params.blueLights.cars.length; i++) {
        taxOffice.params.blueLights.cars[i].x[0] *= background.width;
        taxOffice.params.blueLights.cars[i].x[1] *= background.width;
        taxOffice.params.blueLights.cars[i].y[0] *= background.height;
        taxOffice.params.blueLights.cars[i].y[1] *= background.height;
        taxOffice.params.blueLights.cars[i].size *= background.width;
    }
    //Text Control
    textControl.elements.root = document.querySelector("#text-control");
    textControl.elements.input = textControl.elements.root.querySelector("#text-control-input input");
    textControl.elements.output = textControl.elements.root.querySelector("#text-control-output");
    textControl.elements.input.onkeydown = function (event) {
        if (event.key == "Enter") {
            var commandsInput = textControl.elements.input.value.replace(/\s+/g, " ").replace(/\s+$/, "").replace(/^\s+/, "");
            var commands = commandsInput.split(" ");
            var command = commands.shift();
            textControl.elements.input.value = "";
            if (!Object.keys(textControl.commands).includes(command)) {
                command = "/";
            }
            textControl.elements.output.textContent = textControl.commands[command].action(commands);
        }
    };
    //Switches
    switchParams.set();
    if (getSetting("saveGame") && currentMode == Modes.SINGLEPLAYER && savedGameTrains != null && savedGameSwitches != null && savedGameBg != null) {
        var savedSwitches = JSON.parse(savedGameSwitches);
        Object.keys(savedSwitches).forEach(function (key) {
            Object.keys(savedSwitches[key]).forEach(function (side) {
                switches[key][side].turned = savedSwitches[key][side];
            });
        });
    }
    else if (currentMode == Modes.DEMO) {
        Object.keys(switches).forEach(function (key) {
            Object.keys(switches[key]).forEach(function (side) {
                if (key == "inner2outer" || key == "outer2inner") {
                    switches[key][side].turned = false;
                }
                else {
                    switches[key][side].turned = Math.random() > 0.4;
                }
            });
        });
    }
    //Three.js
    three.scene = new THREE.Scene();
    three.mainGroup = new THREE.Group();
    three.mainGroup.name = "main_group";
    three.scene.add(three.mainGroup);
    // A mode switch builds a new renderer: release the old one's GPU context and canvas first
    if (three.renderer) {
        three.renderer.dispose();
        three.renderer.forceContextLoss();
        three.renderer.domElement.remove();
    }
    three.renderer = new THREE.WebGLRenderer({ alpha: true });
    THREE.ColorManagement.enabled = false;
    three.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    three.renderer.setClearColor(0xffffff, 0);
    document.querySelector("#game-gameplay").insertBefore(three.renderer.domElement, document.querySelector("#canvas-menus"));
    three.renderer.domElement.id = "game-gameplay-three";
    three.ambientLightNight = 0.25 * Math.PI;
    three.ambientLightDay = 0.75 * Math.PI;
    three.ambientLight = new THREE.AmbientLight(0xfffefe, three.night ? three.ambientLightNight : three.ambientLightDay);
    three.scene.add(three.ambientLight);
    three.directionalLight = new THREE.DirectionalLight(0xeedfdf, 0.45 * Math.PI);
    three.directionalLight.position.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 1);
    three.scene.add(three.directionalLight);
    three.directionalLightXFac = Math.round(Math.random()) * 2 - 1;
    three.directionalLightYFac = Math.round(Math.random()) * 2 - 1;
    three.animateLights = function () {
        var add = 0.001;
        var addX = add * three.directionalLightXFac;
        var addY = add * three.directionalLightYFac;
        three.directionalLight.position.x += addX;
        three.directionalLight.position.y += addY;
        if (three.directionalLight.position.x >= 1) {
            three.directionalLight.position.x = 1;
            three.directionalLightXFac = -1;
        }
        else if (three.directionalLight.position.x <= -1) {
            three.directionalLight.position.x = -1;
            three.directionalLightXFac = 1;
        }
        if (three.directionalLight.position.y >= 1) {
            three.directionalLight.position.y = 1;
            three.directionalLightYFac = -1;
        }
        else if (three.directionalLight.position.y <= -1) {
            three.directionalLight.position.y = -1;
            three.directionalLightYFac = 1;
        }
        var add = 0.005 * Math.PI;
        if (three.night) {
            if (three.ambientLight.intensity > three.ambientLightNight) {
                three.ambientLight.intensity -= add;
            }
            if (three.ambientLight.intensity < three.ambientLightNight) {
                three.ambientLight.intensity = three.ambientLightNight;
            }
        }
        else {
            if (three.ambientLight.intensity < three.ambientLightDay) {
                three.ambientLight.intensity += add;
            }
            if (three.ambientLight.intensity > three.ambientLightDay) {
                three.ambientLight.intensity = three.ambientLightDay;
            }
        }
    };
    if (objects3D[background3D.flat.src]) {
        const material = new THREE.MeshLambertMaterial({
            map: objects3D[background3D.flat.src].clone(),
            reflectivity: 1
        });
        const geometry = new THREE.PlaneGeometry(1, background.height / background.width);
        background3D.flat.mesh = new THREE.Mesh(geometry, material);
        background3D.flat.resize = function () {
            const scale = three.calcScale();
            background3D.flat.mesh.scale.x = scale;
            background3D.flat.mesh.scale.y = scale;
            background3D.flat.mesh.position.set(three.calcPositionX(), three.calcPositionY(), 0);
        };
        background3D.flat.resize();
        three.mainGroup.add(background3D.flat.mesh);
    }
    // Underside of the board, visible when it tilts over (konami)
    if (objects3D[background3D.flatBehind.src]) {
        const material = new THREE.MeshLambertMaterial({
            map: objects3D[background3D.flatBehind.src].clone(),
            side: THREE.BackSide
        });
        const geometry = new THREE.PlaneGeometry(1, background.height / background.width);
        background3D.flatBehind.mesh = new THREE.Mesh(geometry, material);
        background3D.flatBehind.resize = function () {
            const scale = three.calcScale();
            background3D.flatBehind.mesh.scale.x = -scale;
            background3D.flatBehind.mesh.scale.y = -scale;
            background3D.flatBehind.mesh.position.set(three.calcPositionX(), three.calcPositionY(), -scale * 0.001);
        };
        background3D.flatBehind.resize();
        three.mainGroup.add(background3D.flatBehind.mesh);
    }
    if (background3D.three.src) {
        background3D.three.mesh = three.cloneNode(objects3D[background3D.three.src]);
        background3D.three.resize = function () {
            const scale = three.calcScale();
            background3D.three.mesh.scale.x = scale;
            background3D.three.mesh.scale.y = scale;
            background3D.three.mesh.scale.z = scale;
            background3D.three.mesh.position.set(three.calcPositionX(), three.calcPositionY(), 0);
        };
        background3D.three.resize();
        three.mainGroup.add(background3D.three.mesh);
    }
    background3D.aquarium.canvas = new THREE.CanvasTexture(canvasAquarium);
    background3D.aquarium.mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.06, 0.9), new THREE.MeshPhysicalMaterial({ map: background3D.aquarium.canvas }));
    // The heights come from the geometry, upright by the rotation: a measured box would depend on
    // the scene's tilt and rotation once the mesh is in it
    background3D.aquarium.resize = function () {
        const scale = three.calcScale();
        background3D.aquarium.mesh.scale.x = scale / 40;
        background3D.aquarium.mesh.scale.y = scale / 40;
        background3D.aquarium.mesh.scale.z = scale / 40;
        background3D.aquarium.mesh.rotation.x = Math.PI / 2;
        background3D.aquarium.mesh.position.set(-scale * 0.067 + three.calcPositionX(), three.calcPositionY() + scale * 0.093, (background3D.aquarium.mesh.geometry.parameters.height * background3D.aquarium.mesh.scale.y) / 2);
    };
    background3D.aquarium.resize();
    three.mainGroup.add(background3D.aquarium.mesh);
    background3D.burningBuilding.canvas = new THREE.CanvasTexture(canvasBurningBuilding);
    background3D.burningBuilding.mesh = new THREE.Mesh(new THREE.BoxGeometry(1.53, 0.8, 0.55), new THREE.MeshPhysicalMaterial({ map: background3D.burningBuilding.canvas }));
    background3D.burningBuilding.resize = function () {
        const scale = three.calcScale();
        background3D.burningBuilding.mesh.scale.x = scale / 18;
        background3D.burningBuilding.mesh.scale.y = scale / 18;
        background3D.burningBuilding.mesh.scale.z = scale / 18;
        background3D.burningBuilding.mesh.rotation.x = Math.PI / 2;
        background3D.burningBuilding.mesh.position.set(-scale * 0.383 + three.calcPositionX(), three.calcPositionY() + scale * 0.07, (background3D.burningBuilding.mesh.geometry.parameters.height * background3D.burningBuilding.mesh.scale.y) / 2);
    };
    background3D.burningBuilding.resize();
    three.mainGroup.add(background3D.burningBuilding.mesh);
    if (state == "load") {
        background3D.behind = document.getElementById("game-gameplay-three-bg");
        background3D.animateBehind = function (reset = false, forceFac = undefined) {
            if (reset) {
                background3D.behind.style.transform = "";
                const behindCloneId = background3D.behind.id + "-clone";
                const oldBehindClone = document.getElementById(behindCloneId);
                if (oldBehindClone != null) {
                    oldBehindClone.parentNode.removeChild(oldBehindClone);
                }
                background3D.animateBehindFac = 0;
                background3D.animateBehindStars = [];
                if (three.night) {
                    const length = 200 + 100 * Math.random();
                    const starBaseColor = 100;
                    for (let i = 0; i < length; i++) {
                        let alpha = konamiState < 0 ? 1 : 0.25 + Math.random() / 2;
                        let starColorRed = konamiState < 0 ? Math.round(Math.random() * 255) : starBaseColor + Math.round((255 - starBaseColor) * Math.random());
                        let starColorGreen = konamiState < 0 ? Math.round(Math.random() * 255) : Math.round(0.65 * starColorRed + 0.35 * starColorRed * Math.random());
                        let starColorBlue = konamiState < 0 ? Math.round(Math.random() * 255) : starBaseColor;
                        let left = Math.random() * background3D.behind.width;
                        let top = Math.random() * background3D.behind.height;
                        let radius = Math.min(background3D.behind.width, background3D.behind.height) / 1000 + (Math.random() * Math.min(background3D.behind.width, background3D.behind.height)) / 500;
                        let fill = "rgba(" + starColorRed + "," + starColorGreen + "," + starColorBlue + "," + alpha + ")";
                        background3D.animateBehindStars.push({ left: left, top: top, radius: radius, fill: fill });
                        background3D.animateBehindStars.push({ left: left + background3D.behind.width, top: top, radius: radius, fill: fill });
                        background3D.animateBehindStars.push({ left: left - background3D.behind.width, top: top, radius: radius, fill: fill });
                    }
                }
                else {
                    const length = 15 + 15 * Math.random();
                    const starBaseColor = 20;
                    for (let i = 0; i < length; i++) {
                        let alpha = Math.random() / 8;
                        let starColorRed = starBaseColor + Math.round((120 - starBaseColor) * Math.random());
                        let starColorGreen = starBaseColor + Math.round((120 - starBaseColor) * Math.random());
                        let starColorBlue = starBaseColor + Math.round((120 - starBaseColor) * Math.random());
                        let left = Math.random() * background3D.behind.width;
                        let top = Math.random() * background3D.behind.height;
                        let radius = Math.min(background3D.behind.width, background3D.behind.height) / 3 + (Math.random() * Math.min(background3D.behind.width, background3D.behind.height)) / 3;
                        let fill = "rgba(" + starColorRed + "," + starColorGreen + "," + starColorBlue + "," + alpha + ")";
                        background3D.animateBehindStars.push({ left: left, top: top, radius: radius, fill: fill });
                    }
                }
                const behindContext = background3D.behind.getContext("2d");
                behindContext.save();
                if (konamiState < 0 && !three.night) {
                    var bgGradient = behindContext.createRadialGradient(0, background3D.behind.height / 2, background3D.behind.height / 2, background3D.behind.width + background3D.behind.height / 2, background3D.behind.height / 2, background3D.behind.height / 2);
                    bgGradient.addColorStop(0, "#550400");
                    bgGradient.addColorStop(0.2, "#542400");
                    bgGradient.addColorStop(0.4, "#442200");
                    bgGradient.addColorStop(0.6, "#054000");
                    bgGradient.addColorStop(0.8, "#040037");
                    bgGradient.addColorStop(1, "#350037");
                    behindContext.fillStyle = bgGradient;
                }
                else {
                    behindContext.fillStyle = "black";
                }
                behindContext.fillRect(0, 0, background3D.behind.width, background3D.behind.height);
                for (let i = 0; i < background3D.animateBehindStars.length; i++) {
                    behindContext.save();
                    behindContext.fillStyle = background3D.animateBehindStars[i].fill;
                    behindContext.translate(background3D.animateBehindStars[i].left, background3D.animateBehindStars[i].top);
                    behindContext.beginPath();
                    behindContext.arc(0, 0, background3D.animateBehindStars[i].radius, 0, 2 * Math.PI);
                    behindContext.fill();
                    behindContext.restore();
                }
                behindContext.restore();
                if (three.night) {
                    background3D.behindClone = background3D.behind.cloneNode();
                    background3D.behindClone.id = behindCloneId;
                    background3D.behind.parentNode.insertBefore(background3D.behindClone, background3D.behind);
                    const behindCloneContext = background3D.behindClone.getContext("2d");
                    behindCloneContext.drawImage(background3D.behind, 0, 0);
                }
                else {
                    background3D.behindClone = null;
                }
            }
            if (three.night) {
                if (typeof forceFac == "number") {
                    background3D.animateBehindFac = forceFac;
                }
                else {
                    background3D.animateBehindFac += 0.00025;
                }
                while (background3D.animateBehindFac >= 1) {
                    background3D.animateBehindFac -= 1;
                }
                while (background3D.animateBehindFac < 0) {
                    background3D.animateBehindFac += 1;
                }
                background3D.behind.style.transform = "translateX(" + -background3D.animateBehindFac * background3D.behind.offsetWidth + "px)";
                background3D.behindClone.style.transform = "translateX(" + (1 - background3D.animateBehindFac) * background3D.behind.offsetWidth + "px)";
            }
        };
    }
    three.camera = new THREE.PerspectiveCamera(60, client.width / client.height, 0.1, 10);
    three.camera.position.set(0, 0, 1);
    three.camera.zoom = three.zoom;
    three.camera.aspect = client.width / client.height;
    three.camera.updateProjectionMatrix();
    // The bird's-eye camera without zoom: the train sounds do not depend on the zoom
    three.soundCamera = three.camera.clone();
    three.soundCamera.updateMatrixWorld();
    three.followCamera = new THREE.PerspectiveCamera(45, client.width / client.height, 0.001, 1);
    three.followCamera.zoom = 1;
    three.followCamera.updateProjectionMatrix();
    three.activeCamera = three.cameraMode == ThreeCameraModes.BIRDS_EYE ? three.camera : three.followCamera;
    if (currentMode == Modes.DEMO) {
        three.demoRotationFacX = Math.round(Math.random()) * 2 - 1;
        three.demoRotationFacY = Math.round(Math.random()) * 2 - 1;
    }
    if (APP_DATA.debug && debug.paint) {
        var axesHelper = new THREE.AxesHelper(15);
        three.scene.add(axesHelper);
    }
    if (currentMode == Modes.SINGLEPLAYER && getSetting("saveGame") && savedGameTrains != null && savedGameSwitches != null && savedGameBg != null) {
        animateWorker.postMessage({ k: "go", background: background, switches: switches, savedTrains: JSON.parse(savedGameTrains), savedBg: JSON.parse(savedGameBg) });
    }
    else {
        animateWorker.postMessage({ k: "go", background: background, switches: switches });
    }
}
window.addEventListener("load", function () {
    function initAnimateWorker() {
        // Volume factor of a train's sound in 3D, from the camera instead of the hidden tracks as in 2D;
        // the locomotive and each car count, the loudest of them decides
        function getTrainSoundFactor3D(i) {
            const train3D = trains3D?.[i];
            if (train3D?.mesh == undefined) {
                return 1;
            }
            const parts = [train3D, ...(train3D.cars ?? [])].filter((part) => part.mesh != undefined);
            const positions = parts.map((part) => part.mesh.getWorldPosition(new THREE.Vector3()));
            const followCar = three.cameraMode == ThreeCameraModes.FOLLOW_CAR;
            if (!followCar && three.cameraMode != ThreeCameraModes.FOLLOW_TRAIN) {
                // Bird's-eye: full while visible without zoom; outside it falls off with the distance to
                // the screen edge like real sound (1/d), halved at a tenth of the screen width
                const factors = positions.map(function (position) {
                    const projected = position.project(three.soundCamera);
                    const beyondX = (Math.max(0, Math.abs(projected.x) - 1) * client.width) / 2;
                    const beyondY = (Math.max(0, Math.abs(projected.y) - 1) * client.height) / 2;
                    return 1 / (1 + Math.hypot(beyondX, beyondY) / (client.width / 10));
                });
                return Math.max(...factors);
            }
            // Follow cameras: full up to the distance of the followed object, beyond it falls off like real
            // sound (1/d), halved a tenth of the board width further
            const followed = (followCar ? cars3D : trains3D)[three.followObject];
            if (followed?.mesh == undefined) {
                return 1;
            }
            const camera = three.followCamera.getWorldPosition(new THREE.Vector3());
            const reference = camera.distanceTo(followed.mesh.getWorldPosition(new THREE.Vector3()));
            const nearest = Math.min(...positions.map((position) => camera.distanceTo(position)));
            return 1 / (1 + Math.max(0, nearest - reference) / (three.calcScale() / 10));
        }
        //Animation worker
        animateWorker = new Worker("./src/jsm/scripting_worker_animate.js", { type: "module" });
        animateWorker.onerror = function () {
            notify("#canvas-notifier", getString("generalIsFail", "!", "upper"), NotificationPriority.High, 950, null, null, client.height);
            setTimeout(function () {
                followLink("error#animate", "_self", LinkStates.InternalHtml);
            }, 1000);
        };
        animateWorker.onmessage = function (message) {
            if (message.data.k == "ready") {
                trainParams = message.data.trainParams;
                trains = message.data.trains;
                if (currentMode == Modes.MULTIPLAYER) {
                    const chatControlsReactionsTrain = document.querySelector("#chat #chat-msg-trains-inner");
                    chatControlsReactionsTrain.innerHTML = "";
                    for (var stickerTrain = 0; stickerTrain < trains.length; stickerTrain++) {
                        var elem = document.createElement("img");
                        elem.src = "./assets/chat_train_" + stickerTrain + ".png";
                        elem.alt = getString(["appScreenTrainNames", stickerTrain]);
                        elem.dataset.tooltip = getString(["appScreenTrainNames", stickerTrain]);
                        initTooltip(elem);
                        elem.dataset.stickerNumber = stickerTrain.toString();
                        elem.onclick = function (event) {
                            onlineConnection.send("chat-msg", "{{stickerTrain=" + event.target.dataset.stickerNumber + "}}");
                        };
                        chatControlsReactionsTrain.appendChild(elem);
                    }
                }
                var trainPics = [];
                for (var i = 0; i < trains.length; i++) {
                    trainPics[i] = {};
                    trainPics[i].height = pics[trains[i].src].height;
                    trainPics[i].width = pics[trains[i].src].width;
                    trainPics[i].cars = [];
                    for (var j = 0; j < trains[i].cars.length; j++) {
                        trainPics[i].cars[j] = {};
                        trainPics[i].cars[j].height = pics[trains[i].cars[j].src].height;
                        trainPics[i].cars[j].width = pics[trains[i].cars[j].src].width;
                    }
                }
                animateWorker.postMessage({ k: "set", trainPics: trainPics });
            }
            else if (message.data.k == "set") {
                init(message.data.state);
            }
            else if (message.data.k == "go") {
                const chatNotify = document.querySelector("#tp-chat-notifier");
                const chat = document.querySelector("#chat");
                const chatInner = chat.querySelector("#chat-inner");
                const chatInnerNone = chatInner.querySelector("#chat-no-messages");
                const chatInnerMessages = chatInner.querySelector("#chat-inner-messages");
                const chatInnerScrollToBottom = chatInner.querySelector("#chat-scroll-to-bottom");
                const chatControls = chat.querySelector("#chat-controls");
                const chatControlsInner = chatControls.querySelectorAll("#chat-send > *");
                const chatControlsReactions = chatControls.querySelector("#chat-msg-reactions");
                const chatControlsReactionsSmiley = chatControlsReactions.querySelector("#chat-msg-smileys-inner");
                const chatControlsReactionsSmileyButtons = chatControlsReactionsSmiley.querySelectorAll("button");
                const chatControlsReactionsSticker = chatControlsReactions.querySelector("#chat-msg-stickers-inner");
                const chatControlsSendMsg = chatControls.querySelector("#chat-msg-send-text");
                const chatControlsSendButton = chatControls.querySelector("#chat-msg-send-button");
                const chatControlsNavClose = chat.querySelector("#chat-close");
                const chatControlsNavClear = chat.querySelector("#chat-clear");
                chatInnerScrollToBottom.toggleDisplay = function () {
                    if (chatInnerMessages.lastChild != null) {
                        chatInnerScrollToBottom.style.display = chatInner.scrollHeight > chatInner.offsetHeight && chatInner.scrollHeight - chatInner.scrollTop > chatInner.offsetHeight + chatInnerMessages.lastChild.offsetHeight ? "flex" : "";
                        chatInnerScrollToBottom.style.top = chatInner.getBoundingClientRect().top + Math.max(0, chatInner.offsetHeight - chatInnerScrollToBottom.offsetHeight - 50) + "px";
                    }
                    else {
                        chatInnerScrollToBottom.style.display = "";
                    }
                };
                chat.resizeChat = function () {
                    chatInner.style.maxHeight = Math.max(50, Math.min(client.height, chat.offsetHeight) - chatControls.offsetHeight) + "px";
                    chatInnerScrollToBottom.toggleDisplay();
                };
                window.addEventListener("resize", chat.resizeChat);
                chat.openChat = function () {
                    if (typeof chatNotify.hide == "function") {
                        chatNotify.hide(true);
                    }
                    chat.style.display = "block";
                    gui.sidebarRight = true;
                    drawMenu("invisible");
                    chat.resizeChat();
                };
                chat.closeChat = function () {
                    chat.style.display = "";
                    gui.sidebarRight = false;
                    drawMenu("visible");
                };
                window.addEventListener("keyup", function (event) {
                    if (event.key === "Escape") {
                        chat.closeChat();
                    }
                });
                chatInner.onscroll = chatInnerScrollToBottom.toggleDisplay;
                chatNotify.onclick = chat.openChat;
                chatControlsNavClose.onclick = chat.closeChat;
                chatControlsSendButton.onclick = function () {
                    if (chatControlsSendMsg.value != "") {
                        onlineConnection.send("chat-msg", chatControlsSendMsg.value);
                        chatControlsSendMsg.value = "";
                    }
                };
                chatControlsSendMsg.onkeyup = function (event) {
                    if (chatControlsSendMsg.value != "") {
                        if (event.key === "Enter") {
                            onlineConnection.send("chat-msg", chatControlsSendMsg.value);
                            chatControlsSendMsg.value = "";
                        }
                    }
                };
                for (var cSI = 0; cSI < chatControlsInner.length; cSI++) {
                    chatControlsInner[cSI].querySelector(".chat-send-toggle").onclick = function (event) {
                        const target = event.target;
                        var elem = target.parentNode.querySelector(".chat-send-inner");
                        var display = getComputedStyle(elem).getPropertyValue("display");
                        for (var cSI = 0; cSI < chatControlsInner.length; cSI++) {
                            chatControlsInner[cSI].querySelector(".chat-send-inner").style.display = "none";
                        }
                        elem.style.display = display == "none" ? "block" : "none";
                        chat.resizeChat();
                        var smileySupport = true;
                        for (var smiley = 1; smiley < chatControlsReactionsSmileyButtons.length; smiley++) {
                            if (chatControlsReactionsSmileyButtons[smiley].offsetWidth != chatControlsReactionsSmileyButtons[smiley - 1].offsetWidth) {
                                smileySupport = false;
                                break;
                            }
                        }
                        if (!smileySupport) {
                            notify("#canvas-notifier", getString("appScreenTeamplayChatNoEmojis"), NotificationPriority.High, 6000, null, null, getNotificationSpace());
                        }
                    };
                }
                for (var smiley = 0; smiley < chatControlsReactionsSmileyButtons.length; smiley++) {
                    chatControlsReactionsSmileyButtons[smiley].onclick = function (event) {
                        const target = event.target;
                        onlineConnection.send("chat-msg", target.textContent);
                    };
                }
                chatControlsReactionsSticker.innerHTML = "";
                for (var sticker = 0; sticker < multiplayerMode.chatSticker; sticker++) {
                    var elem = document.createElement("img");
                    elem.src = "./assets/chat_sticker_" + sticker + ".png";
                    elem.dataset.stickerNumber = sticker.toString();
                    elem.onclick = function (event) {
                        const target = event.target;
                        onlineConnection.send("chat-msg", "{{sticker=" + target.dataset.stickerNumber + "}}");
                    };
                    chatControlsReactionsSticker.appendChild(elem);
                }
                chatControlsNavClear.clearChat = function () {
                    chatInnerMessages.innerHTML = "";
                    chatInnerNone.style.display = "";
                    chatControlsReactions.style.display = "none";
                    chatInnerScrollToBottom.toggleDisplay();
                };
                chatControlsNavClear.clearChat();
                chatControlsNavClear.onclick = chatControlsNavClear.clearChat;
                chatInnerScrollToBottom.onclick = function () {
                    if (chatInnerMessages.lastChild != null) {
                        chatInnerMessages.lastChild.scrollIntoView();
                        chatInnerScrollToBottom.toggleDisplay();
                    }
                };
                document.querySelector("#setup #setup-exit").onclick = function () {
                    switchMode(Modes.SINGLEPLAYER, { id: "", key: "" });
                };
                if (currentMode == Modes.MULTIPLAYER) {
                    onlineConnection.connect = function (reconnect = 0) {
                        function resetForElement(parent, elem, to = "") {
                            parent.querySelectorAll(":scope > *").forEach(function (child) {
                                child.style.display = child == elem ? to : "none";
                            });
                        }
                        function endLoading() {
                            loadingAnimation.hide();
                            chat.closeChat();
                            chatControlsNavClear.clearChat();
                        }
                        function showStartGame(teamNum) {
                            endLoading();
                            var parent = document.querySelector("#content");
                            var elem = parent.querySelector("#game");
                            resetForElement(parent, elem, "block");
                            var parent = document.querySelector("#game");
                            var elem = parent.querySelector("#game-start");
                            elem.querySelector("#game-start-text").textContent = formatJSString(getString("appScreenTeamplayGameStart"), teamNum);
                            resetForElement(parent, elem);
                            elem.querySelector("#game-start-button").onclick = function () {
                                onlineConnection.autoJoin = false;
                                onlineConnection.send("start");
                            };
                        }
                        function runGame() {
                            onlineConnection.run = true;
                            onlineConnection.stop = false;
                            onlineConnection.paused = false;
                            onlineConnection.syncing = false;
                            multiplayerMode.waitingClock.visible = false;
                            if (multiplayerMode.syncRequestTimeout !== undefined && multiplayerMode.syncRequestTimeout !== null) {
                                clearTimeout(multiplayerMode.syncRequestTimeout);
                            }
                            if (onlineConnection.locomotive) {
                                multiplayerMode.syncRequestTimeout = setTimeout(sendSyncRequest, multiplayerMode.syncInterval);
                            }
                            var parent = document.querySelector("#game");
                            var elem = parent.querySelector("#game-gameplay");
                            resetForElement(parent, elem);
                            calcMenusAndBackground("resize");
                        }
                        function showNewGameLink() {
                            onlineConnection.gameKey = "";
                            onlineConnection.socket?.close();
                            endLoading();
                            audioControl.playAndPauseAll();
                            var parent = document.querySelector("#content");
                            var elem = parent.querySelector("#setup");
                            resetForElement(parent, elem, "block");
                            var parent = document.querySelector("#setup-inner-content");
                            var elem = parent.querySelector("#setup-create");
                            resetForElement(parent, elem);
                            var elem = document.querySelector("#setup #setup-create #setup-create-link");
                            elem.onclick = function () {
                                switchMode(Modes.MULTIPLAYER, { id: "", key: "" });
                            };
                            var elem = document.querySelector("#setup #setup-create #setup-create-escape");
                            elem.onclick = function () {
                                switchMode(Modes.SINGLEPLAYER, { id: "", key: "" });
                            };
                        }
                        function getPlayerNameFromInput() {
                            const elem = document.querySelector("#setup-init-name");
                            if (elem) {
                                const name = elem.value;
                                const nameCheck = onlineConnection.escapePlayername(name);
                                if (name.length > 0 && name == nameCheck) {
                                    sessionStorage.setItem("playername", name);
                                    return name;
                                }
                                else {
                                    elem.value = nameCheck;
                                }
                            }
                            return false;
                        }
                        function sendPlayerName(name) {
                            onlineConnection.send("init", name);
                        }
                        function sendSyncRequest() {
                            if (!onlineConnection.syncing) {
                                if (onlineConnection.resized) {
                                    if (multiplayerMode.syncRequestTimeout !== undefined && multiplayerMode.syncRequestTimeout !== null) {
                                        clearTimeout(multiplayerMode.syncRequestTimeout);
                                    }
                                    if (onlineConnection.locomotive) {
                                        multiplayerMode.syncRequestTimeout = setTimeout(sendSyncRequest, multiplayerMode.syncInterval);
                                    }
                                }
                                else if (!onlineConnection.paused) {
                                    var number = 0;
                                    number += trains.length;
                                    trains.forEach(function (train) {
                                        number += train.cars.length;
                                    });
                                    number++; //Switches
                                    onlineConnection.send("sync-request", number.toString());
                                }
                            }
                        }
                        function sendSyncData() {
                            var task = {};
                            task.o = "s";
                            const switchesCopy = copyJSObject(switches);
                            task.d = switchesCopy;
                            if (!onlineConnection.resized) {
                                onlineConnection.send("sync-task", JSON.stringify(task));
                            }
                            for (var i = 0; i < trains.length; i++) {
                                task = {};
                                task.o = "t";
                                task.i = i;
                                const trainCopy = copyJSObject(trains[i]);
                                trainCopy.front.x = (trainCopy.front.x - background.x) / background.width;
                                trainCopy.back.x = (trainCopy.back.x - background.x) / background.width;
                                trainCopy.x = (trainCopy.x - background.x) / background.width;
                                trainCopy.front.y = (trainCopy.front.y - background.y) / background.height;
                                trainCopy.back.y = (trainCopy.back.y - background.y) / background.height;
                                trainCopy.y = (trainCopy.y - background.y) / background.height;
                                trainCopy.front.z = trainCopy.front.z / background.width;
                                trainCopy.back.z = trainCopy.back.z / background.width;
                                trainCopy.width = trainCopy.width / background.width;
                                trainCopy.height = trainCopy.height / background.height;
                                multiplayerMode.excludeFromSync[task.o].forEach(function (key) {
                                    delete trainCopy[key];
                                });
                                // The circle family and the circle are sent as their keys in rotationPoints
                                const familyKey = trains[i].circleFamily == null ? null : Object.keys(rotationPoints).find((key) => rotationPoints[key] == trains[i].circleFamily);
                                const circleKey = familyKey == null ? undefined : Object.keys(rotationPoints[familyKey]).find((key) => rotationPoints[familyKey][key] == trains[i].circle);
                                task.d = { ...trainCopy, circleFamily: familyKey, circle: circleKey };
                                if (!onlineConnection.resized) {
                                    onlineConnection.send("sync-task", JSON.stringify(task));
                                }
                                for (var j = 0; j < trains[i].cars.length; j++) {
                                    task = {};
                                    task.o = "tc";
                                    task.i = [i, j];
                                    const carCopy = copyJSObject(trains[i].cars[j]);
                                    carCopy.front.x = (carCopy.front.x - background.x) / background.width;
                                    carCopy.back.x = (carCopy.back.x - background.x) / background.width;
                                    carCopy.x = (carCopy.x - background.x) / background.width;
                                    carCopy.front.y = (carCopy.front.y - background.y) / background.height;
                                    carCopy.back.y = (carCopy.back.y - background.y) / background.height;
                                    carCopy.y = (carCopy.y - background.y) / background.height;
                                    carCopy.front.z = carCopy.front.z / background.width;
                                    carCopy.back.z = carCopy.back.z / background.width;
                                    carCopy.width = carCopy.width / background.width;
                                    carCopy.height = carCopy.height / background.height;
                                    multiplayerMode.excludeFromSync[task.o].forEach(function (key) {
                                        delete carCopy[key];
                                    });
                                    task.d = carCopy;
                                    if (!onlineConnection.resized) {
                                        onlineConnection.send("sync-task", JSON.stringify(task));
                                    }
                                }
                            }
                        }
                        const maxReconnect = 8;
                        const reconnectTime = 5000;
                        if (onlineConnection.reconnectTimeout) {
                            clearTimeout(onlineConnection.reconnectTimeout);
                        }
                        if (reconnect > 0 && onlineConnection.gameKey == "") {
                            return;
                        }
                        else if (reconnect > 0 && client.hidden) {
                            // An app in the background may lose its connection (Android closes it):
                            // the tries wait for the app to return and do not count meanwhile
                            onlineConnection.reconnectTimeout = setTimeout(function () {
                                onlineConnection.connect(reconnect);
                            }, reconnectTime);
                            return;
                        }
                        else if (reconnect == 0) {
                            onlineConnection.run = false;
                            onlineConnection.joined = false;
                        }
                        onlineConnection.socket = new WebSocket(multiplayerMode.serverURI);
                        onlineConnection.socket.onopen = function () {
                            if (reconnect > 0) {
                                onlineConnection.send("rejoin", JSON.stringify({ sessionId: onlineConnection.sessionId, sessionName: sessionStorage.getItem("playername"), gameId: onlineConnection.gameId, gameKey: onlineConnection.gameKey }));
                            }
                            else {
                                onlineConnection.send("hello", (APP_DATA.version.major + APP_DATA.version.minor / 10).toString());
                            }
                        };
                        onlineConnection.socket.onclose = function () {
                            if (currentMode == Modes.MULTIPLAYER) {
                                if (reconnect > maxReconnect || onlineConnection.gameKey == "" || !onlineConnection.joined) {
                                    showNewGameLink();
                                    notify("#canvas-notifier", getString("appScreenTeamplayGameEnded", "."), NotificationPriority.High, 900, null, null, client.height);
                                }
                                else {
                                    if (onlineConnection.reconnectTimeout) {
                                        clearTimeout(onlineConnection.reconnectTimeout);
                                    }
                                    onlineConnection.reconnectTimeout = setTimeout(function () {
                                        onlineConnection.connect(++reconnect);
                                    }, reconnectTime);
                                }
                            }
                        };
                        onlineConnection.socket.onmessage = function (message) {
                            const ERROR_LEVEL_OKAY = 0;
                            const ERROR_LEVEL_WARNING = 1;
                            const ERROR_LEVEL_ERROR = 2;
                            try {
                                const json = JSON.parse(message.data);
                                if (APP_DATA.debug) {
                                    if (json.errorLevel === ERROR_LEVEL_ERROR) {
                                        console.error(json);
                                    }
                                    else if (json.errorLevel === ERROR_LEVEL_WARNING) {
                                        console.warn(json);
                                    }
                                    else {
                                        console.debug(json);
                                    }
                                }
                                switch (json.mode) {
                                    case "hello":
                                        if (json.errorLevel === ERROR_LEVEL_ERROR) {
                                            document.querySelector("#content").style.display = "none";
                                            setTimeout(function () {
                                                followLink("error#tp-update", "_self", LinkStates.InternalHtml);
                                            }, 1000);
                                            notify("#canvas-notifier", getString("appScreenTeamplayUpdateError", "!"), NotificationPriority.High, 6000, null, null, client.height);
                                        }
                                        else {
                                            if (json.errorLevel === ERROR_LEVEL_WARNING) {
                                                notify("#canvas-notifier", getString("appScreenTeamplayUpdateNote", "!"), NotificationPriority.Default, 900, null, null, client.height);
                                            }
                                            var parent = document.querySelector("#content");
                                            var elem = parent.querySelector("#setup");
                                            resetForElement(parent, elem, "block");
                                            if (sessionStorage.getItem("playername") != null) {
                                                sendPlayerName(sessionStorage.getItem("playername"));
                                            }
                                            else {
                                                endLoading();
                                                parent = document.querySelector("#setup-inner-content");
                                                elem = parent.querySelector("#setup-init");
                                                resetForElement(parent, elem);
                                                elem.querySelector("#setup-init-button").onclick = function (_event) {
                                                    var name = getPlayerNameFromInput();
                                                    if (name !== false) {
                                                        sendPlayerName(name);
                                                    }
                                                };
                                                elem.querySelector("#setup-init-name").onkeyup = function (event) {
                                                    if (event.key === "Enter") {
                                                        var name = getPlayerNameFromInput();
                                                        if (name !== false) {
                                                            sendPlayerName(name);
                                                        }
                                                    }
                                                };
                                                elem.querySelector("#setup-init-name").focus();
                                            }
                                        }
                                        break;
                                    case "init":
                                        if (json.errorLevel === ERROR_LEVEL_OKAY) {
                                            onlineConnection.sessionId = json.sessionId;
                                            if (onlineConnection.gameId == "" || onlineConnection.gameKey == "") {
                                                onlineConnection.send("connect");
                                            }
                                            else {
                                                onlineConnection.send("join", JSON.stringify({ key: onlineConnection.gameKey, id: onlineConnection.gameId }));
                                            }
                                        }
                                        else {
                                            showNewGameLink();
                                            notify("#canvas-notifier", getString("appScreenTeamplayConnectionError", "."), NotificationPriority.High, 6000, function () {
                                                followLink("error#tp-connection", "_self", LinkStates.InternalHtml);
                                            }, getString("appScreenFurtherInformation"), client.height);
                                        }
                                        break;
                                    case "connect":
                                        if (json.errorLevel === ERROR_LEVEL_OKAY) {
                                            onlineConnection.joined = true;
                                            onlineConnection.locomotive = true;
                                            const connectData = JSON.parse(json.data);
                                            onlineConnection.gameId = connectData.id;
                                            onlineConnection.gameKey = connectData.key;
                                            endLoading();
                                            var parent = document.querySelector("#setup-inner-content");
                                            var elem = parent.querySelector("#setup-start");
                                            resetForElement(parent, elem);
                                            elem.querySelector("#setup-start-gamelink").textContent = getShareLink(onlineConnection.gameId, onlineConnection.gameKey);
                                            elem.querySelector("#setup-start-button").onclick = function () {
                                                copy("#setup #setup-start #setup-start-gamelink", null, function () {
                                                    notify("#canvas-notifier", getString("appScreenTeamplaySetupStartButtonError", "!"), NotificationPriority.High, 6000, null, null, client.height);
                                                });
                                            };
                                        }
                                        else {
                                            showNewGameLink();
                                            notify("#canvas-notifier", getString("appScreenTeamplayCreateError", "!"), NotificationPriority.High, 6000, function () {
                                                followLink("error#tp-connection", "_self", LinkStates.InternalHtml);
                                            }, getString("appScreenFurtherInformation"), client.height);
                                        }
                                        break;
                                    case "join":
                                        if (json.sessionId == onlineConnection.sessionId) {
                                            if (json.errorLevel === ERROR_LEVEL_OKAY) {
                                                onlineConnection.joined = true;
                                                onlineConnection.locomotive = false;
                                                showStartGame(json.data);
                                            }
                                            else {
                                                showNewGameLink();
                                                notify("#canvas-notifier", getString("appScreenTeamplayJoinError", "!"), NotificationPriority.High, 6000, function () {
                                                    followLink("error#tp-join", "_self", LinkStates.InternalHtml);
                                                }, getString("appScreenFurtherInformation"), client.height);
                                            }
                                        }
                                        else {
                                            if (json.errorLevel === ERROR_LEVEL_OKAY) {
                                                showStartGame(json.data);
                                            }
                                            else {
                                                showNewGameLink();
                                                notify("#canvas-notifier", getString("appScreenTeamplayJoinTeammateError", "!"), NotificationPriority.High, 6000, function () {
                                                    followLink("error#tp-connection", "_self", LinkStates.InternalHtml);
                                                }, getString("appScreenFurtherInformation"), client.height);
                                            }
                                        }
                                        break;
                                    case "start":
                                        if (json.errorLevel === ERROR_LEVEL_ERROR) {
                                            showNewGameLink();
                                            notify("#canvas-notifier", getString("appScreenTeamplayStartError", "!"), NotificationPriority.High, 6000, function () {
                                                followLink("error#tp-connection", "_self", LinkStates.InternalHtml);
                                            }, getString("appScreenFurtherInformation"), client.height);
                                        }
                                        else {
                                            switch (json.data) {
                                                case "wait":
                                                    if (json.sessionId == onlineConnection.sessionId) {
                                                        var parent = document.querySelector("#game");
                                                        var elem = parent.querySelector("#game-wait");
                                                        resetForElement(parent, elem);
                                                    }
                                                    else {
                                                        if (onlineConnection.autoJoin) {
                                                            onlineConnection.autoJoin = false;
                                                            onlineConnection.send("start");
                                                        }
                                                        notify("#canvas-notifier", getString("appScreenTeamplayTeammateReady", "?"), NotificationPriority.Default, 1000, null, null, client.height);
                                                    }
                                                    break;
                                                case "run":
                                                    runGame();
                                                    break;
                                            }
                                        }
                                        break;
                                    case "action":
                                        const input = JSON.parse(json.data);
                                        var notifyArr = [];
                                        if (typeof input.notification == "object" && Array.isArray(input.notification)) {
                                            input.notification.forEach(function (elem) {
                                                if (typeof elem == "object" && Array.isArray(elem.getString)) {
                                                    notifyArr.push(getString(...elem.getString));
                                                }
                                                else if (typeof elem == "string") {
                                                    notifyArr.push(elem);
                                                }
                                            });
                                            var notifyStr = formatJSString(notifyArr[0], ...notifyArr.slice(1));
                                            if (onlineConnection.sessionId != json.sessionId) {
                                                notifyStr = json.sessionName + ": " + notifyStr;
                                            }
                                            if (onlineConnection.sessionId != json.sessionId || !input.notificationOnlyForOthers) {
                                                notify("#canvas-notifier", notifyStr, NotificationPriority.Default, 1000, null, null, getNotificationSpace());
                                            }
                                        }
                                        switch (input.objectName) {
                                            case "trains":
                                                if (onlineConnection.sessionId != json.sessionId) {
                                                    multiplayerMode.excludeFromSync["t"].forEach(function (key) {
                                                        input.params.forEach(function (param, paramNo) {
                                                            if (Object.keys(param)[0] == key) {
                                                                delete input.params[paramNo];
                                                            }
                                                        });
                                                    });
                                                }
                                                animateWorker.postMessage({ k: "train", i: input.index, params: input.params });
                                                break;
                                            case "train-crash":
                                                if (multiplayerMode.syncRequestTimeout !== undefined && multiplayerMode.syncRequestTimeout !== null) {
                                                    clearTimeout(multiplayerMode.syncRequestTimeout);
                                                }
                                                if (onlineConnection.locomotive) {
                                                    multiplayerMode.syncRequestTimeout = setTimeout(sendSyncRequest, 200);
                                                }
                                                break;
                                            case "switches":
                                                if (Object.hasOwn(switches, input.index[0]) && Object.hasOwn(switches[input.index[0]], input.index[1])) {
                                                    const obj = switches[input.index[0]][input.index[1]];
                                                    input.params.forEach(function (param) {
                                                        const key = Object.keys(param)[0];
                                                        if (Object.hasOwn(obj, key)) {
                                                            obj[key] = Object.values(param)[0];
                                                        }
                                                    });
                                                    obj.lastStateChange = frameNo;
                                                    animateWorker.postMessage({ k: "switches", switches: switches });
                                                }
                                                break;
                                        }
                                        break;
                                    case "sync-request":
                                        onlineConnection.syncingCounter = 0;
                                        onlineConnection.syncingCounterFinal = parseInt(json.data, 10);
                                        if (!onlineConnection.stop) {
                                            multiplayerMode.waitingClock.init();
                                            onlineConnection.stop = true;
                                        }
                                        onlineConnection.syncing = true;
                                        animateWorker.postMessage({ k: "sync-request" });
                                        break;
                                    case "sync-ready":
                                        if (onlineConnection.locomotive) {
                                            sendSyncData();
                                        }
                                        break;
                                    case "sync-task":
                                        if (onlineConnection.syncing) {
                                            onlineConnection.syncingCounter++;
                                            const task = JSON.parse(json.data);
                                            switch (task.o) {
                                                case "t":
                                                    animateWorker.postMessage({ k: "sync-t", i: task.i, d: task.d });
                                                    break;
                                                case "tc":
                                                    animateWorker.postMessage({ k: "sync-tc", i: task.i, d: task.d });
                                                    break;
                                                case "s":
                                                    Object.keys(task.d).forEach(function (key) {
                                                        Object.keys(switches[key]).forEach(function (currentKey) {
                                                            switches[key][currentKey].turned = task["d"][key][currentKey].turned;
                                                        });
                                                    });
                                                    animateWorker.postMessage({ k: "switches", switches: switches });
                                                    break;
                                            }
                                            if (onlineConnection.syncingCounter == onlineConnection.syncingCounterFinal) {
                                                onlineConnection.send("sync-done");
                                            }
                                        }
                                        break;
                                    case "sync-done":
                                        onlineConnection.stop = onlineConnection.paused;
                                        onlineConnection.syncing = false;
                                        if (!onlineConnection.stop) {
                                            multiplayerMode.waitingClock.visible = false;
                                        }
                                        if (json.errorLevel !== ERROR_LEVEL_OKAY) {
                                            notify("#canvas-notifier", getString("appScreenTeamplaySyncError", "."), NotificationPriority.High, 900, null, null, getNotificationSpace());
                                        }
                                        if (!onlineConnection.paused) {
                                            if (multiplayerMode.syncRequestTimeout !== undefined && multiplayerMode.syncRequestTimeout !== null) {
                                                clearTimeout(multiplayerMode.syncRequestTimeout);
                                            }
                                            if (onlineConnection.locomotive) {
                                                multiplayerMode.syncRequestTimeout = setTimeout(sendSyncRequest, multiplayerMode.syncInterval);
                                            }
                                            animateWorker.postMessage({ k: "resume" });
                                        }
                                        break;
                                    case "pause":
                                        if (multiplayerMode.syncRequestTimeout !== undefined && multiplayerMode.syncRequestTimeout !== null) {
                                            clearTimeout(multiplayerMode.syncRequestTimeout);
                                        }
                                        if (!onlineConnection.stop) {
                                            multiplayerMode.waitingClock.init();
                                            onlineConnection.stop = true;
                                        }
                                        onlineConnection.paused = true;
                                        audioControl.playAndPauseAll();
                                        animateWorker.postMessage({ k: "pause" });
                                        notify("#canvas-notifier", getString("appScreenTeamplayGamePaused", "."), NotificationPriority.High, 900, null, null, getNotificationSpace());
                                        break;
                                    case "resume":
                                        if (onlineConnection.paused) {
                                            if (multiplayerMode.syncRequestTimeout !== undefined && multiplayerMode.syncRequestTimeout !== null) {
                                                clearTimeout(multiplayerMode.syncRequestTimeout);
                                            }
                                            if (onlineConnection.locomotive) {
                                                multiplayerMode.syncRequestTimeout = setTimeout(sendSyncRequest, multiplayerMode.syncInterval);
                                            }
                                            onlineConnection.stop = onlineConnection.syncing;
                                            onlineConnection.paused = false;
                                            if (!onlineConnection.stop) {
                                                multiplayerMode.waitingClock.visible = false;
                                            }
                                            audioControl.playAndPauseAll();
                                            notify("#canvas-notifier", getString("appScreenTeamplayGameResumed", "."), NotificationPriority.High, 900, null, null, getNotificationSpace());
                                            animateWorker.postMessage({ k: "resume" });
                                        }
                                        break;
                                    case "leave":
                                        notify("#canvas-notifier", json.sessionName + ": " + getString("appScreenTeamplayTeammateLeft", "."), NotificationPriority.High, 900, null, null, getNotificationSpace());
                                        // Before the start the game ends with the teammate: nothing
                                        // to reconnect to
                                        if (json.errorLevel === ERROR_LEVEL_ERROR) {
                                            onlineConnection.gameKey = "";
                                        }
                                        break;
                                    case "chat-msg":
                                        chatInnerNone.style.display = "none";
                                        chatControlsReactions.style.display = "";
                                        const chatInnerContainerMsg = document.createElement("div");
                                        const chatInnerPlayerName = document.createElement(onlineConnection.sessionId != json.sessionId ? "i" : "b");
                                        const chatInnerMessageImg = document.createElement("img");
                                        const chatInnerMessage = document.createElement("p");
                                        const chatInnerSeparator = document.createElement("br");
                                        chatInnerContainerMsg.className = "chat-inner-container";
                                        chatInnerPlayerName.textContent = (onlineConnection.sessionId != json.sessionId ? json.sessionName : json.sessionName + " (" + getString("appScreenTeamplayChatMe") + ")") + " - " + new Date().toLocaleTimeString();
                                        var isSticker = json.data.match(/^\{\{sticker=[0-9]+\}\}$/);
                                        var isTrainSticker = json.data.match(/^\{\{stickerTrain=[0-9]+\}\}$/);
                                        if (isSticker || isTrainSticker) {
                                            var stickerNumber = json.data.replace(/[^0-9]/g, "");
                                            if ((isSticker && stickerNumber < multiplayerMode.chatSticker) || (isTrainSticker && stickerNumber < trains.length)) {
                                                chatInnerMessageImg.src = "./assets/chat_" + (isTrainSticker ? "train_" : "sticker_") + stickerNumber + ".png";
                                                chatInnerMessageImg.className = isTrainSticker ? "train-sticker" : "sticker";
                                                json.data = isTrainSticker ? getString(["appScreenTrainIcons", parseInt(stickerNumber, 10)]) + " " + getString(["appScreenTrainNames", parseInt(stickerNumber, 10)]) : formatJSString(getString("appScreenTeamplayChatStickerNote"), getString(["appScreenTeamplayChatStickerEmojis", parseInt(stickerNumber, 10)]));
                                            }
                                            else {
                                                isSticker = isTrainSticker = false;
                                            }
                                        }
                                        chatInnerMessage.textContent = json.data;
                                        chatInnerContainerMsg.appendChild(chatInnerPlayerName);
                                        chatInnerContainerMsg.appendChild(chatInnerSeparator);
                                        if (isSticker || isTrainSticker) {
                                            chatInnerContainerMsg.appendChild(chatInnerMessageImg);
                                        }
                                        if (!isSticker) {
                                            chatInnerContainerMsg.appendChild(chatInnerMessage);
                                        }
                                        chatInnerMessages.appendChild(chatInnerContainerMsg);
                                        if (onlineConnection.sessionId != json.sessionId && chat.style.display == "") {
                                            notify("#tp-chat-notifier", json.sessionName + ": " + json.data, NotificationPriority.Default, 4000, null, null, client.height, NotificationChannel.MultiplayerChat + json.sessionId);
                                        }
                                        chat.resizeChat();
                                        break;
                                    case "rejoin":
                                        if (json.errorLevel === ERROR_LEVEL_ERROR) {
                                            reconnect = maxReconnect + 1;
                                        }
                                        else {
                                            reconnect = 0;
                                            // The game's state, which older servers do not send:
                                            // meanwhile teammates may have joined or got ready, or
                                            // the game started without the message reaching the app
                                            if (json.data) {
                                                const state = JSON.parse(json.data);
                                                if (state.running) {
                                                    if (!onlineConnection.run) {
                                                        runGame();
                                                    }
                                                }
                                                else if (!state.ready && state.teamSize > 1) {
                                                    showStartGame(state.teamSize.toString());
                                                    if (onlineConnection.autoJoin && state.readySize > 0) {
                                                        onlineConnection.autoJoin = false;
                                                        onlineConnection.send("start");
                                                    }
                                                }
                                            }
                                        }
                                        break;
                                    case "unknown":
                                        notify("#canvas-notifier", getString("appScreenTeamplayUnknownRequest", "."), NotificationPriority.High, 2000, null, null, getNotificationSpace());
                                        break;
                                }
                            }
                            catch (error) {
                                if (APP_DATA.debug) {
                                    console.error(error);
                                }
                                notify("#canvas-notifier", getString("appScreenTeamplayMsgError"), NotificationPriority.High, 900, null, null, getNotificationSpace());
                            }
                        };
                        onlineConnection.socket.onerror = function () {
                            if (currentMode == Modes.MULTIPLAYER) {
                                if (reconnect > maxReconnect || onlineConnection.gameKey == "" || !onlineConnection.joined) {
                                    showNewGameLink();
                                    notify("#canvas-notifier", getString("appScreenTeamplayConnectionError", "!"), NotificationPriority.High, 6000, function () {
                                        followLink("error#tp-connection", "_self", LinkStates.InternalHtml);
                                    }, getString("appScreenFurtherInformation"), client.height);
                                }
                                else {
                                    if (onlineConnection.reconnectTimeout) {
                                        clearTimeout(onlineConnection.reconnectTimeout);
                                    }
                                    onlineConnection.reconnectTimeout = setTimeout(function () {
                                        onlineConnection.connect(++reconnect);
                                    }, reconnectTime);
                                }
                            }
                        };
                    };
                    onlineConnection.gameId = getQueryStringValue("id");
                    onlineConnection.gameKey = getQueryStringValue("key");
                    const playername = getQueryStringValue("playername");
                    if (playername) {
                        onlineConnection.autoJoin = true;
                        sessionStorage.setItem("playername", onlineConnection.escapePlayername(playername));
                    }
                    else {
                        onlineConnection.autoJoin = false;
                    }
                    document.getElementById("setup").onmousemove = function (event) {
                        document.getElementById("setup-ball").style.left = event.pageX + "px";
                        document.getElementById("setup-ball").style.top = event.pageY + "px";
                    };
                    document.getElementById("setup").onmouseout = function (_event) {
                        document.getElementById("setup-ball").style.left = "-1vw";
                        document.getElementById("setup-ball").style.top = "-1vw";
                    };
                    onlineConnection.connect();
                }
                //Initialize trains
                switches = message.data.switches;
                rotationPoints = message.data.rotationPoints;
                trains = message.data.trains;
                trains3D = [];
                trains.forEach(function (train, i) {
                    const trainCallback = function (downIntersects, upIntersects) {
                        if (hardware.lastInputTouch < hardware.lastInputMouse) {
                            hardware.mouse.isHold = false;
                        }
                        if ((hardware.lastInputTouch < hardware.lastInputMouse && hardware.mouse.downTime - hardware.mouse.upTime > 0 && upIntersects && downIntersects && hardware.mouse.downTime - hardware.mouse.upTime < doubleClickTime && !hardware.mouse.lastClickDoubleClick) || (hardware.lastInputTouch > hardware.lastInputMouse && downIntersects && Date.now() - hardware.mouse.downTime > longTouchTime)) {
                            if (clickTimeOut !== undefined && clickTimeOut !== null) {
                                clearTimeout(clickTimeOut);
                                clickTimeOut = null;
                            }
                            if (hardware.lastInputTouch > hardware.lastInputMouse) {
                                hardware.mouse.isHold = false;
                            }
                            else {
                                hardware.mouse.lastClickDoubleClick = true;
                            }
                            if (trains[i].accelerationSpeed <= 0 && Math.abs(trains[i].accelerationSpeed) < 0.2) {
                                trainActions.changeDirection(i, true);
                            }
                        }
                        else {
                            if (clickTimeOut !== undefined && clickTimeOut !== null) {
                                clearTimeout(clickTimeOut);
                                clickTimeOut = null;
                            }
                            clickTimeOut = setTimeout(function () {
                                clickTimeOut = null;
                                if (hardware.lastInputTouch > hardware.lastInputMouse) {
                                    hardware.mouse.isHold = false;
                                }
                                if (!trains[i].crash) {
                                    if (trains[i].move && trains[i].accelerationSpeed > 0) {
                                        trainActions.stop(i);
                                    }
                                    else {
                                        trainActions.start(i, 50);
                                    }
                                }
                            }, hardware.lastInputTouch > hardware.lastInputMouse ? longTouchWaitTime : doubleClickWaitTime);
                        }
                    };
                    //Three.js
                    trains3D[i] = {};
                    if (objects3D[train.src]) {
                        trains3D[i].mesh = three.cloneNode(objects3D[train.src], true);
                        trains3D[i].resize = function () {
                            const scale = three.calcScale();
                            trains3D[i].mesh.scale.set(scale * (trains[i].width / background.width), scale * (trains[i].width / background.width), scale * (trains[i].width / background.width));
                            if (train.assetFlip) {
                                trains3D[i].mesh.scale.x *= -1;
                            }
                            if (trains3D[i].meshFront) {
                                trains3D[i].meshFront.left.scale.set(scale * (trains[i].width / background.width), scale * (trains[i].width / background.width), scale * (trains[i].width / background.width));
                                trains3D[i].meshFront.right.scale.set(scale * (trains[i].width / background.width), scale * (trains[i].width / background.width), scale * (trains[i].width / background.width));
                                if (train.assetFlip) {
                                    trains3D[i].meshFront.left.scale.x *= -1;
                                    trains3D[i].meshFront.right.scale.x *= -1;
                                }
                            }
                            if (trains3D[i].meshBack) {
                                trains3D[i].meshBack.left.scale.set(scale * (trains[i].width / background.width), scale * (trains[i].width / background.width), scale * (trains[i].width / background.width));
                                trains3D[i].meshBack.right.scale.set(scale * (trains[i].width / background.width), scale * (trains[i].width / background.width), scale * (trains[i].width / background.width));
                                if (train.assetFlip) {
                                    trains3D[i].meshBack.left.scale.x *= -1;
                                    trains3D[i].meshBack.right.scale.x *= -1;
                                }
                            }
                            trains3D[i].positionZ = (getModelHeight3D(train.src) * trains3D[i].mesh.scale.z) / 2;
                        };
                        trains3D[i].resize();
                        trains3D[i].mesh.callback = trainCallback;
                        three.mainGroup.add(trains3D[i].mesh);
                        if (train.wheels?.front?.use3d && objects3D[train.src + "_front"]) {
                            trains3D[i].meshFront = {};
                            trains3D[i].meshFront.left = three.cloneNode(objects3D[train.src + "_front"], true);
                            trains3D[i].meshFront.right = three.cloneNode(objects3D[train.src + "_front"], true);
                            trains3D[i].resize();
                            trains3D[i].meshFront.left.callback = trainCallback;
                            trains3D[i].meshFront.right.callback = trainCallback;
                            three.mainGroup.add(trains3D[i].meshFront.left);
                            three.mainGroup.add(trains3D[i].meshFront.right);
                        }
                        if (train.wheels?.back?.use3d && objects3D[train.src + "_back"]) {
                            trains3D[i].meshBack = {};
                            trains3D[i].meshBack.left = three.cloneNode(objects3D[train.src + "_back"], true);
                            trains3D[i].meshBack.right = three.cloneNode(objects3D[train.src + "_back"], true);
                            trains3D[i].resize();
                            trains3D[i].meshBack.left.callback = trainCallback;
                            trains3D[i].meshBack.right.callback = trainCallback;
                            three.mainGroup.add(trains3D[i].meshBack.left);
                            three.mainGroup.add(trains3D[i].meshBack.right);
                        }
                    }
                    else {
                        var height3D = 0.0125;
                        trains3D[i].resize = function () {
                            if (three.mainGroup.getObjectByName("train_" + i)) {
                                three.mainGroup.remove(trains3D[i].mesh);
                                trains3D[i].mesh.geometry.dispose();
                                trains3D[i].mesh.material.dispose();
                            }
                            const scale = three.calcScale();
                            trains3D[i].mesh = new THREE.Mesh(new THREE.BoxGeometry(scale * (trains[i].width / background.width), scale * (trains[i].height / background.height / 2), scale * height3D), new THREE.MeshBasicMaterial({ color: 0x00aa00, transparent: true, opacity: 0.5 }));
                            trains3D[i].positionZ = (scale * height3D) / 2;
                            trains3D[i].mesh.callback = trainCallback;
                            trains3D[i].mesh.name = "train_" + i;
                            three.mainGroup.add(trains3D[i].mesh);
                        };
                        trains3D[i].resize();
                    }
                    trains3D[i].cars = [];
                    train.cars.forEach(function (car, j) {
                        trains3D[i].cars[j] = {};
                        if (objects3D[car.src]) {
                            trains3D[i].cars[j].mesh = three.cloneNode(objects3D[car.src], true);
                            trains3D[i].cars[j].resize = function () {
                                const scale = three.calcScale();
                                trains3D[i].cars[j].mesh.scale.set(scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width));
                                if (car.assetFlip) {
                                    trains3D[i].cars[j].mesh.scale.x *= -1;
                                }
                                if (trains3D[i].cars[j].meshFront) {
                                    trains3D[i].cars[j].meshFront.left.scale.set(scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width));
                                    trains3D[i].cars[j].meshFront.right.scale.set(scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width));
                                    if (car.assetFlip) {
                                        trains3D[i].cars[j].meshFront.left.scale.x *= -1;
                                        trains3D[i].cars[j].meshFront.right.scale.x *= -1;
                                    }
                                }
                                if (trains3D[i].cars[j].meshBack) {
                                    trains3D[i].cars[j].meshBack.left.scale.set(scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width));
                                    trains3D[i].cars[j].meshBack.right.scale.set(scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].width / background.width));
                                    if (car.assetFlip) {
                                        trains3D[i].cars[j].meshBack.left.scale.x *= -1;
                                        trains3D[i].cars[j].meshBack.right.scale.x *= -1;
                                    }
                                }
                                trains3D[i].cars[j].positionZ = (getModelHeight3D(car.src) * trains3D[i].cars[j].mesh.scale.z) / 2;
                            };
                            trains3D[i].cars[j].resize();
                            trains3D[i].cars[j].mesh.callback = trainCallback;
                            three.mainGroup.add(trains3D[i].cars[j].mesh);
                            if (car.wheels?.front?.use3d && objects3D[car.src + "_front"]) {
                                trains3D[i].cars[j].meshFront = {};
                                trains3D[i].cars[j].meshFront.left = three.cloneNode(objects3D[car.src + "_front"], true);
                                trains3D[i].cars[j].meshFront.right = three.cloneNode(objects3D[car.src + "_front"], true);
                                trains3D[i].cars[j].resize();
                                trains3D[i].cars[j].meshFront.left.callback = trainCallback;
                                trains3D[i].cars[j].meshFront.right.callback = trainCallback;
                                three.mainGroup.add(trains3D[i].cars[j].meshFront.left);
                                three.mainGroup.add(trains3D[i].cars[j].meshFront.right);
                            }
                            if (car.wheels?.back?.use3d && objects3D[car.src + "_back"]) {
                                trains3D[i].cars[j].meshBack = {};
                                trains3D[i].cars[j].meshBack.left = three.cloneNode(objects3D[car.src + "_back"], true);
                                trains3D[i].cars[j].meshBack.right = three.cloneNode(objects3D[car.src + "_back"], true);
                                trains3D[i].cars[j].resize();
                                trains3D[i].cars[j].meshBack.left.callback = trainCallback;
                                trains3D[i].cars[j].meshBack.right.callback = trainCallback;
                                three.mainGroup.add(trains3D[i].cars[j].meshBack.left);
                                three.mainGroup.add(trains3D[i].cars[j].meshBack.right);
                            }
                        }
                        else {
                            var height3D = 0.01;
                            trains3D[i].cars[j].resize = function () {
                                if (three.mainGroup.getObjectByName("train_" + i + "_car_" + j)) {
                                    three.mainGroup.remove(trains3D[i].cars[j].mesh);
                                    trains3D[i].cars[j].mesh.geometry.dispose();
                                    trains3D[i].cars[j].mesh.material.dispose();
                                }
                                const scale = three.calcScale();
                                trains3D[i].cars[j].mesh = new THREE.Mesh(new THREE.BoxGeometry(scale * (trains[i].cars[j].width / background.width), scale * (trains[i].cars[j].height / background.height / 2), scale * height3D), new THREE.MeshBasicMaterial({ color: 0xaa0000, transparent: true, opacity: 0.5 }));
                                trains3D[i].cars[j].positionZ = (scale * height3D) / 2;
                                trains3D[i].cars[j].mesh.callback = trainCallback;
                                trains3D[i].cars[j].mesh.name = "train_" + i + "_car_" + j;
                                three.mainGroup.add(trains3D[i].cars[j].mesh);
                            };
                            trains3D[i].cars[j].resize();
                        }
                    });
                });
                cars.forEach(function (car, i) {
                    const carCallback = function (downIntersects, upIntersects) {
                        if (hardware.lastInputTouch < hardware.lastInputMouse) {
                            hardware.mouse.isHold = false;
                        }
                        if ((hardware.lastInputTouch < hardware.lastInputMouse && hardware.mouse.downTime - hardware.mouse.upTime > 0 && upIntersects && downIntersects && hardware.mouse.downTime - hardware.mouse.upTime < doubleClickTime && !hardware.mouse.lastClickDoubleClick) || (hardware.lastInputTouch > hardware.lastInputMouse && downIntersects && Date.now() - hardware.mouse.downTime > longTouchTime)) {
                            if (clickTimeOut !== undefined && clickTimeOut !== null) {
                                clearTimeout(clickTimeOut);
                                clickTimeOut = null;
                            }
                            if (hardware.lastInputTouch > hardware.lastInputMouse) {
                                hardware.mouse.isHold = false;
                            }
                            else {
                                hardware.mouse.lastClickDoubleClick = true;
                            }
                            if (carParams.init) {
                                carActions.auto.start();
                            }
                            else if (carParams.autoModeOff && !cars[i].move && cars[i].backwardsState === 0) {
                                carActions.manual.backwards(i);
                            }
                        }
                        else {
                            if (clickTimeOut !== undefined && clickTimeOut !== null) {
                                clearTimeout(clickTimeOut);
                                clickTimeOut = null;
                            }
                            clickTimeOut = setTimeout(function () {
                                clickTimeOut = null;
                                if (hardware.lastInputTouch > hardware.lastInputMouse) {
                                    hardware.mouse.isHold = false;
                                }
                                if (!carCollisionCourse(i, false)) {
                                    if (carParams.autoModeRuns) {
                                        carActions.auto.pause();
                                    }
                                    else if (carParams.init || carParams.autoModeOff) {
                                        if (cars[i].move) {
                                            carActions.manual.stop(i);
                                        }
                                        else {
                                            carActions.manual.start(i);
                                        }
                                    }
                                    else {
                                        carActions.auto.resume();
                                    }
                                }
                            }, hardware.lastInputTouch > hardware.lastInputMouse ? longTouchWaitTime : doubleClickWaitTime);
                        }
                    };
                    cars3D[i] = {};
                    var radius = 0.0036;
                    var height3D = 0.0005;
                    cars3D[i].meshParkingLot = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height3D, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.5, transparent: true }));
                    cars3D[i].meshParkingLot.rotation.x = Math.PI / 2;
                    cars3D[i].resizeParkingLot = function () {
                        const scale = three.calcScale();
                        cars3D[i].meshParkingLot.scale.set(scale, scale, scale);
                        cars3D[i].meshParkingLot.position.set(scale * ((carWays[i].start[cars[i].startFrame].x - background.width / 2) / background.width) + three.calcPositionX(), scale * (-(carWays[i].start[cars[i].startFrame].y - background.height / 2) / background.width) + three.calcPositionY(), scale * (height3D / 2));
                    };
                    cars3D[i].meshParkingLot.callback = function () {
                        if (carParams.autoModeOff) {
                            carActions.manual.park(i);
                        }
                        else {
                            carActions.auto.end();
                        }
                    };
                    cars3D[i].meshParkingLot.visible = false;
                    cars3D[i].resizeParkingLot();
                    if (objects3D[car.src]) {
                        cars3D[i].mesh = three.cloneNode(objects3D[car.src]);
                        cars3D[i].resize = function () {
                            const scale = three.calcScale();
                            cars3D[i].mesh.scale.set(scale * (cars[i].width / background.width), scale * (cars[i].width / background.width), scale * (cars[i].width / background.width));
                            cars3D[i].positionZ = (getModelHeight3D(car.src) * cars3D[i].mesh.scale.z) / 2;
                            cars3D[i].resizeParkingLot();
                        };
                        cars3D[i].resize();
                        cars3D[i].mesh.callback = carCallback;
                        three.mainGroup.add(cars3D[i].mesh);
                    }
                    else {
                        var height3D = 0.005;
                        cars3D[i].resize = function () {
                            if (three.mainGroup.getObjectByName("car_" + i)) {
                                three.mainGroup.remove(cars3D[i].mesh);
                                cars3D[i].mesh.geometry.dispose();
                                cars3D[i].mesh.material.dispose();
                            }
                            const scale = three.calcScale();
                            cars3D[i].mesh = new THREE.Mesh(new THREE.BoxGeometry(scale * (cars[i].width / background.width), scale * (cars[i].height / background.height / 2), scale * height3D), new THREE.MeshBasicMaterial({ color: 0xaaaa00, transparent: true, opacity: 0.5 }));
                            cars3D[i].positionZ = (scale * height3D) / 2;
                            cars3D[i].mesh.callback = carCallback;
                            cars3D[i].mesh.name = "car_" + i;
                            three.mainGroup.add(cars3D[i].mesh);
                            cars3D[i].resizeParkingLot();
                        };
                        cars3D[i].resize();
                    }
                    three.mainGroup.add(cars3D[i].meshParkingLot);
                });
                if (currentMode != Modes.DEMO) {
                    Object.keys(switches).forEach(function (key) {
                        switches3D[key] = {};
                        Object.keys(switches[key]).forEach(function (currentKey) {
                            switches3D[key][currentKey] = {};
                            const radius = 0.01;
                            const length = radius * 1.25;
                            const height3D = 0.0005;
                            const meshCallback = function () {
                                if (clickTimeOut !== undefined && clickTimeOut !== null) {
                                    clearTimeout(clickTimeOut);
                                    clickTimeOut = null;
                                }
                                clickTimeOut = setTimeout(function () {
                                    clickTimeOut = null;
                                    hardware.mouse.isHold = false;
                                    switchActions.turn(key, currentKey);
                                }, hardware.lastInputTouch > hardware.lastInputMouse ? doubleTouchWaitTime : 0);
                            };
                            switches3D[key][currentKey].circleMesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height3D, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.25, transparent: true }));
                            switches3D[key][currentKey].circleMesh.rotation.x = Math.PI / 2;
                            switches3D[key][currentKey].circleMesh.callback = meshCallback;
                            switches3D[key][currentKey].circleMeshSmall = new THREE.Mesh(new THREE.CylinderGeometry(radius / 8, radius / 8, radius / 4, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
                            switches3D[key][currentKey].circleMeshSmall.rotation.x = Math.PI / 2;
                            switches3D[key][currentKey].circleMeshSmall.callback = meshCallback;
                            switches3D[key][currentKey].squareMeshHighlight = new THREE.Mesh(new THREE.BoxGeometry(length * 1.25, radius / 4, radius / 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
                            switches3D[key][currentKey].squareMeshHighlight.rotation.x = Math.PI / 2;
                            switches3D[key][currentKey].squareMeshHighlight.callback = meshCallback;
                            switches3D[key][currentKey].squareMeshNormal = new THREE.Mesh(new THREE.BoxGeometry(length, radius / 6, radius / 6), new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.45, transparent: true }));
                            switches3D[key][currentKey].squareMeshNormal.rotation.x = Math.PI / 2;
                            switches3D[key][currentKey].squareMeshNormal.callback = meshCallback;
                            switches3D[key][currentKey].squareMeshTurned = new THREE.Mesh(new THREE.BoxGeometry(length, radius / 6, radius / 6), new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.45, transparent: true }));
                            switches3D[key][currentKey].squareMeshTurned.rotation.x = Math.PI / 2;
                            switches3D[key][currentKey].squareMeshTurned.callback = meshCallback;
                            switches3D[key][currentKey].resize = function () {
                                const scale = three.calcScale();
                                switches3D[key][currentKey].circleMesh.scale.set(scale, scale, scale);
                                switches3D[key][currentKey].circleMeshSmall.scale.set(scale, scale, scale);
                                switches3D[key][currentKey].squareMeshHighlight.scale.set(scale, scale, scale);
                                switches3D[key][currentKey].squareMeshNormal.scale.set(scale, scale, scale);
                                switches3D[key][currentKey].squareMeshTurned.scale.set(scale, scale, scale);
                                switches3D[key][currentKey].circleMesh.position.set(scale * ((switches[key][currentKey].x - background.width / 2) / background.width) + three.calcPositionX(), scale * (-(switches[key][currentKey].y - background.height / 2) / background.width) + three.calcPositionY(), scale * (height3D / 2));
                                switches3D[key][currentKey].circleMeshSmall.position.set(scale * ((switches[key][currentKey].x - background.width / 2) / background.width) + three.calcPositionX(), scale * (-(switches[key][currentKey].y - background.height / 2) / background.width) + three.calcPositionY(), scale * (radius / 8));
                            };
                            switches3D[key][currentKey].resize();
                            three.mainGroup.add(switches3D[key][currentKey].circleMesh);
                            three.mainGroup.add(switches3D[key][currentKey].circleMeshSmall);
                            three.mainGroup.add(switches3D[key][currentKey].squareMeshHighlight);
                            three.mainGroup.add(switches3D[key][currentKey].squareMeshNormal);
                            three.mainGroup.add(switches3D[key][currentKey].squareMeshTurned);
                        });
                    });
                }
                //Calc and show UI
                calcClassicUIElements();
                calcControlCenter();
                drawMenu("menu-switch");
                document.fonts.ready.then(() => {
                    //Recalc canvas fonts (font loading may take longer than resize)
                    calcClassicUIElements();
                    calcControlCenter();
                    three.followCamControls.recalc();
                });
                //Reset mode switch block
                if (modeSwitchingReloadTimeout !== undefined && modeSwitchingReloadTimeout !== null) {
                    clearTimeout(modeSwitchingReloadTimeout);
                }
                modeSwitching = false;
                //Trigger resize
                window.addEventListener("resize", requestResize);
                // Showing or hiding the title bar of an installed desktop app (Window Controls
                // Overlay) changes the unsafe area without a resize
                if ("windowControlsOverlay" in navigator) {
                    //TODO: Remove cast once TS is ready
                    navigator.windowControlsOverlay.addEventListener("geometrychange", requestResize);
                }
                requestResize();
                //Initialize canvas
                drawInterval = message.data.animateInterval;
                drawObjects();
                //Gestures
                if (currentMode == Modes.DEMO) {
                    const demoModeTimeoutDelay = 90000;
                    demoMode.reloadTimeout = setTimeout(function () {
                        if (carParams.autoModeRuns) {
                            sessionStorage.setItem("demoCars", JSON.stringify(cars));
                            sessionStorage.setItem("demoCarParams", JSON.stringify(carParams));
                            sessionStorage.setItem("demoBg", JSON.stringify(background));
                        }
                        if (Object.hasOwn(demoMode, "exitAppDelay")) {
                            var elapsedTime = demoModeTimeoutDelay;
                            const storedElapsedTime = parseInt(sessionStorage.getItem("demoElapsedTime"), 10);
                            if (Number.isInteger(storedElapsedTime)) {
                                elapsedTime += storedElapsedTime;
                            }
                            if (elapsedTime >= demoMode.exitAppDelay) {
                                sessionStorage.removeItem("demoElapsedTime");
                                SYSTEM_TOOLS.exitApp();
                                demoMode.reloadOnExitTimeout = setTimeout(function () {
                                    demoMode.reload();
                                }, 500);
                            }
                            else {
                                sessionStorage.setItem("demoElapsedTime", JSON.stringify(elapsedTime));
                                demoMode.reload();
                            }
                        }
                        else {
                            demoMode.reload();
                        }
                    }, demoModeTimeoutDelay);
                    if (!demoMode.standalone) {
                        document.addEventListener("keyup", demoMode.leaveKeyUp);
                        document.addEventListener("touchstart", demoMode.leaveTimeoutStart, { passive: false });
                        document.addEventListener("touchend", demoMode.leaveTimeoutEnd, { passive: false });
                        document.addEventListener("touchcancel", demoMode.leaveTimeoutEnd, { passive: false });
                        document.addEventListener("mousedown", demoMode.leaveTimeoutStart, { passive: false });
                        document.addEventListener("mouseup", demoMode.leaveTimeoutEnd, { passive: false });
                        document.addEventListener("mouseout", demoMode.leaveTimeoutEnd, { passive: false });
                    }
                }
                else {
                    canvasForeground.addEventListener("touchmove", getTouchMove, { passive: false });
                    canvasForeground.addEventListener("touchstart", getTouchStart, { passive: false });
                    canvasForeground.addEventListener("touchend", getTouchEnd, { passive: false });
                    canvasForeground.addEventListener("touchcancel", getTouchCancel, { passive: false });
                    canvasForeground.addEventListener("mousemove", onMouseMove, { passive: false });
                    canvasForeground.addEventListener("mousedown", onMouseDown, { passive: false });
                    canvasForeground.addEventListener("mouseup", onMouseUp, { passive: false });
                    canvasForeground.addEventListener("mouseout", onMouseOut, { passive: false });
                    canvasForeground.addEventListener("mouseenter", onMouseEnter, { passive: false });
                    canvasForeground.addEventListener("contextmenu", onMouseRight, { passive: false });
                    canvasForeground.addEventListener("wheel", onMouseWheel, { passive: false });
                    document.addEventListener("keydown", onKeyDown);
                    document.addEventListener("keyup", onKeyUp);
                    document.removeEventListener("contextmenu", preventEvent);
                    document.removeEventListener("wheel", preventEvent);
                    document.removeEventListener("keydown", preventKeyZoomDuringLoad);
                }
                document.removeEventListener("keyup", preventKeyZoomDuringLoad);
                const state = message.data.state;
                //Ready event
                if (state == "load") {
                    const event = new CustomEvent("moroway-app-ready");
                    document.dispatchEvent(event);
                }
                //Show app
                if (currentMode == Modes.DEMO) {
                    loadingAnimation.hide();
                }
                else if (currentMode == Modes.SINGLEPLAYER) {
                    loadingAnimation.fade(function () {
                        var localAppData = getLocalAppDataCopy();
                        if (getSetting("classicUI") && !classicUI.trainSwitch.selectedTrainDisplay.visible && !gui.three) {
                            notify("#canvas-notifier", formatJSString(getString("appScreenTrainSelected", "."), getString(["appScreenTrainNames", trainParams.selected]), getString("appScreenTrainSelectedAuto", " ")), NotificationPriority.High, 3000, null, null, getNotificationSpace());
                        }
                        else if (state == "load" && localAppData != null && (localAppData.version.major < APP_DATA.version.major || (localAppData.version.major == APP_DATA.version.major && localAppData.version.minor < APP_DATA.version.minor))) {
                            const event = new CustomEvent("moroway-app-update-notification", { detail: { notifyMinHeight: getNotificationSpace() } });
                            document.dispatchEvent(event);
                        }
                        else if (state == "load") {
                            const event = new CustomEvent("moroway-app-ready-notification", { detail: { notifyMinHeight: getNotificationSpace() } });
                            document.dispatchEvent(event);
                        }
                        setLocalAppDataCopy();
                    });
                }
            }
            else if (message.data.k == "setTrains") {
                if (message.data.switches) {
                    switches = message.data.switches;
                }
                rotationPoints = message.data.rotationPoints;
                message.data.trains.forEach(function (train, i) {
                    trains[i].x = train.x;
                    trains[i].y = train.y;
                    trains[i].front.state = train.front.state;
                    trains[i].back.state = train.back.state;
                    trains[i].front.x = train.front.x;
                    trains[i].front.y = train.front.y;
                    trains[i].front.z = train.front.z;
                    trains[i].front.angle = train.front.angle;
                    trains[i].back.x = train.back.x;
                    trains[i].back.y = train.back.y;
                    trains[i].back.z = train.back.z;
                    trains[i].back.angle = train.back.angle;
                    trains[i].width = train.width;
                    trains[i].height = train.height;
                    trains[i].displayAngle = train.displayAngle;
                    trains[i].outerX = train.outerX;
                    trains[i].outerY = train.outerY;
                    trains[i].assetFlip = train.assetFlip;
                    trains[i].circleFamily = train.circleFamily;
                    trains[i].move = train.move;
                    trains[i].lastDirectionChange = train.lastDirectionChange;
                    trains[i].speedInPercent = train.speedInPercent;
                    trains[i].currentSpeedInPercent = train.currentSpeedInPercent;
                    trains[i].accelerationSpeed = train.accelerationSpeed;
                    trains[i].accelerationSpeedCustom = train.accelerationSpeedCustom;
                    trains[i].standardDirection = train.standardDirection;
                    trains[i].crash = train.crash;
                    trains[i].volume = train.volume;
                    trains[i].invisible = train.invisible;
                    trains[i].opacity = train.opacity;
                    trains[i].wheels = train.wheels;
                    train.cars.forEach(function (car, j) {
                        trains[i].cars[j].x = car.x;
                        trains[i].cars[j].y = car.y;
                        trains[i].cars[j].width = car.width;
                        trains[i].cars[j].height = car.height;
                        trains[i].cars[j].displayAngle = car.displayAngle;
                        trains[i].cars[j].assetFlip = car.assetFlip;
                        trains[i].cars[j].konamiUseTrainIcon = car.konamiUseTrainIcon;
                        trains[i].cars[j].invisible = car.invisible;
                        trains[i].cars[j].opacity = car.opacity;
                        trains[i].cars[j].front.state = car.front.state;
                        trains[i].cars[j].back.state = car.back.state;
                        trains[i].cars[j].front.x = car.front.x;
                        trains[i].cars[j].front.y = car.front.y;
                        trains[i].cars[j].front.z = car.front.z;
                        trains[i].cars[j].front.angle = car.front.angle;
                        trains[i].cars[j].back.x = car.back.x;
                        trains[i].cars[j].back.y = car.back.y;
                        trains[i].cars[j].back.z = car.back.z;
                        trains[i].cars[j].back.angle = car.back.angle;
                        trains[i].cars[j].wheels = car.wheels;
                    });
                    if (train.move && audioControl.mayPlay()) {
                        // 2D fades and silences trains on hidden track, 3D follows the camera
                        // instead
                        const volumeFactor = gui.three ? getTrainSoundFactor3D(i) : train.volumeCustom;
                        if (volumeFactor > 0) {
                            audioControl.startObject("train", trains[i].audioSrc, true);
                            audioControl.setObjectVolume("train", trains[i].audioSrc, train.volume * volumeFactor);
                        }
                        else {
                            audioControl.stopObject("train", trains[i].audioSrc);
                        }
                    }
                    else {
                        audioControl.stopObject("train", trains[i].audioSrc);
                    }
                });
                if (message.data.resized) {
                    continueTrack3D.resize();
                    trains3D.forEach(function (train) {
                        if (train.resize) {
                            train.resize();
                        }
                        train.cars.forEach(function (car) {
                            if (car.resize) {
                                car.resize();
                            }
                        });
                    });
                    if (currentMode != Modes.DEMO) {
                        Object.keys(switches).forEach(function (key) {
                            Object.keys(switches[key]).forEach(function (currentKey) {
                                switches3D[key][currentKey].resize();
                            });
                        });
                    }
                    if (currentMode == Modes.MULTIPLAYER) {
                        if (multiplayerMode.resizedTimeout != undefined && multiplayerMode.resizedTimeout != null) {
                            clearTimeout(multiplayerMode.resizedTimeout);
                        }
                        multiplayerMode.resizedTimeout = setTimeout(function () {
                            onlineConnection.resized = false;
                        }, 3000);
                    }
                    resized = false;
                    if (APP_DATA.debug) {
                        animateWorker.postMessage({ k: "debug" });
                    }
                }
            }
            else if (message.data.k == "trainCrash") {
                actionSync("trains", message.data.i, [{ move: false }], [{ getString: ["appScreenObjectHasCrashed", "."] }, { getString: [["appScreenTrainNames", message.data.i]] }, { getString: [["appScreenTrainNames", message.data.j]] }]);
                actionSync("train-crash");
                if (audioControl.existsObject("trainCrash")) {
                    audioControl.stopObject("trainCrash");
                }
                if (audioControl.mayPlay()) {
                    audioControl.startObject("trainCrash", null, false);
                }
            }
            else if (message.data.k == "sync-ready") {
                rotationPoints = message.data.rotationPoints;
                trains = message.data.trains;
                onlineConnection.send("sync-ready");
            }
            else if (message.data.k == "save-game") {
                if (getSetting("saveGame") && currentMode == Modes.SINGLEPLAYER) {
                    // The trains are in the worker's coordinates: skip them while a resize is on
                    // its way to the worker, as they do not fit the current background; it saves
                    // after it. A worker from an older version (still cached after an update)
                    // sends no background: skip its trains too
                    if (message.data.background !== undefined && ["x", "y", "width", "height"].every((key) => message.data.background[key] == background[key])) {
                        try {
                            localStorage.setItem("morowayAppSavedGame_v-" + getVersionCode() + "_Trains", JSON.stringify(message.data.saveTrains));
                            var saveSwitches = {};
                            Object.keys(switches).forEach(function (key) {
                                saveSwitches[key] = {};
                                Object.keys(switches[key]).forEach(function (side) {
                                    saveSwitches[key][side] = switches[key][side].turned;
                                });
                            });
                            localStorage.setItem("morowayAppSavedGame_v-" + getVersionCode() + "_Switches", JSON.stringify(saveSwitches));
                            if (cars.length == carWays.length && cars.length > 0) {
                                localStorage.setItem("morowayAppSavedGame_v-" + getVersionCode() + "_Cars", JSON.stringify(cars));
                                localStorage.setItem("morowayAppSavedGame_v-" + getVersionCode() + "_CarParams", JSON.stringify(carParams));
                            }
                            localStorage.setItem("morowayAppSavedGame_v-" + getVersionCode() + "_Bg", JSON.stringify(background));
                        }
                        catch (e) {
                            if (APP_DATA.debug) {
                                console.error(e);
                            }
                            notify("#canvas-notifier", getString("appScreenSaveGameError", "."), NotificationPriority.High, 1000, null, null, getNotificationSpace());
                        }
                    }
                    animateWorker.postMessage({ k: "game-saved" });
                }
            }
            else if (message.data.k == "debug") {
                switchParams.beforeFac = message.data.switchesBeforeFac;
                switchParams.beforeAddSidings = message.data.switchesBeforeAddSidings;
                if (!debug.trainReady) {
                    console.debug("Animate Interval:", message.data.animateInterval);
                }
                console.debug("Trains: ", message.data.trains);
            }
            else if (message.data.k == "debugDrawPoints") {
                debug.drawPoints = message.data.p;
                debug.drawPointsCrash = message.data.pC;
                debug.trainCollisions = message.data.tC;
                debug.trainReady = true;
            }
        };
        animateWorker.postMessage({ k: "ready", state: "load", online: currentMode == Modes.MULTIPLAYER, onlineInterval: multiplayerMode.animateInterval, demo: currentMode == Modes.DEMO });
    }
    function onWindowFocusChange(event) {
        client.unfocused = event.type == "blur";
        audioControl.playAndPauseAll();
    }
    function onVisibilityChange() {
        client.hidden = document.visibilityState == "hidden";
        resetGestures();
        hardware.keyboard.keysHold = [];
        audioControl.playAndPauseAll();
        SYSTEM_TOOLS.keepAlive(!client.hidden);
        if (!modeSwitching) {
            if (!client.hidden) {
                if (drawTimeout !== undefined && drawTimeout !== null) {
                    clearTimeout(drawTimeout);
                }
                drawObjects();
            }
            if (currentMode == Modes.MULTIPLAYER) {
                if (client.hidden) {
                    onlineConnection.send("pause-request");
                }
                else {
                    onlineConnection.send("resume-request");
                }
            }
            else {
                if (client.hidden) {
                    animateWorker.postMessage({ k: "pause" });
                }
                else {
                    animateWorker.postMessage({ k: "resume" });
                }
            }
        }
    }
    prepareInit();
    //Visibility handling
    document.addEventListener("visibilitychange", onVisibilityChange);
    onVisibilityChange();
    //Focus handling
    window.addEventListener("blur", onWindowFocusChange);
    window.addEventListener("focus", onWindowFocusChange);
    client.unfocused = !document.hasFocus();
    //Initialize canvases and contexts
    canvas = document.querySelector("canvas#game-gameplay-main");
    canvas2 = document.querySelector("canvas#game-gameplay-main2");
    canvasGesture = document.querySelector("canvas#game-gameplay-gesture");
    canvasAquarium = document.querySelector("canvas#game-gameplay-aquarium");
    canvasBurningBuilding = document.querySelector("canvas#game-gameplay-burning-building");
    canvasBackground = document.querySelector("canvas#game-gameplay-bg");
    canvasSemiForeground = document.querySelector("canvas#game-gameplay-sfg");
    canvasForeground = document.querySelector("canvas#game-gameplay-fg");
    canvasMargins = document.querySelector("canvas#game-gameplay-margins");
    context = canvas.getContext("2d");
    context2 = canvas2.getContext("2d");
    contextGesture = canvasGesture.getContext("2d");
    contextAquarium = canvasAquarium.getContext("2d");
    contextBurningBuilding = canvasBurningBuilding.getContext("2d");
    contextBackground = canvasBackground.getContext("2d");
    contextSemiForeground = canvasSemiForeground.getContext("2d");
    contextForeground = canvasForeground.getContext("2d");
    contextMargins = canvasMargins.getContext("2d");
    //Load media
    var finalLoadNo = 0;
    var currentLoadNo = 0;
    //Load 3d objects
    const defaultObjects3D = [
        { object: "background-flat.jpg", path: "assets/3d/", id: "background-flat", type: "texture" },
        { object: "background-flat-behind.jpg", path: "assets/3d/", id: "background-flat-behind", type: "texture" },
        { object: "background-3d.gltf", path: "assets/3d/background-3d/", id: "background-3d", type: "mesh" },
        { object: "asset0.glb", path: "assets/3d/", id: "0", type: "mesh" },
        { object: "asset1.glb", path: "assets/3d/", id: "1", type: "mesh" },
        { object: "asset2.glb", path: "assets/3d/", id: "2", type: "mesh" },
        { object: "asset3.glb", path: "assets/3d/", id: "3", type: "mesh" },
        { object: "asset4.glb", path: "assets/3d/", id: "4", type: "mesh" },
        { object: "asset5.glb", path: "assets/3d/", id: "5", type: "mesh" },
        { object: "asset6.glb", path: "assets/3d/", id: "6", type: "mesh" },
        { object: "asset7.glb", path: "assets/3d/", id: "7", type: "mesh" },
        { object: "asset8.glb", path: "assets/3d/", id: "8", type: "mesh" },
        { object: "asset16.glb", path: "assets/3d/", id: "16", type: "mesh" },
        { object: "asset17.glb", path: "assets/3d/", id: "17", type: "mesh" },
        { object: "asset18.glb", path: "assets/3d/", id: "18", type: "mesh" },
        { object: "asset19.glb", path: "assets/3d/", id: "19", type: "mesh" },
        { object: "asset20.glb", path: "assets/3d/", id: "20", type: "mesh" },
        { object: "asset21.glb", path: "assets/3d/", id: "21", type: "mesh" },
        { object: "asset22.glb", path: "assets/3d/", id: "22", type: "mesh" },
        { object: "asset33.glb", path: "assets/3d/", id: "33", type: "mesh" },
        { object: "asset34.glb", path: "assets/3d/", id: "34", type: "mesh" },
        { object: "asset35.glb", path: "assets/3d/", id: "35", type: "mesh" },
        { object: "asset36.glb", path: "assets/3d/", id: "36", type: "mesh" },
        { object: "asset37.glb", path: "assets/3d/", id: "37", type: "mesh" },
        { object: "asset44.glb", path: "assets/3d/", id: "44", type: "mesh" },
        { object: "asset2_front.glb", path: "assets/3d/", id: "2_front", type: "mesh" },
        { object: "asset3_front.glb", path: "assets/3d/", id: "3_front", type: "mesh" },
        { object: "asset4_front.glb", path: "assets/3d/", id: "4_front", type: "mesh" },
        { object: "asset5_front.glb", path: "assets/3d/", id: "5_front", type: "mesh" },
        { object: "asset6_front.glb", path: "assets/3d/", id: "6_front", type: "mesh" },
        { object: "asset7_front.glb", path: "assets/3d/", id: "7_front", type: "mesh" },
        { object: "asset8_front.glb", path: "assets/3d/", id: "8_front", type: "mesh" },
        { object: "asset18_front.glb", path: "assets/3d/", id: "18_front", type: "mesh" },
        { object: "asset19_front.glb", path: "assets/3d/", id: "19_front", type: "mesh" },
        { object: "asset20_front.glb", path: "assets/3d/", id: "20_front", type: "mesh" },
        { object: "asset21_front.glb", path: "assets/3d/", id: "21_front", type: "mesh" },
        { object: "asset22_front.glb", path: "assets/3d/", id: "22_front", type: "mesh" },
        { object: "asset34_front.glb", path: "assets/3d/", id: "34_front", type: "mesh" },
        { object: "asset35_front.glb", path: "assets/3d/", id: "35_front", type: "mesh" },
        { object: "asset36_front.glb", path: "assets/3d/", id: "36_front", type: "mesh" },
        { object: "asset37_front.glb", path: "assets/3d/", id: "37_front", type: "mesh" },
        { object: "asset44_front.glb", path: "assets/3d/", id: "44_front", type: "mesh" },
        { object: "asset2_back.glb", path: "assets/3d/", id: "2_back", type: "mesh" },
        { object: "asset3_back.glb", path: "assets/3d/", id: "3_back", type: "mesh" },
        { object: "asset4_back.glb", path: "assets/3d/", id: "4_back", type: "mesh" },
        { object: "asset5_back.glb", path: "assets/3d/", id: "5_back", type: "mesh" },
        { object: "asset6_back.glb", path: "assets/3d/", id: "6_back", type: "mesh" },
        { object: "asset7_back.glb", path: "assets/3d/", id: "7_back", type: "mesh" },
        { object: "asset8_back.glb", path: "assets/3d/", id: "8_back", type: "mesh" },
        { object: "asset18_back.glb", path: "assets/3d/", id: "18_back", type: "mesh" },
        { object: "asset19_back.glb", path: "assets/3d/", id: "19_back", type: "mesh" },
        { object: "asset20_back.glb", path: "assets/3d/", id: "20_back", type: "mesh" },
        { object: "asset21_back.glb", path: "assets/3d/", id: "21_back", type: "mesh" },
        { object: "asset22_back.glb", path: "assets/3d/", id: "22_back", type: "mesh" },
        { object: "asset34_back.glb", path: "assets/3d/", id: "34_back", type: "mesh" },
        { object: "asset35_back.glb", path: "assets/3d/", id: "35_back", type: "mesh" },
        { object: "asset36_back.glb", path: "assets/3d/", id: "36_back", type: "mesh" },
        { object: "asset37_back.glb", path: "assets/3d/", id: "37_back", type: "mesh" },
        { object: "asset44_back.glb", path: "assets/3d/", id: "44_back", type: "mesh" }
    ];
    objects3D = [];
    finalLoadNo += defaultObjects3D.length;
    defaultObjects3D.forEach(function (object3D) {
        if (object3D.type == "mesh") {
            const loaderGLTF = new GLTFLoader();
            loaderGLTF.setPath(object3D.path).load(object3D.object, function (gltf) {
                objects3D[object3D.id] = gltf.scene;
                currentLoadNo++;
                const progressPercent = Math.round(100 * (currentLoadNo / finalLoadNo));
                loadingAnimation.updateProgress(progressPercent);
                if (currentLoadNo == finalLoadNo) {
                    //Initialize content
                    initAnimateWorker();
                }
            }, null, function () {
                objects3D[object3D.id] = null;
                currentLoadNo++;
                const progressPercent = Math.round(100 * (currentLoadNo / finalLoadNo));
                loadingAnimation.updateProgress(progressPercent);
                if (currentLoadNo == finalLoadNo) {
                    //Initialize content
                    initAnimateWorker();
                }
            });
        }
        else if (object3D.type == "texture") {
            const loaderTexture = new THREE.TextureLoader();
            loaderTexture.setPath(object3D.path).load(object3D.object, function (texture) {
                objects3D[object3D.id] = texture;
                currentLoadNo++;
                const progressPercent = Math.round(100 * (currentLoadNo / finalLoadNo));
                loadingAnimation.updateProgress(progressPercent);
                if (currentLoadNo == finalLoadNo) {
                    //Initialize content
                    initAnimateWorker();
                }
            }, null, function () {
                objects3D[object3D.id] = null;
                currentLoadNo++;
                const progressPercent = Math.round(100 * (currentLoadNo / finalLoadNo));
                loadingAnimation.updateProgress(progressPercent);
                if (currentLoadNo == finalLoadNo) {
                    //Initialize content
                    initAnimateWorker();
                }
            });
        }
    });
    //Load images
    const defaultPics = [
        { id: 0, extension: "png" },
        { id: 1, extension: "png" },
        { id: 2, extension: "png" },
        { id: 3, extension: "png" },
        { id: 4, extension: "png" },
        { id: 5, extension: "png" },
        { id: 6, extension: "png" },
        { id: 7, extension: "png" },
        { id: 8, extension: "png" },
        { id: 9, extension: "jpg" },
        { id: 10, extension: "png" },
        { id: 11, extension: "png" },
        { id: 12, extension: "png" },
        { id: 13, extension: "png" },
        { id: 14, extension: "png" },
        { id: 15, extension: "png" },
        { id: 16, extension: "png" },
        { id: 17, extension: "png" },
        { id: 18, extension: "png" },
        { id: 19, extension: "png" },
        { id: 20, extension: "png" },
        { id: 21, extension: "png" },
        { id: 22, extension: "png" },
        { id: 23, extension: "png" },
        { id: 24, extension: "png" },
        { id: 25, extension: "png" },
        { id: 26, extension: "png" },
        { id: 27, extension: "png" },
        { id: 28, extension: "png" },
        { id: 29, extension: "png" },
        { id: 30, extension: "png" },
        { id: 31, extension: "png" },
        { id: 32, extension: "png" },
        { id: 33, extension: "png" },
        { id: 34, extension: "png" },
        { id: 35, extension: "png" },
        { id: 36, extension: "png" },
        { id: 37, extension: "png" },
        { id: 38, extension: "png" },
        { id: 39, extension: "png" },
        { id: 40, extension: "jpg" },
        { id: 41, extension: "png" },
        { id: 42, extension: "png" },
        { id: 43, extension: "png" },
        { id: 44, extension: "png" },
        { id: 45, extension: "png" }
    ];
    pics = [];
    defaultObjects3D.length;
    finalLoadNo += defaultPics.length;
    defaultPics.forEach(function (pic) {
        pics[pic.id] = new Image();
        pics[pic.id].src = "assets/asset" + pic.id + "." + pic.extension;
        pics[pic.id].onload = function () {
            currentLoadNo++;
            const progressPercent = Math.round(100 * (currentLoadNo / finalLoadNo));
            loadingAnimation.updateProgress(progressPercent);
            if (currentLoadNo == finalLoadNo) {
                //Initialize content
                initAnimateWorker();
            }
        };
        pics[pic.id].onerror = function () {
            notify("#canvas-notifier", getString("generalIsFail", "!", "upper"), NotificationPriority.High, 950, null, null, client.height);
            setTimeout(function () {
                followLink("error#pic", "_self", LinkStates.InternalHtml);
            }, 1000);
        };
    });
});
window.addEventListener("error", function () {
    onlineConnection.socket?.close();
    audioControl.stopAll();
});
// Leaving the page for good ends a game that has not started yet at once; a page the browser
// keeps to come back to (e.g. after an accidental navigation) may still rejoin
window.addEventListener("pagehide", function (event) {
    if (!event.persisted && onlineConnection.socket?.readyState == WebSocket.OPEN) {
        onlineConnection.send("leave");
    }
});
window.addEventListener("popstate", function (event) {
    if (event.state) {
        const historyStateMode = event.state.mode;
        if (Object.values(Modes).includes(historyStateMode)) {
            switchMode(historyStateMode);
        }
        else {
            switchMode(Modes.SINGLEPLAYER);
        }
    }
    else {
        const queryStringMode = getQueryStringValue("mode");
        if (Object.values(Modes).includes(queryStringMode)) {
            switchMode(queryStringMode);
        }
        else {
            switchMode(Modes.SINGLEPLAYER);
        }
    }
});
document.addEventListener("DOMContentLoaded", function () {
    setHTMLStrings();
    initTooltips();
});
