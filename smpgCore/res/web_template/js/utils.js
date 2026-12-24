// This file contains utility functions and options

"use strict";

// Constants
const SMPG_COOKIE_PREFIX = 'SMPG_';
const DARKMODE_COOKIE_NAME = `${SMPG_COOKIE_PREFIX}DARKMODE`;
const MENU_HIDE_STATE_COOKIE_NAME = `${SMPG_COOKIE_PREFIX}MENU_HIDE_STATE`;

const SHORT_NAMES = {
    "Pentad": "Ptd.",
    "Dekad": "Dek.",
    "Month": "Mth.",
};

const HIDE_CLASS = 'w3-hide';
// Reader mode: <body> gets REPORT_READER_MODE_CLASS, which hides the elements with
// REPORT_EDIT_ONLY_CLASS (see css/style.css)
const REPORT_READER_MODE_CLASS = "report-reader-mode";
const REPORT_EDIT_ONLY_CLASS = "report-edit-only";
// While a widget is moved or resized, or a floating window (the map panel) is dragged, <body> gets
// WIDGET_MOVING_CLASS, so the frames inside the widgets (Rich Text editors) don't take the mouse
// (see css/style.css)
const WIDGET_MOVING_CLASS = "widget-moving";

/**
 * Navigates to a new URL hash.
 * @param {Object} queryParams - Key-value pairs of query parameters to set in the URL hash.
 * @param {boolean} keepOlpParams - If true, preserves existing hash parameters; otherwise replaces them entirely. Default is true.
 */
function navigateTo(queryParams={}, keepOlpParams=true) {
    const oldParams = keepOlpParams? getHashParamsObject() : {};
    const newParams = {...oldParams, ...queryParams };
    const paramsString = new URLSearchParams(newParams).toString();
    window.location.hash = paramsString;
}

/**
 * Handles navigation events triggered by URL hash changes.
 * Validates the selected place, updates the current data index, refreshes all cards,
 * highlights the corresponding sidebar element, and applies (then removes) a "modify_layout"
 * hash parameter if present. Shows a warning modal if the place is invalid or modify_layout
 * is not valid JSON.
 * @param {Object} event - The navigation event containing the oldUrl property.
 */
function handleNavigation(event) {
    const oldUrl = event.oldUrl;
    const params = getHashParamsObject();
    const place = params['place'];
    setReportEditMode(params["edit_mode"] === "true");
    // Reader mode offers edit mode when the address has edit_mode, even "false"
    SWITCH_TO_EDIT_MODE_BUTTON.classed(HIDE_CLASS, reportEditMode || !("edit_mode" in params));
    readYearInView(params);

    if (Object.values(datasetProperties["place_ids"]).includes(place)){
        currentDataIndex = place;
    }
    else{
        showModal(`There is no data for ${place}.<br>Please check for a possible mismatch between the dataset and the selected target field from the shapefile.<br>Selected Region ID: ${place}<br>Target Field: ${parameters.target_id_field}`);
        return;
    }
    // The rest of the report's details are in the About this data window
    const monitoringIds = datasetProperties.sub_season_monitoring_ids;
    if (ignoreCurrentSeason) {
        const yearCount = datasetProperties.selected_years.length;
        HEADER.text(`Region ID: ${place} · Monitoring season: [${monitoringIds[0]},`
            + ` ${getLast(monitoringIds)}] · Only selected years (${yearCount})`);
    } else {
        HEADER.text(`Region ID: ${place} · Monitoring season: [${monitoringIds[0]},`
            + ` ${getLast(monitoringIds)}] ${datasetProperties.current_season_id} · Current ${period_unit.toLowerCase()}: ${getCurrentPeriodId()}`);
    }

    for (const card of Object.values(cards)) {
        card.update(currentDataIndex);
    }

    if(previousSelectionElement != null) {
        previousSelectionElement.classList.remove('selected');
    }
    sidebarElements[currentDataIndex].classList.add('selected');

    previousSelectionElement = sidebarElements[currentDataIndex];

    const modifyLayoutParam = params['modify_layout'];
    if (modifyLayoutParam) {
        try {
            const widgetPatches = JSON.parse(modifyLayoutParam);
            // Text content can't be set from a URL for security purposes (malicious text injection).
            for (const widgetId in widgetPatches) {
                const editorPatch = widgetPatches[widgetId] && widgetPatches[widgetId].editor;
                if (editorPatch && typeof editorPatch === "object" && "text" in editorPatch) {
                    delete editorPatch.text;
                    console.warn(`modify_layout: the text of widget "${widgetId}" can't be changed through the URL; it was ignored.`);
                }
            }
            applyLayoutModifications(widgetPatches);
        } catch (e) {
            showModal(`The "modify_layout" URL parameter could not be applied: invalid JSON.<br>${e.message}`);
        }
        removeHashParams('modify_layout');
    }
}

/**
 * Handles window resize events with debouncing. Recalculates content height,
 * updates grid cell dimensions, and resizes all map and plot card elements.
 * @param {Event} event - The resize event (unused; debounce is handled internally).
 */
function handleResize(event) {
    clearTimeout(resizeTimeout);
    updateMaximizedWidget();
    resizeTimeout = setTimeout(() => {
        // The grid fills the window below the header, inside the content's padding
        const headerHeight = d3.select("#contentHeader").node().getBoundingClientRect().height;
        const body = getComputedStyle(document.getElementById("contentBody"));
        const bodyPadding = parseFloat(body.paddingTop) + parseFloat(body.paddingBottom);
        contentHeight = Math.max(900, window.innerHeight - headerHeight - bodyPadding);
        grid.cellHeight(contentHeight/GS_V_RES);
        for (const card of Object.values(cards)) {
            for (const elementKey of Object.keys(card.cardElements)) {
                if (["map", "plot"].includes(elementKey)) {
                    const container = card.cardBody.node();
                    // Get container dimensions
                    const rect = container.getBoundingClientRect();
                    const width = rect.width;
                    const height = rect.height;

                    card.cardElements[elementKey].resize([width, height]);
                }
            }
        }
    }, resizeDelay);
}

/**
 * Retrieves query parameters from the current URL hash fragment.
 * @param {string} [param=null] - Optional parameter name. If provided, returns only that parameter's value; otherwise returns the full URLSearchParams object.
 * @returns {string|URLSearchParams} The value of the specified parameter, or all hash parameters as a URLSearchParams instance.
 */
function getHashParams(param=null) {
    const hashParams = new URLSearchParams(window.location.hash.substring(1)); // Remove the leading '#'
    if (param) {
        return hashParams.get(param);
     } else {
        return hashParams;
     }
}

/**
 * Returns all URL hash parameters as a plain JavaScript object.
 * @returns {Object} An object with keys and values corresponding to the current hash query string.
 */
function getHashParamsObject() {
    const urlSearchParams = getHashParams();
    return Object.fromEntries(urlSearchParams.entries());
}

/**
 * Removes one or more parameters from the URL hash, leaving all other parameters untouched.
 * @param {...string} paramNames - Names of the hash parameters to remove.
 */
function removeHashParams(...paramNames) {
    const hashParams = getHashParams();
    for (const paramName of paramNames) {
        hashParams.delete(paramName);
    }
    window.location.hash = hashParams.toString();
}

/**
 * Development settings, all off. data/devOverrides.local.js (git-ignored, loaded when present)
 * turns them on for this machine's reports, e.g.
 * Object.assign(DEV_OVERRIDES, { skipUnsavedLayoutPrompt: true, darkModeByDefault: true });
 * It is copied into the reports this copy of the plugin exports.
 */
var DEV_OVERRIDES = {
    // Leaving the page with an unsaved layout doesn't ask (see main.js)
    skipUnsavedLayoutPrompt: false,
    // Dark mode when its cookie isn't set
    darkModeByDefault: false,
};

/**
 * Retrieves the value of a cookie by name.
 * @param {string} cname - The name of the cookie to look up.
 * @returns {string} The decoded cookie value, or an empty string if not found.
 */
function getCookie(cname) {
    let name = cname + "=";
    let decodedCookie = decodeURIComponent(document.cookie);
    let ca = decodedCookie.split(';');
    for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) == ' ') {
            c = c.substring(1);
        }
        if (c.indexOf(name) == 0) {
            return c.substring(name.length, c.length);
        }
    }
    return "";
}

/**
 * Sets a cookie with the given name and value. The cookie expires in 1 day and uses SameSite=Strict.
 * @param {string} name - The name of the cookie.
 * @param {string|number} value - The value to store in the cookie.
 */
function setCookie(name, value) {
    var date = new Date();
    date.setDate(date.getDate() + 1); // expire in 1 day

    document.cookie = `${name}=${value}; expires=${date.toUTCString()}; SameSite=Strict`;
}

/**
 * Checks whether a global variable with the given name has been declared.
 * @param {string} variableName - The name of the global variable to check.
 * @returns {boolean} True if the variable is defined on the window object, false otherwise.
 */
function isDeclared(variableName) {
    return typeof window[variableName] !== "undefined";   
}

/**
 * Sets the dark mode preference via cookie and toggles the 'darkmode' class on <body>.
 * @param {string} value - "true" to enable dark mode, any other value to disable it.
 */
function setDarkMode(value) {
    setCookie(DARKMODE_COOKIE_NAME, value);
    if (value === "true") {
        document.body.classList.add('darkmode');
    } else {
        document.body.classList.remove('darkmode');
    }
}

/**
 * Toggles dark mode on or off by flipping the 'darkmode' class and persisting the state to a cookie.
 */
function toggleDarkMode() {
    setCookie(DARKMODE_COOKIE_NAME, document.body.classList.toggle('darkmode'));
}

/**
 * Zips multiple arrays together element-wise, truncating to the shortest array length.
 * @param {...Array} arrays - Two or more arrays to zip together.
 * @returns {Array<Array>} An array of arrays, where each inner array contains the i-th elements from all input arrays.
 */
function zip(...arrays) {
  const minLength = Math.min(...arrays.map(arr => arr.length));
  return Array.from({ length: minLength }, (_, i) => 
    arrays.map(arr => arr[i])
  );
}

/**
 * Returns the last element of an array.
 * @param {Array} arr - The array to retrieve the last element from.
 * @returns {*} The last element, or undefined if the array is empty.
 */
function getLast(arr) {
    return arr[arr.length - 1];
}

/**
 * Escapes the characters that have a special meaning in HTML (& < > " ').
 * @param {*} value - The value to escape; it is converted to a string first.
 * @returns {string} The escaped string, safe to insert into HTML text or attribute values.
 */
function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

/**
 * Sets the sidebar menu open/closed state via cookie and toggles the 'sidebar-closed' class on <body>.
 * @param {string} value - "true" or falsy to close the sidebar, "false" to open it.
 */
function setMenuState(value) {
    setCookie(MENU_HIDE_STATE_COOKIE_NAME, value);
    if (!value || value === "true") {
        BODY.classList.add('sidebar-closed');
    } else if (value === "false") {
        BODY.classList.remove('sidebar-closed');
    }
}

/**
 * Toggles the sidebar menu open/closed state, persists it to a cookie, and triggers a resize event.
 */
function menuToggle() {
    setCookie(MENU_HIDE_STATE_COOKIE_NAME, BODY.classList.toggle('sidebar-closed'));
    window.dispatchEvent(new Event('resize'));
  }

/**
 * Positions an element directly below a given anchor element.
 * The horizontal position matches the anchor's left style; vertical offset is anchor height + 10px.
 * @param {HTMLElement} element - The element to reposition.
 * @param {HTMLElement} anchor - The reference element to place above.
 */
function placeUnder(element, anchor) {
    const bbox = anchor.getBoundingClientRect();
    const xPos = anchor.style.left;
    const yPos = `${bbox.height + 10}px`;

    element.style.left = xPos;
    element.style.top = yPos;
}

/**
 * Maps a function over the values of an object, preserving original keys.
 * Similar to Array.prototype.map but for objects.
 * @param {Object} obj - The source object whose values will be transformed.
 * @param {Function} fn - A mapping function invoked as fn(value, key, index) for each entry.
 * @returns {Object} A new object with the same keys and transformed values.
 */
function objectMap(obj, fn) {
    return Object.fromEntries(
      Object.entries(obj).map(([key, value], index) => [key, fn(value, key, index)])
    );
}

/**
 * Decodes base32768 text (written by encode_base32768() in WebExporter.py) back to its bytes. Each
 * character U+0080 to U+807F is a 15-bit chunk (its code - 0x80); a last character from U+8080 is
 * a last chunk of 7 bits (its code - 0x8080). The bits left over at the end are the padding.
 * @param {string} text - The base32768 text.
 * @returns {Uint8Array} The decoded bytes.
 */
function decodeBase32768(text) {
    const bytes = new Uint8Array(Math.ceil(text.length * 15 / 8));
    let byteCount = 0;
    let buffer = 0; // the bits not yet written, at most 22 after a chunk is added
    let bufferBits = 0;
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code >= 0x80 && code < 0x8080) {
            buffer = (buffer << 15) | (code - 0x80);
            bufferBits += 15;
        } else if (code >= 0x8080 && code < 0x8100 && i === text.length - 1) {
            buffer = (buffer << 7) | (code - 0x8080);
            bufferBits += 7;
        } else {
            throw new Error("Invalid base32768 data");
        }
        while (bufferBits >= 8) {
            bufferBits -= 8;
            bytes[byteCount++] = buffer >> bufferBits;
        }
        buffer &= (1 << bufferBits) - 1;
    }
    return bytes.subarray(0, byteCount);
}

/**
 * Decompresses base32768-encoded lzma data (.lzma "alone" format, written by WebExporter.py).
 * @param {string} data - The base32768-encoded compressed data.
 * @returns {Uint8Array} The decompressed bytes.
 */
function decompress(data) {
    return lzma1.decompress(decodeBase32768(data));
}

/**
 * Parses a CSV string into an object indexed by the first column value using d3.csvParse.
 * @param {string} csvString - The CSV-formatted string to parse.
 * @param {boolean} excludeIndex - If true (default), removes the auto-generated "" index key from each row.
 * @returns {Object} An object keyed by the first column value, with parsed row data as values.
 */
function csvParse(csvString, excludeIndex=true) {
    let obj = {};
    d3.csvParse(csvString, (data, i, columns) => {
        const typedData = d3.autoType(data, i, columns);
        const index = typedData[""];
        if(excludeIndex) {
            delete typedData[""];
        }
        obj[index] = typedData;
    })
    return obj;
}

/**
 * Parses a CSV string into an object indexed by the first column value using d3.csvParseRows.
 * Unlike csvParse, this treats each row as a plain array without header-based key mapping.
 * @param {string} csvString - The CSV-formatted string to parse.
 * @param {boolean} excludeIndex - If true (default), removes the first element (index) from each parsed row.
 * @returns {Object} An object keyed by the first column value, with remaining row data as array values.
 */
function csvParseRows(csvString, excludeIndex=true) {
    let obj = {};
    d3.csvParseRows(csvString, (data, i) => {
        if (i === 0) {return;} // skip header
        let typedData = d3.autoType(data, i);
        const index = typedData[0];
        if(excludeIndex) {
            typedData = typedData.slice(1)
        } 
        obj[index] = typedData;
    })
    return obj;
}

/**
 * Applies csvParse to each value in an object. Useful for parsing multiple CSV strings stored as object values.
 * @param {Object} obj - An object whose values are CSV-formatted strings.
 * @returns {Object} A new object with the same keys, but values replaced by parsed CSV objects.
 */
function parseObjectCsv(obj) {
    return objectMap(obj, csvParse);
}

/**
 * Parses a JSON string into an object, then applies csvParseRows to each value.
 * @param {string} obj - A JSON string whose parsed values are CSV-formatted strings.
 * @returns {Object} An object with the same keys as the parsed JSON, but values replaced by row-parsed arrays.
 */
function parseRowsObjectCsv(obj) {
    return objectMap(JSON.parse(obj), csvParseRows);
}

/**
 * Reads the uncompressed ("stored") entries of a zip file, as Python's zipfile writes them.
 * @param {Uint8Array} bytes - The zip file.
 * @returns {Object<string, Uint8Array>} Each entry's bytes by its name.
 */
function readZipEntries(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder();
    // the end of central directory record, at most 64 KB (its comment) before the end
    let end = bytes.length - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error("Invalid report data: not a zip file");
    const entries = {};
    let header = view.getUint32(end + 16, true);
    for (let i = 0; i < view.getUint16(end + 10, true); i++) {
        if (view.getUint16(header + 10, true) !== 0) throw new Error("Invalid report data: compressed zip entry");
        const size = view.getUint32(header + 20, true);
        const nameLength = view.getUint16(header + 28, true);
        const name = decoder.decode(bytes.subarray(header + 46, header + 46 + nameLength));
        const local = view.getUint32(header + 42, true);
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        entries[name] = bytes.subarray(start, start + size);
        header += 46 + nameLength + view.getUint16(header + 30, true) + view.getUint16(header + 32, true);
    }
    return entries;
}

/**
 * Reads the report's data (report_data in data.js, see data_py_to_js() in WebExporter.py): a Zarr
 * v2 store in a zip, with every numeric table as an array of int32 tenths (shuffle filter, one
 * chunk) and the other variables as text in texts.json.
 * @param {string} data - report_data.
 * @returns {{texts: Object<string, string>, arrays: Object<string, {shape: number[], values:
 *   Int32Array, fill: number, attributes: Object}>}} The variables kept as text, and the arrays.
 */
function readReportData(data) {
    const decoder = new TextDecoder();
    const entries = readZipEntries(decompress(data));
    const arrays = {};
    for (const path of Object.keys(entries).filter((path) => path.endsWith("/.zarray"))) {
        const name = path.slice(0, -"/.zarray".length);
        const metadata = JSON.parse(decoder.decode(entries[path]));
        const filters = JSON.stringify(metadata.filters);
        if (metadata.dtype !== "<i4" || metadata.compressor !== null
                || filters !== JSON.stringify([{ id: "shuffle", elementsize: 4 }])) {
            throw new Error(`Invalid report data: unsupported array ${name}`);
        }
        // the shuffle filter stores every value's first bytes, then their second bytes...
        const chunk = entries[`${name}/` + metadata.shape.map(() => "0").join(".")];
        const count = chunk.length / 4;
        const values = new Int32Array(count);
        for (let i = 0; i < count; i++) {
            values[i] = chunk[i] | (chunk[count + i] << 8) | (chunk[2 * count + i] << 16) | (chunk[3 * count + i] << 24);
        }
        arrays[name] = {
            shape: metadata.shape, values, fill: metadata.fill_value,
            attributes: JSON.parse(decoder.decode(entries[`${name}/.zattrs`])),
        };
    }
    return { texts: JSON.parse(decoder.decode(entries["texts.json"])), arrays };
}

/**
 * Reads a table of places from the report's data, as csvParse() or csvParseRows() parses its CSV:
 * rows by their label (typed by d3.autoType), each an object by column or an array of values.
 * @param {Object} reportData - From readReportData().
 * @param {string} name - The variable's name.
 * @param {Function} parse - csvParse or csvParseRows: the shape to build, and the parser of a
 *   table kept as CSV.
 * @returns {Object} The table.
 */
function readTable(reportData, name, parse) {
    const array = reportData.arrays[name];
    if (!array) return parse(reportData.texts[name]);
    const [rowCount, columnCount] = array.shape;
    const { rows, columns } = array.attributes;
    const table = {};
    for (let row = 0; row < rowCount; row++) {
        const values = arrayRowValues(array, row * columnCount, columnCount);
        table[d3.autoType([rows[row]])[0]] = parse === csvParse
            ? Object.fromEntries(columns.map((column, i) => [column, values[i]]))
            : values;
    }
    return table;
}

/**
 * Reads a table per place from the report's data, as parseRowsObjectCsv() parses its CSVs.
 * @param {Object} reportData - From readReportData().
 * @param {string} name - The variable's name.
 * @returns {Object} Each place's table: rows by their label (typed by d3.autoType), as arrays.
 */
function readPlaceTables(reportData, name) {
    const array = reportData.arrays[name];
    if (!array) return parseRowsObjectCsv(reportData.texts[name]);
    const [placeCount, rowCount, columnCount] = array.shape;
    const { places, rows } = array.attributes;
    const sharedRows = !Array.isArray(rows[0]); // otherwise one list of rows per place
    const tables = {};
    for (let place = 0; place < placeCount; place++) {
        const placeRows = sharedRows ? rows : rows[place];
        const table = {};
        for (let row = 0; row < rowCount; row++) {
            table[d3.autoType([placeRows[row]])[0]] = arrayRowValues(array, (place * rowCount + row) * columnCount, columnCount);
        }
        tables[places[place]] = table;
    }
    return tables;
}

/**
 * A row of a report data array as the numbers its CSV gave: tenths / 10, null for empty cells.
 * @param {Object} array - From readReportData().
 * @param {number} start - The row's first index in array.values.
 * @param {number} length - Its number of values.
 * @returns {Array<number|null>} The row.
 */
function arrayRowValues(array, start, length) {
    const divisor = Math.round(1 / array.attributes.scale_factor);
    const row = new Array(length);
    for (let i = 0; i < length; i++) {
        const value = array.values[start + i];
        row[i] = value === array.fill ? null : value / divisor;
    }
    return row;
}

/**
 * Filters sidebar list items based on the current value of the "placeSearch" input field.
 * Items whose link text does not match the filter are hidden via the 'place-hidden' class.
 */
function searchFunction(){
    // Declare variables
    var input, filter, ul, li, a, i;
    input = document.getElementById("placeSearch");
    filter = input.value.toUpperCase();
    ul = document.getElementById("placeList");
    li = ul.getElementsByTagName("li");

    // Loop through all list items, and hide those who don't match the search query
    for (i = 0; i < li.length; i++) {
        a = li[i].getElementsByTagName("a")[0];
        if (a.innerHTML.toUpperCase().indexOf(filter) > -1) {
            li[i].classList.remove('place-hidden');
        } else {
            li[i].classList.add('place-hidden');
        }
    }
}

/**
 * Confirms a search selection when the Enter key is pressed. Clicks the first visible
 * (non-hidden) place list element in the sidebar.
 * @param {KeyboardEvent} event - The keyboard event to check for Enter key press.
 */
function confirmSearch(event) {
    if(event.key === 'Enter') {
        const placeList = document.getElementById("placeList");
        const selectedPlace = placeList.querySelector('.place-list-element:not(.place-hidden)');
        selectedPlace.firstChild.click();
        console.log(selectedPlace, 'clicked');
    }
}

/**
 * Builds a sidebar navigation menu from a sorted list of place identifiers.
 * Each item is rendered as a clickable link that navigates to the corresponding place via navigateTo().
 * @param {Array} data - An array of place identifier strings. Will be sorted before rendering.
 * @returns {Object} A map of place IDs to their corresponding <a> DOM elements for later selection highlighting.
 */
function makeSelectionMenu(data) {
    const sidebarList = document.getElementById('placeList');
    let sidebarElements = {};
    for (const place of data.toSorted()) {
        const listElement = document.createElement('li');
        listElement.className = 'place-list-element';
        const placeLink = document.createElement('a');
        listElement.appendChild(placeLink);
        sidebarElements[place] = placeLink;
        placeLink.id = place;
        placeLink.className = 'w3-bar-item w3-button w3-ripple';
        placeLink.innerHTML = place;
        placeLink.addEventListener('click', function () {
            navigateTo({"place": place});
        });
        sidebarList.appendChild(listElement);
    }
    return sidebarElements;
}

/**
 * Builds an expandable accordion-style menu from a data object and appends it into the given
 * container. Each entry is rendered as a button showing its icon and title; clicking the menu's
 * trigger toggles the entry list open/closed, and clicking an entry closes the menu and runs
 * its onclick. Element ids are derived from each title via lodash's snakeCase, e.g. "Add widget"
 * becomes "add_widget_menu_item".
 * @param {string} containerSelector - CSS selector for the element to build the menu into.
 * @param {Object} items - Object keyed by entry title, each value {icon, onclick, hidden}.
 *   `icon` is a Material Icons ligature name, `onclick` a no-argument callback, and `hidden`
 *   (optional, default false) whether the entry starts out hidden.
 * @param {Function} [onOpen] - Optional callback, called with the menu's content d3 selection
 *   each time the menu opens, for entries that depend on the report's current state.
 * @returns {Object} A map of entry title to its <button> d3 selection, for later visibility toggling.
 */
function buildHeaderMenu(containerSelector, items, onOpen = null) {
    const menuContainer = d3.select(containerSelector)
        .append("div")
        .attr("class", "header-menu w3-dropdown-click capture-ignore");

    const menuContent = menuContainer.append("div")
        .attr("class", "w3-dropdown-content w3-bar-block w3-border header-menu-content");

    menuContainer.append("span")
        .attr("class", `mi w3-button w3-ripple header-menu-trigger ${DROPDOWN_TRIGGER_CLASS}`)
        .text("more_vert")
        .on("click.toggleHeaderMenu", () => {
            const opening = !menuContent.classed("w3-show");
            if (opening && onOpen) {
                onOpen(menuContent);
            }
            menuContent.classed("w3-show", opening);
        });

    let menuElements = {};
    for (const title in items) {
        const { icon, onclick, hidden = false, className = "" } = items[title];
        const menuItem = menuContent.append("button")
            .attr("id", `${_.snakeCase(title)}_menu_item`)
            .attr("class", `header-menu-item w3-bar-item w3-button w3-ripple ${className}`)
            .attr("title", title)
            .classed("w3-hide", hidden)
            .on("click", () => {
                menuContent.classed("w3-show", false);
                onclick();
            });
        menuItem.append("span")
            .attr("class", "mi header-menu-item-icon")
            .text(icon);
        menuItem.append("span")
            .attr("class", "header-menu-item-label")
            .text(title);
        menuElements[title] = menuItem;
    }
    return menuElements;
}

/**
 * Rebuilds the header menu's "Restore widget" section: one entry per unloaded widget in
 * layout.gridstackWidgets, which loads it back. Shown only in layout-edit mode, and only when
 * there are unloaded widgets.
 * @param {d3.Selection} menuContent - The header menu's content element.
 */
function refreshRestoreWidgetMenu(menuContent) {
    menuContent.select(".header-menu-restore").remove();
    const unloadedIds = Object.keys(layout.gridstackWidgets)
        .filter((id) => layout.gridstackWidgets[id].unloaded);
    if (!editingLayout || unloadedIds.length === 0) { return; }

    const section = menuContent.append("div")
        .attr("class", "header-menu-restore");
    section.append("div")
        .attr("class", "header-menu-section-label w3-bar-item")
        .text("Restore widget");
    for (const id of unloadedIds) {
        const label = `${layout.gridstackWidgets[id].smpgOpts.smpgCardType} (${id})`;
        const menuItem = section.append("button")
            .attr("id", `restore_${id}_menu_item`)
            .attr("class", "header-menu-item w3-bar-item w3-button w3-ripple")
            .attr("title", `Restore ${label}`)
            .on("click", () => {
                menuContent.classed("w3-show", false);
                loadWidget(id);
            });
        menuItem.append("span")
            .attr("class", "mi header-menu-item-icon")
            .text("unarchive");
        menuItem.append("span")
            .attr("class", "header-menu-item-label")
            .text(label);
    }
}

/**
 * Returns the name shown for an id: a statistic, a chart series, a table's row or title, a card
 * type (see DISPLAY_NAMES in utils.py, received as displayNames). {period} and {period_lower}
 * become the data's period unit ("Dekad", "dekad").
 * @param {string} id - The id, e.g. "Total up to Current Period Pct. of Avg.".
 * @param {Object} [options] - {short}: the short name (table rows), when the id has one.
 * @returns {string} The name; the id itself when it has none (e.g. a year).
 */
function getDisplayName(id, { short = false } = {}) {
    const entry = Object.prototype.hasOwnProperty.call(displayNames, id) ? displayNames[id] : null;
    if (!entry) { return id; }
    const name = short ? (entry.short ?? entry.name) : entry.name;
    return name.replaceAll("{period}", period_unit).replaceAll("{period_lower}", period_unit.toLowerCase());
}

/**
 * Returns the unit shown after an id's values in the tables ("mm", "%"), or null.
 * @param {string} id - The id, e.g. "LTA".
 * @returns {string|null}
 */
function getDisplayUnit(id) {
    return (Object.prototype.hasOwnProperty.call(displayNames, id) ? displayNames[id].unit : null) ?? null;
}

/**
 * Updates a D3-bound <select> element's options to match the given data array.
 * Uses D3's join pattern to enter new options, keep existing ones, and remove stale entries.
 * @param {d3.Selection} selectElement - The D3 selection of the <select> element.
 * @param {Array<string>} items - The list of option values/texts to populate.
 * @param {Function} [label] - Returns an option's text from its value; the value by default.
 */
function updateSelect(selectElement, items, label = (d) => d) {
    selectElement.selectAll("option")
        .data(items)
        .join(
            enter => enter.append("option")
                .attr("value", d => d)
                .text(label),
            update => update, // Existing elements don't need changes if data matches
            exit => exit.remove() // Remove options no longer in the data
        );
}

/**
 * Categorizes a value by testing it against each bin's predicate function in order.
 * Returns the name of the first matching bin, or 'Uncategorized' if none match.
 * @param {*} value - The value to categorize.
 * @param {Object} bins - An object mapping bin names to objects containing a 'function' property (predicate) and optionally other data like 'color'.
 * @returns {string} The name of the matching bin category, or 'Uncategorized'.
 */
function categorizeValue(value, bins) {
    for (const [binName, binData] of Object.entries(bins)) {
        const binFunction = binData['function'];
        if (binFunction(value)) {
            return binName;
        }
    }
    return 'Uncategorized';
    
}

/**
 * Extracts an array of color values from a bins configuration object.
 * @param {Object} bins - A bins object where each value has a 'color' property.
 * @returns {Array<string>} An array of color strings, one per bin in definition order.
 */
function getColors(bins) {
    return Object.values(bins).map(bin => bin.color);
}

/**
 * Adds a new widget card to the grid layout.
 * Increments the global widget counter, merges provided options with defaults,
 * and registers a new chartCard instance for tracking.
 * @param {Object} options - Widget configuration options (e.g., smpgCardType, w, h). Overrides default values.
 */
function add_widget(options={}) {
    gridstackWidgetCount++;
    let newId = `w${gridstackWidgetCount}`;
    let defaultOptions = {
        id: newId,
        w: 2,
        h: 2,
        ...options
    }
    grid.addWidget(defaultOptions);
    cards[newId] = new chartCard(`[gs-id="${defaultOptions['id']}"] .grid-stack-item-content`,
        { smpgCardType: "Empty Widget" }
    );
}

/**
 * Toggles the grid layout between edit mode and static (view) mode.
 * Shows/hides the relevant toolbar buttons and updates grid interactivity accordingly.
 */
function toggleLayoutEdit() {
    // The layout is only edited in edit mode
    if (!editingLayout && !reportEditMode) { return; }
    // Widgets are moved and resized in their places
    if (!editingLayout) {
        setMaximizedCard(null);
    }
    editingLayout = !editingLayout;
    EDIT_LAYOUT_BUTTON.classed("w3-hide", editingLayout);
    STOP_EDIT_LAYOUT_BUTTON.classed("w3-hide", !editingLayout);
    ADD_WIDGET_BUTTON.classed("w3-hide", !editingLayout);
    SORT_LAYOUT_BUTTON.classed("w3-hide", !editingLayout)
    grid.setStatic(!editingLayout);
}

/**
 * Switches between edit mode, which shows the controls that change the report, and reader mode,
 * which hides them: widget type selection, layout export and editing, and Rich Text editing
 * (texts show in view mode, keeping their own mode for edit mode).
 * @param {boolean} state - True for edit mode, false for reader mode.
 */
function setReportEditMode(state) {
    if (state === reportEditMode) { return; }
    reportEditModeUsed ||= state;
    if (!state && editingLayout) {
        toggleLayoutEdit();
    }
    const editors = Object.values(cards).map((card) => card.cardElements["editor"]).filter(Boolean);
    // Typed text is kept before the editors leave edit mode
    for (const editor of editors) {
        editor.saveTemplate();
    }
    reportEditMode = state;
    BODY.classList.toggle(REPORT_READER_MODE_CLASS, !state);
    for (const card of Object.values(cards)) {
        card.graphTypeSelectContent.classed("w3-show", false);
    }
    for (const editor of editors) {
        editor.render();
    }
    // Cards with a hidden header change height
    handleResize();
}

/**
 * Triggers a browser download of the given content as a file, with no server involved.
 * Works from a file:// page since it only uses a Blob object URL and a hidden <a download>.
 * @param {string} filename - The suggested file name for the download.
 * @param {string|Blob} content - The file content, either as text or an already-built Blob.
 * @param {string} [mimeType] - MIME type to use when content is a plain string. Ignored if
 *   content is already a Blob.
 */
function downloadFile(filename, content, mimeType = "text/plain") {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

/**
 * Builds a layout.js-shaped object from the currently loaded grid and widgets: each widget's
 * live properties (from chartCard.getProperties()) plus its current gridstack position/size,
 * converted back to layout.js units (the inverse of parseGridstackItems()), and the unloaded
 * widgets with their saved state.
 * @returns {Object} An object in the same shape as data/layout.js's `layout` variable.
 */
function buildLayoutExport() {
    let toExport = {
        general: layout.general,
        gridstackWidgets: {}
    };
    let currentGridstackWidgets = Object.fromEntries(grid.save(false, false).map((value, index, array) => {
            const {id, ...obj} = value; // remove the id property from the object
        return [id, obj];
    }));
    for (const id in currentGridstackWidgets) {
        const savedItem = currentGridstackWidgets[id];
        toExport.gridstackWidgets[id] = {
            smpgOpts: {
                ...cards[id].getProperties()
            },
            gridstackOpts: gridstackItemToLayoutOpts(savedItem),
        }
    }
    // Unloaded widgets keep their saved state
    for (const [id, entry] of Object.entries(layout.gridstackWidgets)) {
        if (entry.unloaded) {
            toExport.gridstackWidgets[id] = entry;
        }
    }
    return toExport;
}

/**
 * Renders the current widget layout as the text content of a layout.js file. It's ASCII only:
 * other characters (from Rich Text, place names…) are written as \u escapes, which only occur in
 * its strings, so the file reads the same whatever encoding an editor saves or a server announces.
 * @returns {string} Source text in the same "var layout = {...};" form as data/layout.js.
 */
function buildLayoutJsContent() {
    const json = JSON.stringify(buildLayoutExport(), null, 4)
        .replace(/[^\x00-\x7F]/g, (character) => "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0"));
    return `var layout = ${json};\n`;
}

// The layout.js content last saved (downloaded or copied in the Save layout window), or loaded
var savedLayoutContent = null;

/**
 * Marks a layout as saved, so leaving the page doesn't warn about it.
 * @param {string} [content] - The saved layout.js content; the current layout by default.
 */
function markLayoutSaved(content = buildLayoutJsContent()) {
    savedLayoutContent = content;
}

/**
 * Returns whether the layout changed since it was last saved, or loaded (see markLayoutSaved()).
 * @returns {boolean}
 */
function layoutHasUnsavedChanges() {
    return savedLayoutContent !== null && buildLayoutJsContent() !== savedLayoutContent;
}

/**
 * Maximizes a card to fill the report's content area, or restores the maximized one. The card
 * stays where it is in the page (moving it would reload a Rich Text editor): only its gridstack
 * item is placed over the content area (see .widget-maximized in style.css).
 * @param {chartCard|null} card - The card to maximize, or null to restore.
 */
function setMaximizedCard(card) {
    const previous = maximizedCard;
    if (card === previous) { return; }
    maximizedCard = card;
    for (const changed of [previous, card]) {
        if (!changed) { continue; }
        changed.elementContainer.node().parentElement.classList.toggle("widget-maximized", changed === card);
        changed.refreshMaximizeButton();
    }
    BODY.classList.toggle("widget-maximized-shown", card !== null);
    // Also places the maximized card, then resizes the charts and maps
    handleResize();
}

/**
 * Sets the maximized card's place: the content area, inside its padding.
 */
function updateMaximizedWidget() {
    if (!maximizedCard) { return; }
    const body = document.getElementById("contentBody");
    const box = body.getBoundingClientRect();
    const style = getComputedStyle(body);
    const [top, right, bottom, left] = ["Top", "Right", "Bottom", "Left"]
        .map((side) => parseFloat(style[`padding${side}`]));
    const item = maximizedCard.elementContainer.node().parentElement;
    item.style.setProperty("--maximized-top", `${box.top + body.clientTop + top}px`);
    item.style.setProperty("--maximized-left", `${box.left + body.clientLeft + left}px`);
    item.style.setProperty("--maximized-width", `${body.clientWidth - left - right}px`);
    item.style.setProperty("--maximized-height", `${body.clientHeight - top - bottom}px`);
}

/**
 * Restores the maximized card with Esc.
 */
function setupMaximizedCardEscape() {
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !event.defaultPrevented && maximizedCard) {
            setMaximizedCard(null);
        }
    });
}

/** The class of a dropdown menu's button, which shares a parent with the menu's content */
const DROPDOWN_TRIGGER_CLASS = "dropdown-trigger";

/**
 * Closes the open dropdown menus (the header menu, the widget type lists), except the one a press
 * is in or on the button of.
 * @param {Node|null} target - The pressed element; null closes them all.
 */
function closeDropdownsOutside(target) {
    for (const content of document.querySelectorAll(".w3-dropdown-content.w3-show")) {
        const trigger = content.parentElement.querySelector(`.${DROPDOWN_TRIGGER_CLASS}`);
        if (target && (content.contains(target) || (trigger && trigger.contains(target)))) {
            continue;
        }
        content.classList.remove("w3-show");
    }
}

/**
 * Closes the open dropdown menus when pressing outside them and their buttons. Presses in a rich
 * text editor (its own frame) don't reach the page: see setupEditorDropdownClose().
 */
function setupDropdownOutsideClose() {
    document.addEventListener("pointerdown", (event) => closeDropdownsOutside(event.target), true);
}

/**
 * Closes the open dropdown menus when pressing in a rich text editor's frame.
 * @param {Object} editor - The TinyMCE editor, before its init.
 */
function setupEditorDropdownClose(editor) {
    editor.on("init", () => {
        editor.getWin().addEventListener("pointerdown", () => closeDropdownsOutside(null), true);
    });
}

/**
 * Returns the current period: the last one with data in the current season (forecast periods
 * excluded), e.g. "Mar-2".
 * @returns {string}
 */
function getCurrentPeriodId() {
    // currentLength is -1 when the whole year has data
    const length = currentLength >= 0 ? currentLength : datasetProperties.sub_season_ids.length;
    return datasetProperties.sub_season_ids[Math.max(length, 1) - 1];
}

